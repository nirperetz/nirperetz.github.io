import { h, mount } from "../../core/dom";
import { THREAT_LABEL, type TileInfo } from "../format";
import { tag } from "../ui/components";

export interface MapHint extends TileInfo {
  /** Route summary when a destination is planned, e.g. "Reachable today — click again to travel". */
  route?: string;
}

/** The hover card above the dock: what is under the pointer, and the planned route. */
export class TooltipView {
  readonly el = h("div", { class: "map-hint", role: "status" });

  render(hint: MapHint | null): void {
    this.el.classList.toggle("is-visible", !!hint);
    if (!hint) return;
    const tone =
      hint.threat === "deadly" || hint.threat === "risky"
        ? "danger"
        : hint.threat === "fair"
          ? "accent"
          : "success";
    mount(
      this.el,
      h("span", { class: "map-hint__title" }, hint.title),
      hint.detail ? h("span", { class: "map-hint__detail" }, hint.detail) : null,
      hint.threat ? tag(THREAT_LABEL[hint.threat], tone) : null,
      hint.route ? h("span", { class: "map-hint__route" }, hint.route) : null,
    );
  }
}
