import { RESOURCES, type ResourceId, type Resources } from "../../content/types";
import { type Child, cx, h } from "../../core/dom";

/**
 * The design system's building blocks. Every screen is assembled from these, so a change to,
 * say, how a button or a cost looks happens in one place (and its CSS in styles/components.css).
 */

export type ButtonTone = "primary" | "secondary" | "ghost" | "accent" | "danger";

export interface ButtonOptions {
  tone?: ButtonTone;
  size?: "sm" | "md" | "lg";
  icon?: string | null;
  /** Keyboard hint shown as a small key cap. */
  shortcut?: string;
  disabled?: boolean;
  title?: string;
  class?: string;
  onClick?: () => void;
}

export function button(label: Child, o: ButtonOptions = {}): HTMLButtonElement {
  return h(
    "button",
    {
      type: "button",
      class: cx("btn", `btn--${o.tone ?? "secondary"}`, o.size && `btn--${o.size}`, o.class),
      disabled: o.disabled,
      title: o.title,
      onClick: o.onClick,
    },
    o.icon ? h("img", { class: "btn__icon", src: o.icon, alt: "" }) : null,
    h("span", { class: "btn__label" }, label),
    o.shortcut ? h("kbd", { class: "kbd" }, o.shortcut) : null,
  );
}

export const icon = (src: string | null | undefined, alt = "", className = "icon"): HTMLElement =>
  src
    ? h("img", { class: className, src, alt, draggable: "false" })
    : h("span", { class: cx(className, "icon--blank") });

const RESOURCE_NAMES: Record<ResourceId, string> = { gold: "Gold", wood: "Wood", ore: "Ore" };

export const resourceName = (r: ResourceId): string => RESOURCE_NAMES[r];

export const formatNumber = (n: number): string => n.toLocaleString("en-US");

/** A resource amount with its icon; `delta` shows daily income. */
export function resourceChip(
  id: ResourceId,
  iconSrc: string | null,
  amount: number,
  delta?: number,
): HTMLElement {
  return h(
    "span",
    { class: `chip chip--resource chip--${id}`, title: RESOURCE_NAMES[id] },
    icon(iconSrc, RESOURCE_NAMES[id], "chip__icon"),
    h("span", { class: "chip__value" }, formatNumber(amount)),
    delta !== undefined ? h("span", { class: "chip__delta" }, `+${formatNumber(delta)}`) : null,
  );
}

/** A price, with the parts the player cannot afford marked. */
export function cost(
  price: Resources,
  icons: Partial<Record<ResourceId, string>>,
  purse?: Resources,
): HTMLElement {
  const parts = RESOURCES.filter((r) => price[r] > 0);
  return h(
    "span",
    { class: "cost" },
    parts.length === 0
      ? h("span", { class: "cost__free" }, "Free")
      : parts.map((r) =>
          h(
            "span",
            { class: cx("cost__part", purse && purse[r] < price[r] && "is-short") },
            icon(icons[r], RESOURCE_NAMES[r], "cost__icon"),
            formatNumber(price[r]),
          ),
        ),
  );
}

export function meter(
  label: string,
  value: number,
  max: number,
  tone: "move" | "mana" | "xp" | "hp",
  detail?: string,
): HTMLElement {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return h(
    "div",
    { class: `meter meter--${tone}` },
    h(
      "div",
      { class: "meter__head" },
      h("span", { class: "meter__label" }, label),
      h(
        "span",
        { class: "meter__value" },
        detail ?? `${formatNumber(value)} / ${formatNumber(max)}`,
      ),
    ),
    h(
      "div",
      { class: "meter__track" },
      h("div", { class: "meter__fill", style: { width: `${pct}%` } }),
    ),
  );
}

export function stat(label: string, value: number | string, title?: string): HTMLElement {
  return h(
    "div",
    { class: "stat", title },
    h("span", { class: "stat__value" }, String(value)),
    h("span", { class: "stat__label" }, label),
  );
}

export interface SlotView {
  icon: string | null;
  name: string;
  count: number;
}

/** A row of five army slots. */
export function armyRow(
  slots: (SlotView | null)[],
  onClick?: (index: number) => void,
  size: "md" | "lg" = "md",
): HTMLElement {
  return h(
    "div",
    { class: cx("army", `army--${size}`) },
    slots.map((slot, i) =>
      slot
        ? h(
            onClick ? "button" : "div",
            {
              class: "slot",
              type: onClick ? "button" : undefined,
              title: `${slot.count} ${slot.name}`,
              onClick: onClick ? () => onClick(i) : undefined,
            },
            icon(slot.icon, slot.name, "slot__art"),
            h("span", { class: "slot__count" }, formatNumber(slot.count)),
          )
        : h("div", { class: "slot slot--empty", "aria-hidden": "true" }),
    ),
  );
}

export function sectionTitle(text: string, aside?: Child): HTMLElement {
  return h(
    "div",
    { class: "section-title" },
    h("h3", null, text),
    aside ? h("div", { class: "section-title__aside" }, aside) : null,
  );
}

/** A count input with − / + / Max. */
export function stepper(
  value: number,
  max: number,
  onChange: (value: number) => void,
): HTMLElement {
  const input = h("input", {
    class: "stepper__input",
    type: "number",
    min: "0",
    max: String(max),
    value: String(value),
    inputmode: "numeric",
    "aria-label": "How many",
    onInput: () => onChange(clamp(Number(input.value) || 0)),
  });
  const clamp = (n: number) => Math.max(0, Math.min(max, Math.floor(n)));
  const set = (n: number) => {
    input.value = String(clamp(n));
    onChange(clamp(n));
  };
  return h(
    "div",
    { class: "stepper" },
    h(
      "button",
      {
        type: "button",
        class: "stepper__btn",
        "aria-label": "Fewer",
        disabled: max === 0,
        onClick: () => set(Number(input.value) - 1),
      },
      "−",
    ),
    input,
    h(
      "button",
      {
        type: "button",
        class: "stepper__btn",
        "aria-label": "More",
        disabled: max === 0,
        onClick: () => set(Number(input.value) + 1),
      },
      "+",
    ),
    h(
      "button",
      { type: "button", class: "stepper__max", disabled: max === 0, onClick: () => set(max) },
      "Max",
    ),
  );
}

export function tag(
  text: string,
  tone: "accent" | "muted" | "success" | "danger" = "muted",
): HTMLElement {
  return h("span", { class: `tag tag--${tone}` }, text);
}
