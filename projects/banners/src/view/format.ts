import type { Content, SkillNode, UnitDef } from "../content/types";
import { armyPower, type Threat, threatLevel } from "../model/rules/armies";
import { isSeen } from "../model/rules/fog";
import { heroAt, objectAt, terrainAt } from "../model/rules/world";
import type { GameState, PlayerId } from "../model/state";

/** Presentation text: how model facts read on screen. */

export const THREAT_LABEL: Record<Threat, string> = {
  trivial: "Trivial",
  easy: "Easy",
  fair: "Fair fight",
  risky: "Risky",
  deadly: "Deadly",
};

/** "A pack of", "Lots of"… numbers stay vague until you fight them. */
export function crowd(n: number): string {
  if (n < 5) return "A few";
  if (n < 10) return "Several";
  if (n < 20) return "A pack of";
  if (n < 50) return "Lots of";
  if (n < 100) return "A horde of";
  return "A throng of";
}

/** A unit's special abilities as short labels. */
export const unitTraits = (u: UnitDef): string[] =>
  [
    u.shots ? "Ranged" : null,
    u.flying ? "Flies" : null,
    u.breath ? "Fire breath" : null,
    u.strikesAll ? "Strikes all around" : null,
    u.regenerates ? "Regenerates" : null,
  ].filter((t): t is string => t !== null);

export const unitStats = (u: UnitDef): string =>
  [
    `Atk ${u.attack}`,
    `Def ${u.defense}`,
    `Dmg ${u.minDamage}–${u.maxDamage}`,
    `HP ${u.hp}`,
    `Spd ${u.speed}`,
    u.shots ? `Shots ${u.shots}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

export function skillEffectText(content: Content, node: SkillNode): string {
  return Object.entries(node.effects)
    .map(([effect, value]) => {
      const name = content.skills.effectNames[effect as keyof typeof node.effects] ?? effect;
      return name.startsWith("%") ? `+${value}${name}` : `+${value} ${name.toLowerCase()}`;
    })
    .join(", ");
}

export interface TileInfo {
  title: string;
  detail?: string;
  threat?: Threat;
}

/** What a tile holds, as the viewing player knows it. */
export function describeTile(
  content: Content,
  state: GameState,
  viewer: PlayerId,
  x: number,
  y: number,
): TileInfo {
  if (!isSeen(state, viewer, x, y)) return { title: "Unexplored" };
  const myHero = state.heroes[viewer];
  const power = myHero ? armyPower(content, myHero.army, myHero) : 0;
  const hero = heroAt(state, x, y);
  if (hero) {
    if (hero.owner === viewer) return { title: hero.name, detail: "Your hero" };
    return {
      title: `${hero.name}, enemy hero`,
      detail: `Level ${hero.level}`,
      threat: threatLevel(power, armyPower(content, hero.army, hero)),
    };
  }
  const object = objectAt(state, x, y);
  const terrain = terrainAt(content, state, x, y);
  if (!object)
    return {
      title: terrain.name,
      detail: Number.isFinite(terrain.cost) ? `Move cost ${terrain.cost}` : "Impassable",
    };
  const owner = (o: PlayerId | null) =>
    o === null ? "Unclaimed" : o === viewer ? "Yours" : "Enemy";
  const income = content.rules.income;
  switch (object.kind) {
    case "monster": {
      const unit = content.units[object.unit];
      return {
        title: `${crowd(object.count)} ${unit?.name.toLowerCase() ?? "creatures"}`,
        threat: threatLevel(power, object.count * (unit?.cost ?? 0)),
      };
    }
    case "castle":
      return { title: object.name, detail: owner(object.owner) };
    case "mine":
      return object.resource === "gold"
        ? { title: "Gold mine", detail: `${owner(object.owner)} · +${income.goldMine} gold a day` }
        : object.resource === "wood"
          ? { title: "Sawmill", detail: `${owner(object.owner)} · +${income.woodMine} wood a day` }
          : { title: "Ore pit", detail: `${owner(object.owner)} · +${income.oreMine} ore a day` };
    case "pile":
      return { title: `${object.amount} ${object.resource}` };
    case "chest":
      return { title: "Treasure chest" };
    case "artifact":
      return { title: content.artifacts[object.artifact]?.name ?? "Artifact", detail: "Artifact" };
    case "well":
      return { title: "Moonwell", detail: "Restores spell points" };
    case "shrine":
      return {
        title: `Shrine of ${content.spells[object.spell]?.name ?? "magic"}`,
        detail: "Teaches the spell",
      };
  }
}
