import { stackById } from "../../model/battle/rules";
import { createGame } from "../../model/new-game";
import type { GameState } from "../../model/state";
import type { BattleFx } from "../../services/net/messages";
import { NetService } from "../../services/net/net-service";
import { SaveStore } from "../../services/save-store";
import { deliverRemoteAction } from "../battle/runner";
import type { Context, Intents } from "../context";
import { playerName } from "../text";
import { save, share } from "./persist";
import { announceGameOver, centerOnPlayer } from "./turns";

/**
 * Online play. Both browsers hold the full game; whoever acts sends the new state, and the
 * higher revision wins. Battles run on the attacker's browser and are mirrored on the other.
 */

export function inviteLink(code: string): string {
  const url = new URL(location.href);
  url.search = `?join=${code}${url.searchParams.get("net") === "local" ? "&net=local" : ""}`;
  url.hash = "";
  return url.toString();
}

export function hostGame(
  ctx: Context,
  { code, setup, resume, options }: Intents["online/host"],
): void {
  ctx.session.update({ netRole: "host", netCode: code, netStatus: "connecting" });
  ctx.net.host(code);
  const state =
    resume ??
    createGame(ctx.content, "online", setup?.slice(0, 2) ?? undefined, undefined, options);
  ctx.game.load(state);
  if (!resume) ctx.game.log(`Day 1. ${playerName(ctx, 0)} and ${playerName(ctx, 1)} march to war.`);
  save(ctx);
  centerOnPlayer(ctx, 0);
  ctx.ui.showInvite(code, inviteLink(code));
}

export function joinGame(ctx: Context, { code }: Intents["online/join"]): void {
  ctx.session.update({ netRole: "guest", netCode: code, netStatus: "connecting" });
  const saved = ctx.saves.load(SaveStore.key("online", { code, role: "guest" }));
  if (saved) {
    ctx.game.load(saved);
    centerOnPlayer(ctx, 1);
  }
  ctx.net.join(code);
}

function receiveState(ctx: Context, incoming: GameState): void {
  const { game, session } = ctx;
  if (ctx.battle.active && ctx.battle.role === "local") return; // our own battle owns the state
  const current = game.maybeState;
  if (current && current.seed === incoming.seed && incoming.revision < current.revision) {
    share(ctx, true); // they are behind
    return;
  }
  const wasMyTurn = current ? session.isMyTurn(current) : false;
  const first = !current || current.seed !== incoming.seed;
  game.load(incoming);
  save(ctx);
  if (first) {
    ctx.ui.closeOverlays();
    centerOnPlayer(ctx, session.viewer(incoming));
  }
  if (incoming.over) {
    void announceGameOver(ctx);
    return;
  }
  if (!wasMyTurn && session.isMyTurn(incoming)) {
    ctx.ui.toast("Your turn!");
    centerOnPlayer(ctx, session.viewer(incoming));
    ctx.ui.turnBanner(session.viewer(incoming));
  }
}

async function playFx(ctx: Context, fx: BattleFx): Promise<void> {
  const battle = ctx.battle.state;
  if (!battle) return;
  const view = ctx.battleView;
  if (fx.kind === "move") {
    const stack = stackById(battle, fx.stack);
    if (stack) await view.move(stack, fx.path);
  } else if (fx.kind === "attack") {
    const a = stackById(battle, fx.attacker);
    const t = stackById(battle, fx.target);
    if (a && t) await view.attack(a, t, fx.ranged);
  } else if (fx.kind === "impact") await view.impact(fx.result);
  else await view.spell(fx.result);
}

/** Wires network messages to the models. Called once at start-up. */
export function installOnline(ctx: Context): void {
  const { net, session, battle, game } = ctx;

  net.on("state", (m) => receiveState(ctx, m.state));
  net.on("need-state", () => share(ctx, true));
  net.on("hello", (m) => {
    const state = game.maybeState;
    if (!state) return;
    if (m.seed === state.seed && m.revision > state.revision) net.send({ t: "need-state" });
    else share(ctx, true);
    ctx.ui.closeOverlays();
    ctx.ui.toast("Your friend has joined");
  });

  net.on("battle-open", (m) => battle.open(m.battle, "mirror"));
  net.on("battle-state", (m) => {
    if (battle.role !== "mirror" || !battle.active) return;
    battle.state = m.battle;
    if (battle.awaiting === null) battle.message = m.message;
    battle.commit();
  });
  net.on("battle-fx", (m) => {
    if (battle.role === "mirror") void playFx(ctx, m.fx);
  });
  net.on("battle-turn", (m) => {
    if (battle.role !== "mirror") return;
    if (battle.auto) {
      net.send({ t: "battle-action", action: { type: "auto" } });
      return;
    }
    battle.say("Your move.");
    void battle.requestInput(m.stack).then((action) => net.send({ t: "battle-action", action }));
  });
  net.on("battle-action", (m) => deliverRemoteAction(m.action));
  net.on("battle-close", async (m) => {
    if (battle.role !== "mirror") return;
    await ctx.ui.choose({
      title: m.title,
      body: m.lines,
      choices: [{ label: "Continue", tone: "primary" }],
    });
    battle.close();
  });

  net.status.add((event) => {
    if (event === "open") {
      session.update({ netStatus: "connected" });
      ctx.ui.toast("Connected to your friend");
      const state = game.maybeState;
      if (session.netRole === "guest")
        net.send({ t: "hello", revision: state?.revision ?? 0, seed: state?.seed ?? null });
    } else if (event === "closed") {
      session.update({ netStatus: "lost" });
      ctx.ui.toast("Your friend disconnected");
      deliverRemoteAction(null);
    } else if (event === "ready") session.update({ netStatus: "waiting" });
    else if (event === "unreachable") session.update({ netStatus: "connecting" });
    else if (event === "trouble") ctx.ui.toast("Connection trouble — retrying");
  });
}

export const newGameCode = (): string => NetService.newCode();
