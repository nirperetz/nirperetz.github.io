import { cx, h, mount } from "../../core/dom";

/** The campaign log, newest first. Collapsed to the latest entries until opened. */
export class ChronicleView {
  readonly el = h("section", {
    class: "panel chronicle",
    "aria-label": "Chronicle",
    "aria-live": "polite",
  });
  #expanded = false;
  #lines: string[] = [];

  render(lines: string[]): void {
    this.#lines = lines;
    const shown = this.#expanded ? lines : lines.slice(0, 3);
    mount(
      this.el,
      h(
        "button",
        {
          type: "button",
          class: "chronicle__head",
          "aria-expanded": String(this.#expanded),
          onClick: () => this.#toggle(),
        },
        h("span", { class: "eyebrow" }, "Chronicle"),
        h("span", { class: "chronicle__toggle" }, this.#expanded ? "Less" : "More"),
      ),
      h(
        "ol",
        { class: cx("chronicle__list", this.#expanded && "is-expanded") },
        shown.map((line, i) => {
          const [day, ...rest] = line.split(": ");
          return h(
            "li",
            { class: cx("chronicle__item", i === 0 && "is-latest") },
            h("span", { class: "chronicle__day" }, day),
            rest.join(": "),
          );
        }),
      ),
    );
  }

  #toggle(): void {
    this.#expanded = !this.#expanded;
    this.render(this.#lines);
  }
}
