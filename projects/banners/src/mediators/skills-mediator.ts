import type { Context } from "../controller/context";
import { type Deferred, deferred } from "../core/async";
import { canLearnSkill, skillTreeOf } from "../model/rules/heroes";
import type { Hero } from "../model/state";
import { skillEffectText } from "../view/format";
import type { SkillTreeView } from "../view/screens/skill-tree-view";
import { frameScheduler } from "./present";

/** Shows a hero's skill tree until the player closes it. */
export class SkillsMediator {
  readonly #ctx: Context;
  readonly #view: SkillTreeView;
  readonly #host: HTMLElement;
  #hero: Hero | null = null;
  #closed: Deferred<void> | null = null;

  constructor(ctx: Context, view: SkillTreeView, host: HTMLElement) {
    this.#ctx = ctx;
    this.#view = view;
    this.#host = host;
    const render = frameScheduler(() => this.#render());
    ctx.game.changed.add(() => {
      if (this.#hero) render();
    });
    view.learn.add((skill) => {
      if (this.#hero) void ctx.bus.dispatch("hero/learn", { hero: this.#hero, skill });
    });
    view.close.add(() => this.close());
    document.addEventListener("keydown", (e) => {
      if (this.#hero && e.key === "Escape" && !document.querySelector(".scrim")) {
        e.stopImmediatePropagation();
        this.close();
      }
    });
  }

  open(hero: Hero): Promise<void> {
    this.#hero = hero;
    this.#closed = deferred();
    this.#render();
    this.#host.appendChild(this.#view.el);
    return this.#closed.promise;
  }

  close(): void {
    this.#hero = null;
    this.#view.el.remove();
    this.#closed?.resolve();
    this.#closed = null;
  }

  #render(): void {
    const hero = this.#hero;
    const state = this.#ctx.game.maybeState;
    if (!hero || !state) return;
    const { content, session } = this.#ctx;
    const tree = skillTreeOf(content, hero);
    this.#view.render({
      hero: hero.name,
      tree: tree.name,
      points: hero.skillPoints,
      interactive: session.isLocal(state, hero.owner),
      nodes: Object.values(tree.nodes).map((n) => ({
        id: n.id,
        name: n.name,
        branch: n.branch,
        x: n.x,
        y: n.y,
        icon: n.icon,
        effect: skillEffectText(content, n),
        description: n.description,
        requires: n.requires,
        state: hero.skills.includes(n.id)
          ? "learned"
          : canLearnSkill(hero, n)
            ? "available"
            : "locked",
      })),
    });
  }
}
