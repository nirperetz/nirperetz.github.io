import { Signal } from "../core/signal";
import { activeHero } from "./rules/world";
import type { GameState, Hero, PlayerId } from "./state";

/**
 * Holds the current game. Commands mutate `state` through the rules, then call `commit()`;
 * mediators listen to `changed` and refresh their views.
 */
export class GameModel {
  readonly changed = new Signal<void>();
  readonly loaded = new Signal<GameState>();
  readonly logged = new Signal<string>();

  #state: GameState | null = null;

  get active(): boolean {
    return this.#state !== null;
  }

  get state(): GameState {
    if (!this.#state) throw new Error("No game is running");
    return this.#state;
  }

  get maybeState(): GameState | null {
    return this.#state;
  }

  load(state: GameState): void {
    this.#state = state;
    this.loaded.dispatch(state);
    this.changed.dispatch();
  }

  commit(): void {
    if (this.#state) this.changed.dispatch();
  }

  hero(player: PlayerId): Hero | null {
    return this.#state ? activeHero(this.#state, player) : null;
  }

  log(text: string): void {
    const state = this.state;
    state.log.unshift(`Day ${state.day}: ${text}`);
    state.log.length = Math.min(state.log.length, 40);
    this.logged.dispatch(text);
  }
}
