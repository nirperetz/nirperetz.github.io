import type { Content } from "../content/types";
import { addTroops, armyPower, transferArmy } from "./rules/armies";
import {
  buildBlocker,
  buildingById,
  construct,
  difficultyOf,
  dwellingUnit,
  townBuildings,
  upgradeTroops,
} from "./rules/economy";
import { maxMana } from "./rules/heroes";
import type { PathField } from "./rules/pathfinding";
import { guardianOf, heroAt, isHeroInCastle, objectAt } from "./rules/world";
import { type Castle, type GameState, type Hero, type PlayerId, purseOf } from "./state";

/** The computer player's strategy. Pure decisions; the controller carries them out. */

/** Builds the next thing in the build order, then recruits the best troops it can afford. */
export function manageTown(
  content: Content,
  state: GameState,
  castle: Castle,
  player: PlayerId,
): void {
  const hero = state.heroes.find((h) => h.owner === player && isHeroInCastle(h, castle)) ?? null;
  if (isHeroInCastle(hero, castle)) transferArmy(castle.garrison, hero.army);
  const order = [
    ...content.rules.ai.buildOrder,
    ...townBuildings(content, castle)
      .filter((b) => b.faction)
      .map((b) => b.id),
  ];
  for (const id of order) {
    const building = buildingById(content, id);
    if (
      building &&
      townBuildings(content, castle).includes(building) &&
      !buildBlocker(state, castle, building)
    ) {
      construct(content, state, castle, building);
      break;
    }
  }
  const army = isHeroInCastle(hero, castle) ? hero.army : castle.garrison;
  const purse = purseOf(state, player);
  // Upgrade what is already here, best troops first, before buying more.
  const armies = isHeroInCastle(hero, castle) ? [hero.army, castle.garrison] : [castle.garrison];
  for (let tier = 5; tier >= 0; tier--) upgradeTroops(content, state, castle, tier, armies);
  for (let tier = 5; tier >= 0; tier--) {
    const unit = content.units[dwellingUnit(content, castle, tier)];
    if (!unit || !castle.built[`d${tier}`]) continue;
    const count = Math.min(
      castle.available[tier] ?? 0,
      Math.floor(purse.gold / Math.max(1, unit.cost)),
    );
    if (count > 0 && addTroops(army, unit.id, count)) {
      castle.available[tier] = (castle.available[tier] ?? 0) - count;
      purse.gold -= count * unit.cost;
    }
  }
}

/** The most attractive tile for the hero, weighing value against distance; null when none. */
export function chooseDestination(
  content: Content,
  state: GameState,
  hero: Hero,
  paths: PathField,
): number | null {
  // The difficulty sets how bold the computer is and how long it leaves you in peace.
  const level = difficultyOf(content, state);
  const ai = { ...content.rules.ai, attackRatio: level.attackRatio, graceDays: level.graceDays };
  const ours = armyPower(content, hero.army, hero);
  const rivals = state.heroes.filter((h) => h.owner !== hero.owner);
  const powerOf = (r: Hero) => armyPower(content, r.army, r);
  const graceOver = state.day > ai.graceDays;
  let best: number | null = null;
  let bestScore = 0;

  const consider = (x: number, y: number, value: number) => {
    const i = y * state.width + x;
    const cost = paths.cost[i] ?? Number.POSITIVE_INFINITY;
    if (!Number.isFinite(cost) || value <= 0) return;
    const score = value / (cost + 300);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  };

  for (const o of state.objects) {
    let value = 0;
    switch (o.kind) {
      case "pile":
        value = o.resource === "gold" ? o.amount : o.amount * 120;
        break;
      case "chest":
        value = 1000;
        break;
      case "artifact":
        value = 2200;
        break;
      case "mine":
        value = o.owner === hero.owner ? 0 : o.resource === "gold" ? 3500 : 2000;
        break;
      case "well":
        value = hero.mana < maxMana(content, hero) / 2 ? 400 : 0;
        break;
      case "shrine":
        value = hero.spells.includes(o.spell) ? 0 : 900;
        break;
      case "monster": {
        const power = o.count * (content.units[o.unit]?.cost ?? 0);
        value = ours > ai.monsterRatio * power ? power * 0.5 + 200 : 0;
        break;
      }
      case "castle": {
        if (o.owner === hero.owner) {
          const garrison = armyPower(content, o.garrison);
          value = garrison > ours * 0.25 ? garrison * 1.5 + 1500 : 0;
        } else if (graceOver) {
          const defender = heroAt(state, o.x, o.y);
          const defense =
            armyPower(content, o.garrison) +
            (defender ? armyPower(content, defender.army, defender) : 0);
          value = ours > ai.attackRatio * defense ? 9000 : 0;
        }
        break;
      }
    }
    // A prize guarded by monsters is only worth it if we can beat them too.
    const guard = o.kind !== "monster" ? guardianOf(state, o.x, o.y) : undefined;
    if (value > 0 && guard) {
      const power = guard.count * (content.units[guard.unit]?.cost ?? 0);
      if (!(ours > ai.monsterRatio * power)) value = 0;
    }
    // Do not walk into a rival hero standing on a prize unless we can beat them.
    const standing = rivals.find((r) => r.x === o.x && r.y === o.y);
    if (
      value > 0 &&
      standing &&
      o.kind !== "castle" &&
      !(ours > ai.attackRatio * powerOf(standing))
    )
      value = 0;
    consider(o.x, o.y, value);
  }
  for (const rival of rivals) {
    const power = powerOf(rival);
    if (graceOver && ours > ai.attackRatio * power && !objectAt(state, rival.x, rival.y))
      consider(rival.x, rival.y, 4000 + power * 0.5);
  }
  return best;
}
