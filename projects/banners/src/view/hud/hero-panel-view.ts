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
}

export interface FallenProps {
  fallen: true;
  canHire: boolean;
}

/** The hero card on the right: portrait, stats, meters, army and kit. */
export class HeroPanelView {
  readonly openSkills = new Signal<void>();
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
    mount(
      this.el,
      h(
        "header",
        { class: "hero-head", style: { "--player": p.color } },
        h(
          "div",
          { class: "hero-head__portrait" },
          icon(p.portrait, p.name, "hero-head__image"),
          h("img", { class: "hero-head__crest", src: p.crest, alt: "" }),
        ),
        h(
          "div",
          { class: "hero-head__text" },
          h("h2", { class: "hero-head__name" }, p.name),
          h("p", { class: "hero-head__subtitle" }, p.subtitle),
          button(p.skillPoints > 0 ? `Skills · ${p.skillPoints} to spend` : "Skill tree", {
            tone: p.skillPoints > 0 ? "accent" : "ghost",
            size: "sm",
            class: cx("hero-head__skills", p.skillPoints > 0 && "is-glowing"),
            onClick: () => this.openSkills.dispatch(),
          }),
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
