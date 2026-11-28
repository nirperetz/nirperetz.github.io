import type { Context, Intents } from "../context";

/** The player's battle orders. The runner (or, online, the other browser) is waiting on them. */

export function act(ctx: Context, action: Intents["battle/act"]): void {
  ctx.battle.submit(action);
}

export function toggleAuto(ctx: Context): void {
  const { battle } = ctx;
  if (battle.role === "mirror") {
    // The other browser runs this battle; auto hands our stacks to its AI for good.
    battle.auto = true;
    battle.submit({ type: "auto" });
    battle.commit();
    return;
  }
  battle.auto = !battle.auto;
  battle.commit();
  if (battle.auto) battle.submit({ type: "auto" });
}
