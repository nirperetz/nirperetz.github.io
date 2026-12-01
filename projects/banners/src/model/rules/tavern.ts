import type { Content, HeroDef } from "../../content/types";
import {
  type Castle,
  type GameState,
  type Hero,
  type PlayerId,
  playersOf,
  purseOf,
  setupOf,
} from "../state";
import { transferArmy } from "./armies";
import { createHero } from "./heroes";
import { DIRECTIONS_8 } from "./pathfinding";
import { heroAt, heroesOf, objectAt, selectHero, weekOf } from "./world";

/** Hiring more heroes: who is on offer, what it costs and where a new hero appears. */

/** Why a player cannot hire right now, or null when they can. */
export function hireBlocker(
  content: Content,
  state: GameState,
  player: PlayerId,
  castle: Castle,
): "notYours" | "limit" | "gold" | "crowded" | null {
  if (castle.owner !== player) return "notYours";
  if (heroesOf(state, player).length >= content.rules.maxHeroes) return "limit";
  if (purseOf(state, player).gold < content.rules.heroHireCost) return "gold";
  if (!spawnTile(content, state, castle)) return "crowded";
  return null;
}

/** A stable shuffle key, so the offer changes each week but not on every look. */
const hash = (text: string): number => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
};

/**
 * Heroes for hire in a castle's tavern this week: up to two of the castle's own faction and
 * two wanderers from elsewhere. Heroes already in play are never offered.
 */
export function tavernHeroes(content: Content, state: GameState, castle: Castle): HeroDef[] {
  const taken = new Set(state.heroes.map((h) => h.id));
  // A player's spare hero waits for them; keep it out of the other player's tavern.
  for (const p of playersOf(state)) if (p !== castle.owner) taken.add(setupOf(state, p).spareHero);
  const week = weekOf(state.day);
  const key = (h: HeroDef) => hash(`${h.id}:${week}:${castle.x},${castle.y}`);
  const free = Object.values(content.heroes)
    .filter((h) => !taken.has(h.id))
    .sort((a, b) => key(a) - key(b));
  const own = free.filter((h) => h.faction === castle.faction).slice(0, 2);
  const wanderers = free.filter((h) => h.faction !== castle.faction).slice(0, 4 - own.length);
  return [...own, ...wanderers];
}

/** The castle itself if it is free, otherwise the nearest open ground around it. */
export function spawnTile(
  content: Content,
  state: GameState,
  castle: Castle,
): { x: number; y: number } | null {
  if (!heroAt(state, castle.x, castle.y)) return { x: castle.x, y: castle.y };
  for (const [dx, dy] of DIRECTIONS_8) {
    const x = castle.x + dx;
    const y = castle.y + dy;
    if (x < 0 || y < 0 || x >= state.width || y >= state.height) continue;
    const terrain = content.terrain[state.terrain[y * state.width + x] ?? 0];
    if (!terrain || !Number.isFinite(terrain.cost)) continue;
    if (objectAt(state, x, y) || heroAt(state, x, y)) continue;
    return { x, y };
  }
  return null;
}

/**
 * Hires a hero into play at a castle: pays, places them, hands over the garrison when they
 * stand in the castle, and selects them. Returns the new hero, or null when it is not allowed.
 */
export function hire(
  content: Content,
  state: GameState,
  player: PlayerId,
  castle: Castle,
  heroId: string,
): Hero | null {
  if (hireBlocker(content, state, player, castle)) return null;
  if (!tavernHeroes(content, state, castle).some((h) => h.id === heroId)) return null;
  const at = spawnTile(content, state, castle);
  if (!at) return null;
  purseOf(state, player).gold -= content.rules.heroHireCost;
  const hero = createHero(content, heroId, player, at.x, at.y);
  hero.movement = 0;
  state.heroes.push(hero);
  if (at.x === castle.x && at.y === castle.y) transferArmy(castle.garrison, hero.army);
  selectHero(state, hero);
  return hero;
}
