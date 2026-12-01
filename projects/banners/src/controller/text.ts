import type { BattleSide } from "../model/battle/state";
import { type PlayerId, setupOf } from "../model/state";
import type { Context } from "./context";

/** Names used in messages, shared by commands and mediators. */

export function playerName(ctx: Context, player: PlayerId): string {
  const setup = setupOf(ctx.game.state, player);
  return ctx.content.factions[setup.faction]?.castleName ?? `Player ${player + 1}`;
}

export function factionName(ctx: Context, player: PlayerId): string {
  const setup = setupOf(ctx.game.state, player);
  return ctx.content.factions[setup.faction]?.name ?? "";
}

export function sideName(ctx: Context, side: BattleSide): string {
  if (side.owner === null) return "The creatures";
  return playerName(ctx, side.owner);
}

export function waitingText(ctx: Context): string {
  const state = ctx.game.state;
  if (state.over) return "The game is over";
  if (state.mode === "online")
    return `Waiting for ${playerName(ctx, state.turn)} to finish their turn`;
  return "Not your turn";
}
