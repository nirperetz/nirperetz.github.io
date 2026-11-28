import type { Content } from "../../content/types";
import { ARMY_SLOTS, type Army, type Hero, type MonsterCamp } from "../state";
import { heroStat } from "./heroes";

export const emptyArmy = (): Army => Array.from({ length: ARMY_SLOTS }, () => null);

export const stackCount = (army: Army): number => army.filter(Boolean).length;

export const troopCount = (army: Army): number =>
  army.reduce((sum, stack) => sum + (stack?.count ?? 0), 0);

/** Adds troops to the stack of the same unit, or the first empty slot. False when full. */
export function addTroops(army: Army, unit: string, count: number): boolean {
  let slot = army.findIndex((s) => s?.unit === unit);
  if (slot < 0) slot = army.findIndex((s) => !s);
  if (slot < 0) return false;
  const stack = army[slot];
  if (stack) stack.count += count;
  else army[slot] = { unit, count };
  return true;
}

/** Moves every stack it can from `source` into `target`; what does not fit stays behind. */
export function transferArmy(source: Army, target: Army): void {
  source.forEach((stack, i) => {
    if (stack && addTroops(target, stack.unit, stack.count)) source[i] = null;
  });
}

/**
 * A rough measure of fighting power: gold value of the troops, raised by the hero's attack
 * and defense. Used for AI decisions and the threat estimate on the map.
 */
export function armyPower(content: Content, army: Army, hero?: Hero | null): number {
  let value = 0;
  for (const stack of army)
    if (stack) value += stack.count * (content.units[stack.unit]?.cost ?? 0);
  if (!hero) return value;
  return (
    value * (1 + 0.06 * (heroStat(content, hero, "attack") + heroStat(content, hero, "defense")))
  );
}

/** Splits a wandering camp into one to three stacks for battle. */
export function campArmy(camp: MonsterCamp): Army {
  const parts = Math.min(camp.count, camp.count >= 12 ? 3 : camp.count >= 4 ? 2 : 1);
  const army = emptyArmy();
  const base = Math.floor(camp.count / parts);
  const slots = [2, 0, 4];
  for (let i = 0; i < parts; i++)
    army[slots[i] as number] = { unit: camp.unit, count: base + (i < camp.count % parts ? 1 : 0) };
  return army;
}

export type Threat = "trivial" | "easy" | "fair" | "risky" | "deadly";

export function threatLevel(ours: number, theirs: number): Threat {
  const ratio = ours / Math.max(1, theirs);
  if (ratio > 3) return "trivial";
  if (ratio > 1.6) return "easy";
  if (ratio > 1.05) return "fair";
  if (ratio > 0.7) return "risky";
  return "deadly";
}
