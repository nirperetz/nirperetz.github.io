import type { Content, SpellEffect, UnitDef } from "../../content/types";
import { type Random, randomInt } from "../../core/random";
import { emptyArmy } from "../rules/armies";
import { heroSpellStrength, heroStat, skillBonus, spellCost, unitSpecialty } from "../rules/heroes";
import type { Army } from "../state";
import { type Hex, hexBeyond, hexDistance, hexFromKey, hexKey, hexNeighbors } from "./hex";
import type {
  BattleStack,
  BattleState,
  BattleSummary,
  Combatant,
  Side,
  SpellHit,
  SpellResult,
  StrikeResult,
} from "./state";

/** The rules of a hex battle. Every function is pure apart from mutating the state it is given. */

export const MAX_ROUNDS = 80;

export function unitOf(content: Content, stack: BattleStack): UnitDef {
  const unit = content.units[stack.unit];
  if (!unit) throw new Error(`Unknown unit "${stack.unit}"`);
  return unit;
}

export const liveStacks = (state: BattleState): BattleStack[] =>
  state.stacks.filter((s) => s.count > 0);

export const stackById = (state: BattleState, id: number): BattleStack | undefined =>
  state.stacks[id];

export const currentStack = (state: BattleState): BattleStack | undefined =>
  state.current === null ? undefined : state.stacks[state.current];

export const stackAt = (state: BattleState, col: number, row: number): BattleStack | undefined =>
  state.stacks.find((s) => s.count > 0 && s.col === col && s.row === row);

export const isObstacle = (state: BattleState, col: number, row: number): boolean =>
  state.obstacles.includes(hexKey(state.columns, col, row));

/** Rows that spread n stacks evenly down the field. */
const formationRows = (rows: number, n: number): number[] =>
  Array.from({ length: n }, (_, i) => Math.round(((i + 0.5) * rows) / n - 0.5));

export function createBattle(
  content: Content,
  left: Combatant,
  right: Combatant,
  rng: Random,
): BattleState {
  const { columns, rows, obstaclesMin, obstaclesMax } = content.rules.battle;
  const state: BattleState = {
    columns,
    rows,
    seed: randomInt(rng, 1, 1e6),
    sides: [
      { owner: left.owner, hero: left.hero, kind: left.kind },
      { owner: right.owner, hero: right.hero, kind: right.kind },
    ],
    stacks: [],
    obstacles: [],
    round: 0,
    queue: [],
    current: null,
    spellCast: [0, 0],
    outcome: null,
  };
  [left.army, right.army].forEach((army, sideIndex) => {
    const side = sideIndex as Side;
    const deployed = army.flatMap((s, slot) => (s && s.count > 0 ? [{ ...s, slot }] : []));
    const rowsUsed = formationRows(rows, deployed.length);
    // Tactics: a skilled commander deploys further forward.
    const hero = (side === 0 ? left : right).hero;
    const forward = Math.min(3, Math.max(0, skillBonus(content, hero, "tactics")));
    const extra = skillBonus(content, hero, "retaliation");
    deployed.forEach((s, i) => {
      const unit = content.units[s.unit];
      state.stacks.push({
        id: state.stacks.length,
        side,
        slot: s.slot,
        unit: s.unit,
        count: s.count,
        initialCount: s.count,
        hp: unit?.hp ?? 1,
        col: side === 0 ? forward : columns - 1 - forward,
        row: rowsUsed[i] ?? 0,
        shots: unit?.shots ?? 0,
        retaliations: (unit?.retaliations ?? content.rules.battle.retaliationsPerRound) + extra,
        defending: false,
        waited: false,
        speedBonus: 0,
        attackBonus: 0,
        defenseBonus: 0,
        shield: 0,
        blessed: false,
        moved: 0,
      });
    });
  });
  const obstacleCount = randomInt(rng, obstaclesMin, obstaclesMax);
  for (let i = 0; i < obstacleCount; i++) {
    const col = randomInt(rng, 2, columns - 3);
    const row = randomInt(rng, 0, rows - 1);
    const key = hexKey(columns, col, row);
    if (!stackAt(state, col, row) && !state.obstacles.includes(key)) state.obstacles.push(key);
  }
  updateOutcome(state);
  return state;
}

export const speedOf = (content: Content, state: BattleState, stack: BattleStack): number =>
  Math.max(
    1,
    unitOf(content, stack).speed +
      stack.speedBonus +
      skillBonus(content, state.sides[stack.side].hero, "speed") +
      unitSpecialty(content, state.sides[stack.side].hero, stack.unit).speed,
  );

/** Starts a round: refreshes retaliations, heals regenerators and orders the queue by speed. */
export function beginRound(content: Content, state: BattleState): void {
  state.round++;
  state.spellCast = [0, 0];
  for (const s of liveStacks(state)) {
    const hero = state.sides[s.side].hero;
    const unit = unitOf(content, s);
    s.retaliations =
      (unit.retaliations ?? content.rules.battle.retaliationsPerRound) +
      skillBonus(content, hero, "retaliation");
    s.waited = false;
    if (unit.regenerates) s.hp = unit.hp;
    // First aid patches up the top creature of every stack.
    else if (state.round > 1)
      s.hp = Math.min(unit.hp, s.hp + skillBonus(content, hero, "firstAid"));
  }
  state.queue = liveStacks(state)
    .sort((a, b) => speedOf(content, state, b) - speedOf(content, state, a) || a.side - b.side)
    .map((s) => s.id);
}

/** Pops the next living stack from the queue and makes it current. */
export function takeNextStack(state: BattleState): BattleStack | undefined {
  while (state.queue.length) {
    const stack = state.stacks[state.queue.shift() as number];
    if (stack && stack.count > 0) {
      state.current = stack.id;
      stack.defending = false;
      stack.moved = 0;
      return stack;
    }
  }
  state.current = null;
  return undefined;
}

/** Reachable hexes for a stack this turn, with the hex each was reached from. */
export type Reach = Map<number, { distance: number; from: number | null }>;

export function reachableHexes(content: Content, state: BattleState, stack: BattleStack): Reach {
  const speed = speedOf(content, state, stack);
  const start = hexKey(state.columns, stack.col, stack.row);
  const reach: Reach = new Map([[start, { distance: 0, from: null }]]);
  if (unitOf(content, stack).flying) {
    // Flyers go straight to any free hex in range, over rocks and other stacks.
    for (let row = 0; row < state.rows; row++)
      for (let col = 0; col < state.columns; col++) {
        const k = hexKey(state.columns, col, row);
        const distance = hexDistance(stack, { col, row });
        if (k === start || distance > speed) continue;
        if (isObstacle(state, col, row) || stackAt(state, col, row)) continue;
        reach.set(k, { distance, from: start });
      }
    return reach;
  }
  const frontier: Hex[] = [{ col: stack.col, row: stack.row }];
  for (let hex = frontier.shift(); hex; hex = frontier.shift()) {
    const key = hexKey(state.columns, hex.col, hex.row);
    const distance = reach.get(key)?.distance ?? 0;
    if (distance >= speed) continue;
    for (const n of hexNeighbors(state.columns, state.rows, hex.col, hex.row)) {
      const k = hexKey(state.columns, n.col, n.row);
      if (reach.has(k) || isObstacle(state, n.col, n.row) || stackAt(state, n.col, n.row)) continue;
      reach.set(k, { distance: distance + 1, from: key });
      frontier.push(n);
    }
  }
  return reach;
}

/** Hexes from the step after the stack's position up to `target`. */
export function pathWithin(state: BattleState, reach: Reach, target: number): Hex[] {
  const path: Hex[] = [];
  for (
    let k: number | null = target;
    k !== null && reach.get(k)?.from !== null;
    k = reach.get(k)?.from ?? null
  )
    path.unshift(hexFromKey(state.columns, k));
  return reach.has(target) ? path : [];
}

export const isAdjacentToEnemy = (state: BattleState, stack: BattleStack): boolean =>
  hexNeighbors(state.columns, state.rows, stack.col, stack.row).some((n) => {
    const other = stackAt(state, n.col, n.row);
    return !!other && other.side !== stack.side;
  });

export const canShoot = (content: Content, state: BattleState, stack: BattleStack): boolean =>
  unitOf(content, stack).shots > 0 && stack.shots > 0 && !isAdjacentToEnemy(state, stack);

/** Hexes next to `target` from which `stack` can strike it this turn. */
export function attackHexes(
  state: BattleState,
  reach: Reach,
  stack: BattleStack,
  target: BattleStack,
): number[] {
  const here = hexKey(state.columns, stack.col, stack.row);
  return hexNeighbors(state.columns, state.rows, target.col, target.row)
    .map((n) => hexKey(state.columns, n.col, n.row))
    .filter((k) => k === here || reach.has(k));
}

/**
 * The other stacks a melee strike also hits: the enemy behind the target for fire breath,
 * every other adjacent enemy for a many-headed beast. They do not strike back.
 */
export function splashTargets(
  content: Content,
  state: BattleState,
  attacker: BattleStack,
  target: BattleStack,
  ranged = false,
): BattleStack[] {
  const unit = unitOf(content, attacker);
  const hit: BattleStack[] = [];
  if (ranged) {
    if (unit.blast)
      for (const n of hexNeighbors(state.columns, state.rows, target.col, target.row)) {
        const other = stackAt(state, n.col, n.row);
        if (other && other.side !== attacker.side && other !== target) hit.push(other);
      }
    return hit;
  }
  if (unit.breath) {
    const beyond = hexBeyond(attacker, target);
    const victim = stackAt(state, beyond.col, beyond.row);
    if (victim && victim.side !== attacker.side) hit.push(victim);
  }
  if (unit.strikesAll)
    for (const n of hexNeighbors(state.columns, state.rows, attacker.col, attacker.row)) {
      const other = stackAt(state, n.col, n.row);
      if (other && other.side !== attacker.side && other !== target && !hit.includes(other))
        hit.push(other);
    }
  return hit;
}

const heroStatOf = (
  content: Content,
  state: BattleState,
  side: Side,
  stat: "attack" | "defense",
) => {
  const hero = state.sides[side].hero;
  return hero ? heroStat(content, hero, stat) : 0;
};

/** The damage multiplier and the range of total damage one stack deals to another. */
export function damageRange(
  content: Content,
  state: BattleState,
  attacker: BattleStack,
  target: BattleStack,
  ranged: boolean,
): { min: number; max: number; multiplier: number } {
  const a = unitOf(content, attacker);
  const t = unitOf(content, target);
  const attackerHero = state.sides[attacker.side].hero;
  const targetHero = state.sides[target.side].hero;
  const attack =
    a.attack +
    attacker.attackBonus +
    heroStatOf(content, state, attacker.side, "attack") +
    unitSpecialty(content, attackerHero, attacker.unit).attack;
  const defenseBonus = target.defending
    ? Math.ceil(t.defense * content.rules.battle.defendBonus) + 1
    : 0;
  // Crushing blows ignore part of the target's defense.
  const defense =
    (t.defense +
      heroStatOf(content, state, target.side, "defense") +
      unitSpecialty(content, targetHero, target.unit).defense +
      target.defenseBonus +
      defenseBonus) *
    (1 - a.crushing / 100);
  let multiplier =
    attack >= defense
      ? Math.min(3, 1 + 0.1 * (attack - defense))
      : Math.max(0.3, 1 - 0.05 * (defense - attack));
  if (a.shots > 0 && !ranged) multiplier *= 0.5;
  if (ranged) multiplier *= 1 - t.shieldWall / 100;
  else multiplier *= 1 + (a.charge * attacker.moved) / 100;
  multiplier *= 1 - target.shield / 100;
  multiplier *=
    1 + skillBonus(content, state.sides[attacker.side].hero, ranged ? "archery" : "offense") / 100;
  multiplier *= Math.max(
    0.2,
    1 - skillBonus(content, state.sides[target.side].hero, "armor") / 100,
  );
  const low = a.blessed || attacker.blessed ? a.maxDamage : a.minDamage;
  return {
    min: Math.max(1, Math.round(attacker.count * low * multiplier)),
    max: Math.max(1, Math.round(attacker.count * a.maxDamage * multiplier)),
    multiplier,
  };
}

/** Takes damage off the top creatures of a stack; returns how many died. */
export function applyDamage(content: Content, stack: BattleStack, damage: number): number {
  const maxHp = unitOf(content, stack).hp;
  const before = stack.count;
  const pool = (stack.count - 1) * maxHp + stack.hp - damage;
  if (pool <= 0) stack.count = 0;
  else {
    stack.count = Math.ceil(pool / maxHp);
    stack.hp = pool - (stack.count - 1) * maxHp;
  }
  return before - stack.count;
}

/** Raises a stack's fallen with healing; never above its strength at the start. Returns how many rose. */
export function drainLife(content: Content, stack: BattleStack, amount: number): number {
  if (stack.count <= 0 || amount <= 0) return 0;
  const maxHp = unitOf(content, stack).hp;
  const before = stack.count;
  const pool = Math.min(
    stack.initialCount * maxHp,
    (stack.count - 1) * maxHp + stack.hp + Math.round(amount),
  );
  stack.count = Math.ceil(pool / maxHp);
  stack.hp = pool - (stack.count - 1) * maxHp;
  return stack.count - before;
}

const healthOf = (content: Content, stack: BattleStack): number =>
  stack.count > 0 ? (stack.count - 1) * unitOf(content, stack).hp + stack.hp : 0;

/**
 * One stack strikes another. `splash` marks a second hit from breath, heads or a blast: it costs
 * no ammunition.
 */
export function strike(
  content: Content,
  state: BattleState,
  attacker: BattleStack,
  target: BattleStack,
  ranged: boolean,
  rng: Random,
  splash = false,
): StrikeResult {
  const unit = unitOf(content, attacker);
  const t = unitOf(content, target);
  if (ranged && !splash) attacker.shots--;
  const result: StrikeResult = {
    attacker: attacker.id,
    target: target.id,
    ranged,
    damage: 0,
    killed: 0,
  };
  if (t.evasion > 0 && rng() * 100 < t.evasion) {
    result.evaded = true;
    return result;
  }
  const { multiplier } = damageRange(content, state, attacker, target, ranged);
  // Roll up to 20 creatures and scale, so huge stacks stay fast but still vary.
  const rolls = Math.min(attacker.count, 20);
  let base = 0;
  const blessed = unit.blessed || attacker.blessed;
  for (let i = 0; i < rolls; i++)
    base += blessed ? unit.maxDamage : randomInt(rng, unit.minDamage, unit.maxDamage);
  base *= attacker.count / rolls;
  if (unit.deathblow > 0 && rng() * 100 < unit.deathblow) {
    base *= 2;
    result.deathblow = true;
  }
  const luck = skillBonus(content, state.sides[attacker.side].hero, "luck");
  if (!result.deathblow && luck > 0 && rng() * 100 < luck) {
    base *= 2;
    result.lucky = true;
  }
  result.damage = Math.max(1, Math.round(base * multiplier));
  const health = healthOf(content, target);
  result.killed = applyDamage(content, target, result.damage);
  const drain = unit.lifeDrain + skillBonus(content, state.sides[attacker.side].hero, "vampirism");
  if (drain > 0) {
    const dealt = Math.min(result.damage, health);
    result.drained = drainLife(content, attacker, (dealt * drain) / 100);
  }
  updateOutcome(state);
  return result;
}

/** Spells the hero on this side may cast now: one a round (more for a battle mage), if affordable. */
export function castableSpells(content: Content, state: BattleState, side: Side): string[] {
  const hero = state.sides[side].hero;
  if (!hero) return [];
  if (state.spellCast[side] >= 1 + skillBonus(content, hero, "doubleCast")) return [];
  return hero.spells.filter(
    (id) => !!content.spells[id] && hero.mana >= spellCost(content, hero, id),
  );
}

/** Mass spells take any stack as their target; the rest pick a friend or a foe. */
export function isValidSpellTarget(
  content: Content,
  side: Side,
  spellId: string,
  target: BattleStack,
): boolean {
  const spell = content.spells[spellId];
  if (!spell || target.count <= 0) return false;
  if (spell.target === "allEnemies" || spell.target === "allAllies") return true;
  return spell.target === "enemy" ? target.side !== side : target.side === side;
}

/** How strong a spell is for this side's hero. */
export function spellAmount(
  content: Content,
  state: BattleState,
  side: Side,
  spellId: string,
): number {
  const hero = state.sides[side].hero;
  return hero ? heroSpellStrength(content, hero, spellId) : 0;
}

/** Applies one spell effect to one stack and reports what it did. */
function affect(
  content: Content,
  state: BattleState,
  effect: SpellEffect,
  stack: BattleStack,
  amount: number,
): SpellHit {
  const hit: SpellHit = { target: stack.id, amount, killed: 0 };
  const maxHp = unitOf(content, stack).hp;
  switch (effect) {
    case "damage": {
      const resist = Math.min(90, skillBonus(content, state.sides[stack.side].hero, "resistance"));
      hit.amount = Math.max(1, Math.round(amount * (1 - resist / 100)));
      hit.killed = applyDamage(content, stack, hit.amount);
      break;
    }
    case "heal":
      hit.amount = Math.min(maxHp - stack.hp, amount);
      stack.hp += hit.amount;
      break;
    case "resurrect":
      hit.amount = drainLife(content, stack, amount);
      break;
    case "speed":
      stack.speedBonus = Math.max(stack.speedBonus, amount);
      break;
    case "slow":
      stack.speedBonus = Math.min(stack.speedBonus, -amount);
      break;
    case "bloodlust":
      stack.attackBonus = Math.max(stack.attackBonus, amount);
      break;
    case "weakness":
      stack.attackBonus = Math.min(stack.attackBonus, -amount);
      break;
    case "stoneskin":
      stack.defenseBonus = Math.max(stack.defenseBonus, amount);
      break;
    case "shield":
      stack.shield = Math.max(stack.shield, amount);
      break;
    case "bless":
      stack.blessed = true;
      break;
  }
  return hit;
}

/**
 * Casts a spell. Mass spells touch every enemy or every friend; area damage also burns the
 * enemies around the target; chain damage leaps on to the nearest enemies, halving each time,
 * and a hero with Arcane chains adds one more leap to any single-target damage spell.
 */
export function castSpell(
  content: Content,
  state: BattleState,
  side: Side,
  spellId: string,
  target: BattleStack,
): SpellResult {
  const hero = state.sides[side].hero;
  const spell = content.spells[spellId];
  const result: SpellResult = {
    side,
    spell: spellId,
    target: target.id,
    amount: 0,
    killed: 0,
    hits: [],
  };
  if (!hero || !spell) return result;
  hero.mana -= spellCost(content, hero, spellId);
  state.spellCast[side]++;
  const amount = spellAmount(content, state, side, spellId);
  const live = liveStacks(state);
  const targets: [BattleStack, number][] =
    spell.target === "allEnemies"
      ? live.filter((s) => s.side !== side).map((s) => [s, amount])
      : spell.target === "allAllies"
        ? live.filter((s) => s.side === side).map((s) => [s, amount])
        : [[target, amount]];
  if (spell.target === "enemy" && spell.effect === "damage") {
    const done = new Set([target.id]);
    if (spell.area)
      for (const n of hexNeighbors(state.columns, state.rows, target.col, target.row)) {
        const other = stackAt(state, n.col, n.row);
        if (other && other.side !== side && !done.has(other.id)) {
          targets.push([other, amount]);
          done.add(other.id);
        }
      }
    const leaps: number[] = Array.from({ length: spell.chain }, () => 0.5);
    const arcane = skillBonus(content, hero, "chainSpell");
    if (arcane > 0) leaps.push(arcane / 100);
    let from = target;
    let power = amount;
    for (const share of leaps) {
      const next = live
        .filter((s) => s.side !== side && !done.has(s.id))
        .sort((a, b) => hexDistance(from, a) - hexDistance(from, b))[0];
      power = Math.round(power * share);
      if (!next || power < 1) break;
      targets.push([next, power]);
      done.add(next.id);
      from = next;
    }
  }
  for (const [stack, value] of targets)
    result.hits.push(affect(content, state, spell.effect, stack, value));
  const first = result.hits[0];
  result.target = first?.target ?? target.id;
  result.amount = first?.amount ?? 0;
  result.killed = result.hits.reduce((n, h) => n + h.killed, 0);
  updateOutcome(state);
  return result;
}

/** Sets the outcome once one side has no creatures left. */
export function updateOutcome(state: BattleState): void {
  if (state.outcome) return;
  const alive = [0, 1].map((side) => state.stacks.some((s) => s.side === side && s.count > 0));
  if (!alive[0]) state.outcome = { winner: 1, retreated: null };
  else if (!alive[1]) state.outcome = { winner: 0, retreated: null };
}

export function retreat(state: BattleState, side: Side): void {
  state.outcome = { winner: side === 0 ? 1 : 0, retreated: side };
}

/** Survivors, losses and experience once the battle is over. */
export function summarize(content: Content, state: BattleState): BattleSummary {
  const outcome = state.outcome ?? { winner: 1, retreated: null };
  const survivors: [Army, Army] = [emptyArmy(), emptyArmy()];
  const slain: [number, number] = [0, 0];
  const xp: [number, number] = [0, 0];
  const lostByUnit: [Map<string, number>, Map<string, number>] = [new Map(), new Map()];
  for (const s of state.stacks) {
    const lost = s.initialCount - s.count;
    const unit = unitOf(content, s);
    slain[s.side] += lost;
    xp[s.side === 0 ? 1 : 0] += lost * unit.hp;
    if (lost > 0)
      lostByUnit[s.side].set(unit.name, (lostByUnit[s.side].get(unit.name) ?? 0) + lost);
    if (s.count > 0 && outcome.retreated !== s.side)
      survivors[s.side][s.slot] = { unit: s.unit, count: s.count };
  }
  const lines = (m: Map<string, number>) => [...m].map(([name, n]) => `${n} ${name.toLowerCase()}`);
  const losses: [string[], string[]] = [lines(lostByUnit[0]), lines(lostByUnit[1])];
  return { outcome, survivors, slain, xp, losses };
}
