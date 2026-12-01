import { chooseDestination, manageTown } from "../../model/adventure-ai";
import { transferArmy } from "../../model/rules/armies";
import { advanceDay } from "../../model/rules/economy";
import { reveal } from "../../model/rules/fog";
import { createHero, maxMana, maxMovement, skillBonus } from "../../model/rules/heroes";
import { findPaths, routeTo } from "../../model/rules/pathfinding";
import { hire, tavernHeroes } from "../../model/rules/tavern";
import {
  activeHero,
  castles,
  heroAt,
  heroesOf,
  heroInCastle,
  weekOf,
} from "../../model/rules/world";
import { type PlayerId, playersOf, purseOf, setupOf } from "../../model/state";
import type { Context } from "../context";
import { factionName, playerName } from "../text";
import { learnFromTown, walk } from "./adventure";
import { persist, saveKey } from "./persist";

/** Ending turns, the computer's turn, the calendar and the end of the game. */

/** Players still in the game, in seat order. */
const standing = (ctx: Context): PlayerId[] =>
  playersOf(ctx.game.state).filter((p) => !ctx.game.state.eliminated[p]);

export async function endTurn(ctx: Context): Promise<void> {
  const { game, session } = ctx;
  const state = game.state;
  if (!session.canAct(state)) return;
  if (state.mode === "ai") return endDayAgainstComputer(ctx);

  // The next player still standing; going round past the last seat starts a new day.
  const alive = standing(ctx);
  const next = alive.find((p) => p > state.turn) ?? alive[0] ?? 0;
  if (next <= state.turn) startNewDay(ctx);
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
  ctx.ui.toast(standing(ctx).length > 2 ? "The enemies move…" : "The enemy moves…");
  try {
    for (const player of standing(ctx)) {
      if (!setupOf(game.state, player).computer || game.state.over) continue;
      await runComputerTurn(ctx, player);
      checkGameOver(ctx);
    }
  } catch (error) {
    console.error("The computer's turn failed", error);
  } finally {
    session.update({ busy: false });
  }
  if (game.state.over) return;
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
    const hero = heroInCastle(state, castle);
    if (hero) learnFromTown(ctx, hero, castle);
  }
  const respawn = state.aiRespawnDay[player] ?? 0;
  if (!heroesOf(state, player).length && respawn && state.day >= respawn) {
    const home = castles(state, player)[0];
    const spare = setupOf(state, player).spareHero;
    if (home && !heroAt(state, home.x, home.y) && !state.heroes.some((h) => h.id === spare)) {
      const hero = createHero(content, spare, player, home.x, home.y);
      state.heroes.push(hero);
      transferArmy(home.garrison, hero.army);
      learnFromTown(ctx, hero, home);
      state.aiRespawnDay[player] = 0;
      game.log(`A new enemy hero, ${hero.name}, rides from ${home.name}.`);
    }
  }
  hireForComputer(ctx, player);
  for (const hero of [...heroesOf(state, player)]) {
    for (
      let moves = 0;
      moves < 12 && state.heroes.includes(hero) && hero.movement > 0 && !state.over;
      moves++
    ) {
      const paths = findPaths(content, state, hero);
      const target = chooseDestination(content, state, hero, paths);
      if (target === null) break;
      const before = hero.movement;
      await walk(ctx, hero, routeTo(paths, target));
      if (hero.movement === before) break;
    }
  }
}

/** Once its first hero is strong and the treasury full, the computer hires more heroes. */
function hireForComputer(ctx: Context, player: PlayerId): void {
  const { content, game } = ctx;
  const state = game.state;
  const { ai, heroHireCost } = content.rules;
  if (state.day < 3 || heroesOf(state, player).length >= ai.maxHeroes) return;
  if (purseOf(state, player).gold < heroHireCost + 3000) return;
  for (const castle of castles(state, player)) {
    const offer = tavernHeroes(content, state, castle)[0];
    if (!offer) continue;
    const hero = hire(content, state, player, castle, offer.id);
    if (!hero) continue;
    if (hero.x === castle.x && hero.y === castle.y) learnFromTown(ctx, hero, castle);
    game.log(`The enemy hires another hero, ${hero.name}.`);
    return;
  }
}

export function centerOnPlayer(ctx: Context, player: PlayerId): void {
  const state = ctx.game.state;
  const focus = activeHero(state, player) ?? castles(state, player)[0];
  if (focus) ctx.ui.centerOn(focus.x, focus.y);
}

/**
 * Knocks out players who have lost their last castle (a person against the computer fights on
 * while a hero is left), and ends the game when one side remains.
 */
export function checkGameOver(ctx: Context): void {
  const { game } = ctx;
  const state = game.state;
  if (state.over) return;
  for (const p of playersOf(state)) {
    if (state.eliminated[p] || castles(state, p).length) continue;
    const fightsOn =
      state.mode === "ai" && !setupOf(state, p).computer && heroesOf(state, p).length;
    if (fightsOn) continue;
    state.eliminated[p] = true;
    for (const hero of heroesOf(state, p)) state.heroes.splice(state.heroes.indexOf(hero), 1);
    if (playersOf(state).length > 2) {
      game.log(`${playerName(ctx, p)} is defeated.`);
      ctx.ui.toast(`${playerName(ctx, p)} is out of the war`);
    }
  }
  const alive = standing(ctx);
  let winner: PlayerId | null = null;
  if (state.mode === "ai") {
    if (state.eliminated[0]) winner = alive[0] ?? 1;
    else if (alive.length === 1) winner = 0;
  } else if (alive.length <= 1) winner = alive[0] ?? 0;
  if (winner === null) return;
  state.over = { winner, day: state.day };
  persist(ctx);
  void announceGameOver(ctx);
}

const VICTORY_QUIPS = [
  "The bards are already arguing over who gets to rhyme your name.",
  "Your horse demands a raise. Grant it; it earned one.",
  "Somewhere, a goblin is writing a very angry letter.",
  "The feast will last a week. The cleaning, a month.",
  "Peace returns to the Vale, and with it, paperwork.",
];

const DEFEAT_QUIPS = [
  "Even the crows feel a little sorry for you.",
  "History is written by the winners. You get a footnote.",
  "Your banner has been folded neatly and put in a drawer.",
  "The tavern keeper says your tab is still open.",
  "Rest now. The Vale will need you again someday.",
];

const pick = (list: string[]): string => list[Math.floor(Math.random() * list.length)] ?? "";

export async function announceGameOver(ctx: Context): Promise<void> {
  const state = ctx.game.state;
  const over = state.over;
  if (!over) return;
  const viewer = ctx.session.viewer(state);
  const { winner, day } = over;
  const victory = state.mode === "hotseat" || winner === viewer;
  const shown = victory ? winner : viewer;
  const [title, subtitle] =
    state.mode === "hotseat"
      ? [
          `${playerName(ctx, winner)} wins!`,
          `${factionName(ctx, winner)} hold the Vale after ${day} days.`,
        ]
      : victory
        ? [
            "Victory!",
            playersOf(state).length > 2
              ? `Every rival has fallen by day ${day}. The Vale is yours.`
              : `${playerName(ctx, playersOf(state).find((p) => p !== winner) ?? 1)} has fallen on day ${day}. The Vale is yours.`,
          ]
        : ["Defeat", `${playerName(ctx, winner)} has taken your last stronghold on day ${day}.`];
  const heroes = heroesOf(state, shown).map((h) => h.id);
  const army = (list: (null | { count: number })[]) =>
    list.reduce((n, s) => n + (s?.count ?? 0), 0);
  const creatures =
    heroesOf(state, shown).reduce((n, h) => n + army(h.army), 0) +
    castles(state, shown).reduce((n, c) => n + army(c.garrison), 0);
  const mines = state.objects.filter((o) => o.kind === "mine" && o.owner === shown).length;
  await ctx.ui.ending({
    victory,
    player: shown,
    title,
    subtitle,
    quip: pick(victory ? VICTORY_QUIPS : DEFEAT_QUIPS),
    heroes: heroes.length ? heroes : [setupOf(state, shown).hero],
    stats: [
      { label: "Days", value: day },
      { label: "Towns", value: castles(state, shown).length },
      { label: "Heroes", value: heroesOf(state, shown).length },
      { label: "Creatures", value: creatures },
      { label: "Mines", value: mines },
      { label: "Gold", value: purseOf(state, shown).gold },
    ],
  });
  ctx.saves.remove(saveKey(ctx));
  ctx.ui.showLobby();
}
