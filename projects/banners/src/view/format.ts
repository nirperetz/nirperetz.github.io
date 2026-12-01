import type { Content, SkillNode, SpellDef, UnitDef } from "../content/types";
import { armyPower, type Threat, threatLevel } from "../model/rules/armies";
import { isSeen } from "../model/rules/fog";
import { activeHero, guardianOf, heroAt, objectAt, terrainAt } from "../model/rules/world";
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

export interface Ability {
  /** A short tag, e.g. "Life drain 60%". */
  label: string;
  /** What it does, in a sentence. */
  text: string;
}

/** A unit's special abilities, with what each one does. */
export function unitAbilities(u: UnitDef): Ability[] {
  const list: (Ability | false)[] = [
    u.shots > 0 && { label: "Ranged", text: `Shoots from afar, ${u.shots} shots a battle.` },
    u.flying && { label: "Flies", text: "Flies over rocks and stacks to any free hex in range." },
    u.breath && {
      label: "Fire breath",
      text: "Its fire also burns the enemy standing behind the target.",
    },
    u.strikesAll && {
      label: "Strikes all around",
      text: "Each head bites: it also hits every other enemy next to it.",
    },
    u.blast && { label: "Blast", text: "Its shots also hit every enemy next to the target." },
    u.lifeDrain > 0 && {
      label: `Life drain ${u.lifeDrain}%`,
      text: `Heals itself for ${u.lifeDrain}% of the damage it deals, raising its own fallen.`,
    },
    u.doubleStrike && {
      label: u.shots > 0 ? "Shoots twice" : "Strikes twice",
      text: u.shots > 0 ? "Looses two volleys each turn." : "Attacks twice each turn.",
    },
    u.unanswered && { label: "No retaliation", text: "Enemies it attacks cannot strike back." },
    u.charge > 0 && {
      label: `Charge +${u.charge}%`,
      text: `+${u.charge}% melee damage for every hex it moved before striking.`,
    },
    u.deathblow > 0 && {
      label: `Deathblow ${u.deathblow}%`,
      text: `A ${u.deathblow}% chance that a strike deals double damage.`,
    },
    u.crushing > 0 && {
      label: `Crushing ${u.crushing}%`,
      text: `Its blows ignore ${u.crushing}% of the target's defense.`,
    },
    u.evasion > 0 && {
      label: `Evasion ${u.evasion}%`,
      text: `A ${u.evasion}% chance that an attack on it misses completely.`,
    },
    u.shieldWall > 0 && {
      label: `Shield wall ${u.shieldWall}%`,
      text: `Takes ${u.shieldWall}% less damage from shots.`,
    },
    u.retaliations !== null &&
      u.retaliations > 1 && {
        label: `Retaliates ×${u.retaliations}`,
        text: `Strikes back ${u.retaliations} times each round.`,
      },
    u.blessed && { label: "Blessed", text: "Always deals its highest damage." },
    u.regenerates && { label: "Regenerates", text: "Heals its top creature fully each round." },
  ];
  return list.filter((a): a is Ability => a !== false);
}

/** A unit's special abilities as short labels. */
export const unitTraits = (u: UnitDef): string[] => unitAbilities(u).map((a) => a.label);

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

export { circleName } from "../model/rules/heroes";

/** What a spell does at a given strength, in a short phrase. */
export function spellEffectText(spell: SpellDef, amount: number): string {
  const one = spell.target === "allEnemies" || spell.target === "allAllies" ? "every" : "a";
  const foe = spell.target === "allEnemies" ? "every enemy stack" : "an enemy stack";
  const friend = `${one} friendly stack`;
  switch (spell.effect) {
    case "damage":
      return `${amount} damage to ${foe}${spell.area ? " and every enemy beside it" : ""}${spell.chain ? `, leaping to ${spell.chain} more` : ""}`;
    case "heal":
      return `Heals ${amount} health of the top creature in ${friend}`;
    case "resurrect":
      return `Raises fallen creatures in ${friend}: ${amount} health worth`;
    case "speed":
      return `+${amount} speed for ${friend}`;
    case "slow":
      return `−${amount} speed for ${foe}`;
    case "bloodlust":
      return `+${amount} attack for ${friend}`;
    case "stoneskin":
      return `+${amount} defense for ${friend}`;
    case "weakness":
      return `−${amount} attack for ${foe}`;
    case "shield":
      return `${friend[0]?.toUpperCase()}${friend.slice(1)} takes ${amount}% less damage`;
    case "bless":
      return `${friend[0]?.toUpperCase()}${friend.slice(1)} always deals its highest damage`;
  }
}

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

/** What a tile holds, as the viewing player knows it, and what guards it. */
export function describeTile(
  content: Content,
  state: GameState,
  viewer: PlayerId,
  x: number,
  y: number,
): TileInfo {
  const info = describeTileOnly(content, state, viewer, x, y);
  const guard = isSeen(state, viewer, x, y) ? guardianOf(state, x, y) : undefined;
  if (!guard || objectAt(state, x, y) === guard) return info;
  const unit = content.units[guard.unit];
  const myHero = activeHero(state, viewer);
  const power = myHero ? armyPower(content, myHero.army, myHero) : 0;
  const guarded = `Guarded by ${crowd(guard.count).toLowerCase()} ${unit?.name.toLowerCase() ?? "creatures"}`;
  return {
    ...info,
    detail: info.detail ? `${info.detail} · ${guarded}` : guarded,
    threat: info.threat ?? threatLevel(power, guard.count * (unit?.cost ?? 0)),
  };
}

function describeTileOnly(
  content: Content,
  state: GameState,
  viewer: PlayerId,
  x: number,
  y: number,
): TileInfo {
  if (!isSeen(state, viewer, x, y)) return { title: "Unexplored" };
  const myHero = activeHero(state, viewer);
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
