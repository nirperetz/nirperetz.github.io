import { h } from './dom.js';
import { SLOTS } from '../model/PromptModel.js';
import { TIME } from '../config.js';

/**
 * The prompt notebook: pick one line per slot, preview the prompt, deploy.
 * Options learned in conversation are marked ✎.
 */
export class ComposerView {
  constructor(root, { onSelect, onDeploy, onBack }) {
    this.onSelect = onSelect;
    this.open = null; // slot id currently expanded
    this.el = h(
      'section.composer',
      { hidden: true },
      h(
        'div.composer__panel',
        h('header.composer__head', (this.heading = h('h2')), (this.sub = h('p'))),
        (this.notes = h('div.composer__notes')),
        (this.slots = h('div.composer__slots')),
        h('div.composer__preview', h('div.composer__label', 'system_prompt.txt'), (this.preview = h('pre'))),
        h(
          'footer.composer__foot',
          h('button.btn', { onclick: onBack }, '← Back'),
          (this.deploy = h('button.btn.btn--primary', { onclick: onDeploy }, `Deploy test run (−${TIME.deploy} min)`)),
        ),
      ),
    );
    root.append(this.el);
  }

  show(m) {
    this.el.hidden = false;
    this.open = null;
    this.render(m);
    this.el.querySelector('.composer__panel').scrollTop = 0;
  }

  hide() {
    this.el.hidden = true;
  }

  render(m) {
    const { job, worker, dialog, prompt, required } = m;
    const learned = dialog.learned;
    this.heading.textContent = `Replace ${worker.name}, ${job.title}`;
    this.sub.textContent = `Pick one line per slot. At least ${required} of 5 must be right. Lines marked ✎ come from your conversation with ${worker.name}.`;

    const noteKeys = [...learned];
    this.notes.replaceChildren(
      h('span.composer__notes-title', `Notes (${noteKeys.length})`),
      ...(noteKeys.length
        ? noteKeys.map((k) => h('span.chip', '✎ ', (job.insights[k] || job.lies?.[k])?.note || k))
        : [h('span.chip.chip--empty', `Nothing yet. Talk to ${worker.name} to learn how the job really works.`)]),
    );

    this.slots.replaceChildren(
      ...SLOTS.map((s) => {
        const sel = prompt.selected(s.id, learned);
        const isOpen = this.open === s.id;
        const options = prompt.optionsFor(s.id, learned);
        return h(
          `div.slot${isOpen ? '.is-open' : ''}${sel ? '.is-set' : ''}`,
          h(
            'button.slot__head',
            { onclick: () => this.toggle(s.id, m), 'aria-expanded': String(isOpen) },
            h('span.slot__label', s.label),
            h('span.slot__value', sel ? (sel.learned ? '✎ ' : '') + sel.text : 'Choose…'),
            h('span.slot__chev', isOpen ? '▴' : '▾'),
          ),
          isOpen
            ? h(
                'ul.slot__opts',
                ...options.map((o) =>
                  h(
                    'li',
                    h(
                      `button.slot__opt${sel && sel.id === o.id ? '.is-sel' : ''}${o.learned ? '.is-learned' : ''}`,
                      {
                        onclick: () => {
                          this.onSelect(s.id, o.id);
                          const i = SLOTS.findIndex((x) => x.id === s.id);
                          const next = SLOTS.slice(i + 1).find((x) => !prompt.selected(x.id, learned));
                          this.open = next ? next.id : null;
                          this.render(m);
                        },
                      },
                      o.learned ? '✎ ' : '',
                      o.text,
                    ),
                  ),
                ),
              )
            : null,
        );
      }),
    );

    this.preview.textContent = SLOTS.map((s) => {
      const sel = prompt.selected(s.id, learned);
      return `# ${s.label}\n${sel ? sel.text : '...'}`;
    }).join('\n\n');
    this.deploy.disabled = !prompt.isComplete(learned);
  }

  toggle(slot, m) {
    this.open = this.open === slot ? null : slot;
    this.render(m);
  }
}
