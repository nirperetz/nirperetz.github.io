import { type Deferred, deferred } from "../../core/async";
import { chooseAction, chooseSpell } from "../../model/battle/ai";
import { hexKey } from "../../model/battle/hex";
import {
  attackHexes,
  beginRound,
  canShoot,
  castableSpells,
  castSpell,
  createBattle,
  currentStack,
  isValidSpellTarget,
  MAX_ROUNDS,
  pathWithin,
  reachableHexes,
  retreat,
  splashTargets,
  stackById,
  strike,
  summarize,
  takeNextStack,
  unitOf,
} from "../../model/battle/rules";
import type {
  BattleAction,
  BattleStack,
  BattleState,
  BattleSummary,
  Combatant,
  Side,
  SpellResult,
  StrikeResult,
} from "../../model/battle/state";
import { addTroops } from "../../model/rules/armies";
import { skillBonus } from "../../model/rules/heroes";
import { castles } from "../../model/rules/world";
import type { Army, PlayerId } from "../../model/state";
import type { BattleFx } from "../../services/net/messages";
import type { Context } from "../context";
import { type BattlePresenter, instantPresenter } from "../ports";
import { sideName } from "../text";

/** Who decides for a side: a person at this screen, the computer, or the other online player. */
type Seat = "local" | "ai" | "remote";

/** The result of a fight, seen from the attacker. */
export interface FightResult {
  attackerWon: boolean;
  retreated: boolean;
  attackerArmy: Army;
  defenderArmy: Army;
  attackerXp: number;
  defenderXp: number;
}

interface Run {
  ctx: Context;
  battle: BattleState;
  seats: [Seat, Seat];
  /** Remote sides the other player handed to the computer, or that dropped out. */
  remoteAuto: [boolean, boolean];
  fx: BattlePresenter;
  shown: boolean;
}

let remoteAction: Deferred<BattleAction | null> | null = null;

/** Online: the other player's choice for their stack arrives here. */
export function deliverRemoteAction(action: BattleAction | null): void {
  const pending = remoteAction;
  remoteAction = null;
  pending?.resolve(action);
}

const lower = (s: string) => s.toLowerCase();

/** Fights a battle between two armies and reports the outcome from the attacker's side. */
export async function fight(
  ctx: Context,
  attacker: Combatant,
  defender: Combatant,
): Promise<FightResult> {
  const { content, game, session } = ctx;
  const state = game.state;
  const viewer: PlayerId = session.isHuman(state, state.turn) ? state.turn : 0;
  const shown = session.isHuman(state, attacker.owner) || session.isHuman(state, defender.owner);
  // The player at the screen always fights from the left.
  const swap = defender.owner === viewer && attacker.owner !== viewer;
  const [left, right] = swap ? [defender, attacker] : [attacker, defender];

  const battle = createBattle(content, left, right, Math.random);
  const seatOf = (c: Combatant): Seat =>
    c.owner === null || !session.isHuman(state, c.owner)
      ? "ai"
      : state.mode === "online" && c.owner !== session.viewer(state)
        ? "remote"
        : "local";
  const seats: [Seat, Seat] = [seatOf(left), seatOf(right)];
  const summary = await runBattle(ctx, battle, seats, shown, swap);

  const attackerSide: Side = swap ? 1 : 0;
  const defenderSide: Side = swap ? 0 : 1;
  const result: FightResult = {
    attackerWon: summary.outcome.winner === attackerSide,
    retreated: summary.outcome.retreated !== null,
    attackerArmy: summary.survivors[attackerSide],
    defenderArmy: summary.survivors[defenderSide],
    attackerXp: summary.xp[attackerSide],
    defenderXp: summary.xp[defenderSide],
  };
  raiseDead(
    ctx,
    result.attackerWon ? attacker : defender,
    summary.slain[result.attackerWon ? defenderSide : attackerSide],
    summary,
  );
  return result;
}

/**
 * Necromancy: a winning hero raises some of the slain foes as skeletons. The share is the hero's
 * necromancy (skills and specialty) plus the best charnel pit among their towns.
 */
function raiseDead(ctx: Context, winner: Combatant, slain: number, summary: BattleSummary): void {
  const { content, game } = ctx;
  if (!winner.hero || winner.owner === null || summary.outcome.retreated !== null) return;
  const pits = castles(game.state, winner.owner).flatMap((c) =>
    content.buildings.filter((b) => b.raiseDead && c.built[b.id]).map((b) => b.raiseDead),
  );
  const pct = Math.max(0, ...pits) + skillBonus(content, winner.hero, "necromancy");
  const unit = content.units[content.rules.necromancyUnit];
  const raised = Math.floor((slain * pct) / 100);
  if (!unit || raised <= 0) return;
  const army = summary.outcome.winner === 0 ? summary.survivors[0] : summary.survivors[1];
  if (!addTroops(army, unit.id, raised)) return;
  game.log(`${winner.hero.name} raises ${raised} ${lower(unit.name)} from the fallen.`);
  if (ctx.session.isLocal(game.state, winner.owner))
    ctx.ui.toast(`Necromancy: ${raised} ${lower(unit.name)} rise to join you`);
}

async function runBattle(
  ctx: Context,
  battle: BattleState,
  seats: [Seat, Seat],
  shown: boolean,
  defending: boolean,
): Promise<BattleSummary> {
  const remote = seats.includes("remote");
  const fx = shown
    ? remote
      ? broadcastPresenter(ctx, ctx.battleView)
      : ctx.battleView
    : instantPresenter;
  const run: Run = { ctx, battle, seats, remoteAuto: [false, false], fx, shown };

  if (shown) {
    ctx.battle.open(battle, "local");
    ctx.battle.say(
      defending
        ? "You are attacked! Defend your army."
        : "Battle begins. Click a hex to move, an enemy to attack.",
    );
  }
  if (remote) ctx.net.send({ t: "battle-open", battle });

  while (!battle.outcome) {
    beginRound(ctx.content, battle);
    for (
      let stack = takeNextStack(battle);
      stack && !battle.outcome;
      stack = takeNextStack(battle)
    ) {
      publish(run);
      await stackTurn(run, stack);
    }
    if (battle.round > MAX_ROUNDS && !battle.outcome)
      battle.outcome = { winner: 1, retreated: null };
  }
  battle.current = null;
  publish(run);

  const summary = summarize(ctx.content, battle);
  if (shown) {
    ctx.battle.summary = summary;
    const localSides = ([0, 1] as const).filter((s) => seats[s] === "local");
    const report = resultReport(
      ctx,
      battle,
      summary,
      localSides.length === 2 ? null : (localSides[0] ?? 0),
    );
    if (remote) {
      const remoteSide = seats.indexOf("remote") as Side;
      const theirs = resultReport(ctx, battle, summary, remoteSide);
      ctx.net.send({ t: "battle-close", title: theirs.title, lines: theirs.lines });
    }
    await ctx.ui.choose({
      title: report.title,
      body: report.lines,
      choices: [{ label: "Continue", tone: "primary" }],
    });
    ctx.battle.close();
  }
  return summary;
}

/** Keeps the local view and, online, the other player's mirror up to date. */
function publish(run: Run): void {
  if (run.shown) run.ctx.battle.commit();
  if (run.seats.includes("remote"))
    run.ctx.net.send({ t: "battle-state", battle: run.battle, message: run.ctx.battle.message });
}

function say(run: Run, text: string): void {
  if (!run.shown) return;
  run.ctx.battle.say(text);
}

async function stackTurn(run: Run, stack: BattleStack): Promise<void> {
  const { ctx, battle } = run;
  for (;;) {
    let action = await decide(run, stack);
    if (action.type === "cast") {
      await performCast(run, stack.side, action.spell, action.target);
      if (battle.outcome) return;
      publish(run);
      continue; // casting is the hero's act; the stack still takes its turn
    }
    if (action.type === "auto") {
      if (run.seats[stack.side] === "local") ctx.battle.auto = true;
      else run.remoteAuto[stack.side] = true;
      action = chooseAction(ctx.content, battle, stack);
    }
    await perform(run, stack, action);
    return;
  }
}

async function decide(run: Run, stack: BattleStack): Promise<BattleAction> {
  const { ctx, battle } = run;
  const seat = run.seats[stack.side];
  if (seat === "local" && !ctx.battle.auto) {
    const unit = unitOf(ctx.content, stack);
    say(run, `${unit.name} (${stack.count}) — your move.`);
    return ctx.battle.requestInput(stack.id);
  }
  if (seat === "remote" && !run.remoteAuto[stack.side] && ctx.net.open) {
    remoteAction = deferred();
    const pending = remoteAction.promise;
    ctx.net.send({ t: "battle-turn", stack: stack.id });
    say(
      run,
      `Waiting for ${sideName(ctx, battle.sides[stack.side])} to command the ${lower(unitOf(ctx.content, stack).name)}…`,
    );
    const action = await pending;
    if (action) return action;
    run.remoteAuto[stack.side] = true;
  }
  if (run.shown) await run.fx.pause(220);
  return (
    chooseSpell(ctx.content, battle, stack.side, Math.random) ??
    chooseAction(ctx.content, battle, stack)
  );
}

async function perform(run: Run, stack: BattleStack, action: BattleAction): Promise<void> {
  const { ctx, battle } = run;
  switch (action.type) {
    case "move":
      await moveStack(run, stack, hexKey(battle.columns, action.col, action.row));
      return;
    case "melee": {
      const target = stackById(battle, action.target);
      if (!target || target.count <= 0) return;
      const reach = reachableHexes(ctx.content, battle, stack);
      if (!attackHexes(battle, reach, stack, target).includes(action.from)) return;
      await moveStack(run, stack, action.from);
      const unit = unitOf(ctx.content, stack);
      const swing = async () => {
        const splashed = splashTargets(ctx.content, battle, stack, target);
        await exchange(run, stack, target, false);
        for (const victim of splashed)
          if (victim.count > 0) await scorch(run, stack, victim, false);
      };
      await swing();
      const fighting = () => target.count > 0 && stack.count > 0 && !battle.outcome;
      if (fighting() && target.retaliations > 0 && !unit.unanswered) {
        target.retaliations--;
        await exchange(run, target, stack, false);
      }
      if (unit.doubleStrike && fighting()) await swing();
      return;
    }
    case "shoot": {
      const target = stackById(battle, action.target);
      const unit = unitOf(ctx.content, stack);
      const volley = async () => {
        if (!target || target.count <= 0 || battle.outcome || !canShoot(ctx.content, battle, stack))
          return;
        const splashed = splashTargets(ctx.content, battle, stack, target, true);
        await exchange(run, stack, target, true);
        for (const victim of splashed) if (victim.count > 0) await scorch(run, stack, victim, true);
      };
      await volley();
      if (unit.doubleStrike) await volley();
      return;
    }
    case "wait":
      if (!stack.waited) {
        stack.waited = true;
        battle.queue.push(stack.id);
      }
      return;
    case "defend":
      stack.defending = true;
      say(run, `${unitOf(ctx.content, stack).name} take a defensive stance.`);
      return;
    case "retreat":
      retreat(battle, stack.side);
      return;
    case "cast":
    case "auto":
      return;
  }
}

async function moveStack(run: Run, stack: BattleStack, target: number): Promise<void> {
  const { battle } = run;
  if (target === hexKey(battle.columns, stack.col, stack.row)) return;
  const reach = reachableHexes(run.ctx.content, battle, stack);
  const path = pathWithin(battle, reach, target);
  if (!path.length) return;
  await run.fx.move(stack, path);
  const end = path[path.length - 1];
  if (end) Object.assign(stack, { col: end.col, row: end.row });
  stack.moved += reach.get(target)?.distance ?? path.length;
}

/** The battle log line for one strike. */
function strikeLine(run: Run, attacker: BattleStack, target: BattleStack, r: StrikeResult): string {
  const a = unitOf(run.ctx.content, attacker);
  const t = lower(unitOf(run.ctx.content, target).name);
  if (r.evaded) return `The ${t} evade the ${a.name.toLowerCase()}!`;
  const charged = !r.ranged && a.charge > 0 && attacker.moved > 0;
  const verb = r.ranged
    ? "shoot"
    : charged
      ? `charge ${attacker.moved} hexes and strike`
      : "strike";
  const parts = [`${r.deathblow ? "Deathblow! " : ""}${a.name} ${verb} for ${r.damage} damage`];
  if (r.killed) parts.push(`${r.killed} ${t} perish`);
  if (r.drained) parts.push(`${r.drained} ${lower(a.name)} rise again`);
  return `${parts.join("; ")}.`;
}

async function exchange(
  run: Run,
  attacker: BattleStack,
  target: BattleStack,
  ranged: boolean,
): Promise<void> {
  const { ctx, battle } = run;
  await run.fx.attack(attacker, target, ranged);
  const result = strike(ctx.content, battle, attacker, target, ranged, Math.random);
  say(run, strikeLine(run, attacker, target, result));
  publish(run);
  await run.fx.impact(result);
}

/** A breath or extra head reaching a second stack: damage, no swing and no retaliation. */
async function scorch(
  run: Run,
  attacker: BattleStack,
  victim: BattleStack,
  ranged: boolean,
): Promise<void> {
  const { ctx, battle } = run;
  if (battle.outcome) return;
  const a = unitOf(ctx.content, attacker);
  const result = strike(ctx.content, battle, attacker, victim, ranged, Math.random, true);
  const t = lower(unitOf(ctx.content, victim).name);
  const how = ranged
    ? "The blast hits"
    : a.breath
      ? "Dragonfire scorches"
      : `${a.name} also strike`;
  say(
    run,
    result.evaded
      ? `The ${t} evade the ${ranged ? "blast" : "blow"}!`
      : `${how} the ${t} for ${result.damage}${result.killed ? `; ${result.killed} perish` : ""}.`,
  );
  publish(run);
  await run.fx.impact(result);
}

async function performCast(run: Run, side: Side, spellId: string, targetId: number): Promise<void> {
  const { ctx, battle } = run;
  const target = stackById(battle, targetId);
  const hero = battle.sides[side].hero;
  const spell = ctx.content.spells[spellId];
  if (!target || !hero || !spell) return;
  if (!castableSpells(ctx.content, battle, side).includes(spellId)) return;
  if (!isValidSpellTarget(ctx.content, side, spellId, target)) return;
  const result = castSpell(ctx.content, battle, side, spellId, target);
  say(run, castLine(run, hero.name, spellId, result));
  publish(run);
  await run.fx.spell(result);
}

/** The battle log line for a spell. */
function castLine(run: Run, caster: string, spellId: string, r: SpellResult): string {
  const { content } = run.ctx;
  const spell = content.spells[spellId];
  if (!spell) return "";
  const name = (id: number) => lower(unitOf(content, run.battle.stacks[id] as BattleStack).name);
  const many = r.hits.length > 1;
  const who = many ? `${r.hits.length} stacks` : `the ${name(r.target)}`;
  const amount = r.hits.reduce((n, h) => n + h.amount, 0);
  switch (spell.effect) {
    case "damage":
      return `${caster} casts ${spell.name}: ${amount} damage to ${who}${r.killed ? `; ${r.killed} perish` : ""}.`;
    case "heal":
      return `${caster} casts ${spell.name} on ${who} (+${amount} health).`;
    case "resurrect":
      return `${caster} casts ${spell.name}: ${amount} ${many ? "creatures" : name(r.target)} rise again.`;
    default:
      return `${caster} casts ${spell.name} on ${who}.`;
  }
}

/** Plays animations here and sends them to the other player's mirror. */
function broadcastPresenter(ctx: Context, local: BattlePresenter): BattlePresenter {
  const send = (fx: BattleFx) => ctx.net.send({ t: "battle-fx", fx });
  return {
    move: (stack, path) => {
      send({ kind: "move", stack: stack.id, path });
      return local.move(stack, path);
    },
    attack: (attacker, target, ranged) => {
      send({ kind: "attack", attacker: attacker.id, target: target.id, ranged });
      return local.attack(attacker, target, ranged);
    },
    impact: (result) => {
      send({ kind: "impact", result });
      return local.impact(result);
    },
    spell: (result) => {
      send({ kind: "spell", result });
      return local.spell(result);
    },
    pause: (ms) => local.pause(ms),
  };
}

/** Title and lines of the result screen; `side` is the player reading it, null for both. */
function resultReport(
  ctx: Context,
  battle: BattleState,
  summary: BattleSummary,
  side: Side | null,
): { title: string; lines: string[] } {
  const losses = (s: Side) => summary.losses[s].join(", ") || "none";
  if (side === null) {
    const w = summary.outcome.winner;
    const who = (s: Side) => sideName(ctx, battle.sides[s]);
    return {
      title: `${who(w)} win${battle.sides[w].kind === "creatures" ? "" : "s"}`,
      lines: [`${who(0)} lose ${losses(0)}.`, `${who(1)} lose ${losses(1)}.`],
    };
  }
  const won = summary.outcome.winner === side;
  const enemy: Side = side === 0 ? 1 : 0;
  const xp =
    summary.xp[side] + (battle.sides[enemy].hero ? ctx.content.rules.heroBattleXpBonus : 0);
  return {
    title: summary.outcome.retreated === side ? "Retreat" : won ? "Victory" : "Defeat",
    lines: [
      `Your losses: ${losses(side)}.`,
      `Enemy losses: ${losses(enemy)}.`,
      ...(won ? [`Experience gained: ${xp}.`] : []),
    ],
  };
}

/** For the battle screen: the action a click on a hex would trigger for the current stack. */
export function planAt(
  ctx: Context,
  col: number,
  row: number,
  pointer: { x: number; y: number },
  hexCenter: (col: number, row: number) => { x: number; y: number },
  pendingSpell: string | null,
): BattleAction | null {
  const battle = ctx.battle.state;
  const stack = battle ? currentStack(battle) : undefined;
  if (!battle || !stack || ctx.battle.awaiting !== stack.id) return null;
  const target = battle.stacks.find((s) => s.count > 0 && s.col === col && s.row === row);
  if (pendingSpell) {
    return target && isValidSpellTarget(ctx.content, stack.side, pendingSpell, target)
      ? { type: "cast", spell: pendingSpell, target: target.id }
      : null;
  }
  const reach = reachableHexes(ctx.content, battle, stack);
  if (target && target.side !== stack.side) {
    if (canShoot(ctx.content, battle, stack)) return { type: "shoot", target: target.id };
    // Strike from the free neighbouring hex closest to the pointer.
    let best: number | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const k of attackHexes(battle, reach, stack, target)) {
      const c = hexCenter(k % battle.columns, Math.floor(k / battle.columns));
      const d = Math.hypot(c.x - pointer.x, c.y - pointer.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = k;
      }
    }
    return best === null ? null : { type: "melee", target: target.id, from: best };
  }
  if (!target && reach.has(hexKey(battle.columns, col, row))) return { type: "move", col, row };
  return null;
}
