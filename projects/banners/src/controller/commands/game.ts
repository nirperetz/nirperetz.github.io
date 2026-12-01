import { createGame } from "../../model/new-game";
import { activeHero, weekOf } from "../../model/rules/world";
import type { Context, Intents } from "../context";
import { factionName, playerName } from "../text";
import { persist } from "./persist";
import { centerOnPlayer } from "./turns";

/** Starting and resuming games. */

export async function startGame(
  ctx: Context,
  { mode, setup, options }: Intents["game/start"],
): Promise<void> {
  const { content, game } = ctx;
  const state = createGame(content, mode, setup, undefined, options);
  const many = state.setup.length > 2;
  game.load(state);
  const hero = activeHero(state, 0);
  game.log(
    mode === "ai" && hero
      ? many
        ? `Day 1. ${hero.name} rides out from ${playerName(ctx, 0)}. ${state.setup.length - 1} rivals stand against you: take every castle to win.`
        : `Day 1. ${hero.name} rides out from ${playerName(ctx, 0)}. Take ${playerName(ctx, 1)} to win.`
      : many
        ? `Day 1. ${state.setup.length} banners march to war. The last one standing wins.`
        : `Day 1. ${playerName(ctx, 0)} and ${playerName(ctx, 1)} march to war. Capture the other’s castle to win.`,
  );
  persist(ctx);
  ctx.ui.closeOverlays();
  centerOnPlayer(ctx, 0);
  game.commit();
  if (mode === "hotseat")
    await ctx.ui.choose({
      title: `${playerName(ctx, 0)} begins`,
      body: [
        state.setup.map((_, p) => `Player ${p + 1} leads ${factionName(ctx, p)}.`).join(" "),
        "Press End turn to pass the device.",
      ],
      choices: [{ label: "Begin", tone: "primary" }],
    });
}

export function resumeGame(ctx: Context, { state }: Intents["game/resume"]): void {
  ctx.game.load(state);
  ctx.ui.closeOverlays();
  centerOnPlayer(ctx, ctx.session.viewer(state));
  ctx.ui.toast(`Week ${weekOf(state.day)}, day ${((state.day - 1) % 7) + 1}`);
}
