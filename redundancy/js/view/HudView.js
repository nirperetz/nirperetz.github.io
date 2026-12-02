import { h } from './dom.js';
import { fmtClock, TIME } from '../config.js';

/** Top bar: day, clock, rival progress, money, notebook + sound buttons. */
export class HudView {
  constructor(root, { onNotebook, onMute }) {
    this.el = h(
      'div.hud',
      h('div.hud__job', (this.day = h('span.hud__day')), (this.jobName = h('span.hud__jobname'))),
      h(
        'div.hud__time',
        (this.clock = h('span.hud__clock')),
        h('div.hud__bar', (this.fill = h('div.hud__fill')), (this.rival = h('span.hud__rival', '🏃'))),
        (this.eta = h('span.hud__eta')),
      ),
      h(
        'div.hud__right',
        (this.money = h('span.hud__money')),
        (this.notebook = h('button.hud__btn', { onclick: onNotebook, title: 'Prompt notebook (N)', 'aria-label': 'Prompt notebook' }, '📓')),
        (this.mute = h('button.hud__btn', { onclick: onMute, title: 'Sound', 'aria-label': 'Toggle sound' }, '🔊')),
      ),
    );
    root.append(this.el);
    this.last = '';
  }

  setMuted(m) {
    this.mute.textContent = m ? '🔇' : '🔊';
  }

  update(m) {
    if (!m.job) {
      this.el.hidden = true;
      return;
    }
    const key = [m.level, Math.floor(m.clock), m.money, m.exitOpen, m.phase, m.dialog.learned.size].join('|');
    if (key === this.last) return;
    this.last = key;
    this.el.hidden = m.phase === 'title';
    this.day.textContent = `Day ${m.level + 1}/${m.jobs.length}`;
    this.jobName.textContent = m.exitOpen ? `✓ ${m.job.title}` : m.job.title;
    this.clock.textContent = fmtClock(m.clock);
    const k = Math.max(0, Math.min(1, (m.clock - TIME.dayStart) / (m.deadline - TIME.dayStart)));
    this.fill.style.width = `${k * 100}%`;
    this.rival.style.left = `${k * 100}%`;
    this.el.classList.toggle('is-urgent', k > 0.75 && !m.exitOpen);
    this.el.classList.toggle('is-safe', m.exitOpen);
    this.eta.textContent = m.exitOpen ? 'safe' : `rival ${fmtClock(m.deadline)}`;
    this.money.textContent = `$${m.money.toLocaleString()}`;
    this.notebook.dataset.count = m.dialog.learned.size || '';
    this.notebook.disabled = !(m.phase === 'explore' && !m.exitOpen);
  }
}
