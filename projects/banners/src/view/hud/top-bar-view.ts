import type { ResourceId } from "../../content/types";
import { cx, h, mount } from "../../core/dom";
import { Signal } from "../../core/signal";
import { button, resourceChip } from "../ui/components";

export interface TopBarProps {
  title: string;
  crest: string;
  week: number;
  day: number;
  turn: { label: string; mine: boolean } | null;
  resources: { id: ResourceId; icon: string | null; amount: number; income: number }[];
  connection: string | null;
}

/** The strip across the top: who you are, the date, your treasury. */
export class TopBarView {
  readonly menu = new Signal<void>();
  readonly help = new Signal<void>();
  readonly el = h("header", { class: "topbar" });

  render(p: TopBarProps): void {
    mount(
      this.el,
      h(
        "div",
        { class: "topbar__brand" },
        h("img", { class: "topbar__crest", src: p.crest, alt: "" }),
        h("span", { class: "topbar__title" }, p.title),
      ),
      h(
        "div",
        { class: "topbar__center" },
        h(
          "div",
          { class: "calendar" },
          h("span", { class: "calendar__week" }, `Week ${p.week}`),
          h("span", { class: "calendar__dot" }, "·"),
          h("span", { class: "calendar__day" }, `Day ${p.day}`),
        ),
        p.turn
          ? h(
              "div",
              {
                class: cx("turn-pill", p.turn.mine ? "turn-pill--mine" : "turn-pill--theirs"),
                "aria-live": "polite",
              },
              p.turn.label,
            )
          : null,
        p.connection ? h("div", { class: "net-pill" }, p.connection) : null,
      ),
      h(
        "div",
        { class: "topbar__end" },
        h(
          "div",
          { class: "treasury" },
          p.resources.map((r) => resourceChip(r.id, r.icon, r.amount, r.income)),
        ),
        button("?", {
          tone: "ghost",
          size: "sm",
          title: "How to play",
          class: "btn--icon",
          onClick: () => this.help.dispatch(),
        }),
        button("Menu", { tone: "ghost", size: "sm", onClick: () => this.menu.dispatch() }),
      ),
    );
  }
}
