import type { ResourceId, Resources } from "../content/types";

/**
 * The saved game. Plain JSON on purpose: it is what goes into localStorage and over the wire
 * in online play, so it holds ids, never references to content or DOM objects.
 */

export type PlayerId = 0 | 1;
export const PLAYERS: readonly PlayerId[] = [0, 1];
export const other = (player: PlayerId): PlayerId => (player === 0 ? 1 : 0);

export type GameMode = "ai" | "hotseat" | "online";

export interface Stack {
  unit: string;
  count: number;
}

/** Five slots; empty slots are null. */
export type Army = (Stack | null)[];
export const ARMY_SLOTS = 5;

export interface Hero {
  id: string;
  owner: PlayerId;
  name: string;
  faction: string;
  x: number;
  y: number;
  attack: number;
  defense: number;
  power: number;
  knowledge: number;
  mana: number;
  movement: number;
  level: number;
  xp: number;
  skillPoints: number;
  army: Army;
  spells: string[];
  artifacts: string[];
  skills: string[];
  /** Town buildings whose one-time bonus this hero has taken, keyed "x,y:building". */
  visited: Record<string, true>;
}

interface Placed {
  x: number;
  y: number;
}

export interface Castle extends Placed {
  kind: "castle";
  owner: PlayerId | null;
  faction: string;
  name: string;
  built: Record<string, true>;
  /** Recruits waiting in each dwelling tier. */
  available: number[];
  garrison: Army;
  builtToday: boolean;
}

export interface Mine extends Placed {
  kind: "mine";
  resource: ResourceId;
  owner: PlayerId | null;
}

export interface Pile extends Placed {
  kind: "pile";
  resource: ResourceId;
  amount: number;
}

export interface Chest extends Placed {
  kind: "chest";
}

export interface ArtifactSite extends Placed {
  kind: "artifact";
  artifact: string;
}

export interface Well extends Placed {
  kind: "well";
}

export interface Shrine extends Placed {
  kind: "shrine";
  spell: string;
}

export interface MonsterCamp extends Placed {
  kind: "monster";
  unit: string;
  count: number;
}

export type MapObject = Castle | Mine | Pile | Chest | ArtifactSite | Well | Shrine | MonsterCamp;
export type MapObjectKind = MapObject["kind"];

export interface PlayerSetup {
  faction: string;
  hero: string;
  spareHero: string;
}

export interface GameOver {
  winner: PlayerId;
  day: number;
}

export const SAVE_VERSION = 6;

export interface GameState {
  version: typeof SAVE_VERSION;
  mode: GameMode;
  setup: [PlayerSetup, PlayerSetup];
  /** Whose turn it is. Against the computer this stays 0; the AI moves inside "end day". */
  turn: PlayerId;
  /** Bumped on every online sync so stale copies can be recognised. */
  revision: number;
  seed: number;
  width: number;
  height: number;
  /** Terrain index per tile, row-major. */
  terrain: number[];
  objects: MapObject[];
  /** Every hero in play, both players'. */
  heroes: Hero[];
  /** The hero each player has selected on the map (a hero id), or null for none. */
  selected: [string | null, string | null];
  resources: [Resources, Resources];
  /** 1 where the player has seen the tile, row-major, one array per player. */
  fog: [number[], number[]];
  day: number;
  log: string[];
  aiRespawnDay: number;
  over: GameOver | null;
}
