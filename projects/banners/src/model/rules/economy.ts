import {
  type BuildingDef,
  type Content,
  type Difficulty,
  RESOURCES,
  type Resources,
} from "../../content/types";
import {
  type Army,
  type Castle,
  type GameState,
  type PlayerId,
  playersOf,
  purseOf,
  setupOf,
} from "../state";
import { addTroops } from "./armies";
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
  if (building.upgrades !== null) {
    const dwelling = dwellings[building.upgrades] ?? `dwelling ${building.upgrades + 1}`;
    return `Upgraded ${dwelling.charAt(0).toLowerCase()}${dwelling.slice(1)}`;
  }
  return dwellings[building.tier ?? 0] ?? building.id;
}

/** True once this castle has upgraded the dwelling of a tier. */
export const isUpgraded = (content: Content, castle: Castle, tier: number): boolean =>
  content.buildings.some((b) => b.upgrades === tier && castle.built[b.id]);

/** The faction's own unit for a tier, before any upgrade. */
export const baseUnit = (content: Content, castle: Castle, tier: number): string =>
  content.factions[castle.faction]?.units[tier] ?? "";

/** The unit a dwelling tier houses in this castle: the upgraded one once it is upgraded. */
export function dwellingUnit(content: Content, castle: Castle, tier: number): string {
  const base = baseUnit(content, castle, tier);
  const upgrade = content.units[base]?.upgrade;
  return upgrade && isUpgraded(content, castle, tier) ? upgrade : base;
}

/** Gold to upgrade one creature: the difference in price, never less than 1. */
export function upgradePrice(content: Content, from: string): number {
  const unit = content.units[from];
  const to = unit?.upgrade ? content.units[unit.upgrade] : undefined;
  return unit && to ? Math.max(1, to.cost - unit.cost) : 0;
}

/** How many creatures of a tier in these armies could be upgraded now. */
export function upgradable(content: Content, castle: Castle, tier: number, armies: Army[]): number {
  if (!isUpgraded(content, castle, tier)) return 0;
  const base = baseUnit(content, castle, tier);
  return armies.reduce(
    (n, army) => n + army.reduce((m, s) => m + (s && s.unit === base ? s.count : 0), 0),
    0,
  );
}

/**
 * Upgrades the castle's creatures of a tier in these armies (garrison, visiting hero), as many
 * as the treasury pays for. Returns how many were upgraded.
 */
export function upgradeTroops(
  content: Content,
  state: GameState,
  castle: Castle,
  tier: number,
  armies: Army[],
): number {
  if (castle.owner === null || !isUpgraded(content, castle, tier)) return 0;
  const base = baseUnit(content, castle, tier);
  const target = content.units[base]?.upgrade;
  const price = upgradePrice(content, base);
  if (!target || price <= 0) return 0;
  const purse = purseOf(state, castle.owner);
  let done = 0;
  for (const army of armies)
    for (let slot = 0; slot < army.length; slot++) {
      const stack = army[slot];
      if (!stack || stack.unit !== base) continue;
      const n = Math.min(stack.count, Math.floor(purse.gold / price));
      if (n <= 0) return done;
      // Upgrade in place when the whole stack goes; otherwise split into an upgraded stack.
      if (n === stack.count) army[slot] = { unit: target, count: n };
      else if (addTroops(army, target, n)) stack.count -= n;
      else continue;
      mergeStacks(army);
      purse.gold -= n * price;
      done += n;
    }
  return done;
}

/** Joins stacks of the same unit, so an upgrade never leaves two stacks of one kind. */
function mergeStacks(army: Army): void {
  for (let i = 0; i < army.length; i++)
    for (let j = i + 1; j < army.length; j++) {
      const a = army[i];
      const b = army[j];
      if (a && b && a.unit === b.unit) {
        a.count += b.count;
        army[j] = null;
      }
    }
}

export type BuildBlocker = "built" | "builtToday" | "requires" | "cost" | null;

export function buildBlocker(
  state: GameState,
  castle: Castle,
  building: BuildingDef,
): BuildBlocker {
  if (castle.built[building.id]) return "built";
  if (castle.builtToday) return "builtToday";
  if (building.requires && !castle.built[building.requires]) return "requires";
  if (castle.owner === null || !canAfford(purseOf(state, castle.owner), building.cost))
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
  pay(purseOf(state, castle.owner), building.cost);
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
  const purse = purseOf(state, castle.owner);
  return Math.max(
    0,
    Math.min(castle.available[tier] ?? 0, Math.floor(purse.gold / Math.max(1, unit.cost))),
  );
}

/** The game's difficulty level (Normal when the save names one that no longer exists). */
export function difficultyOf(content: Content, state: GameState): Difficulty {
  const levels = content.rules.difficulties;
  const level = levels[state.difficulty] ?? levels[content.rules.defaultDifficulty];
  if (!level) throw new Error("game.json needs at least one difficulty");
  return level;
}

/** Advances the calendar: income, movement and mana, and on a new week, recruits. */
export function advanceDay(content: Content, state: GameState): { newWeek: boolean } {
  state.day++;
  const level = difficultyOf(content, state);
  for (const player of playersOf(state)) {
    const income = dailyIncome(content, state, player);
    // On harder levels the computer's treasury fills faster.
    if (setupOf(state, player).computer) income.gold = Math.round(income.gold * level.aiIncome);
    for (const r of RESOURCES) purseOf(state, player)[r] += income[r];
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
