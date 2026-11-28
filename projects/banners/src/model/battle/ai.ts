import type { Content } from "../../content/types";
import type { Random } from "../../core/random";
import { hexDistance, hexFromKey, hexKey, hexNeighbors } from "./hex";
import { canShoot, castableSpells, liveStacks, reachableHexes, spellAmount, unitOf } from "./rules";
import type { BattleAction, BattleStack, BattleState, Side } from "./state";

/** The computer's battle tactics: hit the most valuable target it can reach. */

function threatValue(content: Content, stack: BattleStack): number {
  const u = unitOf(content, stack);
  return (
    stack.count *
    (u.minDamage + u.maxDamage) *
    (1 + 0.1 * u.attack) *
    (u.shots && stack.shots ? 1.5 : 1)
  );
}

const enemiesOf = (state: BattleState, side: Side) =>
  liveStacks(state).filter((s) => s.side !== side);

/** A damage spell on the most dangerous enemy, if the hero has one (80% of the time). */
export function chooseSpell(
  content: Content,
  state: BattleState,
  side: Side,
  rng: Random,
): BattleAction | null {
  if (rng() >= 0.8) return null;
  const spells = castableSpells(content, state, side)
    .filter((id) => content.spells[id]?.effect === "damage")
    .sort((a, b) => spellAmount(content, state, side, b) - spellAmount(content, state, side, a));
  const target = enemiesOf(state, side).sort(
    (a, b) => threatValue(content, b) - threatValue(content, a),
  )[0];
  return spells[0] && target ? { type: "cast", spell: spells[0], target: target.id } : null;
}

export function chooseAction(
  content: Content,
  state: BattleState,
  stack: BattleStack,
): BattleAction {
  const enemies = enemiesOf(state, stack.side);
  if (!enemies.length) return { type: "defend" };
  if (canShoot(content, state, stack)) {
    const target = [...enemies].sort(
      (a, b) => threatValue(content, b) - threatValue(content, a),
    )[0];
    if (target) return { type: "shoot", target: target.id };
  }

  const reach = reachableHexes(content, state, stack);
  const here = hexKey(state.columns, stack.col, stack.row);
  let best: { target: number; from: number; score: number } | null = null;
  for (const enemy of enemies)
    for (const n of hexNeighbors(state.columns, state.rows, enemy.col, enemy.row)) {
      const k = hexKey(state.columns, n.col, n.row);
      if (k !== here && !reach.has(k)) continue;
      const score =
        threatValue(content, enemy) * (unitOf(content, enemy).shots ? 1.3 : 1) -
        (reach.get(k)?.distance ?? 0);
      if (!best || score > best.score) best = { target: enemy.id, from: k, score };
    }
  if (best) return { type: "melee", target: best.target, from: best.from };

  // Archers that cannot shoot hold their ground; everyone else closes in.
  if (unitOf(content, stack).shots && stack.shots > 0) return { type: "defend" };
  const nearest = (k: number) =>
    Math.min(...enemies.map((e) => hexDistance(hexFromKey(state.columns, k), e)));
  let bestKey = here;
  for (const [k, { distance }] of reach) {
    const d = nearest(k);
    const bestD = nearest(bestKey);
    if (d < bestD || (d === bestD && distance < (reach.get(bestKey)?.distance ?? 0))) bestKey = k;
  }
  if (bestKey === here) return { type: "defend" };
  const { col, row } = hexFromKey(state.columns, bestKey);
  return { type: "move", col, row };
}
