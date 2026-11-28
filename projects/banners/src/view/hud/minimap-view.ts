import type { Content } from "../../content/types";
import { h } from "../../core/dom";
import { Signal } from "../../core/signal";
import { isSeen } from "../../model/rules/fog";
import type { GameState, PlayerId } from "../../model/state";
import { playerColor } from "../theme";

const CELL = 5;

/** A small overview of the explored world. Click to move the camera. */
export class MinimapView {
  readonly jump = new Signal<{ x: number; y: number }>();
  readonly canvas = h("canvas", { class: "minimap__canvas", "aria-label": "Minimap" });
  readonly el = h("section", { class: "panel minimap" }, this.canvas);
  readonly #content: Content;

  constructor(content: Content) {
    this.#content = content;
    this.canvas.addEventListener("pointerdown", (e) => this.#jumpTo(e));
    this.canvas.addEventListener("pointermove", (e) => {
      if (e.buttons & 1) this.#jumpTo(e);
    });
  }

  #jumpTo(e: PointerEvent): void {
    const box = this.canvas.getBoundingClientRect();
    this.jump.dispatch({
      x: ((e.clientX - box.left) / box.width) * (this.canvas.width / CELL),
      y: ((e.clientY - box.top) / box.height) * (this.canvas.height / CELL),
    });
  }

  render(
    state: GameState,
    viewer: PlayerId,
    view: { x: number; y: number; width: number; height: number },
  ): void {
    const c = this.canvas;
    if (c.width !== state.width * CELL || c.height !== state.height * CELL) {
      c.width = state.width * CELL;
      c.height = state.height * CELL;
    }
    const g = c.getContext("2d");
    if (!g) return;
    for (let y = 0; y < state.height; y++)
      for (let x = 0; x < state.width; x++) {
        g.fillStyle = isSeen(state, viewer, x, y)
          ? (this.#content.terrain[state.terrain[y * state.width + x] ?? 0]?.color ?? "#555")
          : "#14110e";
        g.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    for (const o of state.objects) {
      if ((o.kind !== "castle" && o.kind !== "mine") || !isSeen(state, viewer, o.x, o.y)) continue;
      const big = o.kind === "castle";
      g.fillStyle = o.owner === null ? "#d8d2c4" : playerColor(o.owner);
      g.fillRect(o.x * CELL - (big ? 2 : 0), o.y * CELL - (big ? 2 : 0), big ? 9 : 5, big ? 9 : 5);
    }
    for (const hero of state.heroes) {
      if (!hero || (hero.owner !== viewer && !isSeen(state, viewer, hero.x, hero.y))) continue;
      g.fillStyle = "#fff";
      g.fillRect(hero.x * CELL - 1, hero.y * CELL - 1, 7, 7);
      g.fillStyle = playerColor(hero.owner);
      g.fillRect(hero.x * CELL, hero.y * CELL, 5, 5);
    }
    g.strokeStyle = "rgba(240,212,143,.9)";
    g.lineWidth = 1.5;
    g.strokeRect(view.x * CELL + 0.5, view.y * CELL + 0.5, view.width * CELL, view.height * CELL);
  }
}
