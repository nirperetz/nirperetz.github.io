import type { Content } from "../content/types";
import type { BattleAction } from "../model/battle/state";
import type { BattleModel } from "../model/battle-model";
import type { GameModel } from "../model/game-model";
import type { GameOptions } from "../model/new-game";
import type { Trade } from "../model/rules/economy";
import type { SessionModel } from "../model/session-model";
import type { Castle, GameMode, GameState, Hero, PlayerSetup } from "../model/state";
import type { NetService } from "../services/net/net-service";
import type { SaveStore } from "../services/save-store";
import type { CommandBus } from "./command-bus";
import type { BattlePresenter, UiPort } from "./ports";

/**
 * Everything a command may use, wired once in main.ts. This is the dependency-injection
 * container of the architecture, written out as a plain typed object.
 */
export interface Context {
  content: Content;
  game: GameModel;
  session: SessionModel;
  battle: BattleModel;
  saves: SaveStore;
  net: NetService;
  ui: UiPort;
  /** Animations of the battle on this screen. */
  battleView: BattlePresenter;
  bus: CommandBus;
}

/**
 * Intents: the things a player can ask for. Mediators dispatch them on the bus; each one is
 * mapped to exactly one command (see controller/commands/index.ts).
 */
export interface Intents {
  "game/start": { mode: Exclude<GameMode, "online">; setup: PlayerSetup[]; options: GameOptions };
  "game/resume": { state: GameState };
  "online/host": {
    code: string;
    setup: PlayerSetup[] | null;
    options?: GameOptions;
    resume: GameState | null;
  };
  "online/join": { code: string };
  "hero/travel": { x: number; y: number };
  "hero/select": { hero: string };
  "hero/learn": { hero: Hero; skill: string };
  "hero/dismiss": { hero: Hero; slot: number };
  "turn/end": undefined;
  "town/recruit": { castle: Castle; tier: number; count: number };
  "town/upgrade": { castle: Castle; tier: number };
  "town/build": { castle: Castle; building: string };
  "town/trade": { castle: Castle; trade: Trade };
  "town/hire": { castle: Castle; hero: string };
  "town/garrison-to-hero": { castle: Castle };
  "town/hero-to-garrison": { castle: Castle };
  "battle/act": BattleAction;
  "battle/auto": undefined;
}

export type Intent = keyof Intents;
