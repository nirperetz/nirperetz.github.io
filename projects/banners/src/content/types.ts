/**
 * Game content: the static definitions read from public/data/*.json.
 * These are the knobs a designer turns. The model reads them; nothing writes them at runtime.
 */

export const RESOURCES = ["gold", "wood", "ore"] as const;
export type ResourceId = (typeof RESOURCES)[number];
export type Resources = Record<ResourceId, number>;

export const PRIMARY_STATS = ["attack", "defense", "power", "knowledge"] as const;
export type PrimaryStat = (typeof PRIMARY_STATS)[number];

export const CLIPS = [
  "idle",
  "walk",
  "attack",
  "shoot",
  "cast",
  "defend",
  "hurt",
  "death",
] as const;
export type ClipName = (typeof CLIPS)[number];

export interface ClipDef {
  row: number;
  col: number;
  frames: number;
  fps: number;
  loop: boolean;
}

/** A sprite sheet: one clip per row, every frame the same size, feet at (frameWidth / 2, footY). */
export interface AnimationDef {
  sheet: string;
  /** Optional sheet with only the banner cloth, tinted with the player's colour. */
  mask: string | null;
  frameWidth: number;
  frameHeight: number;
  footY: number;
  scale: number;
  pixelArt: boolean;
  clips: Partial<Record<ClipName, ClipDef>>;
}

export interface UnitDef {
  id: string;
  name: string;
  attack: number;
  defense: number;
  minDamage: number;
  maxDamage: number;
  hp: number;
  speed: number;
  /** Ammunition; 0 for melee units. */
  shots: number;
  cost: number;
  /** Recruits added to a dwelling each week. */
  growth: number;
  regenerates: boolean;
  /** The stronger form this unit becomes once its dwelling is upgraded. */
  upgrade: string | null;
  /** For an upgraded unit: the unit it was upgraded from. */
  upgradeOf: string | null;
  /** Flies over rocks and other stacks, straight to any free hex within its speed. */
  flying: boolean;
  /** Fire breath: a melee strike also scorches the enemy stack in the hex behind the target. */
  breath: boolean;
  /** Many heads: a melee strike also hits every other enemy stack next to it. */
  strikesAll: boolean;
  /** Life drain: heals itself for this % of the damage it deals, raising its own fallen. */
  lifeDrain: number;
  /** Strikes, or shoots, twice each turn. */
  doubleStrike: boolean;
  /** Its target never strikes back. */
  unanswered: boolean;
  /** Charge: extra melee damage, in %, for every hex it moved before striking. */
  charge: number;
  /** Deathblow: chance, in %, that a strike deals double damage. */
  deathblow: number;
  /** Crushing: part of the target's defense, in %, that its strikes ignore. */
  crushing: number;
  /** Evasion: chance, in %, that an attack on it misses completely. */
  evasion: number;
  /** Shield wall: less damage from shots, in %. */
  shieldWall: number;
  /** How many times it strikes back each round; null for the rules' default. */
  retaliations: number | null;
  /** Blast: its shots also hit every enemy stack next to the target. */
  blast: boolean;
  /** Blessed: always deals its highest damage. */
  blessed: boolean;
  animation: AnimationDef | null;
  icon: string | null;
}

export const CHARGES = [
  "cross",
  "saltire",
  "chevron",
  "fleur",
  "skull",
  "star",
  "tower",
  "axes",
  "dragon",
] as const;
export type Charge = (typeof CHARGES)[number];

export interface Heraldry {
  field: string;
  charge: Charge | null;
  tincture: string;
}

export const TOWN_STYLES = ["stone", "rough", "grave", "frost", "ember"] as const;
export type TownStyle = (typeof TOWN_STYLES)[number];

/** [x, y, scale] in the 720 × 300 town panorama. */
export type TownSlot = [number, number, number];

export interface TownLook {
  background: string | null;
  showWall: boolean;
  showKeep: boolean;
  slots: Record<string, TownSlot>;
  images: Record<string, string>;
}

export interface FactionDef {
  id: string;
  name: string;
  /** Exactly six units, one per dwelling tier. */
  units: string[];
  dwellings: string[];
  heraldry: Heraldry;
  townStyle: TownStyle;
  castleStone: string;
  castleName: string;
  heroTitle: string;
  heroes: string[];
  skillTree: string;
  town: TownLook;
}

/** What makes a hero different from the rest: a boost to one unit, one spell or the hero's skills. */
export interface SpecialtyDef {
  name: string;
  description: string;
  /** Added to the hero's skill effects (movement, income, offense, ...). */
  effects: Partial<Record<SkillEffect, number>>;
  /** Stacks of this unit in the hero's army fight better. */
  unit: { id: string; attack: number; defense: number; speed: number } | null;
  /** This spell is stronger, in %. */
  spell: { id: string; percent: number } | null;
}

export interface HeroDef {
  id: string;
  name: string;
  faction: string;
  title: string;
  bio: string;
  portrait: string | null;
  attack: number;
  defense: number;
  power: number;
  knowledge: number;
  spells: string[];
  skills: string[];
  army: [unit: string, count: number][];
  specialty: SpecialtyDef | null;
  animation: AnimationDef | null;
  icon: string | null;
}

export interface BuildingDef {
  id: string;
  /** Null for dwellings, which take their name from the faction. */
  name: string | null;
  /** Dwelling tier 0–5, or null for other buildings. */
  tier: number | null;
  description: string;
  cost: Resources;
  requires: string | null;
  income: number;
  teaches: string[];
  market: boolean;
  builtAtStart: boolean;
  /** Faction-unique buildings name their faction. */
  faction: string | null;
  growth: { tier: number; amount: number } | null;
  visitBonus: Partial<Record<PrimaryStat, number>> | null;
  restoreMana: boolean;
  reveal: number;
  raiseDead: number;
  /** Upgrades the dwelling of this tier: it then houses the upgraded unit. */
  upgrades: number | null;
  slot: TownSlot | null;
  icon: string | null;
}

export const SPELL_EFFECTS = [
  "damage",
  "heal",
  "resurrect",
  "speed",
  "slow",
  "bloodlust",
  "stoneskin",
  "weakness",
  "shield",
  "bless",
] as const;
export type SpellEffect = (typeof SPELL_EFFECTS)[number];

export type SpellTarget = "enemy" | "ally" | "allEnemies" | "allAllies";

export interface SpellDef {
  id: string;
  name: string;
  /** Circle 1–5: higher circles need a better mage guild and more wisdom. */
  level: number;
  manaCost: number;
  target: SpellTarget;
  effect: SpellEffect;
  base: number;
  perPower: number;
  /** Damage also hits every enemy stack next to the target. */
  area: boolean;
  /** Damage leaps to this many more enemies, halving each time. */
  chain: number;
  description: string;
  icon: string | null;
}

export type ArtifactBonus = PrimaryStat | "movement";

export interface ArtifactDef {
  id: string;
  name: string;
  bonus: Partial<Record<ArtifactBonus, number>>;
  icon: string | null;
}

/** A band of the map generator's noise, 0..1; missing ends are open. */
export type Band = [number, number];

/** Where the map generator places a terrain. The first terrain whose bands all match wins. */
export interface TerrainGen {
  elevation?: Band;
  moisture?: Band;
  /** 0 is the cold north, 1 the hot south. */
  heat?: Band;
}

export interface TerrainDef {
  id: string;
  name: string;
  /** The character for this terrain in hand-made map files. */
  char: string;
  /** Movement cost; Infinity when impassable (an obstacle). */
  cost: number;
  color: string;
  /** A terrain whose colour shows under this one's decor (trees stand on grass). */
  ground: string | null;
  /**
   * How the painter decorates the tile: strokes, stipple, water, road, trees, denseTrees, pines,
   * peaks, snowPeaks, hills, boulders, reeds, cracks, lava, or null for plain colour.
   */
  decor: string | null;
  /** An image that replaces the painted tile entirely, decor included. */
  tile: string | null;
  gen: TerrainGen | null;
  /** Sprinkled as small obstacles over other terrains after the land is made. */
  scatter: { on: string[]; chance: number } | null;
}

export const SKILL_EFFECTS = [
  "attack",
  "defense",
  "power",
  "knowledge",
  "movement",
  "manaRegen",
  "income",
  "offense",
  "archery",
  "armor",
  "spellDamage",
  "speed",
  "scouting",
  "necromancy",
  /** Battle: heals the top creature of each of your stacks this much every round. */
  "firstAid",
  /** Adventure: this % of a monster camp joins you before a fight. */
  "diplomacy",
  /** Battle: % chance that any of your strikes deals double damage. */
  "luck",
  /** Battle: % less damage from enemy spells. */
  "resistance",
  /** Battle: your stacks deploy this many hexes further forward. */
  "tactics",
  /** Battle: extra retaliations for each of your stacks every round. */
  "retaliation",
  /** Adventure: % more gold from piles and chests. */
  "plunder",
  /** % more experience. */
  "learning",
  /** Spells cost this much less mana (never below 1). */
  "mysticism",
  /** The highest spell circle the hero can learn goes up this much (from 2). */
  "wisdom",
  /** Battle: your troops heal for this % of the damage they deal. */
  "vampirism",
  /** Battle: damage spells arc to one more enemy for this % of the damage. */
  "chainSpell",
  /** Battle: extra spells the hero may cast each round. */
  "doubleCast",
  /** Spell mastery: Basic, then Advanced and Expert, which make every spell stronger. */
  "spellMastery",
] as const;
export type SkillEffect = (typeof SKILL_EFFECTS)[number];

export interface SkillNode {
  id: string;
  name: string;
  branch: string;
  x: number;
  y: number;
  requires: string[];
  /** When true one requirement is enough; otherwise all are needed. */
  requireAny: boolean;
  /** Effects of one rank; each further rank adds them again. */
  effects: Partial<Record<SkillEffect, number>>;
  description: string;
  icon: string | null;
  /** How many times the skill can be learned (I, II, III). */
  ranks: number;
  /** A secret combination: shown only as a riddle until its requirements are met. */
  hidden: boolean;
  /** The riddle shown while hidden. */
  hint: string;
}

export interface SkillTree {
  id: string;
  name: string;
  /** The faction's own branch, drawn apart from the shared ones. */
  factionBranch: string | null;
  nodes: Record<string, SkillNode>;
}

export interface SkillRules {
  pointsPerLevel: number;
  pointsAtStart: number;
  effectNames: Partial<Record<SkillEffect, string>>;
}

export interface PlayerPreset {
  faction: string;
  hero: string;
  spareHero: string;
  resources: Resources;
}

/** A difficulty level: multipliers for people and for the computer. */
export interface Difficulty {
  name: string;
  description: string;
  /** Starting gold for people and for computer players. */
  playerGold: number;
  aiGold: number;
  /** The computer's daily income. */
  aiIncome: number;
  /** How much stronger the computer wants to be before attacking, and its days of peace. */
  attackRatio: number;
  graceDays: number;
  /** Size of wandering monster camps. */
  monsters: number;
}

export interface MapSize {
  name: string;
  width: number;
  height: number;
}

/** game.json: balance numbers, start conditions, AI and map generation. */
export interface GameRules {
  title: string;
  tileSize: number;
  movementPerDay: number;
  manaRegenPerDay: number;
  xpPerLevel: number;
  heroHireCost: number;
  /** Heroes a player may lead at once. */
  maxHeroes: number;
  heroBattleXpBonus: number;
  /** The unit that necromancy raises from the slain. */
  necromancyUnit: string;
  income: { castle: number; goldMine: number; woodMine: number; oreMine: number };
  market: { sell5For: number; buy5For: number };
  battle: {
    columns: number;
    rows: number;
    obstaclesMin: number;
    obstaclesMax: number;
    defendBonus: number;
    retaliationsPerRound: number;
  };
  players: PlayerPreset[];
  /** Difficulty levels the lobby offers, and which is preselected. */
  difficulties: Record<string, Difficulty>;
  defaultDifficulty: string;
  /** Map sizes the lobby offers; object counts scale with the map's area. */
  mapSizes: Record<string, MapSize>;
  defaultMapSize: string;
  ai: {
    buildOrder: string[];
    attackRatio: number;
    monsterRatio: number;
    respawnDays: number;
    graceDays: number;
    /** Heroes the computer hires at most. */
    maxHeroes: number;
  };
  map: {
    file: string | null;
    width: number;
    height: number;
    seed: number | null;
    counts: {
      chests: number;
      piles: number;
      wells: number;
      monsters: number;
      roadGuards: number;
      middleGoldMines: number;
    };
    shrineSpells: string[];
    monsterGrowth: { min: number; max: number; perDistance: number };
  };
  resourceIcons: Partial<Record<ResourceId, string>>;
}

/** A hand-made map (data/maps/*.json). */
export interface MapFile {
  width: number;
  height: number;
  layout: string[];
  objects: MapFileObject[];
}

export type MapFileObject =
  | { type: "castle"; player: 0 | 1; x: number; y: number; name?: string }
  | { type: "mine"; res: ResourceId; x: number; y: number }
  | { type: "monster"; unit: string; count: number; x: number; y: number }
  | { type: "pile"; res: ResourceId; amount: number; x: number; y: number }
  | { type: "chest"; x: number; y: number }
  | { type: "artifact"; id: string; x: number; y: number }
  | { type: "shrine"; spell: string; x: number; y: number }
  | { type: "well"; x: number; y: number };

/** Everything the game knows about its world, validated and with defaults filled in. */
export interface Content {
  rules: GameRules;
  units: Record<string, UnitDef>;
  factions: Record<string, FactionDef>;
  heroes: Record<string, HeroDef>;
  buildings: BuildingDef[];
  spells: Record<string, SpellDef>;
  artifacts: Record<string, ArtifactDef>;
  terrain: TerrainDef[];
  skills: SkillRules;
  skillTrees: Record<string, SkillTree>;
  mapFile: MapFile | null;
}
