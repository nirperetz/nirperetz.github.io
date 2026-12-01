import type { Context } from "../controller/context";
import { type Deferred, deferred } from "../core/async";
import { canLearnSkill, isRevealed, skillRank, skillTreeOf } from "../model/rules/heroes";

const ROMAN = ["I", "II", "III", "IV", "V"];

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
      nodes: Object.values(tree.nodes).map((n) => {
        const rank = skillRank(hero, n.id);
        const secret = !isRevealed(hero, n);
        return {
          id: n.id,
          name: secret
            ? "? ? ?"
            : `${n.name}${n.ranks > 1 && rank > 0 ? ` ${ROMAN[rank - 1] ?? rank}` : ""}`,
          branch: n.branch,
          x: n.x,
          y: n.y,
          icon: secret ? "assets/icons/skills/secret.png" : n.icon,
          effect: secret ? n.hint : skillEffectText(content, n),
          description: secret ? n.hint : n.description,
          requires: n.requires,
          state:
            rank >= n.ranks
              ? ("learned" as const)
              : canLearnSkill(hero, n)
                ? ("available" as const)
                : rank > 0
                  ? ("learned" as const)
                  : ("locked" as const),
          rank,
          ranks: n.ranks,
          secret,
          faction: n.branch === tree.factionBranch,
          needs: secret
            ? ""
            : n.requires.map((r) => tree.nodes[r]?.name ?? r).join(n.requireAny ? " or " : " and "),
        };
      }),
    });
  }
}
