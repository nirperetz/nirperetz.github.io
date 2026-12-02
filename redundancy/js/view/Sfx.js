/** Tiny synthesized sound effects (WebAudio), so no audio files are needed. */
const SOUNDS = {
  jump: [[440, 660, 0.08, 'square', 0.05]],
  blip: [[660, 660, 0.05, 'square', 0.04]],
  learn: [[523, 523, 0.07, 'triangle', 0.08], [784, 784, 0.12, 'triangle', 0.08, 0.07]],
  up: [[600, 900, 0.1, 'sine', 0.08]],
  down: [[300, 150, 0.18, 'sawtooth', 0.05]],
  win: [[523, 523, 0.1, 'square', 0.05], [659, 659, 0.1, 'square', 0.05, 0.1], [784, 784, 0.2, 'square', 0.05, 0.2]],
  fail: [[220, 110, 0.3, 'sawtooth', 0.06]],
  coin: [[988, 1319, 0.08, 'square', 0.04]],
  thud: [[120, 40, 0.25, 'sine', 0.2]],
  doom: [[196, 98, 0.6, 'sawtooth', 0.07], [147, 73, 0.8, 'sawtooth', 0.06, 0.3]],
};

export class Sfx {
  constructor() {
    this.muted = false;
    try {
      this.muted = localStorage.getItem('redundancy.muted') === '1';
    } catch {
      /* ignore */
    }
  }

  _ctx() {
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ac = new AC();
    }
    if (this.ac.state === 'suspended') this.ac.resume();
    return this.ac;
  }

  toggle() {
    this.muted = !this.muted;
    try {
      localStorage.setItem('redundancy.muted', this.muted ? '1' : '0');
    } catch {
      /* ignore */
    }
    return this.muted;
  }

  play(name) {
    if (this.muted || !SOUNDS[name]) return;
    const ac = this._ctx();
    if (!ac) return;
    const now = ac.currentTime;
    for (const [f0, f1, dur, type, vol, delay = 0] of SOUNDS[name]) {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, now + delay);
      o.frequency.exponentialRampToValueAtTime(f1, now + delay + dur);
      g.gain.setValueAtTime(vol, now + delay);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      o.connect(g).connect(ac.destination);
      o.start(now + delay);
      o.stop(now + delay + dur + 0.02);
    }
  }
}
