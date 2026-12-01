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

/**
 * The hero's spell this round (80% of the time): the castable spell that does the most good,
 * weighing damage, healing and raising the dead, buffs on our best stack and curses on theirs.
 */
export function chooseSpell(
  content: Content,
  state: BattleState,
  side: Side,
  rng: Random,
): BattleAction | null {
  if (rng() >= 0.8) return null;
  const enemies = enemiesOf(state, side).sort(
    (a, b) => threatValue(content, b) - threatValue(content, a),
  );
  const friends = liveStacks(state)
    .filter((s) => s.side === side)
    .sort((a, b) => threatValue(content, b) - threatValue(content, a));
  const foe = enemies[0];
  const best = friends[0];
  if (!foe) return null;
  let choice: { spell: string; target: number; value: number } | null = null;
  const offer = (spell: string, target: BattleStack | undefined, value: number) => {
    if (target && value > 0 && (!choice || value > choice.value))
      choice = { spell, target: target.id, value };
  };
  for (const id of castableSpells(content, state, side)) {
    const spell = content.spells[id];
    if (!spell) continue;
    const amount = spellAmount(content, state, side, id);
    const mass = spell.target === "allEnemies" || spell.target === "allAllies";
    switch (spell.effect) {
      case "damage": {
        const reach = mass ? enemies.length : spell.area ? 1.6 : 1 + spell.chain * 0.5;
        offer(id, foe, amount * reach);
        break;
      }
      case "heal":
      case "resurrect": {
        const hurt = friends
          .map((s) => {
            const hp = unitOf(content, s).hp;
            const missing =
              spell.effect === "heal" ? hp - s.hp : (s.initialCount - s.count) * hp + (hp - s.hp);
            return { s, missing };
          })
          .sort((a, b) => b.missing - a.missing)[0];
        if (hurt) offer(id, hurt.s, Math.min(amount, hurt.missing) * 1.2);
        break;
      }
      case "slow":
      case "weakness": {
        const target = enemies.find((s) =>
          spell.effect === "slow" ? s.speedBonus >= 0 : s.attackBonus >= 0,
        );
        if (target)
          offer(id, target, threatValue(content, target) * 0.12 * (mass ? enemies.length : 1));
        break;
      }
      default: {
        const fresh = friends.find((s) =>
          spell.effect === "bless"
            ? !s.blessed
            : spell.effect === "shield"
              ? s.shield === 0
              : spell.effect === "speed"
                ? s.speedBonus <= 0
                : spell.effect === "bloodlust"
                  ? s.attackBonus <= 0
                  : s.defenseBonus <= 0,
        );
        const weight = spell.effect === "bless" ? 0.2 : 0.12;
        if (fresh && best)
          offer(id, fresh, threatValue(content, fresh) * weight * (mass ? friends.length : 1));
      }
    }
  }
  const picked = choice as { spell: string; target: number; value: number } | null;
  return picked ? { type: "cast", spell: picked.spell, target: picked.target } : null;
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
