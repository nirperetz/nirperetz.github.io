import type { Content, TerrainDef } from "../../content/types";
import type { Castle, GameState, Hero, MapObject, PlayerId } from "../state";

/** Lookups on the adventure map. */

export const tileIndex = (state: GameState, x: number, y: number): number => y * state.width + x;

export const tileXY = (state: GameState, index: number): { x: number; y: number } => ({
  x: index % state.width,
  y: Math.floor(index / state.width),
});

export const inBounds = (state: GameState, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < state.width && y < state.height;

export function terrainAt(content: Content, state: GameState, x: number, y: number): TerrainDef {
  const terrain = content.terrain[state.terrain[tileIndex(state, x, y)] ?? 0];
  if (!terrain) throw new Error(`No terrain at ${x},${y}`);
  return terrain;
}

export const objectAt = (state: GameState, x: number, y: number): MapObject | undefined =>
  state.objects.find((o) => o.x === x && o.y === y);

export const heroAt = (state: GameState, x: number, y: number, except?: Hero): Hero | undefined =>
  state.heroes.find((h): h is Hero => !!h && h !== except && h.x === x && h.y === y);

export const castles = (state: GameState, owner?: PlayerId | null): Castle[] =>
  state.objects.filter(
    (o): o is Castle => o.kind === "castle" && (owner === undefined || o.owner === owner),
  );

export const isHeroInCastle = (hero: Hero | null | undefined, castle: Castle): hero is Hero =>
  !!hero && hero.x === castle.x && hero.y === castle.y;

export function removeObject(state: GameState, object: MapObject): void {
  const i = state.objects.indexOf(object);
  if (i >= 0) state.objects.splice(i, 1);
}

export const weekOf = (day: number): number => Math.ceil(day / 7);
export const dayOfWeek = (day: number): number => ((day - 1) % 7) + 1;
