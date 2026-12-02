import { Emitter } from '../core/Emitter.js';
import { Rng } from '../core/rng.js';
import { TIME, VIEW_W, GROUND_Y, TALK_RANGE, RUN_LENGTH, deadlineFor, requiredScore } from '../config.js';
import { JOBS, FINAL_JOB } from '../data/jobs/index.js';
import { PlayerModel } from './PlayerModel.js';
import { generateScreen } from './ScreenGenerator.js';
import { makeWorker, makeRival } from './characters.js';
import { DialogModel } from './DialogModel.js';
import { PromptModel } from './PromptModel.js';

const BEST_KEY = 'redundancy.best';

/**
 * Whole-game state. Phases:
 *   title -> intro -> explore <-> dialog/compose -> result -> takeover -> explore -> (next screen)
 *   any timed phase -> rival -> gameover;  final takeover -> ending
 *
 * Emits: 'phase', 'toast', 'sfx', 'beat', 'clock', 'jobTaken', 'screen'.
 */
export class GameModel extends Emitter {
  constructor() {
    super();
    this.phase = 'title';
    this.best = loadBest();
  }

  newRun(seed = (Math.random() * 1e9) | 0) {
    this.rng = new Rng(seed);
    const picks = this.rng.shuffle(JOBS).slice(0, RUN_LENGTH);
    this.jobs = [...picks, FINAL_JOB];
    this.level = 0;
    this.money = 0;
    this.graveyard = [];
    this.player = new PlayerModel();
    this.startScreen();
  }

  get isFinal() {
    return this.level === this.jobs.length - 1;
  }

  startScreen() {
    const rng = this.rng.fork();
    this.job = this.jobs[this.level];
    this.world = generateScreen(rng, this.level);
    this.worker = makeWorker(rng, this.job, this.world.worker);
    this.rival = makeRival(rng);
    this.dialog = new DialogModel(this.job, this.worker, rng);
    this.prompt = new PromptModel(this.job, rng);
    this.clock = TIME.dayStart;
    this.deadline = deadlineFor(this.level);
    this.required = requiredScore(this.level, this.isFinal);
    this.exitOpen = false;
    this.canTalk = false;
    this.seq = null;
    this.lastResult = null;
    this.player.reset(this.world.spawnX);
    this._rebuildCollision();
    this.emit('screen', this);
    this.setPhase('intro');
  }

  _rebuildCollision() {
    const w = this.world;
    this.collision = {
      solids: [...w.ground, ...w.crates, ...(this.exitOpen ? [] : [w.door])],
      platforms: w.platforms,
      rightLimit: this.exitOpen ? VIEW_W + 20 : VIEW_W,
    };
  }

  setPhase(p) {
    this.phase = p;
    this.emit('phase', p);
  }

  /** Spend in-game minutes. Triggers the rival when the deadline passes. */
  addTime(min, { noRival = false } = {}) {
    if (!min) return;
    this.clock += min;
    this.emit('clock', this.clock);
    if (!noRival && this.clock >= this.deadline && !this.exitOpen && !this.seq) this.startRival();
  }

  get timeLeft() {
    return Math.max(0, this.deadline - this.clock);
  }

  // ---------------------------------------------------------------- explore

  update(dt, input) {
    if (this.phase === 'explore') {
      const events = this.player.update(dt, input, this.collision);
      for (const e of events) {
        if (e === 'jump') this.emit('sfx', 'jump');
        if (e === 'fell') {
          this.player.reset(this.world.spawnX);
          this.emit('sfx', 'fail');
          this.emit('toast', `You fell. HR noticed. −${TIME.fall} min`);
          this.addTime(TIME.fall);
        }
      }
      if (!this.exitOpen) this.addTime(dt * TIME.walkRate);
      const w = this.worker;
      this.canTalk =
        !this.exitOpen &&
        Math.abs(this.player.cx - w.x) < TALK_RANGE &&
        Math.abs(this.player.feet - w.y) < 12 &&
        w.state === 'normal';
      if (this.canTalk) this.player.facing = Math.sign(w.x - this.player.cx) || 1;
      if (this.exitOpen && this.player.x > VIEW_W - 2) this.nextScreen();
    } else if (this.phase === 'takeover' || this.phase === 'rival') {
      this.player.update(dt, {}, this.collision);
      this._updateSeq(dt);
    }
    this.worker.idleT += dt;
  }

  // ---------------------------------------------------------------- dialog

  talk() {
    if (!this.canTalk || this.phase !== 'explore') return false;
    this.dialog.open();
    this.setPhase('dialog');
    this.emit('sfx', 'blip');
    return true;
  }

  chooseDialog(key) {
    const res = this.dialog.choose(key);
    if (res.moodDelta) this.emit('sfx', res.moodDelta > 0 ? 'up' : 'down');
    if (this.dialog.current.learnedNow) this.emit('sfx', 'learn');
    this.addTime(res.cost);
    if (this.phase !== 'dialog') return res; // rival interrupted
    if (res.exit) this.setPhase('explore');
    else if (res.compose) this.setPhase('compose');
    return res;
  }

  leaveDialog() {
    if (this.phase === 'dialog') this.setPhase('explore');
  }

  // ---------------------------------------------------------------- compose

  openComposer() {
    if (this.phase === 'explore' || this.phase === 'dialog') this.setPhase('compose');
  }

  closeComposer() {
    if (this.phase === 'compose') this.setPhase('explore');
  }

  deploy() {
    if (this.phase !== 'compose' || !this.prompt.isComplete(this.dialog.learned)) return null;
    const result = this.prompt.evaluate(this.dialog.learned, this.required);
    this.lastResult = result;
    // A passing prompt counts even if the test run itself overruns the deadline.
    this.addTime(TIME.deploy, { noRival: true });
    this.emit('sfx', result.pass ? 'win' : 'fail');
    this.setPhase('result');
    return result;
  }

  continueAfterResult() {
    if (this.phase !== 'result') return;
    if (this.lastResult.pass) this.startTakeover();
    else if (this.clock >= this.deadline) this.startRival();
    else this.setPhase('compose');
  }

  // ---------------------------------------------------------------- sequences

  startTakeover() {
    this.seq = { kind: 'takeover', t: 0, fired: new Set(), from: 'player' };
    this.setPhase('takeover');
  }

  startRival() {
    const r = this.rival;
    this.clock = Math.min(this.clock, this.deadline);
    r.visible = true;
    r.x = -12;
    r.y = GROUND_Y;
    r.targetX = Math.max(20, this.worker.x - 30);
    this.seq = { kind: 'rival', t: 0, fired: new Set(), arrivedAt: null, from: 'rival' };
    this.emit('toast', `${r.name} the ${r.title} has arrived.`);
    this.setPhase('rival');
  }

  _beat(name, at, fn) {
    const s = this.seq;
    if (s.t >= at && !s.fired.has(name)) {
      s.fired.add(name);
      fn?.();
      this.emit('beat', { name, kind: s.kind });
    }
  }

  _updateSeq(dt) {
    const s = this.seq;
    if (!s) return;
    const w = this.worker;
    if (s.kind === 'rival' && s.arrivedAt === null) {
      const r = this.rival;
      r.walkT += dt * 9;
      r.x = Math.min(r.targetX, r.x + 70 * dt);
      if (r.x >= r.targetX) {
        s.arrivedAt = 0;
        s.t = 0;
        r.walkT = 0;
      }
      return;
    }
    s.t += dt;
    this._beat('beam', 0);
    this._beat('poor', 0.9, () => {
      w.state = 'poor';
      w.hatTaken = true;
    });
    this._beat('coins', 1.3);
    if (s.t > 2.3 && w.state === 'poor') w.state = 'dying';
    if (w.state === 'dying') w.fall = Math.min(1, (s.t - 2.3) / 0.5);
    this._beat('thud', 2.8);
    this._beat('grave', 3.3, () => {
      w.state = 'grave';
      this.graveyard.push({ name: w.name, title: this.job.title, by: s.kind === 'rival' ? this.rival.name : 'you' });
    });
    this._beat('done', 4.3, () => (s.kind === 'takeover' ? this._finishTakeover() : this._finishRival()));
  }

  _finishTakeover() {
    this.seq = null;
    this.money += this.job.salary;
    if (this.job.outfit.hat) this.player.hats.push(this.job.outfit.hat);
    this.emit('jobTaken', this.job);
    if (this.isFinal) {
      this._saveBest(true);
      this.setPhase('ending');
      return;
    }
    this.exitOpen = true;
    this._rebuildCollision();
    this.emit('toast', `You are now the ${this.job.title}. Head right →`);
    this.setPhase('explore');
  }

  _finishRival() {
    this.seq = null;
    if (this.job.outfit.hat) this.rival.hats.push(this.job.outfit.hat);
    this._saveBest(false);
    this.setPhase('gameover');
  }

  nextScreen() {
    this.level += 1;
    this.startScreen();
  }

  get jobsTaken() {
    return this.graveyard.filter((g) => g.by === 'you').length;
  }

  _saveBest(won) {
    const score = this.jobsTaken;
    if (!this.best || score > this.best.jobs || (won && !this.best.won)) {
      this.best = { jobs: score, money: this.money, won: won || !!this.best?.won };
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify(this.best));
      } catch {
        /* storage unavailable: best score just won't persist */
      }
    }
  }
}

function loadBest() {
  try {
    return JSON.parse(localStorage.getItem(BEST_KEY)) || null;
  } catch {
    return null;
  }
}
