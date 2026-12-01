import type { Hex } from "../model/battle/hex";
import type { BattleStack, SpellResult, StrikeResult } from "../model/battle/state";
import type { Castle, Hero, PlayerId } from "../model/state";

/**
 * Ports: what commands need from the outside world, described as interfaces.
 * The view layer implements them (see view/ui-adapter.ts), so commands never touch the DOM
 * and can run headless in tests with a stub.
 */

export type Tone = "primary" | "secondary" | "accent" | "ghost" | "danger";

export interface Choice {
  label: string;
  tone?: Tone;
}

export interface Prompt {
  title: string;
  /** Paragraphs of plain text. */
  body: string[];
  choices: Choice[];
  /** An icon or portrait shown beside the title. */
  image?: string | null;
  /** Hides the map behind an opaque curtain (hot-seat hand-over). */
  opaque?: boolean;
}

/** The end of a campaign, as the player at this screen sees it. */
export interface Ending {
  victory: boolean;
  /** Whose banner the screen shows: the winner, or the player who lost. */
  player: PlayerId;
  title: string;
  subtitle: string;
  quip: string;
  /** Hero ids to show; the fallen hero when none are left. */
  heroes: string[];
  stats: { label: string; value: number | string }[];
}

export interface UiPort {
  /** Asks the player to pick one option; resolves with its index. */
  choose(prompt: Prompt): Promise<number>;
  toast(text: string): void;
  openTown(castle: Castle): void;
  /** Opens the skill tree; resolves when it is closed. */
  openSkills(hero: Hero): Promise<void>;
  centerOn(x: number, y: number): void;
  showLobby(): void;
  showInvite(code: string, link: string): void;
  closeOverlays(): void;
  turnBanner(player: PlayerId): void;
  /** Plays the victory or defeat screen; resolves when the player leaves it. */
  ending(ending: Ending): Promise<void>;
}

/** Plays battle animations. Every method resolves when its animation is done. */
export interface BattlePresenter {
  move(stack: BattleStack, path: Hex[]): Promise<void>;
  attack(attacker: BattleStack, target: BattleStack, ranged: boolean): Promise<void>;
  impact(result: StrikeResult): Promise<void>;
  spell(result: SpellResult): Promise<void>;
  pause(ms: number): Promise<void>;
}

/** For battles nobody here watches: everything completes at once. */
export const instantPresenter: BattlePresenter = {
  move: async () => {},
  attack: async () => {},
  impact: async () => {},
  spell: async () => {},
  pause: async () => {},
};
