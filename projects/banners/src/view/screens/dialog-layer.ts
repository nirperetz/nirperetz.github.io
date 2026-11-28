import type { Choice, Prompt } from "../../controller/ports";
import { type Child, cx, h, mount } from "../../core/dom";
import { button } from "../ui/components";

interface Open {
  el: HTMLElement;
  resolve: (index: number) => void;
}

export interface CustomDialog {
  title: string;
  content: Child;
  choices: Choice[];
  image?: string | null;
  wide?: boolean;
  opaque?: boolean;
  /** Pressing Escape picks this choice. */
  cancel?: number;
}

/** Modal dialogs, stacked: the newest is on top and has focus. */
export class DialogLayer {
  readonly el = h("div", { class: "dialog-layer" });
  readonly #stack: Open[] = [];

  constructor() {
    document.addEventListener("keydown", (e) => {
      const top = this.#stack.at(-1);
      if (!top || e.key !== "Escape") return;
      const cancel = top.el.dataset.cancel;
      if (cancel !== undefined) {
        e.preventDefault();
        this.#close(top, Number(cancel));
      }
    });
  }

  get isOpen(): boolean {
    return this.#stack.length > 0;
  }

  ask(prompt: Prompt): Promise<number> {
    return this.custom({
      title: prompt.title,
      content: prompt.body.map((p) => h("p", null, p)),
      choices: prompt.choices,
      image: prompt.image ?? null,
      opaque: prompt.opaque ?? false,
    });
  }

  custom(d: CustomDialog): Promise<number> {
    return new Promise((resolve) => {
      const open: Open = { el: h("div"), resolve };
      const actions = d.choices.map((c, i) =>
        button(c.label, {
          tone: c.tone ?? (i === 0 ? "primary" : "secondary"),
          onClick: () => this.#close(open, i),
        }),
      );
      open.el = h(
        "div",
        {
          class: cx("scrim", d.opaque && "scrim--opaque"),
          "data-cancel": d.cancel === undefined ? undefined : String(d.cancel),
        },
        h(
          "div",
          {
            class: cx("dialog", d.wide && "dialog--wide"),
            role: "dialog",
            "aria-modal": "true",
            "aria-label": d.title,
          },
          h(
            "header",
            { class: "dialog__head" },
            d.image ? h("img", { class: "dialog__image", src: d.image, alt: "" }) : null,
            h("h2", { class: "dialog__title" }, d.title),
          ),
          h("div", { class: "dialog__body" }, d.content),
          d.choices.length ? h("footer", { class: "dialog__actions" }, actions) : null,
        ),
      );
      this.#stack.push(open);
      this.el.appendChild(open.el);
      requestAnimationFrame(() => {
        open.el.classList.add("is-open");
        actions[0]?.focus();
      });
    });
  }

  #close(open: Open, index: number): void {
    const i = this.#stack.indexOf(open);
    if (i < 0) return;
    this.#stack.splice(i, 1);
    open.el.remove();
    open.resolve(index);
  }

  /** Closes every dialog, answering each with its cancel choice (or the last one). */
  closeAll(): void {
    for (const open of [...this.#stack].reverse()) {
      const cancel = open.el.dataset.cancel;
      this.#close(open, cancel === undefined ? 0 : Number(cancel));
    }
  }
}

/** Short notices that fade away on their own. */
export class ToastLayer {
  readonly el = h("div", { class: "toasts", role: "status", "aria-live": "polite" });

  show(text: string): void {
    const toast = h("div", { class: "toast" }, text);
    this.el.appendChild(toast);
    while (this.el.children.length > 3) this.el.firstElementChild?.remove();
    requestAnimationFrame(() => toast.classList.add("is-in"));
    setTimeout(() => {
      toast.classList.remove("is-in");
      setTimeout(() => toast.remove(), 300);
    }, 2400);
  }
}

/** A large announcement across the middle of the screen. */
export class BannerLayer {
  readonly el = h("div", { class: "banner-layer", "aria-hidden": "true" });

  show(title: string, subtitle: string, color: string): void {
    const banner = h(
      "div",
      { class: "turn-banner", style: { "--player": color } },
      h("span", { class: "turn-banner__sub" }, subtitle),
      h("span", { class: "turn-banner__title" }, title),
    );
    mount(this.el, banner);
    requestAnimationFrame(() => banner.classList.add("is-in"));
    setTimeout(() => banner.classList.add("is-out"), 1500);
    setTimeout(() => banner.remove(), 2100);
  }
}
