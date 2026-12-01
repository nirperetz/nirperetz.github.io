import { type Content, RESOURCES, type Resources } from "../content/types";
import { newSeed } from "../core/random";
import { generateMap, parseMapFile } from "./mapgen";
import { emptyArmy } from "./rules/armies";
import { reveal } from "./rules/fog";
import { createHero } from "./rules/heroes";
import {
  type Castle,
  type GameMode,
  type GameState,
  type Hero,
  type PlayerId,
  type PlayerSetup,
  playersOf,
  SAVE_VERSION,
} from "./state";

/** The sides as configured in game.json, used when the lobby passes no choice. */
export function defaultSetup(content: Content): PlayerSetup[] {
  return content.rules.players.slice(0, 2).map((p, i) => ({
    faction: p.faction,
    hero: p.hero,
    spareHero: p.spareHero,
    computer: i > 0,
  }));
}

/** Builds a side from a picked hero: their faction, and a second hero of it for later hire. */
export function setupForHero(content: Content, heroId: string, computer = false): PlayerSetup {
  const hero = content.heroes[heroId];
  if (!hero) throw new Error(`Unknown hero "${heroId}"`);
  const pool = content.factions[hero.faction]?.heroes ?? [];
  return {
    faction: hero.faction,
    hero: heroId,
    spareHero: pool.find((id) => id !== heroId) ?? heroId,
    computer,
  };
}

/**
 * Fills seats beyond the chosen ones: each extra player gets a faction nobody has yet (while
 * there are any) and one of its heroes.
 */
export function extraSeats(
  content: Content,
  chosen: PlayerSetup[],
  players: number,
  computer: boolean,
  rng: () => number = Math.random,
): PlayerSetup[] {
  const seats = [...chosen];
  const factions = Object.keys(content.factions);
  while (seats.length < players) {
    const used = new Set(seats.map((s) => s.faction));
    const free = factions.filter((f) => !used.has(f));
    const pool = free.length ? free : factions;
    const faction = pool[Math.floor(rng() * pool.length)] ?? factions[0] ?? "";
    const taken = new Set(seats.flatMap((s) => [s.hero, s.spareHero]));
    const heroes = (content.factions[faction]?.heroes ?? []).filter((h) => !taken.has(h));
    const any = Object.keys(content.heroes).filter((h) => !taken.has(h));
    const hero = heroes[0] ?? any[0];
    if (!hero) break;
    seats.push(setupForHero(content, hero, computer));
  }
  return seats;
}

/** Choices made in the lobby. */
export interface GameOptions {
  difficulty: string;
  mapSize: string;
}

export const defaultOptions = (content: Content): GameOptions => ({
  difficulty: content.rules.defaultDifficulty,
  mapSize: content.rules.defaultMapSize,
});

function startingCastle(
  content: Content,
  owner: PlayerId,
  setup: PlayerSetup,
  x: number,
  y: number,
  name?: string,
): Castle {
  const faction = content.factions[setup.faction];
  const castle: Castle = {
    kind: "castle",
    x,
    y,
    owner,
    faction: setup.faction,
    name: name ?? faction?.castleName ?? "Castle",
    built: {},
    available: [0, 0, 0, 0, 0, 0],
    garrison: emptyArmy(),
    builtToday: false,
  };
  for (const b of content.buildings) {
    if (!b.builtAtStart) continue;
    castle.built[b.id] = true;
    if (b.tier !== null)
      castle.available[b.tier] = content.units[faction?.units[b.tier] ?? ""]?.growth ?? 0;
  }
  return castle;
}

export function createGame(
  content: Content,
  mode: GameMode,
  setup: PlayerSetup[] = defaultSetup(content),
  seed: number = content.rules.map.seed ?? newSeed(),
  options: GameOptions = defaultOptions(content),
): GameState {
  const difficulty =
    content.rules.difficulties[options.difficulty] ??
    content.rules.difficulties[content.rules.defaultDifficulty];
  const size =
    content.rules.mapSizes[options.mapSize] ?? content.rules.mapSizes[content.rules.defaultMapSize];
  const map = content.mapFile
    ? parseMapFile(content, content.mapFile)
    : generateMap(content, seed, {
        players: setup.length,
        width: size?.width ?? content.rules.map.width,
        height: size?.height ?? content.rules.map.height,
        monsters: difficulty?.monsters ?? 1,
      });
  const seats = setup.slice(0, map.starts.length);
  const presets = content.rules.players;
  const resources = seats.map((seat, i) => {
    const preset = presets[i] ?? presets[presets.length - 1];
    const purse = {} as Resources;
    for (const r of RESOURCES) purse[r] = preset?.resources[r] ?? 0;
    const k = seat.computer ? (difficulty?.aiGold ?? 1) : (difficulty?.playerGold ?? 1);
    purse.gold = Math.round((purse.gold * k) / 100) * 100;
    return purse;
  });
  const castles = seats.map((seat, owner) => {
    const site = map.starts[owner] as { x: number; y: number; name?: string };
    return startingCastle(content, owner, seat, site.x, site.y, site.name);
  });
  const area = map.width * map.height;
  const state: GameState = {
    version: SAVE_VERSION,
    mode,
    setup: seats,
    difficulty: difficulty ? options.difficulty : content.rules.defaultDifficulty,
    turn: 0,
    revision: 0,
    seed,
    width: map.width,
    height: map.height,
    terrain: map.terrain,
    objects: [...map.objects, ...castles],
    heroes: seats.map((seat, owner) => {
      const site = map.starts[owner] as { x: number; y: number };
      return createHero(content, seat.hero, owner, site.x, site.y);
    }),
    selected: seats.map((seat) => seat.hero),
    resources,
    fog: seats.map(() => new Array(area).fill(0)),
    day: 1,
    log: [],
    aiRespawnDay: seats.map(() => 0),
    eliminated: seats.map(() => false),
    over: null,
  };
  for (const player of playersOf(state)) reveal(content, state, player);
  return state;
}

/** True when a save still matches the current content (units can be renamed or removed). */
export function isCompatibleSave(content: Content, state: unknown): state is GameState {
  const s = state as GameState | null;
  if (!s || s.version !== SAVE_VERSION || !Array.isArray(s.terrain) || s.over) return false;
  const knownTroops = (hero: Hero) =>
    hero.army.every((stack) => !stack || stack.unit in content.units) && hero.id in content.heroes;
  return (
    s.objects.every((o) => o.kind !== "monster" || o.unit in content.units) &&
    s.heroes.every(knownTroops)
  );
}
