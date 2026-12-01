import { cx, h, mount } from "../../core/dom";
import { Signal } from "../../core/signal";
import { button, formatNumber, icon, meter, tag } from "../ui/components";

export interface HeroStatView {
  label: string;
  value: number;
  /** Where the value comes from, e.g. "2 base · +1 artifacts". */
  breakdown: string;
  /** What it does. */
  hint: string;
}

export interface HeroStackView {
  slot: number;
  icon: string | null;
  name: string;
  count: number;
  stats: string;
  traits: { label: string; text: string }[];
  health: number;
  /** The hero's specialty boosts this stack, e.g. "+2 attack, +2 defense (Lance captain)". */
  boost: string | null;
}

export interface HeroScreenProps {
  name: string;
  title: string;
  faction: string;
  bio: string;
  specialty: { name: string; description: string } | null;
  level: number;
  portrait: string | null;
  crest: string;
  color: string;
  location: string;
  /** The hero belongs to the player at this screen: skills and stacks can be changed. */
  interactive: boolean;
  skillPoints: number;
  xp: { value: number; max: number; total: number; next: number };
  stats: HeroStatView[];
  movement: { value: number; max: number };
  mana: { value: number; max: number; regen: number };
  /** Lines such as "Sight radius: 6 tiles". */
  facts: { label: string; value: string }[];
  /** Battle bonuses from skills and artifacts, e.g. "+15% melee damage". */
  bonuses: string[];
  army: (HeroStackView | null)[];
  armyTotals: { creatures: number; health: number; stacks: number };
  spells: { icon: string | null; name: string; cost: number; effect: string; castable: boolean }[];
  artifacts: { icon: string | null; name: string; detail: string }[];
  skills: { icon: string | null; name: string; effect: string; branch: string }[];
}

/** Everything about one hero on one screen: who they are, what they know and who rides with them. */
export class HeroScreenView {
  readonly close = new Signal<void>();
  readonly openSkills = new Signal<void>();
  readonly slotClicked = new Signal<number>();
  readonly el = h("div", {
    class: "screen hero-screen",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Hero",
  });

  render(p: HeroScreenProps): void {
    const scroller = this.el.querySelector(".hero-sheet");
    const scroll = scroller?.scrollTop ?? 0;
    mount(
      this.el,
      h(
        "article",
        { class: "hero-sheet", style: { "--player": p.color } },
        this.#header(p),
        h(
          "div",
          { class: "hero-sheet__grid" },
          h(
            "div",
            { class: "hero-sheet__col" },
            this.#attributes(p),
            this.#condition(p),
            this.#skills(p),
          ),
          h(
            "div",
            { class: "hero-sheet__col" },
            this.#army(p),
            this.#spells(p),
            this.#artifacts(p),
          ),
        ),
      ),
    );
    const next = this.el.querySelector(".hero-sheet");
    if (next) next.scrollTop = scroll;
  }

  #header(p: HeroScreenProps): HTMLElement {
    return h(
      "header",
      { class: "hero-sheet__head" },
      h(
        "div",
        { class: "hero-sheet__portrait" },
        icon(p.portrait, p.name, "hero-sheet__face"),
        h("img", { class: "hero-sheet__crest", src: p.crest, alt: "" }),
        h("span", { class: "hero-sheet__level", title: `Level ${p.level}` }, String(p.level)),
      ),
      h(
        "div",
        { class: "hero-sheet__intro" },
        h("p", { class: "eyebrow hero-sheet__faction" }, p.faction),
        h("h2", { class: "hero-sheet__name" }, p.name),
        h("p", { class: "hero-sheet__title" }, `Level ${p.level} ${p.title}`),
        h("p", { class: "hero-sheet__bio" }, p.bio),
        p.specialty
          ? h(
              "p",
              { class: "specialty" },
              h("span", { class: "specialty__badge", "aria-hidden": "true" }, "★"),
              h(
                "span",
                null,
                h("strong", { class: "specialty__name" }, p.specialty.name),
                h("span", { class: "specialty__text" }, p.specialty.description),
              ),
            )
          : null,
        h("p", { class: "hero-sheet__where muted" }, p.location),
        meter(
          `Experience · level ${p.level + 1} at ${formatNumber(p.xp.next)}`,
          p.xp.value,
          p.xp.max,
          "xp",
          `${formatNumber(p.xp.total)} xp`,
        ),
      ),
      button("Close", {
        tone: "ghost",
        size: "sm",
        shortcut: "Esc",
        class: "hero-sheet__close",
        onClick: () => this.close.dispatch(),
      }),
    );
  }

  #section(title: string, aside: Node | null, ...body: Node[]): HTMLElement {
    return h(
      "section",
      { class: "hero-sheet__section" },
      h("div", { class: "hero-sheet__section-head" }, h("h3", null, title), aside),
      ...body,
    );
  }

  #attributes(p: HeroScreenProps): HTMLElement {
    return this.#section(
      "Attributes",
      null,
      h(
        "div",
        { class: "attributes" },
        p.stats.map((s) =>
          h(
            "div",
            { class: "attribute", title: s.hint },
            h("span", { class: "attribute__value" }, String(s.value)),
            h("span", { class: "attribute__label" }, s.label),
            h("span", { class: "attribute__hint" }, s.hint),
            h("span", { class: "attribute__breakdown" }, s.breakdown),
          ),
        ),
      ),
    );
  }

  #condition(p: HeroScreenProps): HTMLElement {
    return this.#section(
      "Today",
      null,
      h(
        "div",
        { class: "meters" },
        meter("Movement", p.movement.value, p.movement.max, "move"),
        meter(
          "Spell points",
          p.mana.value,
          p.mana.max,
          "mana",
          `${formatNumber(p.mana.value)} / ${formatNumber(p.mana.max)} · +${p.mana.regen} a day`,
        ),
      ),
      h(
        "dl",
        { class: "facts" },
        p.facts.flatMap((f) => [h("dt", null, f.label), h("dd", null, f.value)]),
      ),
      p.bonuses.length
        ? h(
            "div",
            { class: "bonuses" },
            h("p", { class: "eyebrow" }, "In battle"),
            h(
              "ul",
              { class: "bonuses__list" },
              p.bonuses.map((b) => h("li", null, b)),
            ),
          )
        : h("p", { class: "muted hero-sheet__empty" }, "No battle bonuses yet."),
    );
  }

  #skills(p: HeroScreenProps): HTMLElement {
    const action = p.interactive
      ? button(p.skillPoints > 0 ? `Skill tree · ${p.skillPoints} to spend` : "Skill tree", {
          tone: p.skillPoints > 0 ? "accent" : "secondary",
          size: "sm",
          class: cx(p.skillPoints > 0 && "is-glowing"),
          onClick: () => this.openSkills.dispatch(),
        })
      : null;
    return this.#section(
      "Skills",
      action,
      p.skills.length
        ? h(
            "ul",
            { class: "kit-list" },
            p.skills.map((s) =>
              h(
                "li",
                { class: "kit-row" },
                icon(s.icon, s.name, "kit-row__icon"),
                h(
                  "div",
                  { class: "kit-row__text" },
                  h("span", { class: "kit-row__name" }, s.name),
                  h("span", { class: "kit-row__detail" }, s.effect),
                ),
                tag(s.branch, "muted"),
              ),
            ),
          )
        : h(
            "p",
            { class: "muted hero-sheet__empty" },
            p.skillPoints > 0
              ? "No skills learned yet. Spend your points in the skill tree."
              : "No skills learned yet. Heroes earn a skill point each level.",
          ),
    );
  }

  #army(p: HeroScreenProps): HTMLElement {
    const t = p.armyTotals;
    return this.#section(
      "Army",
      h(
        "span",
        { class: "hero-sheet__aside" },
        `${t.stacks} of ${p.army.length} slots · ${formatNumber(t.creatures)} creatures · ${formatNumber(t.health)} health`,
      ),
      h(
        "ul",
        { class: "troops" },
        p.army.map((s, i) =>
          s
            ? h(
                "li",
                null,
                h(
                  p.interactive ? "button" : "div",
                  {
                    class: "troop",
                    type: p.interactive ? "button" : undefined,
                    title: p.interactive ? "Inspect or dismiss" : undefined,
                    onClick: p.interactive ? () => this.slotClicked.dispatch(s.slot) : undefined,
                  },
                  h(
                    "span",
                    { class: "troop__art" },
                    icon(s.icon, s.name, "troop__icon"),
                    h("span", { class: "troop__count" }, formatNumber(s.count)),
                  ),
                  h(
                    "span",
                    { class: "troop__text" },
                    h(
                      "span",
                      { class: "troop__name" },
                      s.name,
                      s.traits.map((t) => {
                        const el = tag(t.label, "accent");
                        el.title = t.text;
                        return el;
                      }),
                    ),
                    h("span", { class: "troop__stats" }, s.stats),
                    s.traits.length
                      ? h(
                          "span",
                          { class: "troop__abilities" },
                          s.traits.map((t) => t.text).join(" "),
                        )
                      : null,
                    s.boost ? h("span", { class: "troop__boost" }, `★ ${s.boost}`) : null,
                  ),
                  h(
                    "span",
                    { class: "troop__health" },
                    h("strong", null, formatNumber(s.health)),
                    h("span", { class: "muted" }, "health"),
                  ),
                ),
              )
            : h("li", { class: "troop troop--empty" }, h("span", null, `Slot ${i + 1} · empty`)),
        ),
      ),
    );
  }

  #spells(p: HeroScreenProps): HTMLElement {
    return this.#section(
      "Spellbook",
      null,
      p.spells.length
        ? h(
            "ul",
            { class: "kit-list" },
            p.spells.map((s) =>
              h(
                "li",
                { class: cx("kit-row", !s.castable && "is-dim") },
                icon(s.icon, s.name, "kit-row__icon"),
                h(
                  "div",
                  { class: "kit-row__text" },
                  h("span", { class: "kit-row__name" }, s.name),
                  h("span", { class: "kit-row__detail" }, s.effect),
                ),
                h("span", { class: "kit-row__cost" }, `${s.cost} mana`),
              ),
            ),
          )
        : h(
            "p",
            { class: "muted hero-sheet__empty" },
            "No spells. Build a mage guild or visit a shrine.",
          ),
    );
  }

  #artifacts(p: HeroScreenProps): HTMLElement {
    return this.#section(
      "Artifacts",
      null,
      p.artifacts.length
        ? h(
            "ul",
            { class: "kit-list" },
            p.artifacts.map((a) =>
              h(
                "li",
                { class: "kit-row" },
                icon(a.icon, a.name, "kit-row__icon"),
                h(
                  "div",
                  { class: "kit-row__text" },
                  h("span", { class: "kit-row__name" }, a.name),
                  h("span", { class: "kit-row__detail" }, a.detail),
                ),
              ),
            ),
          )
        : h(
            "p",
            { class: "muted hero-sheet__empty" },
            "No artifacts. Treasure lies guarded across the map.",
          ),
    );
  }
}
