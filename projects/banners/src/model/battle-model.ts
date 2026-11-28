import { type Deferred, deferred } from "../core/async";
import { Signal } from "../core/signal";
import type { BattleAction, BattleState, BattleSummary } from "./battle/state";

/**
 * The battle being shown on this screen. In a local battle the controller runs the rules on
 * `state`; in an online battle fought on the other player's screen, `state` is a mirror kept
 * up to date by snapshots.
 */
export class BattleModel {
  readonly opened = new Signal<void>();
  readonly changed = new Signal<void>();
  readonly closed = new Signal<void>();

  state: BattleState | null = null;
  /** "local": this browser runs the rules. "mirror": it shows a battle run elsewhere. */
  role: "local" | "mirror" = "local";
  /** The stack the player here must command now, or null. */
  awaiting: number | null = null;
  /** Lets the computer fight the player's stacks too. */
  auto = false;
  /** The latest line of the battle chronicle. */
  message = "";
  /** Filled in once the battle is over, for the result screen. */
  summary: BattleSummary | null = null;

  #input: Deferred<BattleAction> | null = null;

  get active(): boolean {
    return this.state !== null;
  }

  open(state: BattleState, role: "local" | "mirror"): void {
    Object.assign(this, { state, role, awaiting: null, auto: false, message: "", summary: null });
    this.opened.dispatch();
    this.changed.dispatch();
  }

  close(): void {
    this.state = null;
    this.awaiting = null;
    this.#input = null;
    this.closed.dispatch();
  }

  /** Waits until the player here chooses an action for `stackId`. */
  requestInput(stackId: number): Promise<BattleAction> {
    this.awaiting = stackId;
    this.#input = deferred<BattleAction>();
    this.changed.dispatch();
    return this.#input.promise;
  }

  /** Delivers the player's choice; ignored when no input is expected. */
  submit(action: BattleAction): boolean {
    const input = this.#input;
    if (!input) return false;
    this.#input = null;
    this.awaiting = null;
    this.changed.dispatch();
    input.resolve(action);
    return true;
  }

  say(message: string): void {
    this.message = message;
    this.changed.dispatch();
  }

  commit(): void {
    this.changed.dispatch();
  }
}
