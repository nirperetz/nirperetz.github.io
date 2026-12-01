import { cx, h, mount } from "../../core/dom";
import { Signal } from "../../core/signal";
import { button, icon } from "../ui/components";

export interface BattleSideCard {
  name: string;
  subtitle: string;
  portrait: string | null;
  crest: string | null;
  color: string;
  stats: string | null;
  mana: { value: number; max: number } | null;
}

export interface QueueEntry {
  icon: string | null;
  name: string;
  count: number;
  owner: number | null;
  current: boolean;
}

export interface SpellChoice {
  id: string;
  name: string;
  icon: string | null;
  cost: number;
  effect: string;
  enabled: boolean;
}

export interface BattleChromeProps {
  sides: [BattleSideCard, BattleSideCard];
  round: number;
  queue: QueueEntry[];
  message: string;
  /** The player here commands the current stack. */
  commanding: boolean;
  canWait: boolean;
  canCast: boolean;
  canRetreat: boolean;
  auto: boolean;
  spells: SpellChoice[] | null;
  pendingSpell: string | null;
}

/** Everything around the battlefield canvas: banners, initiative, orders, chronicle line. */
export class BattleScreenView {
  readonly wait = new Signal<void>();
  readonly defend = new Signal<void>();
  readonly auto = new Signal<void>();
  readonly retreat = new Signal<void>();
  readonly spellbook = new Signal<void>();
  readonly spellPicked = new Signal<string | null>();

  readonly canvas = h("canvas", { class: "battle__canvas", "aria-label": "Battlefield" });
  readonly #top = h("header", { class: "battle__top" });
  readonly #bottom = h("footer", { class: "battle__bottom" });
  readonly #spellbook = h("div", { class: "spellbook" });
  readonly el = h(
    "div",
    { class: "screen battle", role: "region", "aria-label": "Battle" },
    this.#top,
    h("div", { class: "battle__field" }, this.canvas, this.#spellbook),
    this.#bottom,
  );

  render(p: BattleChromeProps): void {
    mount(
      this.#top,
      sideCard(p.sides[0], "left"),
      h(
        "div",
        { class: "battle__round" },
        h("span", { class: "eyebrow" }, "Round"),
        h("span", { class: "battle__round-number" }, String(p.round)),
      ),
      sideCard(p.sides[1], "right"),
    );
    mount(
      this.#bottom,
      h(
        "div",
        { class: "initiative", "aria-label": "Turn order" },
        p.queue.map((q) =>
          h(
            "div",
            {
              class: cx(
                "initiative__unit",
                `initiative__unit--${q.owner ?? "neutral"}`,
                q.current && "is-current",
              ),
              title: `${q.count} ${q.name}`,
            },
            icon(q.icon, q.name, "initiative__art"),
            h("span", { class: "initiative__count" }, String(q.count)),
          ),
        ),
      ),
      h("div", { class: cx("battle__log", p.commanding && "is-yours") }, p.message),
      h(
        "div",
        { class: "battle__actions" },
        button("Wait", {
          tone: "ghost",
          shortcut: "W",
          disabled: !p.commanding || !p.canWait,
          onClick: () => this.wait.dispatch(),
        }),
        button("Defend", {
          tone: "ghost",
          shortcut: "D",
          disabled: !p.commanding,
          onClick: () => this.defend.dispatch(),
        }),
        button(p.pendingSpell ? "Cancel spell" : "Spellbook", {
          tone: "accent",
          shortcut: "S",
          disabled: !p.commanding || !p.canCast,
          onClick: () =>
            p.pendingSpell ? this.spellPicked.dispatch(null) : this.spellbook.dispatch(),
        }),
        button(p.auto ? "Auto: on" : "Auto", {
          tone: p.auto ? "accent" : "ghost",
          shortcut: "A",
          onClick: () => this.auto.dispatch(),
        }),
        button("Retreat", {
          tone: "danger",
          disabled: !p.commanding || !p.canRetreat,
          onClick: () => this.retreat.dispatch(),
        }),
      ),
    );
    this.#spellbook.classList.toggle("is-open", !!p.spells);
    if (p.spells)
      mount(
        this.#spellbook,
        h(
          "header",
          { class: "spellbook__head" },
          h("h3", null, "Spellbook"),
          button("Close", {
            tone: "ghost",
            size: "sm",
            onClick: () => this.spellPicked.dispatch(null),
          }),
        ),
        p.spells.length === 0 ? h("p", { class: "muted" }, "Your hero knows no spells.") : null,
        p.spells.map((s) =>
          h(
            "button",
            {
              type: "button",
              class: "spell",
              disabled: !s.enabled,
              onClick: () => this.spellPicked.dispatch(s.id),
            },
            icon(s.icon, "", "spell__icon"),
            h("span", { class: "spell__name" }, s.name),
            h("span", { class: "spell__effect" }, s.effect),
            h("span", { class: "spell__cost" }, `${s.cost} mana`),
          ),
        ),
      );
  }
}

function sideCard(s: BattleSideCard, align: "left" | "right"): HTMLElement {
  return h(
    "div",
    { class: cx("battle-side", `battle-side--${align}`), style: { "--player": s.color } },
    h(
      "div",
      { class: "battle-side__portrait" },
      icon(s.portrait, s.name, "battle-side__image"),
      s.crest ? h("img", { class: "battle-side__crest", src: s.crest, alt: "" }) : null,
    ),
    h(
      "div",
      { class: "battle-side__text" },
      h("div", { class: "battle-side__name" }, s.name),
      h("div", { class: "battle-side__sub" }, s.subtitle),
      s.stats ? h("div", { class: "battle-side__stats" }, s.stats) : null,
      s.mana
        ? h(
            "div",
            { class: "battle-side__mana" },
            h(
              "div",
              { class: "meter__track" },
              h("div", {
                class: "meter__fill",
                style: { width: `${(s.mana.value / Math.max(1, s.mana.max)) * 100}%` },
              }),
            ),
            h("span", null, `${s.mana.value} mana`),
          )
        : null,
    ),
  );
}
