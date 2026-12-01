import { Signal } from "../core/signal";
import type { GameState, Hero, PlayerId } from "./state";

export type NetRole = "host" | "guest";
export type NetStatus = "offline" | "connecting" | "waiting" | "connected" | "lost";

/**
 * Who sits at this screen, and what the local client is doing right now.
 * Unlike the game state this is never saved or sent; each browser has its own.
 */
export class SessionModel {
  readonly changed = new Signal<void>();

  netRole: NetRole | null = null;
  netCode: string | null = null;
  netStatus: NetStatus = "offline";
  /** A command is animating (a hero walking, the AI moving); input waits. */
  busy = false;
  /** The hero currently walking, so the map can play its walk cycle and follow it. */
  walking: Hero | null = null;

  /** The player whose side this screen shows. */
  viewer(state: GameState): PlayerId {
    if (state.mode === "online") return this.netRole === "guest" ? 1 : 0;
    if (state.mode === "hotseat") return state.turn;
    return 0;
  }

  /** A person (not the computer) plays this side. */
  isHuman(state: GameState, player: PlayerId | null): boolean {
    return player !== null && state.setup[player]?.computer === false;
  }

  /** A person at this screen plays this side. */
  isLocal(state: GameState, player: PlayerId | null): boolean {
    if (player === null) return false;
    if (state.mode === "online") return player === this.viewer(state);
    return this.isHuman(state, player);
  }

  isMyTurn(state: GameState): boolean {
    return !state.over && state.turn === this.viewer(state);
  }

  canAct(state: GameState): boolean {
    return this.isMyTurn(state) && !this.busy;
  }

  update(
    patch: Partial<Pick<SessionModel, "netRole" | "netCode" | "netStatus" | "busy" | "walking">>,
  ): void {
    Object.assign(this, patch);
    this.changed.dispatch();
  }
}
