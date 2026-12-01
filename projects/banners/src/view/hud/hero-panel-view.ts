import { cx, h, mount } from "../../core/dom";
import { Signal } from "../../core/signal";
import { armyRow, button, icon, meter, type SlotView, stat } from "../ui/components";

export interface HeroPanelProps {
  name: string;
  subtitle: string;
  portrait: string | null;
  crest: string;
  color: string;
  skillPoints: number;
  stats: { label: string; value: number; title: string }[];
  movement: { value: number; max: number };
  mana: { value: number; max: number };
  xp: { value: number; max: number; total: number; next: number };
  army: (SlotView | null)[];
  spells: { icon: string | null; name: string; detail: string }[];
  artifacts: { icon: string | null; name: string; detail: string }[];
  /** All the viewer's heroes, for switching; shown when there is more than one. */
  roster: {
    id: string;
    name: string;
    portrait: string | null;
    selected: boolean;
    tired: boolean;
  }[];
}

export interface FallenProps {
  fallen: true;
  canHire: boolean;
}

/** The hero card on the right: portrait, stats, meters, army and kit. */
export class HeroPanelView {
  readonly openSkills = new Signal<void>();
  /** Opens the full hero screen. */
  readonly openDetails = new Signal<void>();
  readonly selectHero = new Signal<string>();
  readonly slotClicked = new Signal<number>();
  readonly el = h("aside", { class: "panel hero-panel", "aria-label": "Hero" });

  render(p: HeroPanelProps | FallenProps): void {
    if ("fallen" in p) {
      mount(
        this.el,
        h(
          "div",
          { class: "hero-panel__fallen" },
          h("h2", { class: "display" }, "No hero"),
          h(
            "p",
            { class: "muted" },
            p.canHire
              ? "Your hero has fallen. Hire a new one in your town."
              : "Your hero has fallen.",
          ),
        ),
      );
      return;
    }
    const pct = (v: number, max: number) => `${max > 0 ? Math.min(100, (v / max) * 100) : 0}%`;
    mount(
      this.el,
      p.roster.length > 1
        ? h(
            "div",
            { class: "hero-tabs", role: "tablist", "aria-label": "Your heroes" },
            p.roster.map((r) =>
              h(
                "button",
                {
                  type: "button",
                  role: "tab",
                  "aria-selected": String(r.selected),
                  class: cx("hero-tab", r.selected && "is-selected", r.tired && "is-tired"),
                  title: `${r.name}${r.tired ? " (no movement left)" : ""}`,
                  onClick: () => this.selectHero.dispatch(r.id),
                },
                icon(r.portrait, r.name, "hero-tab__face"),
              ),
            ),
            h("span", { class: "hero-tabs__hint" }, "N"),
          )
        : null,
      // Phones: one slim row that opens the hero screen, so the map stays in view.
      h(
        "button",
        {
          type: "button",
          class: "hero-compact",
          style: { "--player": p.color },
          "aria-label": `${p.name}: open the hero screen`,
          onClick: () => this.openDetails.dispatch(),
        },
        icon(p.portrait, "", "hero-compact__face"),
        h(
          "span",
          { class: "hero-compact__text" },
          h("span", { class: "hero-compact__name" }, p.name),
          h("span", { class: "hero-compact__sub" }, p.subtitle),
        ),
        h(
          "span",
          { class: "hero-compact__bars" },
          h(
            "span",
            { class: "minibar minibar--move", title: "Movement" },
            h("span", { style: { width: pct(p.movement.value, p.movement.max) } }),
          ),
          h(
            "span",
            { class: "minibar minibar--mana", title: "Spell points" },
            h("span", { style: { width: pct(p.mana.value, p.mana.max) } }),
          ),
        ),
        p.skillPoints > 0
          ? h(
              "span",
              { class: "hero-compact__points", title: "Skill points to spend" },
              String(p.skillPoints),
            )
          : null,
        h("span", { class: "hero-compact__chevron", "aria-hidden": "true" }, "›"),
      ),
      h(
        "header",
        { class: "hero-head", style: { "--player": p.color } },
        h(
          "button",
          {
            type: "button",
            class: "hero-head__portrait",
            title: "Open the hero screen (H)",
            onClick: () => this.openDetails.dispatch(),
          },
          icon(p.portrait, p.name, "hero-head__image"),
          h("img", { class: "hero-head__crest", src: p.crest, alt: "" }),
        ),
        h(
          "div",
          { class: "hero-head__text" },
          h("h2", { class: "hero-head__name" }, p.name),
          h("p", { class: "hero-head__subtitle" }, p.subtitle),
          h(
            "div",
            { class: "hero-head__actions" },
            button("Hero sheet", {
              tone: "secondary",
              size: "sm",
              shortcut: "H",
              onClick: () => this.openDetails.dispatch(),
            }),
            button(p.skillPoints > 0 ? `Skills · ${p.skillPoints}` : "Skills", {
              tone: p.skillPoints > 0 ? "accent" : "ghost",
              size: "sm",
              class: cx("hero-head__skills", p.skillPoints > 0 && "is-glowing"),
              title: p.skillPoints > 0 ? `${p.skillPoints} skill points to spend` : "Skill tree",
              onClick: () => this.openSkills.dispatch(),
            }),
          ),
        ),
      ),
      h(
        "div",
        { class: "stats" },
        p.stats.map((s) => stat(s.label, s.value, s.title)),
      ),
      h(
        "div",
        { class: "meters" },
        meter("Movement", p.movement.value, p.movement.max, "move"),
        meter("Spell points", p.mana.value, p.mana.max, "mana"),
        meter(
          "Experience",
          p.xp.value,
          p.xp.max,
          "xp",
          `${p.xp.total.toLocaleString()} / ${p.xp.next.toLocaleString()}`,
        ),
      ),
      h(
        "div",
        { class: "panel-section" },
        h("h4", { class: "eyebrow" }, "Army"),
        armyRow(p.army, (i) => this.slotClicked.dispatch(i)),
      ),
      p.spells.length || p.artifacts.length
        ? h(
            "div",
            { class: "panel-section kit" },
            p.spells.length
              ? h(
                  "div",
                  { class: "kit__group" },
                  h("h4", { class: "eyebrow" }, "Spells"),
                  h(
                    "div",
                    { class: "kit__row" },
                    p.spells.map((s) => kitItem(s)),
                  ),
                )
              : null,
            p.artifacts.length
              ? h(
                  "div",
                  { class: "kit__group" },
                  h("h4", { class: "eyebrow" }, "Artifacts"),
                  h(
                    "div",
                    { class: "kit__row" },
                    p.artifacts.map((a) => kitItem(a)),
                  ),
                )
              : null,
          )
        : null,
    );
  }
}

const kitItem = (item: { icon: string | null; name: string; detail: string }) =>
  h(
    "span",
    { class: "kit__item", title: `${item.name} — ${item.detail}`, tabindex: "0" },
    icon(item.icon, item.name, "kit__icon"),
  );
