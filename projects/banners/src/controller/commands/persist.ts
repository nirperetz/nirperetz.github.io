import { SaveStore } from "../../services/save-store";
import type { Context } from "../context";

/** Saving locally and, online, sharing the state with the other player. */

export function saveKey(ctx: Context): string {
  const { session } = ctx;
  const state = ctx.game.state;
  return SaveStore.key(
    state.mode,
    session.netCode && session.netRole
      ? { code: session.netCode, role: session.netRole }
      : undefined,
  );
}

export function save(ctx: Context): void {
  const state = ctx.game.maybeState;
  if (!state) return;
  ctx.saves.save(saveKey(ctx), state);
  if (state.mode === "online" && ctx.session.netCode && ctx.session.netRole)
    ctx.saves.lastOnline = { code: ctx.session.netCode, role: ctx.session.netRole };
}

let timer: ReturnType<typeof setTimeout> | null = null;
let lastSent = 0;

/**
 * Online: sends the game state to the other player. Throttled while a hero walks so the
 * other screen sees smooth progress without flooding the channel; `immediate` flushes.
 */
export function share(ctx: Context, immediate = false): void {
  const state = ctx.game.maybeState;
  if (state?.mode !== "online") return;
  const send = () => {
    timer = null;
    lastSent = performance.now();
    state.revision++;
    save(ctx);
    ctx.net.send({ t: "state", state });
  };
  if (immediate) {
    if (timer) clearTimeout(timer);
    send();
  } else if (!timer) {
    timer = setTimeout(send, Math.max(0, 150 - (performance.now() - lastSent)));
  }
}

/** Saves and shares at the end of an action. */
export function persist(ctx: Context): void {
  save(ctx);
  share(ctx, true);
}
