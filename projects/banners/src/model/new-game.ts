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
  PLAYERS,
  type PlayerId,
  type PlayerSetup,
  SAVE_VERSION,
} from "./state";

/** The sides as configured in game.json, used when the lobby passes no choice. */
export function defaultSetup(content: Content): [PlayerSetup, PlayerSetup] {
  const [a, b] = content.rules.players;
  return [
    { faction: a.faction, hero: a.hero, spareHero: a.spareHero },
    { faction: b.faction, hero: b.hero, spareHero: b.spareHero },
  ];
}

/** Builds a side from a picked hero: their faction, and a second hero of it for later hire. */
export function setupForHero(content: Content, heroId: string): PlayerSetup {
  const hero = content.heroes[heroId];
  if (!hero) throw new Error(`Unknown hero "${heroId}"`);
  const pool = content.factions[hero.faction]?.heroes ?? [];
  return {
    faction: hero.faction,
    hero: heroId,
    spareHero: pool.find((id) => id !== heroId) ?? heroId,
  };
}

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
  setup: [PlayerSetup, PlayerSetup] = defaultSetup(content),
  seed: number = content.rules.map.seed ?? newSeed(),
): GameState {
  const map = content.mapFile ? parseMapFile(content, content.mapFile) : generateMap(content, seed);
  const resources = content.rules.players.map((p) => {
    const purse = {} as Resources;
    for (const r of RESOURCES) purse[r] = p.resources[r];
    return purse;
  }) as [Resources, Resources];

  const castles = map.starts.map((site, owner) =>
    startingCastle(content, owner as PlayerId, setup[owner as PlayerId], site.x, site.y, site.name),
  );
  const state: GameState = {
    version: SAVE_VERSION,
    mode,
    setup,
    turn: 0,
    revision: 0,
    seed,
    width: map.width,
    height: map.height,
    terrain: map.terrain,
    objects: [...map.objects, ...castles],
    heroes: [
      createHero(content, setup[0].hero, 0, map.starts[0].x, map.starts[0].y),
      createHero(content, setup[1].hero, 1, map.starts[1].x, map.starts[1].y),
    ],
    selected: [setup[0].hero, setup[1].hero],
    resources,
    fog: [new Array(map.width * map.height).fill(0), new Array(map.width * map.height).fill(0)],
    day: 1,
    log: [],
    aiRespawnDay: 0,
    over: null,
  };
  for (const player of PLAYERS) reveal(content, state, player);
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
