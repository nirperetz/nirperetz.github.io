import { TIME } from '../config.js';
import { GENERIC_NODES, GENERIC_HUB_OPTIONS } from '../data/generic.js';

export const MOOD_MAX = 5;
export const MOOD_START = 3;
export const LIE_MOOD = 1; // at or below this, workers start lying to you
export const TRUST_MOOD = 4;

/**
 * Walks a job's dialog tree. Tracks which nodes were heard, the worker's mood,
 * and the "insights" learned (which unlock prompt options).
 *
 * Node format (see data/jobs/*.js):
 *   { say: "line" | ["random", "lines"], learn: "task", back: true,
 *     lie: { say: "...", learn: "secret_lie" },   // used when mood is low
 *     opts: [ { t: "player line", go: "nodeId" | "hub" | "exit" | "compose",
 *               mood: +1, once: true, small: true, free: true,
 *               need: { mood: 4 }, req: "task" } ] }
 */
export class DialogModel {
  constructor(job, worker, rng) {
    this.job = job;
    this.worker = worker;
    this.rng = rng;
    this.nodes = { ...GENERIC_NODES, ...job.dialog };
    this.mood = MOOD_START;
    this.learned = new Set();
    this.visited = new Set();
    this.kicked = false;
    this.started = false;
    this.current = null;
  }

  fmt(s) {
    return s
      .replaceAll('{name}', this.worker.name)
      .replaceAll('{title}', this.job.title)
      .replaceAll('{place}', this.job.place)
      .replaceAll('{prop}', this.job.propName);
  }

  open() {
    if (this.kicked) {
      this._enter('ignore');
    } else if (!this.started) {
      this.started = true;
      this._enter('start');
    } else {
      this._enter('hub', this.rng.pick(GENERIC_NODES.again.say));
    }
    return this.current;
  }

  _enter(id, sayOverride) {
    const node = this.nodes[id];
    if (!node) throw new Error(`Dialog node missing: ${this.job.id}/${id}`);
    let say = node.say;
    let learn = node.learn;
    let lied = false;
    if (node.lie && this.mood <= LIE_MOOD) {
      say = node.lie.say;
      learn = node.lie.learn;
      lied = true;
    }
    if (sayOverride) say = sayOverride;
    if (Array.isArray(say)) say = this.rng.pick(say);
    let learnedNow = null;
    if (learn && !this.learned.has(learn)) {
      this.learned.add(learn);
      learnedNow = learn;
    }
    this.current = { id, say: this.fmt(say), learnedNow, lied };
  }

  /** Options for the current node, already filtered and annotated for display. */
  options() {
    const id = this.current.id;
    const node = this.nodes[id];
    let raw = (node.opts || []).map((o, i) => ({ ...o, key: `${id}:${i}` }));
    if (id === 'hub') raw = raw.concat(GENERIC_HUB_OPTIONS.map((o, i) => ({ ...o, key: `g:${i}` })));
    if (node.back) raw.push({ t: 'Anyway...', go: 'hub', free: true, key: `${id}:back` });
    const out = [];
    for (const o of raw) {
      if (o.once && this.visited.has(o.key)) continue;
      if (o.req && !this.learned.has(o.req)) continue;
      const locked = o.need && o.need.mood && this.mood < o.need.mood;
      out.push({
        key: o.key,
        text: this.fmt(o.t),
        visited: this.visited.has(o.key),
        locked: !!locked,
        hint: locked ? `(${this.worker.name} doesn't trust you enough yet)` : null,
        go: o.go,
        _o: o,
      });
    }
    return out;
  }

  /**
   * Picks an option. Returns { cost, moodDelta, exit, compose, kicked }.
   */
  choose(key) {
    const opt = this.options().find((o) => o.key === key);
    if (!opt || opt.locked) return { cost: 0, moodDelta: 0 };
    const o = opt._o;
    this.visited.add(key);
    const cost = o.free ? 0 : o.small ? TIME.smallTalk : TIME.talk;
    const before = this.mood;
    this.mood = Math.max(0, Math.min(MOOD_MAX, this.mood + (o.mood || 0)));
    const moodDelta = this.mood - before;
    if (this.mood <= 0) {
      this.kicked = true;
      this._enter('kick');
      return { cost, moodDelta, kicked: true };
    }
    if (o.go === 'exit') return { cost, moodDelta, exit: true };
    if (o.go === 'compose') return { cost, moodDelta, compose: true };
    this._enter(o.go || 'hub');
    return { cost, moodDelta };
  }
}
