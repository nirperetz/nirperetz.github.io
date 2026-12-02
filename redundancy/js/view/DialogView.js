import { h, typewriter } from './dom.js';
import { renderPortrait } from './Portrait.js';
import { MOOD_MAX } from '../model/DialogModel.js';

/**
 * Monkey-Island-style conversation panel. Shows the worker's line, then the
 * player's numbered choices. Emits intents through callbacks only.
 */
export class DialogView {
  constructor(root, { onChoose, onClose }) {
    this.onChoose = onChoose;
    this.el = h(
      'section.dialog',
      { hidden: true, 'aria-live': 'polite' },
      h(
        'header.dialog__head',
        (this.portrait = h('canvas.portrait')),
        h('div.dialog__who', (this.name = h('strong')), (this.title = h('small')), (this.mood = h('div.mood', { 'aria-label': 'Mood' }))),
        h('button.dialog__close', { onclick: onClose, 'aria-label': 'Leave conversation' }, '✕'),
      ),
      (this.say = h('p.dialog__say', { onclick: () => this.tw?.skip() })),
      (this.note = h('div.dialog__note', { hidden: true })),
      (this.opts = h('ol.dialog__opts')),
    );
    root.append(this.el);
  }

  show(m) {
    this.el.hidden = false;
    const d = m.dialog;
    renderPortrait(this.portrait, m.worker.look, { hatTaken: m.worker.hatTaken });
    this.name.textContent = m.worker.name;
    this.title.textContent = `${m.job.title} · ${m.job.place}`;
    this.render(d);
  }

  hide() {
    this.el.hidden = true;
    this.tw?.skip();
  }

  get visible() {
    return !this.el.hidden;
  }

  renderMood(mood, delta) {
    this.mood.replaceChildren(
      ...Array.from({ length: MOOD_MAX }, (_, i) => h(`span${i < mood ? '.on' : ''}`, i < mood ? '♥' : '♡')),
    );
    this.mood.title = mood >= 4 ? 'Trusts you' : mood <= 1 ? 'Annoyed — may lie to you' : 'Neutral';
    this.mood.classList.toggle('is-low', mood <= 1);
    if (delta) {
      const pop = h(`span.mood__pop${delta > 0 ? '.up' : '.down'}`, delta > 0 ? `+${delta}` : `${delta}`);
      this.mood.append(pop);
      setTimeout(() => pop.remove(), 900);
    }
  }

  render(d, delta = 0) {
    this.renderMood(d.mood, delta);
    const cur = d.current;
    this.opts.replaceChildren();
    this.note.hidden = true;
    this.tw?.skip();
    this.tw = typewriter(this.say, cur.say, 80, () => this.renderOptions(d));
  }

  renderOptions(d) {
    const cur = d.current;
    if (cur.learnedNow) {
      const job = d.job;
      const info = job.insights[cur.learnedNow] || job.lies?.[cur.learnedNow];
      this.note.textContent = `✎ Noted: ${info?.note || cur.learnedNow}`;
      this.note.hidden = false;
    }
    const options = d.options();
    this.opts.replaceChildren(
      ...options.map((o, i) =>
        h(
          'li',
          h(
            `button.opt${o.visited ? '.is-visited' : ''}${o.locked ? '.is-locked' : ''}${o.go === 'compose' ? '.is-meta' : ''}`,
            { onclick: () => !o.locked && this.onChoose(o.key), 'data-key': o.key, disabled: o.locked },
            h('span.opt__n', `${i + 1}.`),
            h('span.opt__t', o.text, o.hint ? h('em', ` ${o.hint}`) : null),
          ),
        ),
      ),
    );
    this.opts.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
  }

  /** Keyboard shortcut: number keys pick options, space skips text. */
  key(e) {
    if (this.el.hidden) return false;
    if (e.key === ' ' || e.key === 'Enter') {
      if (!this.tw?.done) {
        this.tw.skip();
        return true;
      }
      return false;
    }
    const n = parseInt(e.key, 10);
    if (n >= 1 && n <= 9) {
      const btn = this.opts.querySelectorAll('button')[n - 1];
      if (btn && !btn.disabled) btn.click();
      return true;
    }
    return false;
  }
}
