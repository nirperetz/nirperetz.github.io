import { hash } from '../core/rng.js';
import { GENERIC_DECOYS } from '../data/generic.js';

export const SLOTS = [
  { id: 'role', label: 'Identity', lead: 'You are' },
  { id: 'task', label: 'Task', lead: 'Your job' },
  { id: 'secret', label: 'Trade secret', lead: 'Secret' },
  { id: 'tone', label: 'Voice', lead: 'Voice' },
  { id: 'rule', label: 'Golden rule', lead: 'Rule' },
];

/**
 * The prompt being assembled to replace the current worker. Options per slot
 * are: a few generic decoys, one job-specific decoy, plus whatever the player
 * learned in conversation (the real insight and any lies they were told).
 */
export class PromptModel {
  constructor(job, rng) {
    this.job = job;
    this.seed = rng.int(0, 1e9);
    this.selection = {};
    this.decoys = {};
    for (const s of SLOTS) {
      const generic = rng.shuffle(GENERIC_DECOYS[s.id]).slice(0, 2);
      this.decoys[s.id] = [...generic, job.decoys[s.id]].map((text, i) => ({
        id: `d${i}`,
        text,
        correct: false,
        learned: false,
      }));
    }
  }

  optionsFor(slot, learned) {
    const list = this.decoys[slot].slice();
    if (learned.has(slot)) {
      list.push({ id: 'real', text: this.job.insights[slot].text, correct: true, learned: true });
    }
    for (const [key, lie] of Object.entries(this.job.lies || {})) {
      if (lie.slot === slot && learned.has(key)) {
        list.push({ id: `lie:${key}`, text: lie.text, correct: false, learned: true, fail: lie.fail });
      }
    }
    return list.sort((a, b) => hash(this.seed + a.text) - hash(this.seed + b.text));
  }

  select(slot, id) {
    this.selection[slot] = id;
  }

  selected(slot, learned) {
    const id = this.selection[slot];
    return this.optionsFor(slot, learned).find((o) => o.id === id) || null;
  }

  isComplete(learned) {
    return SLOTS.every((s) => this.selected(s.id, learned));
  }

  /** Runs the "test deployment": which slots are right and what the AI outputs. */
  evaluate(learned, required) {
    const results = SLOTS.map((s) => {
      const opt = this.selected(s.id, learned);
      const ok = !!(opt && opt.correct);
      return { slot: s.id, label: s.label, ok, fail: ok ? null : (opt && opt.fail) || this.job.fails[s.id] };
    });
    const score = results.filter((r) => r.ok).length;
    const pass = score >= required;
    const firstFail = results.find((r) => !r.ok);
    return {
      results,
      score,
      required,
      pass,
      output: pass ? this.job.success : firstFail.fail,
    };
  }
}
