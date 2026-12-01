import type { Content, TerrainDef } from "../../content/types";
import type { Castle, GameState, Hero, MapObject, MonsterCamp, PlayerId } from "../state";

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
  state.heroes.find((h) => h !== except && h.x === x && h.y === y);

/** A player's heroes, in the order they were hired. */
export const heroesOf = (state: GameState, player: PlayerId): Hero[] =>
  state.heroes.filter((h) => h.owner === player);

/** The hero a player has selected, or their first one; null when they have none. */
export function activeHero(state: GameState, player: PlayerId): Hero | null {
  const id = state.selected[player];
  const mine = heroesOf(state, player);
  return mine.find((h) => h.id === id) ?? mine[0] ?? null;
}

export function selectHero(state: GameState, hero: Hero): void {
  state.selected[hero.owner] = hero.id;
}

/** Takes a hero off the map; its player's selection moves on to another hero. */
export function removeHero(state: GameState, hero: Hero): void {
  const i = state.heroes.indexOf(hero);
  if (i >= 0) state.heroes.splice(i, 1);
  if (state.selected[hero.owner] === hero.id)
    state.selected[hero.owner] = heroesOf(state, hero.owner)[0]?.id ?? null;
}

/** The hero standing in a player's own castle, if any. */
export const heroInCastle = (state: GameState, castle: Castle): Hero | undefined =>
  state.heroes.find((h) => h.owner === castle.owner && h.x === castle.x && h.y === castle.y);

/**
 * The wandering monster that guards a tile: one standing on a neighbouring tile. Monsters
 * attack anyone who comes next to them, which is how they guard mines and treasure.
 */
export function guardianOf(state: GameState, x: number, y: number): MonsterCamp | undefined {
  return state.objects.find(
    (o): o is MonsterCamp =>
      o.kind === "monster" && Math.max(Math.abs(o.x - x), Math.abs(o.y - y)) === 1,
  );
}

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
