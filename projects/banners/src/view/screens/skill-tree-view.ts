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
  rank: number;
  ranks: number;
  /** A secret combination the hero has not uncovered: shown as a riddle. */
  secret: boolean;
  /** Part of the faction's own branch. */
  faction: boolean;
  /** Names of the skills it needs, for the tooltip. */
  needs: string;
}

export interface SkillTreeProps {
  hero: string;
  tree: string;
  points: number;
  nodes: SkillOption[];
  interactive: boolean;
}

const COLUMN = 168;
const ROW = 148;
const NODE_W = 148;
const NODE_H = 122;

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
    // Each branch is labelled above its first node.
    const branches = new Map<string, { x: number; y: number }>();
    for (const n of p.nodes) {
      const b = branches.get(n.branch);
      branches.set(n.branch, { x: Math.min(b?.x ?? n.x, n.x), y: Math.min(b?.y ?? n.y, n.y) });
    }

    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "tree__links");
    svg.setAttribute("width", String(width));
    svg.setAttribute("height", String(height));
    for (const n of p.nodes)
      for (const r of n.secret ? [] : n.requires) {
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
            [...branches].map(([name, at]) =>
              h(
                "h4",
                {
                  class: "tree__branch eyebrow",
                  style: {
                    left: `${at.x * COLUMN}px`,
                    top: `${at.y * ROW + 6}px`,
                    width: `${COLUMN}px`,
                  },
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
                  class: cx(
                    "skill",
                    `skill--${n.state}`,
                    can && "is-learnable",
                    n.secret && "skill--secret",
                    n.faction && "skill--faction",
                    n.rank > 0 && n.rank < n.ranks && "is-partial",
                  ),
                  style: {
                    left: `${x}px`,
                    top: `${y}px`,
                    width: `${NODE_W}px`,
                    height: `${NODE_H}px`,
                  },
                  title: n.secret
                    ? `A secret combination. ${n.description}`
                    : `${n.description}${n.needs ? ` Needs: ${n.needs}.` : ""}`,
                  "aria-disabled": String(!can),
                  onClick: () => {
                    if (can) this.learn.dispatch(n.id);
                  },
                },
                icon(n.icon, "", "skill__icon"),
                h("span", { class: "skill__name" }, n.name),
                h("span", { class: "skill__effect" }, n.effect),
                n.ranks > 1
                  ? h(
                      "span",
                      { class: "skill__ranks", "aria-label": `Rank ${n.rank} of ${n.ranks}` },
                      Array.from({ length: n.ranks }, (_, i) =>
                        h("span", { class: cx("skill__pip", i < n.rank && "is-on") }),
                      ),
                    )
                  : null,
              );
            }),
          ),
        ),
        h(
          "p",
          { class: "sheet__hint muted" },
          "Gold skills are learned; dots show ranks. Bright ones can be learned now. Purple riddles are secret combinations: learn the right pair of skills to reveal them. Heroes earn two skill points each level.",
        ),
      ),
    );
  }
}
