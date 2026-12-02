import { h, typewriter } from './dom.js';
import { renderPortrait } from './Portrait.js';
import { fmtClock } from '../config.js';
import { PLAYER_LOOK } from '../model/characters.js';

/** Full-screen cards: title, day intro, test-run result, game over, ending, toasts. */
export class OverlayView {
  constructor(root, callbacks) {
    this.cb = callbacks;
    this.el = h('section.overlay', { hidden: true });
    this.toastEl = h('div.toast', { hidden: true, role: 'status' });
    root.append(this.el, this.toastEl);
  }

  hide() {
    this.el.hidden = true;
    this.el.replaceChildren();
    this.tw?.skip();
  }

  _card(cls, ...children) {
    this.el.hidden = false;
    const card = h(`div.card.${cls}`, ...children);
    this.el.replaceChildren(card);
    card.querySelector('.btn--primary')?.focus({ preventScroll: true });
    return card;
  }

  toast(text) {
    this.toastEl.textContent = text;
    this.toastEl.hidden = false;
    this.toastEl.classList.remove('is-in');
    void this.toastEl.offsetWidth;
    this.toastEl.classList.add('is-in');
    clearTimeout(this._tt);
    this._tt = setTimeout(() => (this.toastEl.hidden = true), 2600);
  }

  showTitle(best) {
    this._card(
      'card--title',
      h('p.kicker', 'a platformer about the future of work'),
      h('h1.logo', 'GAME OF', h('br'), 'REDUNDANCY'),
      h('p.tag', "Everyone's job is one good prompt away."),
      h('button.btn.btn--primary.btn--big', { onclick: this.cb.onStart }, 'Start your career'),
      h('button.btn', { onclick: () => this.showHelp() }, 'How to play'),
      best ? h('p.best', `Best: ${best.jobs} job${best.jobs === 1 ? '' : 's'} · $${best.money.toLocaleString()}${best.won ? ' · 🏆 finished' : ''}`) : null,
    );
  }

  showHelp() {
    this._card(
      'card--help',
      h('h2', 'How to play'),
      h(
        'ol.help',
        h('li', h('b', 'Walk'), ' to the worker on each screen. ← → / A D to move, ↑ / W / Space to jump. On a phone, use the buttons.'),
        h('li', h('b', 'Talk'), ' (E / 💬). Ask about their job. Some answers become notes ✎ for your prompt.'),
        h('li', h('b', 'Mind their mood'), ' ♥. Compliments earn trust and unlock trade secrets. Annoy them and they start lying… or throw you out.'),
        h('li', h('b', 'Write the prompt'), ' in your notebook 📓: one line per slot. Deploy a test run. Get enough slots right and their job is yours.'),
        h('li', h('b', 'Be quick.'), ' Every question costs time. When the clock hits the rival\'s ETA, someone else automates the job first, and you are redundant.'),
      ),
      h('button.btn.btn--primary', { onclick: () => this.cb.onBackToTitle() }, 'Got it'),
    );
  }

  showIntro(m) {
    const portrait = h('canvas.portrait.portrait--big');
    renderPortrait(portrait, m.worker.look);
    const rival = h('canvas.portrait.portrait--big');
    renderPortrait(rival, m.rival.look, { bg: '#3a1f2a' });
    this._card(
      'card--intro',
      h('p.kicker', `Day ${m.level + 1} of ${m.jobs.length}${m.isFinal ? ' · final interview' : ''}`),
      h('h2', m.job.place),
      h('p.lead', m.job.intro),
      h(
        'div.versus',
        h('div.versus__side', portrait, h('strong', m.worker.name), h('small', m.job.title), h('small.salary', `$${m.job.salary.toLocaleString()}/mo`)),
        h('div.versus__vs', 'vs'),
        h('div.versus__side', rival, h('strong', m.rival.name), h('small', m.rival.title), h('small.eta', `arrives ${fmtClock(m.deadline)}`)),
      ),
      h('p.need', `Prompt needs ${m.required}/5 correct.`),
      h('button.btn.btn--primary.btn--big', { onclick: this.cb.onIntroContinue }, 'Clock in'),
    );
  }

  showResult(m, r) {
    const out = h('p.terminal__out');
    const checks = h(
      'ul.checks',
      ...r.results.map((x) => h(`li${x.ok ? '.ok' : '.bad'}`, x.ok ? '✓ ' : '✗ ', x.label)),
    );
    checks.hidden = true;
    const btn = h(
      'button.btn.btn--primary',
      { onclick: this.cb.onResultContinue, hidden: true },
      r.pass ? `Take the job →` : m.clock >= m.deadline ? 'Uh oh…' : '← Fix the prompt',
    );
    const verdict = h(`p.verdict${r.pass ? '.ok' : '.bad'}`, { hidden: true }, r.pass ? `PASSED ${r.score}/5` : `FAILED ${r.score}/5 (need ${r.required})`);
    const card = this._card(
      'card--result',
      h('div.terminal', h('div.terminal__bar', h('i'), h('i'), h('i'), h('span', 'deploy.log')), out),
      checks,
      verdict,
      btn,
    );
    const reveal = () => {
      checks.hidden = false;
      verdict.hidden = false;
      btn.hidden = false;
      btn.focus({ preventScroll: true });
    };
    this.tw = typewriter(out, r.output, 90, reveal);
    card.addEventListener('click', (e) => {
      if (e.target !== btn && !this.tw.done) this.tw.skip();
    });
  }

  _graveyard(m) {
    return h(
      'ul.graves',
      ...m.graveyard.map((g) => h('li', h('span.rip', '✝'), h('span', `${g.name}, ${g.title}`), h('small', g.by === 'you' ? 'replaced by you' : `replaced by ${g.by}`))),
    );
  }

  showGameOver(m) {
    const me = h('canvas.portrait.portrait--big');
    renderPortrait(me, { ...PLAYER_LOOK, laptop: false }, { state: 'poor', bg: '#2a2230' });
    this._card(
      'card--over',
      h('p.kicker', `Day ${m.level + 1}, ${fmtClock(m.deadline)}`),
      h('h2.big', 'REDUNDANT'),
      me,
      h('p.lead', `${m.rival.name} the ${m.rival.title} automated the ${m.job.title} before you could. Nobody needs you anymore.`),
      h('p.stats', `Jobs held: ${m.jobsTaken} · Earned: $${m.money.toLocaleString()}`),
      this._graveyard(m),
      h('button.btn.btn--primary.btn--big', { onclick: this.cb.onStart }, 'Try a new career'),
      h('button.btn', { onclick: this.cb.onBackToTitle }, 'Title'),
    );
  }

  showEnding(m) {
    this._card(
      'card--ending',
      h('p.kicker', 'The end of work'),
      h('h2.big', 'FULLY AUTOMATED'),
      h('p.lead', 'You replaced everyone. Then you replaced yourself. The AI now writes prompts to replace AIs. Nobody has a job, so nobody buys coffee, cards, wine or forecasts.'),
      h('p.lead', 'Your salary is $' + m.money.toLocaleString() + ' a month. There is nothing left to spend it on. Congratulations?'),
      this._graveyard(m),
      h('button.btn.btn--primary.btn--big', { onclick: this.cb.onStart }, 'Disrupt again'),
      h('button.btn', { onclick: this.cb.onBackToTitle }, 'Title'),
    );
  }
}
