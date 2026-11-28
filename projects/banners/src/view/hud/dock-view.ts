import { h, mount } from "../../core/dom";
import { Signal } from "../../core/signal";
import { button } from "../ui/components";

export interface DockProps {
  canEndTurn: boolean;
  endLabel: string;
  canOpenTown: boolean;
  canCenter: boolean;
}

/** The main actions, bottom right. */
export class DockView {
  readonly endTurn = new Signal<void>();
  readonly openTown = new Signal<void>();
  readonly centerHero = new Signal<void>();
  readonly el = h("nav", { class: "dock", "aria-label": "Actions" });

  render(p: DockProps): void {
    mount(
      this.el,
      button("Hero", {
        tone: "ghost",
        shortcut: "Space",
        disabled: !p.canCenter,
        title: "Centre on your hero",
        onClick: () => this.centerHero.dispatch(),
      }),
      button("Town", {
        tone: "secondary",
        shortcut: "T",
        disabled: !p.canOpenTown,
        onClick: () => this.openTown.dispatch(),
      }),
      button(p.endLabel, {
        tone: "primary",
        size: "lg",
        shortcut: "E",
        disabled: !p.canEndTurn,
        class: "dock__end",
        onClick: () => this.endTurn.dispatch(),
      }),
    );
  }
}
