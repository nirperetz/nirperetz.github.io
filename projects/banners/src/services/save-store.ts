import type { Content } from "../content/types";
import { isCompatibleSave } from "../model/new-game";
import type { NetRole } from "../model/session-model";
import type { GameMode, GameState } from "../model/state";

/** Saved games and lobby choices in localStorage. Every access survives storage being blocked. */
export class SaveStore {
  readonly #content: Content;

  constructor(content: Content) {
    this.#content = content;
  }

  static key(mode: GameMode, online?: { code: string; role: NetRole }): string {
    if (mode === "online" && online) return `vale-online-${online.code}-${online.role}`;
    return mode === "hotseat" ? "vale-hotseat-v5" : "vale-save-v5";
  }

  load(key: string): GameState | null {
    const value = this.#read<unknown>(key);
    return isCompatibleSave(this.#content, value) ? value : null;
  }

  save(key: string, state: GameState): void {
    this.#write(key, state);
  }

  remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      /* storage unavailable */
    }
  }

  get lastOnline(): { code: string; role: NetRole } | null {
    return this.#read("vale-online-last");
  }

  set lastOnline(value: { code: string; role: NetRole } | null) {
    this.#write("vale-online-last", value);
  }

  get lobbySettings(): { difficulty: string; mapSize: string; players: number } | null {
    return this.#read("vale-settings");
  }

  set lobbySettings(value: { difficulty: string; mapSize: string; players: number } | null) {
    this.#write("vale-settings", value);
  }

  get lobbyPicks(): [string, string] | null {
    return this.#read("vale-pick");
  }

  set lobbyPicks(value: [string, string] | null) {
    this.#write("vale-pick", value);
  }

  #read<T>(key: string): T | null {
    try {
      return JSON.parse(localStorage.getItem(key) ?? "null") as T | null;
    } catch {
      return null;
    }
  }

  #write(key: string, value: unknown): void {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable or full */
    }
  }
}
