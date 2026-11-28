import { chooseDestination, manageTown } from "../../model/adventure-ai";
import { transferArmy } from "../../model/rules/armies";
import { advanceDay } from "../../model/rules/economy";
import { reveal } from "../../model/rules/fog";
import { createHero, maxMana, maxMovement, skillBonus } from "../../model/rules/heroes";
import { findPaths, routeTo } from "../../model/rules/pathfinding";
import { castles, heroAt, weekOf } from "../../model/rules/world";
import { other, type PlayerId } from "../../model/state";
import type { Context } from "../context";
import { factionName, playerName } from "../text";
import { learnFromTown, walk } from "./adventure";
import { persist, saveKey } from "./persist";

/** Ending turns, the computer's turn, the calendar and the end of the game. */

export async function endTurn(ctx: Context): Promise<void> {
  const { game, session } = ctx;
  const state = game.state;
  if (!session.canAct(state)) return;
  if (state.mode === "ai") return endDayAgainstComputer(ctx);

  const next = other(state.turn);
  if (next === 0) startNewDay(ctx);
  state.turn = next;
  reveal(ctx.content, state, next);
  persist(ctx);
  checkGameOver(ctx);
  if (state.over) return;
  game.commit();
  if (state.mode === "online") {
    ctx.ui.toast(`${playerName(ctx, next)}’s turn`);
    return;
  }
  await ctx.ui.choose({
    title: `${playerName(ctx, next)}’s turn`,
    body: [
      `Pass the device to the player of ${factionName(ctx, next)}.`,
      `Day ${state.day}, week ${weekOf(state.day)}.`,
    ],
    choices: [{ label: "Begin my turn", tone: "primary" }],
    opaque: true,
  });
  centerOnPlayer(ctx, next);
  ctx.ui.turnBanner(next);
}

async function endDayAgainstComputer(ctx: Context): Promise<void> {
  const { game, session } = ctx;
  session.update({ busy: true });
  ctx.ui.toast("The enemy moves…");
  try {
    await runComputerTurn(ctx, 1);
  } catch (error) {
    console.error("The computer's turn failed", error);
  } finally {
    session.update({ busy: false });
  }
  startNewDay(ctx);
  reveal(ctx.content, game.state, 0);
  persist(ctx);
  checkGameOver(ctx);
  centerOnPlayer(ctx, 0);
  game.commit();
}

export function startNewDay(ctx: Context): void {
  const { content, game } = ctx;
  const state = game.state;
  const { newWeek } = advanceDay(content, state);
  for (const hero of state.heroes) {
    if (!hero) continue;
    hero.movement = maxMovement(content, hero);
    hero.mana = Math.min(
      maxMana(content, hero),
      hero.mana + content.rules.manaRegenPerDay + skillBonus(content, hero, "manaRegen"),
    );
  }
  if (newWeek) {
    game.log(`Week ${weekOf(state.day)} begins. Creatures in your dwellings multiply.`);
    ctx.ui.toast(`Week ${weekOf(state.day)} — new recruits available`);
  }
}

async function runComputerTurn(ctx: Context, player: PlayerId): Promise<void> {
  const { content, game } = ctx;
  const state = game.state;
  for (const castle of castles(state, player)) {
    manageTown(content, state, castle, player);
    const hero = state.heroes[player];
    if (hero && hero.x === castle.x && hero.y === castle.y) learnFromTown(ctx, hero, castle);
  }
  if (!state.heroes[player] && state.aiRespawnDay && state.day >= state.aiRespawnDay) {
    const home = castles(state, player)[0];
    if (home && !heroAt(state, home.x, home.y)) {
      const hero = createHero(content, state.setup[player].spareHero, player, home.x, home.y);
      state.heroes[player] = hero;
      transferArmy(home.garrison, hero.army);
      learnFromTown(ctx, hero, home);
      state.aiRespawnDay = 0;
      game.log(`A new enemy hero, ${hero.name}, rides from ${home.name}.`);
    }
  }
  const hero = state.heroes[player];
  if (!hero) return;
  for (
    let moves = 0;
    moves < 12 && state.heroes[player] === hero && hero.movement > 0 && !state.over;
    moves++
  ) {
    const paths = findPaths(content, state, hero);
    const target = chooseDestination(content, state, hero, paths);
    if (target === null) return;
    const before = hero.movement;
    await walk(ctx, hero, routeTo(paths, target));
    if (hero.movement === before) return;
  }
}

export function centerOnPlayer(ctx: Context, player: PlayerId): void {
  const state = ctx.game.state;
  const focus = state.heroes[player] ?? castles(state, player)[0];
  if (focus) ctx.ui.centerOn(focus.x, focus.y);
}

/** Ends the game once a side has lost (against the computer: castle and hero). */
export function checkGameOver(ctx: Context): void {
  const state = ctx.game.state;
  if (state.over) return;
  let loser: PlayerId | null = null;
  if (state.mode === "ai") {
    if (!castles(state, 1).length) loser = 1;
    else if (!castles(state, 0).length && !state.heroes[0]) loser = 0;
  } else {
    for (const p of [0, 1] as const) if (!castles(state, p).length) loser = p;
  }
  if (loser === null) return;
  state.over = { winner: other(loser), day: state.day };
  persist(ctx);
  void announceGameOver(ctx);
}

export async function announceGameOver(ctx: Context): Promise<void> {
  const state = ctx.game.state;
  const over = state.over;
  if (!over) return;
  const viewer = ctx.session.viewer(state);
  const { winner, day } = over;
  const [title, text] =
    state.mode === "hotseat"
      ? [
          `${playerName(ctx, winner)} wins`,
          `${factionName(ctx, winner)} hold the Vale after ${day} days.`,
        ]
      : winner === viewer
        ? [
            "Victory",
            `${playerName(ctx, other(winner))} has fallen on day ${day}. The Vale is yours.`,
          ]
        : ["Defeat", `${playerName(ctx, winner)} has taken your last stronghold on day ${day}.`];
  await ctx.ui.choose({
    title,
    body: [text],
    choices: [{ label: "Back to the lobby", tone: "primary" }],
  });
  ctx.saves.remove(saveKey(ctx));
  ctx.ui.showLobby();
}
