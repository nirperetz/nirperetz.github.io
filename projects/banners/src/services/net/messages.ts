import type { Hex } from "../../model/battle/hex";
import type {
  BattleAction,
  BattleState,
  SpellResult,
  StrikeResult,
} from "../../model/battle/state";
import type { GameState } from "../../model/state";

/**
 * Everything two browsers say to each other in an online game.
 * The player whose turn it is owns the game state and sends it after each change; the player
 * who starts a battle runs it and sends snapshots, animations and turn requests to the other.
 */
export type BattleFx =
  | { kind: "move"; stack: number; path: Hex[] }
  | { kind: "attack"; attacker: number; target: number; ranged: boolean }
  | { kind: "impact"; result: StrikeResult }
  | { kind: "spell"; result: SpellResult };

export type NetMessage =
  | { t: "hello"; revision: number; seed: number | null }
  | { t: "state"; state: GameState }
  | { t: "need-state" }
  | { t: "battle-open"; battle: BattleState }
  | { t: "battle-state"; battle: BattleState; message: string }
  | { t: "battle-fx"; fx: BattleFx }
  | { t: "battle-turn"; stack: number }
  | { t: "battle-action"; action: BattleAction | null }
  | { t: "battle-close"; title: string; lines: string[] };

export type MessageType = NetMessage["t"];
export type MessageOf<T extends MessageType> = Extract<NetMessage, { t: T }>;
