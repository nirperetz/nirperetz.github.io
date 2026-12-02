import { GameModel } from '../model/GameModel.js';
import { InputController } from './InputController.js';
import { Renderer } from '../view/Renderer.js';
import { HudView } from '../view/HudView.js';
import { DialogView } from '../view/DialogView.js';
import { ComposerView } from '../view/ComposerView.js';
import { OverlayView } from '../view/OverlayView.js';
import { TouchControlsView } from '../view/TouchControlsView.js';
import { Sfx } from '../view/Sfx.js';

const BEAT_SOUNDS = { beam: 'blip', poor: 'down', coins: 'coin', thud: 'thud' };

/**
 * Wires model <-> views. Views report user intent through callbacks; the
 * controller turns intent into model calls; the model emits events that the
 * controller routes back to views. Runs the frame loop.
 */
export class GameController {
  constructor(root) {
    const m = (this.model = new GameModel());
    this.input = new InputController();
    this.sfx = new Sfx();

    const stage = root.querySelector('.stage');
    const ui = root.querySelector('.ui');
    this.canvas = root.querySelector('canvas.world');
    this.renderer = new Renderer(this.canvas, m);
    this.hud = new HudView(root.querySelector('.top'), {
      onNotebook: () => m.openComposer(),
      onMute: () => this.hud.setMuted(this.sfx.toggle()),
    });
    this.hud.setMuted(this.sfx.muted);
    this.touch = new TouchControlsView(stage, this.input.touch);
    this.dialog = new DialogView(ui, {
      onChoose: (key) => this.choose(key),
      onClose: () => m.leaveDialog(),
    });
    this.composer = new ComposerView(ui, {
      onSelect: (slot, id) => {
        m.prompt.select(slot, id);
        this.sfx.play('blip');
      },
      onDeploy: () => m.deploy(),
      onBack: () => m.closeComposer(),
    });
    this.overlay = new OverlayView(ui, {
      onStart: () => {
        this.sfx.play('blip');
        m.newRun();
      },
      onIntroContinue: () => m.setPhase('explore'),
      onResultContinue: () => m.continueAfterResult(),
      onBackToTitle: () => m.setPhase('title'),
    });

    m.on('phase', (p) => this.onPhase(p));
    m.on('sfx', (s) => this.sfx.play(s));
    m.on('toast', (t) => this.overlay.toast(t));
    m.on('beat', (b) => BEAT_SOUNDS[b.name] && this.sfx.play(BEAT_SOUNDS[b.name]));

    this.input.onKey = (e) => this.onKey(e);
    this.canvas.addEventListener('pointerdown', (e) => this.onCanvasTap(e));

    // Attract mode: build a screen to show behind the title card.
    m.newRun();
    m.setPhase('title');

    this.last = performance.now();
    requestAnimationFrame((t) => this.frame(t));
  }

  choose(key) {
    const res = this.model.chooseDialog(key);
    if (this.model.phase === 'dialog') this.dialog.render(this.model.dialog, res.moodDelta);
  }

  onPhase(p) {
    const m = this.model;
    if (p !== 'dialog') this.dialog.hide();
    if (p !== 'compose') this.composer.hide();
    if (!['title', 'intro', 'result', 'gameover', 'ending'].includes(p)) this.overlay.hide();
    document.body.dataset.phase = p;
    switch (p) {
      case 'title':
        this.overlay.showTitle(m.best);
        break;
      case 'intro':
        this.overlay.showIntro(m);
        break;
      case 'dialog':
        this.dialog.show(m);
        break;
      case 'compose':
        this.composer.show(m);
        break;
      case 'result':
        this.overlay.showResult(m, m.lastResult);
        break;
      case 'rival':
        this.sfx.play('doom');
        break;
      case 'gameover':
        this.overlay.showGameOver(m);
        break;
      case 'ending':
        this.sfx.play('win');
        this.overlay.showEnding(m);
        break;
      default:
    }
  }

  onKey(e) {
    const m = this.model;
    if (e.key === 'Escape') {
      if (m.phase === 'dialog') m.leaveDialog();
      else if (m.phase === 'compose') m.closeComposer();
      return true;
    }
    if (m.phase === 'dialog') return this.dialog.key(e);
    return false;
  }

  onCanvasTap(e) {
    const m = this.model;
    if (m.phase !== 'explore') return;
    const p = this.renderer.toLogical(e.clientX, e.clientY);
    const w = m.worker;
    const onWorker = Math.abs(p.x - w.x) < 14 && p.y > w.y - 34 && p.y < w.y + 4;
    if (!onWorker) return;
    if (!m.talk()) this.overlay.toast(`Walk up to ${w.name} to talk.`);
  }

  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const m = this.model;
    const input = this.input.snapshot();
    if (m.phase === 'explore') {
      if (input.talkPressed) m.talk();
      if (input.notebookPressed && !m.exitOpen) m.openComposer();
    }
    m.update(dt, input);
    this.renderer.draw(dt);
    this.hud.update(m);
    this.touch.update(m);
    requestAnimationFrame((t) => this.frame(t));
  }
}
