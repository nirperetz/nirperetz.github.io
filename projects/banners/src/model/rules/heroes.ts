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
  return content.skillTrees[id] ?? { id, name: "Skills", factionBranch: null, nodes: {} };
}

/** Learned skills plus the hero's specialty. */
export function skillBonus(content: Content, hero: Hero | null, effect: SkillEffect): number {
  if (!hero) return 0;
  const tree = skillTreeOf(content, hero);
  const learned = hero.skills.reduce((sum, id) => sum + (tree.nodes[id]?.effects[effect] ?? 0), 0);
  return learned + specialtyEffect(content, hero, effect);
}

/** What the hero's specialty alone adds to a skill effect. */
export const specialtyEffect = (content: Content, hero: Hero, effect: SkillEffect): number =>
  content.heroes[hero.id]?.specialty?.effects[effect] ?? 0;

const NO_UNIT_BONUS = { attack: 0, defense: 0, speed: 0 } as const;

/** The specialty's bonus for stacks of one unit in this hero's army. */
export function unitSpecialty(
  content: Content,
  hero: Hero | null,
  unitId: string,
): { attack: number; defense: number; speed: number } {
  const unit = hero ? content.heroes[hero.id]?.specialty?.unit : null;
  return unit && unit.id === unitId ? unit : NO_UNIT_BONUS;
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

/** How many ranks of a skill the hero has learned (each learn adds the id once more). */
export const skillRank = (hero: Hero, id: string): number =>
  hero.skills.reduce((n, s) => n + (s === id ? 1 : 0), 0);

/** True when the skill's requirements are met (whatever its rank). */
export function meetsRequirements(hero: Hero, node: SkillNode): boolean {
  if (node.requires.length === 0) return true;
  const has = (id: string) => hero.skills.includes(id);
  return node.requireAny ? node.requires.some(has) : node.requires.every(has);
}

/** True when the hero can learn the next rank of this skill. */
export function canLearnSkill(hero: Hero, node: SkillNode | undefined): node is SkillNode {
  if (!node || skillRank(hero, node.id) >= node.ranks) return false;
  return meetsRequirements(hero, node);
}

/** A hidden combination stays a riddle until the hero meets its requirements. */
export const isRevealed = (hero: Hero, node: SkillNode): boolean =>
  !node.hidden || meetsRequirements(hero, node) || skillRank(hero, node.id) > 0;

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

export const MASTERY_NAMES = ["Basic", "Advanced", "Expert"] as const;

const CIRCLES = ["I", "II", "III", "IV", "V"] as const;

/** "Circle III" for a spell's level. */
export const circleName = (level: number): string => `Circle ${CIRCLES[level - 1] ?? level}`;

/** Spell mastery 1–3 (Basic, Advanced, Expert): every spell grows stronger with it. */
export const spellMastery = (content: Content, hero: Hero): number =>
  Math.min(3, 1 + skillBonus(content, hero, "spellMastery"));

/** The highest spell circle the hero can learn: 2, raised by wisdom, at most 5. */
export const maxSpellCircle = (content: Content, hero: Hero): number =>
  Math.min(5, 2 + skillBonus(content, hero, "wisdom"));

/** What a spell costs this hero, after mysticism; never below 1. */
export function spellCost(content: Content, hero: Hero, spellId: string): number {
  const spell = content.spells[spellId];
  return spell ? Math.max(1, spell.manaCost - skillBonus(content, hero, "mysticism")) : 0;
}

/**
 * How strong a spell is when this hero casts it (damage, health, speed, attack, defense or
 * % shield): spell power, mastery, the sorcery bonus for damage and the hero's specialty.
 */
export function heroSpellStrength(content: Content, hero: Hero, spellId: string): number {
  const spell = content.spells[spellId];
  if (!spell) return 0;
  const raw = spellPower(content, spellId, heroStat(content, hero, "power"));
  const sorcery =
    spell.effect === "damage" ? 1 + skillBonus(content, hero, "spellDamage") / 100 : 1;
  const special = content.heroes[hero.id]?.specialty?.spell;
  const focus = special && special.id === spellId ? 1 + special.percent / 100 : 1;
  const mastery = 1 + (spellMastery(content, hero) - 1) * 0.5;
  const amount = Math.round(raw * sorcery * focus * mastery);
  // Shields are a share of damage; keep them short of total immunity.
  return spell.effect === "shield" ? Math.min(75, amount) : amount;
}
