import type {
  ArtifactBonus,
  Content,
  PrimaryStat,
  SkillEffect,
  SkillNode,
  SkillTree,
} from "../../content/types";
import type { Hero, PlayerId } from "../state";
import { addTroops, emptyArmy } from "./armies";

/** Hero stats: base values plus artifacts plus learned skills. */

export function skillTreeOf(content: Content, hero: Hero): SkillTree {
  const id = content.factions[hero.faction]?.skillTree ?? "default";
  return content.skillTrees[id] ?? { id, name: "Skills", nodes: {} };
}

export function skillBonus(content: Content, hero: Hero | null, effect: SkillEffect): number {
  if (!hero) return 0;
  const tree = skillTreeOf(content, hero);
  return hero.skills.reduce((sum, id) => sum + (tree.nodes[id]?.effects[effect] ?? 0), 0);
}

export const artifactBonus = (content: Content, hero: Hero, bonus: ArtifactBonus): number =>
  hero.artifacts.reduce((sum, id) => sum + (content.artifacts[id]?.bonus[bonus] ?? 0), 0);

export const heroStat = (content: Content, hero: Hero, stat: PrimaryStat): number =>
  hero[stat] + artifactBonus(content, hero, stat) + skillBonus(content, hero, stat);

export const maxMana = (content: Content, hero: Hero): number =>
  heroStat(content, hero, "knowledge") * 10;

export const maxMovement = (content: Content, hero: Hero): number =>
  content.rules.movementPerDay +
  artifactBonus(content, hero, "movement") +
  skillBonus(content, hero, "movement");

export const sightRadius = (content: Content, hero: Hero): number =>
  6 + skillBonus(content, hero, "scouting");

/** Total experience needed to reach the level after `level`. */
export const xpForLevel = (content: Content, level: number): number =>
  content.rules.xpPerLevel * level * (level + 1);

export function canLearnSkill(hero: Hero, node: SkillNode | undefined): node is SkillNode {
  if (!node || hero.skills.includes(node.id)) return false;
  if (node.requires.length === 0) return true;
  const has = (id: string) => hero.skills.includes(id);
  return node.requireAny ? node.requires.some(has) : node.requires.every(has);
}

export function learnableSkills(content: Content, hero: Hero): SkillNode[] {
  return Object.values(skillTreeOf(content, hero).nodes).filter((n) => canLearnSkill(hero, n));
}

export function createHero(
  content: Content,
  heroId: string,
  owner: PlayerId,
  x: number,
  y: number,
): Hero {
  const def = content.heroes[heroId];
  if (!def) throw new Error(`Unknown hero "${heroId}"`);
  const hero: Hero = {
    id: def.id,
    owner,
    name: def.name,
    faction: def.faction,
    x,
    y,
    attack: def.attack,
    defense: def.defense,
    power: def.power,
    knowledge: def.knowledge,
    mana: 0,
    movement: 0,
    level: 1,
    xp: 0,
    skillPoints: content.skills.pointsAtStart,
    army: emptyArmy(),
    spells: [...def.spells],
    artifacts: [],
    skills: [...def.skills],
    visited: {},
  };
  for (const [unit, count] of def.army) if (content.units[unit]) addTroops(hero.army, unit, count);
  hero.mana = maxMana(content, hero);
  hero.movement = maxMovement(content, hero);
  return hero;
}

export const spellPower = (content: Content, spellId: string, power: number): number => {
  const spell = content.spells[spellId];
  return spell ? spell.base + spell.perPower * power : 0;
};
