import { type BuildingDef, type Content, RESOURCES, type Resources } from "../../content/types";
import type { Castle, GameState, PlayerId } from "../state";
import { skillBonus } from "./heroes";
import { castles } from "./world";

/** Income, prices, building and weekly growth. */

export const noResources = (): Resources => ({ gold: 0, wood: 0, ore: 0 });

export function dailyIncome(content: Content, state: GameState, player: PlayerId): Resources {
  const { income } = content.rules;
  const total = noResources();
  for (const o of state.objects) {
    if (o.kind === "castle" && o.owner === player) {
      total.gold += income.castle;
      for (const b of content.buildings) if (o.built[b.id]) total.gold += b.income;
    } else if (o.kind === "mine" && o.owner === player) {
      total[o.resource] +=
        o.resource === "gold"
          ? income.goldMine
          : o.resource === "wood"
            ? income.woodMine
            : income.oreMine;
    }
  }
  for (const hero of state.heroes)
    if (hero.owner === player) total.gold += skillBonus(content, hero, "income");
  return total;
}

export const canAfford = (purse: Resources, cost: Resources): boolean =>
  RESOURCES.every((r) => purse[r] >= cost[r]);

export function pay(purse: Resources, cost: Resources): void {
  for (const r of RESOURCES) purse[r] -= cost[r];
}

/** The buildings this castle's faction can raise: shared ones plus its own unique ones. */
export const townBuildings = (content: Content, castle: Castle): BuildingDef[] =>
  content.buildings.filter((b) => !b.faction || b.faction === castle.faction);

export const buildingById = (content: Content, id: string): BuildingDef | undefined =>
  content.buildings.find((b) => b.id === id);

export function buildingName(content: Content, castle: Castle, building: BuildingDef): string {
  if (building.name) return building.name;
  const dwellings = content.factions[castle.faction]?.dwellings ?? [];
  return dwellings[building.tier ?? 0] ?? building.id;
}

/** The unit a dwelling tier houses in this castle. */
export const dwellingUnit = (content: Content, castle: Castle, tier: number): string =>
  content.factions[castle.faction]?.units[tier] ?? "";

export type BuildBlocker = "built" | "builtToday" | "requires" | "cost" | null;

export function buildBlocker(
  state: GameState,
  castle: Castle,
  building: BuildingDef,
): BuildBlocker {
  if (castle.built[building.id]) return "built";
  if (castle.builtToday) return "builtToday";
  if (building.requires && !castle.built[building.requires]) return "requires";
  if (castle.owner === null || !canAfford(state.resources[castle.owner], building.cost))
    return "cost";
  return null;
}

export function construct(
  content: Content,
  state: GameState,
  castle: Castle,
  building: BuildingDef,
): void {
  if (castle.owner === null) return;
  pay(state.resources[castle.owner], building.cost);
  castle.built[building.id] = true;
  castle.builtToday = true;
  if (building.tier !== null) {
    const unit = content.units[dwellingUnit(content, castle, building.tier)];
    castle.available[building.tier] = (castle.available[building.tier] ?? 0) + (unit?.growth ?? 0);
  }
}

/** How many of a dwelling tier the owner can buy right now. */
export function affordableRecruits(
  content: Content,
  state: GameState,
  castle: Castle,
  tier: number,
): number {
  const unit = content.units[dwellingUnit(content, castle, tier)];
  if (!unit || castle.owner === null || !castle.built[`d${tier}`]) return 0;
  const purse = state.resources[castle.owner];
  return Math.max(
    0,
    Math.min(castle.available[tier] ?? 0, Math.floor(purse.gold / Math.max(1, unit.cost))),
  );
}

/** Advances the calendar: income, movement and mana, and on a new week, recruits. */
export function advanceDay(content: Content, state: GameState): { newWeek: boolean } {
  state.day++;
  for (const player of [0, 1] as const) {
    const income = dailyIncome(content, state, player);
    for (const r of RESOURCES) state.resources[player][r] += income[r];
  }
  const newWeek = (state.day - 1) % 7 === 0;
  for (const castle of castles(state)) {
    castle.builtToday = false;
    if (!newWeek) continue;
    const units = content.factions[castle.faction]?.units ?? [];
    units.forEach((unitId, tier) => {
      if (castle.built[`d${tier}`])
        castle.available[tier] =
          (castle.available[tier] ?? 0) + (content.units[unitId]?.growth ?? 0);
    });
    for (const b of townBuildings(content, castle)) {
      if (b.growth && castle.built[b.id] && castle.built[`d${b.growth.tier}`])
        castle.available[b.growth.tier] = (castle.available[b.growth.tier] ?? 0) + b.growth.amount;
    }
  }
  return { newWeek };
}

export type Trade = "sellWood" | "sellOre" | "buyWood" | "buyOre";

export function canTrade(content: Content, purse: Resources, trade: Trade): boolean {
  const { buy5For } = content.rules.market;
  if (trade === "sellWood") return purse.wood >= 5;
  if (trade === "sellOre") return purse.ore >= 5;
  return purse.gold >= buy5For;
}

export function applyTrade(content: Content, purse: Resources, trade: Trade): void {
  if (!canTrade(content, purse, trade)) return;
  const { sell5For, buy5For } = content.rules.market;
  const resource = trade === "sellWood" || trade === "buyWood" ? "wood" : "ore";
  const selling = trade.startsWith("sell");
  purse[resource] += selling ? -5 : 5;
  purse.gold += selling ? sell5For : -buy5For;
}
