import type {
  AnimationDef,
  ArtifactDef,
  BuildingDef,
  ClipDef,
  ClipName,
  Content,
  FactionDef,
  GameRules,
  HeroDef,
  MapFile,
  SkillNode,
  SkillRules,
  SkillTree,
  SpecialtyDef,
  SpellDef,
  SpellEffect,
  SpellTarget,
  TerrainDef,
  TownStyle,
  UnitDef,
} from "./types";
import { SKILL_EFFECTS, SPELL_EFFECTS, TOWN_STYLES } from "./types";

/**
 * Loads public/data/*.json, fills in defaults and checks every cross-reference, so a typo in a
 * data file fails loudly at start-up with the file and id in the message, never mid-game.
 */

// The JSON on disk is looser than the types (optional fields, nulls). `Raw` marks that boundary.
type Raw = Record<string, unknown>;
type RawRecord = Record<string, Raw>;

export class ContentError extends Error {
  override name = "ContentError";
}

const fail = (message: string): never => {
  throw new ContentError(message);
};

async function fetchJson<T>(path: string): Promise<T> {
  const response = await fetch(path, { cache: "no-cache" });
  if (!response.ok) fail(`Could not load ${path} (HTTP ${response.status})`);
  try {
    return (await response.json()) as T;
  } catch (error) {
    return fail(`${path} is not valid JSON: ${(error as Error).message}`);
  }
}

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const num = (v: unknown, fallback = 0): number => (typeof v === "number" ? v : fallback);
const strOrNull = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const record = <T>(v: unknown): Record<string, T> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, T>) : {};

function animation(raw: unknown): AnimationDef | null {
  const a = record<unknown>(raw);
  if (!a.sheet || typeof a.footY !== "number") return null;
  const clips: Partial<Record<ClipName, ClipDef>> = {};
  for (const [name, c] of Object.entries(record<Raw>(a.clips))) {
    clips[name as ClipName] = {
      row: num(c.row),
      col: num(c.col),
      frames: num(c.frames, 1),
      fps: num(c.fps, 8),
      loop: c.loop !== false,
    };
  }
  return {
    sheet: str(a.sheet),
    mask: strOrNull(a.mask),
    frameWidth: num(a.frameWidth, 192),
    frameHeight: num(a.frameHeight, 192),
    footY: num(a.footY),
    scale: num(a.scale, 1),
    pixelArt: a.pixelArt === true,
    clips,
  };
}

const unit = (id: string, u: Raw): UnitDef => ({
  id,
  name: str(u.name, id),
  attack: num(u.attack),
  defense: num(u.defense),
  minDamage: num(u.minDamage, 1),
  maxDamage: num(u.maxDamage, 1),
  hp: num(u.hp, 1),
  speed: num(u.speed, 1),
  shots: num(u.shots),
  cost: num(u.cost),
  growth: num(u.growth),
  regenerates: u.regenerates === true,
  upgrade: strOrNull(u.upgrade),
  upgradeOf: strOrNull(u.upgradeOf),
  flying: u.flying === true,
  breath: u.breath === true,
  strikesAll: u.strikesAll === true,
  lifeDrain: num(u.lifeDrain),
  doubleStrike: u.doubleStrike === true,
  unanswered: u.unanswered === true,
  charge: num(u.charge),
  deathblow: num(u.deathblow),
  crushing: num(u.crushing),
  evasion: num(u.evasion),
  shieldWall: num(u.shieldWall),
  retaliations: typeof u.retaliations === "number" ? u.retaliations : null,
  blast: u.blast === true,
  blessed: u.blessed === true,
  animation: animation(u.animation),
  icon: strOrNull(u.icon),
});

function faction(id: string, f: Raw): FactionDef {
  const town = record<unknown>(f.town);
  const heraldry = record<unknown>(f.heraldry);
  return {
    id,
    name: str(f.name, id),
    units: list<string>(f.units),
    dwellings: list<string>(f.dwellings),
    heraldry: {
      field: str(heraldry.field, "#777777"),
      charge: (strOrNull(heraldry.charge) as FactionDef["heraldry"]["charge"]) ?? null,
      tincture: str(heraldry.tincture, "#e2bd57"),
    },
    townStyle: (TOWN_STYLES as readonly unknown[]).includes(f.townStyle)
      ? (f.townStyle as TownStyle)
      : "stone",
    castleStone: str(f.castleStone, "#b9b3a6"),
    castleName: str(f.castleName, "Castle"),
    heroTitle: str(f.heroTitle, "hero"),
    heroes: list<string>(f.heroes),
    skillTree: str(f.skillTree, "default"),
    town: {
      background: strOrNull(town.background),
      showWall: town.showWall !== false,
      showKeep: town.showKeep !== false,
      slots: record(town.slots),
      images: record(town.images),
    },
  };
}

function specialty(raw: unknown): SpecialtyDef | null {
  const s = record<unknown>(raw);
  if (!s.name) return null;
  const unit = record<unknown>(s.unit);
  const spell = record<unknown>(s.spell);
  return {
    name: str(s.name),
    description: str(s.description),
    effects: record<number>(s.effects),
    unit: unit.id
      ? {
          id: str(unit.id),
          attack: num(unit.attack),
          defense: num(unit.defense),
          speed: num(unit.speed),
        }
      : null,
    spell: spell.id ? { id: str(spell.id), percent: num(spell.percent) } : null,
  };
}

const hero = (id: string, h: Raw): HeroDef => ({
  id,
  name: str(h.name, id),
  faction: str(h.faction),
  title: str(h.class, "Hero"),
  bio: str(h.bio),
  portrait: strOrNull(h.portrait),
  attack: num(h.attack),
  defense: num(h.defense),
  power: num(h.power),
  knowledge: num(h.knowledge),
  spells: list<string>(h.spells),
  skills: list<string>(h.skills),
  army: list<[string, number]>(h.army),
  specialty: specialty(h.specialty),
  animation: animation(h.animation),
  icon: strOrNull(h.icon),
});

function building(b: Raw): BuildingDef {
  const cost = record<number>(b.cost);
  return {
    id: str(b.id),
    name: strOrNull(b.name),
    tier: typeof b.tier === "number" ? b.tier : null,
    description: str(b.description),
    cost: { gold: num(cost.gold), wood: num(cost.wood), ore: num(cost.ore) },
    requires: strOrNull(b.requires),
    income: num(b.income),
    teaches: list<string>(b.teaches),
    market: b.market === true,
    builtAtStart: b.builtAtStart === true,
    faction: strOrNull(b.faction),
    growth: (b.growth as BuildingDef["growth"]) ?? null,
    visitBonus: (b.visitBonus as BuildingDef["visitBonus"]) ?? null,
    restoreMana: b.restoreMana === true,
    reveal: num(b.reveal),
    raiseDead: num(b.raiseDead),
    upgrades: typeof b.upgrades === "number" ? b.upgrades : null,
    slot: (b.slot as BuildingDef["slot"]) ?? null,
    icon: strOrNull(b.icon),
  };
}

const TARGETS: SpellTarget[] = ["enemy", "ally", "allEnemies", "allAllies"];

const spell = (id: string, s: Raw): SpellDef => {
  if (!(SPELL_EFFECTS as readonly unknown[]).includes(s.effect))
    fail(`spells.json: ${id} has unknown effect "${String(s.effect)}"`);
  return {
    id,
    name: str(s.name, id),
    level: Math.min(5, Math.max(1, num(s.level, 1))),
    manaCost: num(s.manaCost),
    target: TARGETS.includes(s.target as SpellTarget) ? (s.target as SpellTarget) : "ally",
    effect: s.effect as SpellEffect,
    base: num(s.base),
    perPower: num(s.perPower),
    area: s.area === true,
    chain: num(s.chain),
    description: str(s.description),
    icon: strOrNull(s.icon),
  };
};

const artifact = (id: string, a: Raw): ArtifactDef => ({
  id,
  name: str(a.name, id),
  bonus: record(a.bonus),
  icon: strOrNull(a.icon),
});

const band = (v: unknown): [number, number] | undefined =>
  Array.isArray(v) && v.length === 2 ? [num(v[0]), num(v[1], 1)] : undefined;

const terrain = (t: Raw): TerrainDef => {
  const gen = t.gen ? record<unknown>(t.gen) : null;
  const scatter = t.scatter ? record<unknown>(t.scatter) : null;
  return {
    id: str(t.id),
    name: str(t.name),
    char: str(t.char),
    cost: typeof t.cost === "number" ? t.cost : Number.POSITIVE_INFINITY,
    color: str(t.color, "#888888"),
    ground: strOrNull(t.ground),
    decor: strOrNull(t.decor),
    tile: strOrNull(t.tile),
    gen: gen
      ? { elevation: band(gen.elevation), moisture: band(gen.moisture), heat: band(gen.heat) }
      : null,
    scatter: scatter ? { on: list<string>(scatter.on), chance: num(scatter.chance) } : null,
  };
};

function skillNode(n: Raw): SkillNode {
  const nodeId = str(n.id);
  return {
    id: nodeId,
    name: str(n.name, nodeId),
    branch: str(n.branch),
    x: num(n.x),
    y: num(n.y),
    requires: list<string>(n.requires),
    requireAny: n.requireAny === true,
    effects: record(n.effects),
    description: str(n.description),
    icon: strOrNull(n.icon),
    ranks: Math.max(1, num(n.ranks, 1)),
    hidden: n.hidden === true,
    hint: str(n.hint, "A secret path. Learn the right skills to reveal it."),
  };
}

/** Skill trees; a tree that `extends` another starts with all of its nodes. */
function skillTrees(raw: Record<string, Raw>): Record<string, SkillTree> {
  const out: Record<string, SkillTree> = {};
  const build = (id: string, seen: string[] = []): SkillTree => {
    const done = out[id];
    if (done) return done;
    const t = raw[id];
    if (!t) return fail(`skills.json: unknown skill tree "${id}"`);
    if (seen.includes(id)) fail(`skills.json: tree "${id}" extends itself`);
    const parent = t.extends ? build(str(t.extends), [...seen, id]) : null;
    const nodes: Record<string, SkillNode> = { ...(parent?.nodes ?? {}) };
    for (const n of list<Raw>(t.nodes)) nodes[str(n.id)] = skillNode(n);
    const tree: SkillTree = {
      id,
      name: str(t.name, id),
      factionBranch: strOrNull(t.factionBranch) ?? parent?.factionBranch ?? null,
      nodes,
    };
    out[id] = tree;
    return tree;
  };
  for (const id of Object.keys(raw)) build(id);
  return out;
}

const mapEntries = <T>(raw: RawRecord, make: (id: string, value: Raw) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(raw).map(([id, value]) => [id, make(id, value)]));

function validate(c: Content): void {
  const known = (kind: string, table: Record<string, unknown>, id: string, where: string) => {
    if (!(id in table)) fail(`${where} refers to unknown ${kind} "${id}"`);
  };
  for (const u of Object.values(c.units)) {
    if (u.minDamage > u.maxDamage) fail(`units.json: ${u.id} has minDamage above maxDamage`);
    if (u.upgrade) known("unit", c.units, u.upgrade, `units.json: ${u.id} upgrade`);
    if (u.upgradeOf) known("unit", c.units, u.upgradeOf, `units.json: ${u.id} upgradeOf`);
  }
  for (const f of Object.values(c.factions)) {
    if (f.units.length !== 6) fail(`factions.json: ${f.id} needs exactly 6 units, one per tier`);
    for (const u of f.units) known("unit", c.units, u, `factions.json: ${f.id}`);
    for (const h of f.heroes) known("hero", c.heroes, h, `factions.json: ${f.id}`);
    known("skill tree", c.skillTrees, f.skillTree, `factions.json: ${f.id}`);
  }
  for (const h of Object.values(c.heroes)) {
    known("faction", c.factions, h.faction, `heroes.json: ${h.id}`);
    for (const [u] of h.army) known("unit", c.units, u, `heroes.json: ${h.id}`);
    for (const s of h.spells) known("spell", c.spells, s, `heroes.json: ${h.id}`);
    const sp = h.specialty;
    if (sp?.unit) known("unit", c.units, sp.unit.id, `heroes.json: ${h.id} specialty`);
    if (sp?.spell) known("spell", c.spells, sp.spell.id, `heroes.json: ${h.id} specialty`);
    for (const e of Object.keys(sp?.effects ?? {}))
      if (!(SKILL_EFFECTS as readonly string[]).includes(e))
        fail(`heroes.json: ${h.id} specialty has unknown effect "${e}"`);
  }
  for (const b of c.buildings) {
    if (b.faction) known("faction", c.factions, b.faction, `buildings.json: ${b.id}`);
    for (const s of b.teaches) known("spell", c.spells, s, `buildings.json: ${b.id}`);
  }
  for (const t of Object.values(c.skillTrees))
    for (const n of Object.values(t.nodes))
      for (const r of n.requires) known("skill", t.nodes, r, `skills.json: ${n.id}`);
  known("unit", c.units, c.rules.necromancyUnit, "game.json necromancyUnit");
  for (const p of c.rules.players) {
    known("faction", c.factions, p.faction, "game.json players");
    known("hero", c.heroes, p.hero, "game.json players");
  }
  for (const s of c.rules.map.shrineSpells)
    known("spell", c.spells, s, "game.json map.shrineSpells");
}

/** Loads and validates all content. `base` is the folder holding data/. */
export async function loadContent(base = "./"): Promise<Content> {
  const file = <T>(name: string) => fetchJson<T>(`${base}data/${name}.json`);
  const [rules, units, factions, heroes, skills, buildings, spells, artifacts, terrainList] =
    await Promise.all([
      file<GameRules>("game"),
      file<RawRecord>("units"),
      file<RawRecord>("factions"),
      file<RawRecord>("heroes"),
      file<Raw>("skills"),
      file<Raw[]>("buildings"),
      file<RawRecord>("spells"),
      file<RawRecord>("artifacts"),
      file<Raw[]>("terrain"),
    ]);

  const skillRules: SkillRules = {
    pointsPerLevel: num(skills.pointsPerLevel, 1),
    pointsAtStart: num(skills.pointsAtStart),
    effectNames: record(skills.effectNames),
  };

  const content: Content = {
    rules,
    units: mapEntries(units, unit),
    factions: mapEntries(factions, faction),
    heroes: mapEntries(heroes, hero),
    buildings: buildings.map(building),
    spells: mapEntries(spells, spell),
    artifacts: mapEntries(artifacts, artifact),
    terrain: terrainList.map(terrain),
    skills: skillRules,
    skillTrees: skillTrees(record<Raw>(skills.trees)),
    mapFile: rules.map.file ? await fetchJson<MapFile>(base + rules.map.file) : null,
  };
  validate(content);
  return content;
}
