import type { Content } from "../../content/types";
import { fogOf, type GameState, type PlayerId } from "../state";
import { sightRadius } from "./heroes";

/** Fog of war: each player has their own map of seen tiles. */

export const isSeen = (state: GameState, player: PlayerId, x: number, y: number): boolean =>
  fogOf(state, player)[y * state.width + x] === 1;

function revealAround(
  state: GameState,
  player: PlayerId,
  cx: number,
  cy: number,
  radius: number,
): void {
  const fog = fogOf(state, player);
  for (let dy = -radius; dy <= radius; dy++)
    for (let dx = -radius; dx <= radius; dx++) {
      const x = cx + dx;
      const y = cy + dy;
      if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
      if (dx * dx + dy * dy <= radius * radius + radius) fog[y * state.width + x] = 1;
    }
}

/** Reveals what the player's hero, castles and mines can see. */
export function reveal(content: Content, state: GameState, player: PlayerId): void {
  for (const hero of state.heroes)
    if (hero.owner === player)
      revealAround(state, player, hero.x, hero.y, sightRadius(content, hero));
  for (const o of state.objects) {
    if (o.kind !== "castle" && o.kind !== "mine") continue;
    if (o.owner !== player) continue;
    if (o.kind === "mine") revealAround(state, player, o.x, o.y, 2);
    if (o.kind === "castle") {
      const scouting = content.buildings
        .filter((b) => b.reveal && o.built[b.id])
        .map((b) => b.reveal);
      revealAround(state, player, o.x, o.y, Math.max(6, ...scouting));
    }
  }
}
