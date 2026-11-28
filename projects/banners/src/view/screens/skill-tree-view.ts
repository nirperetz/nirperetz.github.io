import { cx, h, mount } from "../../core/dom";
import { Signal } from "../../core/signal";
import { button, icon, tag } from "../ui/components";

export interface SkillOption {
  id: string;
  name: string;
  branch: string;
  x: number;
  y: number;
  icon: string | null;
  effect: string;
  description: string;
  requires: string[];
  state: "learned" | "available" | "locked";
}

export interface SkillTreeProps {
  hero: string;
  tree: string;
  points: number;
  nodes: SkillOption[];
  interactive: boolean;
}

const COLUMN = 168;
const ROW = 132;
const NODE_W = 148;
const NODE_H = 104;

/** A hero's skill tree: branches in columns, requirements as lines. */
export class SkillTreeView {
  readonly learn = new Signal<string>();
  readonly close = new Signal<void>();
  readonly el = h("div", {
    class: "screen skills",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Skill tree",
  });

  render(p: SkillTreeProps): void {
    const maxX = Math.max(0, ...p.nodes.map((n) => n.x));
    const maxY = Math.max(0, ...p.nodes.map((n) => n.y));
    const width = (maxX + 1) * COLUMN;
    const height = 36 + (maxY + 1) * ROW;
    const pos = (n: SkillOption) => ({
      x: n.x * COLUMN + (COLUMN - NODE_W) / 2,
      y: 36 + n.y * ROW,
    });
    const byId = new Map(p.nodes.map((n) => [n.id, n]));
    const branches = new Map<string, number>();
    for (const n of p.nodes)
      if (!branches.has(n.branch) || n.x < (branches.get(n.branch) ?? 0))
        branches.set(n.branch, n.x);

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tree__links");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    for (const n of p.nodes)
      for (const r of n.requires) {
        const from = byId.get(r);
        if (!from) continue;
        const a = pos(from);
        const b = pos(n);
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        const x0 = a.x + NODE_W / 2;
        const y0 = a.y + NODE_H;
        const x1 = b.x + NODE_W / 2;
        const y1 = b.y;
        path.setAttribute(
          "d",
          `M${x0},${y0} C${x0},${(y0 + y1) / 2} ${x1},${(y0 + y1) / 2} ${x1},${y1}`,
        );
        path.setAttribute("class", cx("tree__link", from.state === "learned" && "is-active"));
        svg.appendChild(path);
      }

    mount(
      this.el,
      h(
        "div",
        { class: "sheet sheet--wide" },
        h(
          "header",
          { class: "sheet__head" },
          h(
            "div",
            null,
            h("p", { class: "eyebrow" }, p.tree),
            h("h2", { class: "sheet__title" }, `${p.hero}’s skills`),
          ),
          h(
            "div",
            { class: "sheet__head-aside" },
            tag(
              `${p.points} skill point${p.points === 1 ? "" : "s"}`,
              p.points ? "accent" : "muted",
            ),
            button("Done", {
              tone: "primary",
              shortcut: "Esc",
              onClick: () => this.close.dispatch(),
            }),
          ),
        ),
        h(
          "div",
          { class: "tree-scroll" },
          h(
            "div",
            { class: "tree", style: { width: `${width}px`, height: `${height}px` } },
            svg,
            [...branches].map(([name, x]) =>
              h(
                "h4",
                {
                  class: "tree__branch eyebrow",
                  style: { left: `${x * COLUMN}px`, width: `${COLUMN}px` },
                },
                name,
              ),
            ),
            p.nodes.map((n) => {
              const { x, y } = pos(n);
              const can = n.state === "available" && p.points > 0 && p.interactive;
              return h(
                "button",
                {
                  type: "button",
                  class: cx("skill", `skill--${n.state}`, can && "is-learnable"),
                  style: {
                    left: `${x}px`,
                    top: `${y}px`,
                    width: `${NODE_W}px`,
                    height: `${NODE_H}px`,
                  },
                  title: n.description,
                  "aria-disabled": String(!can),
                  onClick: () => {
                    if (can) this.learn.dispatch(n.id);
                  },
                },
                icon(n.icon, "", "skill__icon"),
                h("span", { class: "skill__name" }, n.name),
                h("span", { class: "skill__effect" }, n.effect),
              );
            }),
          ),
        ),
        h(
          "p",
          { class: "sheet__hint muted" },
          "Gold skills are learned. Bright ones can be learned now. Heroes earn a skill point each level.",
        ),
      ),
    );
  }
}
