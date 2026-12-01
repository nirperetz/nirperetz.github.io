import type { Content } from "../../content/types";
import { MinHeap } from "../../core/min-heap";
import type { GameState, Hero } from "../state";

export const DIRECTIONS_8 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/** Shortest-path tree from a hero to every tile, by movement points. */
export interface PathField {
  start: number;
  cost: Float64Array;
  previous: Int32Array;
}

/** Movement cost of one step; diagonals cost √2 times as much. */
export function stepCost(content: Content, state: GameState, from: number, to: number): number {
  const base = content.terrain[state.terrain[to] ?? 0]?.cost ?? Number.POSITIVE_INFINITY;
  const diagonal =
    from % state.width !== to % state.width &&
    Math.floor(from / state.width) !== Math.floor(to / state.width);
  return diagonal ? Math.round(base * 1.41) : base;
}

/** How much a route avoids walking past a monster, in movement points. */
const GUARD_DETOUR = 2500;

/**
 * Dijkstra over the map. Objects and other heroes block the way through but can be the
 * last step of a route, which is how a hero walks into a mine, a camp or a castle. Tiles next
 * to a wandering monster are guarded: routes go around them when they can, and a hero who
 * steps onto one is attacked (see the adventure commands). `cost` is the real movement cost.
 */
export function findPaths(content: Content, state: GameState, hero: Hero): PathField {
  const { width: W, height: H } = state;
  const cost = new Float64Array(W * H).fill(Number.POSITIVE_INFINITY);
  const weight = new Float64Array(W * H).fill(Number.POSITIVE_INFINITY);
  const previous = new Int32Array(W * H).fill(-1);
  const blocked = new Uint8Array(W * H);
  const guarded = new Uint8Array(W * H);
  for (const o of state.objects) {
    blocked[o.y * W + o.x] = 1;
    if (o.kind !== "monster") continue;
    for (const [dx, dy] of DIRECTIONS_8) {
      const x = o.x + dx;
      const y = o.y + dy;
      if (x >= 0 && y >= 0 && x < W && y < H) guarded[y * W + x] = 1;
    }
  }
  for (const h of state.heroes) if (h !== hero) blocked[h.y * W + h.x] = 1;

  const start = hero.y * W + hero.x;
  cost[start] = 0;
  weight[start] = 0;
  const queue = new MinHeap();
  queue.push(0, start);
  for (let next = queue.pop(); next; next = queue.pop()) {
    const { priority: d, value: i } = next;
    if (d > (weight[i] as number) || (i !== start && blocked[i])) continue;
    const x = i % W;
    const y = Math.floor(i / W);
    for (const [dx, dy] of DIRECTIONS_8) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      const step = stepCost(content, state, i, j);
      const nw = d + step + (guarded[j] && !blocked[j] ? GUARD_DETOUR : 0);
      if (nw < (weight[j] as number)) {
        weight[j] = nw;
        cost[j] = (cost[i] as number) + step;
        previous[j] = i;
        queue.push(nw, j);
      }
    }
  }
  return { start, cost, previous };
}

/** Tile indices from the step after the start up to `target`; empty when unreachable. */
export function routeTo(field: PathField, target: number): number[] {
  if (!Number.isFinite(field.cost[target] ?? Number.POSITIVE_INFINITY)) return [];
  const route: number[] = [];
  for (let i = target; i !== field.start && i >= 0; i = field.previous[i] as number) route.push(i);
  return route.reverse();
}
