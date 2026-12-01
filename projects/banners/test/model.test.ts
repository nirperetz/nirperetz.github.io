import { beforeAll, describe, expect, it } from "vitest";
import type { Content } from "../src/content/types";
import { mulberry32 } from "../src/core/random";
import { chooseAction } from "../src/model/battle/ai";
import { hexBeyond, hexKey, hexNeighbors } from "../src/model/battle/hex";
import {
  applyDamage,
  beginRound,
  castableSpells,
  castSpell,
  createBattle,
  damageRange,
  drainLife,
  liveStacks,
  reachableHexes,
  splashTargets,
  strike,
  summarize,
  takeNextStack,
} from "../src/model/battle/rules";
import { generateMap } from "../src/model/mapgen";
import { createGame, defaultSetup, extraSeats } from "../src/model/new-game";
import { addTroops, campArmy, emptyArmy } from "../src/model/rules/armies";
import {
  advanceDay,
  baseUnit,
  dailyIncome,
  dwellingUnit,
  upgradePrice,
  upgradeTroops,
} from "../src/model/rules/economy";
import { isSeen } from "../src/model/rules/fog";
import {
  canLearnSkill,
  heroSpellStrength,
  isRevealed,
  maxSpellCircle,
  skillBonus,
  skillRank,
  skillTreeOf,
  spellCost,
  unitSpecialty,
} from "../src/model/rules/heroes";
import { findPaths, routeTo, stepCost } from "../src/model/rules/pathfinding";
import { hire, hireBlocker, tavernHeroes } from "../src/model/rules/tavern";
import {
  activeHero,
  castles,
  guardianOf,
  heroesOf,
  removeHero,
  tileIndex,
} from "../src/model/rules/world";
import { purseOf } from "../src/model/state";

let content: Content;

beforeAll(async () => {
  const { realContent } = await import("./content");
  content = await realContent();
});

describe("content", () => {
  it("loads every data file and checks cross-references", () => {
    expect(Object.keys(content.factions).length).toBeGreaterThanOrEqual(4);
    for (const faction of Object.values(content.factions)) expect(faction.units).toHaveLength(6);
    expect(content.terrain.find((t) => t.id === "mountain")?.cost).toBe(Number.POSITIVE_INFINITY);
  });
});

describe("map generation", () => {
  it("is deterministic for a seed", () => {
    const a = generateMap(content, 42);
    const b = generateMap(content, 42);
    expect(a.terrain).toEqual(b.terrain);
    expect(a.objects).toEqual(b.objects);
  });

  it("always connects the two castles", () => {
    for (const seed of [1, 7, 99, 2026]) {
      const state = createGame(content, "ai", defaultSetup(content), seed);
      const hero = activeHero(state, 0);
      const enemy = castles(state, 1)[0];
      if (!hero || !enemy) throw new Error("missing start");
      const route = routeTo(findPaths(content, state, hero), tileIndex(state, enemy.x, enemy.y));
      expect(route.length).toBeGreaterThan(0);
    }
  });
});

describe("a new game", () => {
  it("places both heroes in their castles and reveals around them", () => {
    const state = createGame(content, "hotseat", defaultSetup(content));
    for (const player of [0, 1] as const) {
      const hero = activeHero(state, player);
      const castle = castles(state, player)[0];
      expect(hero && castle && hero.x === castle.x && hero.y === castle.y).toBe(true);
      expect(isSeen(state, player, castle?.x ?? -1, castle?.y ?? -1)).toBe(true);
    }
  });
});

describe("movement", () => {
  it("costs the destination terrain, √2 more on diagonals", () => {
    const state = createGame(content, "ai");
    const from = tileIndex(state, 5, 5);
    const straight = stepCost(content, state, from, tileIndex(state, 6, 5));
    const diagonal = stepCost(content, state, from, tileIndex(state, 6, 6));
    const terrain = (i: number) => content.terrain[state.terrain[i] ?? 0]?.cost ?? 0;
    expect(straight).toBe(terrain(tileIndex(state, 6, 5)));
    expect(diagonal).toBe(Math.round(terrain(tileIndex(state, 6, 6)) * 1.41));
  });
});

describe("economy", () => {
  it("pays daily income and refills dwellings each week", () => {
    const state = createGame(content, "ai");
    const castle = castles(state, 0)[0];
    if (!castle) throw new Error("no castle");
    const gold = purseOf(state, 0).gold;
    const income = dailyIncome(content, state, 0).gold;
    advanceDay(content, state);
    expect(purseOf(state, 0).gold).toBe(gold + income);

    const before = castle.available[0] ?? 0;
    while ((state.day - 1) % 7 !== 0) advanceDay(content, state);
    const militia = content.units[content.factions[castle.faction]?.units[0] ?? ""];
    expect(castle.available[0]).toBe(before + (militia?.growth ?? 0));
  });
});

describe("armies", () => {
  it("merges a unit into its own stack before using a new slot", () => {
    const army = emptyArmy();
    addTroops(army, "militia", 5);
    addTroops(army, "militia", 3);
    addTroops(army, "bowman", 2);
    expect(army.filter(Boolean)).toEqual([
      { unit: "militia", count: 8 },
      { unit: "bowman", count: 2 },
    ]);
  });

  it("splits a camp into up to three stacks without losing creatures", () => {
    const army = campArmy({ kind: "monster", x: 0, y: 0, unit: "goblin", count: 23 });
    expect(army.reduce((n, s) => n + (s?.count ?? 0), 0)).toBe(23);
    expect(army.filter(Boolean)).toHaveLength(3);
  });
});

describe("battle rules", () => {
  const fightOf = (left: [string, number], right: [string, number]) => {
    const a = emptyArmy();
    const b = emptyArmy();
    addTroops(a, ...left);
    addTroops(b, ...right);
    return createBattle(
      content,
      { owner: 0, hero: null, army: a, kind: "hero" },
      { owner: null, hero: null, army: b, kind: "creatures" },
      mulberry32(3),
    );
  };

  it("takes damage off the top creature first", () => {
    const battle = fightOf(["militia", 10], ["militia", 10]);
    const stack = battle.stacks[1];
    if (!stack) throw new Error("no stack");
    const hp = content.units.militia?.hp ?? 1;
    expect(applyDamage(content, stack, hp - 1)).toBe(0);
    expect(stack.hp).toBe(1);
    expect(applyDamage(content, stack, 1 + hp * 2)).toBe(3);
    expect(stack.count).toBe(7);
  });

  it("deals damage inside the previewed range", () => {
    const battle = fightOf(["pikeman", 6], ["goblin", 30]);
    const [a, t] = battle.stacks;
    if (!a || !t) throw new Error("no stacks");
    const { min, max } = damageRange(content, battle, a, t, false);
    for (let i = 0; i < 20; i++) {
      const copy = structuredClone(battle);
      const [ca, ct] = copy.stacks;
      if (!ca || !ct) throw new Error("no stacks");
      const { damage } = strike(content, copy, ca, ct, false, mulberry32(i));
      expect(damage).toBeGreaterThanOrEqual(min);
      expect(damage).toBeLessThanOrEqual(max);
    }
  });

  it("ends when the computer fights both sides, and merges losses per unit", () => {
    const battle = fightOf(["sword", 20], ["goblin", 40]);
    const rng = mulberry32(11);
    while (!battle.outcome && battle.round < 80) {
      beginRound(content, battle);
      for (let s = takeNextStack(battle); s && !battle.outcome; s = takeNextStack(battle)) {
        const action = chooseAction(content, battle, s);
        if (action.type === "melee" || action.type === "shoot") {
          const target = battle.stacks[action.target];
          if (action.type === "melee") {
            Object.assign(s, {
              col: action.from % battle.columns,
              row: Math.floor(action.from / battle.columns),
            });
          }
          if (target) strike(content, battle, s, target, action.type === "shoot", rng);
        } else if (action.type === "move") Object.assign(s, { col: action.col, row: action.row });
      }
    }
    expect(battle.outcome).not.toBeNull();
    const summary = summarize(content, battle);
    for (const side of summary.losses)
      expect(new Set(side.map((l) => l.replace(/^\d+ /, ""))).size).toBe(side.length);
    expect(liveStacks(battle).every((s) => s.side === summary.outcome.winner)).toBe(true);
  });

  /** The same data with one unit's abilities switched on. */
  const withAbilities = (id: string, flags: Partial<import("../src/content/types").UnitDef>) => {
    const copy = structuredClone(content);
    const unit = copy.units[id];
    if (!unit) throw new Error(`no ${id}`);
    Object.assign(unit, flags);
    return copy;
  };

  it("finds the hex past a neighbour in every direction", () => {
    for (const [col, row] of [
      [4, 4],
      [5, 3],
    ] as const)
      for (const n of hexNeighbors(11, 9, col, row)) {
        const beyond = hexBeyond({ col, row }, n);
        expect(hexNeighbors(11, 9, n.col, n.row)).toContainEqual(beyond);
        expect(beyond).not.toEqual({ col, row });
      }
  });

  it("lets flyers land anywhere free in range, over rocks and stacks", () => {
    const flyers = withAbilities("militia", { flying: true });
    const battle = fightOf(["militia", 5], ["goblin", 5]);
    const [a] = battle.stacks;
    if (!a) throw new Error("no stack");
    // Wall the flyer in completely: walkers could not move at all.
    battle.obstacles = hexNeighbors(battle.columns, battle.rows, a.col, a.row).map((n) =>
      hexKey(battle.columns, n.col, n.row),
    );
    expect(reachableHexes(content, battle, a).size).toBe(1);
    const reach = reachableHexes(flyers, battle, a);
    expect(reach.size).toBeGreaterThan(1);
    for (const [k, { distance }] of reach) {
      expect(battle.obstacles).not.toContain(k);
      expect(distance).toBeLessThanOrEqual(flyers.units.militia?.speed ?? 0);
    }
  });

  it("breathes fire through the target onto the enemy behind it", () => {
    const dragons = withAbilities("militia", { breath: true });
    const battle = fightOf(["militia", 5], ["goblin", 5]);
    const [a, t] = battle.stacks;
    if (!a || !t) throw new Error("no stacks");
    Object.assign(a, { col: 3, row: 4 });
    Object.assign(t, { col: 4, row: 4 });
    const behind = { ...t, id: battle.stacks.length, col: 5, row: 4 };
    battle.stacks.push(behind);
    expect(splashTargets(content, battle, a, t)).toEqual([]);
    expect(splashTargets(dragons, battle, a, t).map((s) => s.id)).toEqual([behind.id]);
  });

  it("strikes every adjacent enemy with many heads, never its own side", () => {
    const hydras = withAbilities("militia", { strikesAll: true });
    const battle = fightOf(["militia", 5], ["goblin", 5]);
    const [a, t] = battle.stacks;
    if (!a || !t) throw new Error("no stacks");
    Object.assign(a, { col: 4, row: 4 });
    const around = hexNeighbors(battle.columns, battle.rows, 4, 4);
    const [n0, n1, n2] = around;
    if (!n0 || !n1 || !n2) throw new Error("no neighbours");
    Object.assign(t, n0);
    const second = { ...t, id: battle.stacks.length, ...n1 };
    battle.stacks.push(second);
    const friend = { ...a, id: battle.stacks.length, ...n2 };
    battle.stacks.push(friend);
    expect(splashTargets(hydras, battle, a, t).map((s) => s.id)).toEqual([second.id]);
  });

  /** A 10-vs-10 militia fight on data with abilities switched on for one or both units. */
  const duel = (left: Partial<import("../src/content/types").UnitDef>, right = {}) => {
    const copy = structuredClone(content);
    Object.assign(copy.units.militia ?? {}, left);
    Object.assign(copy.units.goblin ?? {}, right);
    const battle = fightOf(["militia", 10], ["goblin", 10]);
    const [a, t] = battle.stacks;
    if (!a || !t) throw new Error("no stacks");
    return { copy, battle, a, t };
  };

  it("drains life to raise the attacker's own fallen, never above its starting count", () => {
    const { copy, battle, a, t } = duel({ lifeDrain: 100, maxDamage: 4, minDamage: 4 });
    const hp = copy.units.militia?.hp ?? 1;
    applyDamage(copy, a, hp * 3);
    expect(a.count).toBe(7);
    const r = strike(copy, battle, a, t, false, mulberry32(1));
    expect(r.drained).toBeGreaterThan(0);
    expect(a.count).toBeLessThanOrEqual(a.initialCount);
    applyDamage(copy, a, hp * 4);
    const missing = a.initialCount - a.count;
    expect(missing).toBeGreaterThan(0);
    expect(drainLife(copy, a, 10_000)).toBe(missing);
    expect(a.count).toBe(a.initialCount);
  });

  it("crushes defense and walls off arrows", () => {
    const plain = duel({});
    const crush = duel({ crushing: 100 });
    const base = damageRange(plain.copy, plain.battle, plain.a, plain.t, false).multiplier;
    expect(
      damageRange(crush.copy, crush.battle, crush.a, crush.t, false).multiplier,
    ).toBeGreaterThan(base);
    const wall = duel({}, { shieldWall: 50 });
    expect(damageRange(wall.copy, wall.battle, wall.a, wall.t, true).multiplier).toBeCloseTo(
      damageRange(plain.copy, plain.battle, plain.a, plain.t, true).multiplier / 2,
    );
  });

  it("charges harder for every hex moved, and the blessed always roll highest", () => {
    const { copy, battle, a, t } = duel({ charge: 10 });
    const still = damageRange(copy, battle, a, t, false).multiplier;
    a.moved = 5;
    expect(damageRange(copy, battle, a, t, false).multiplier).toBeCloseTo(still * 1.5);
    const holy = duel({ blessed: true });
    const range = damageRange(holy.copy, holy.battle, holy.a, holy.t, false);
    expect(range.min).toBe(range.max);
  });

  it("evades completely, and deathblows double the damage", () => {
    const ghosts = duel({}, { evasion: 100 });
    const miss = strike(ghosts.copy, ghosts.battle, ghosts.a, ghosts.t, false, mulberry32(2));
    expect(miss).toMatchObject({ evaded: true, damage: 0, killed: 0 });
    expect(ghosts.t.count).toBe(10);
    const sure = duel({ deathblow: 100, blessed: true });
    const plain = duel({ blessed: true });
    const hit = strike(sure.copy, sure.battle, sure.a, sure.t, false, mulberry32(2));
    const normal = strike(plain.copy, plain.battle, plain.a, plain.t, false, mulberry32(2));
    expect(hit.deathblow).toBe(true);
    expect(hit.damage).toBe(normal.damage * 2);
  });

  it("gives units their own number of retaliations each round", () => {
    const { copy, battle, a } = duel({ retaliations: 3 });
    beginRound(copy, battle);
    expect(a.retaliations).toBe(3);
  });

  it("blasts the enemies around a shot's target, never its own side", () => {
    const { copy, battle, a, t } = duel({ blast: true, shots: 5 });
    Object.assign(t, { col: 6, row: 4 });
    const around = hexNeighbors(battle.columns, battle.rows, 6, 4);
    const [n0, n1] = around;
    if (!n0 || !n1) throw new Error("no neighbours");
    const enemy = { ...t, id: battle.stacks.length, ...n0 };
    battle.stacks.push(enemy);
    const friend = { ...a, id: battle.stacks.length, ...n1 };
    battle.stacks.push(friend);
    expect(splashTargets(copy, battle, a, t, true).map((s) => s.id)).toEqual([enemy.id]);
    expect(splashTargets(copy, battle, a, t, false)).toEqual([]);
  });
});

describe("hero specialties", () => {
  const heroWith = (specialty: import("../src/content/types").SpecialtyDef) => {
    const copy = structuredClone(content);
    const def = copy.heroes.aldric;
    if (!def) throw new Error("no aldric");
    def.specialty = specialty;
    const state = createGame(copy, "ai", defaultSetup(copy), 5);
    const hero = state.heroes.find((h) => h?.id === "aldric");
    if (!hero) throw new Error("aldric not in the game");
    return { copy, hero };
  };

  it("adds its effects to the hero's skills", () => {
    const { copy, hero } = heroWith({
      name: "Scout",
      description: "",
      effects: { scouting: 3, income: 250 },
      unit: null,
      spell: null,
    });
    expect(skillBonus(copy, hero, "scouting")).toBe(3);
    expect(skillBonus(copy, hero, "income")).toBe(250);
  });

  it("boosts one unit and one spell only", () => {
    const { copy, hero } = heroWith({
      name: "Captain",
      description: "",
      effects: {},
      unit: { id: "lancer", attack: 2, defense: 1, speed: 1 },
      spell: { id: "arrow", percent: 50 },
    });
    expect(unitSpecialty(copy, hero, "lancer")).toEqual({
      id: "lancer",
      attack: 2,
      defense: 1,
      speed: 1,
    });
    expect(unitSpecialty(copy, hero, "militia")).toMatchObject({ attack: 0, defense: 0, speed: 0 });
    const plain = structuredClone(copy);
    const def = plain.heroes.aldric;
    if (def) def.specialty = null;
    expect(heroSpellStrength(copy, hero, "arrow")).toBe(
      Math.round(heroSpellStrength(plain, hero, "arrow") * 1.5),
    );
    expect(heroSpellStrength(copy, hero, "bolt")).toBe(heroSpellStrength(plain, hero, "bolt"));
  });
});

describe("several heroes", () => {
  const newGame = () => createGame(content, "ai", defaultSetup(content), 7);

  it("hires heroes from the tavern up to the limit, each selected as they arrive", () => {
    const state = newGame();
    const castle = castles(state, 0)[0];
    if (!castle) throw new Error("no castle");
    purseOf(state, 0).gold = 1_000_000;
    const first = activeHero(state, 0);
    const offer = tavernHeroes(content, state, castle);
    expect(offer.length).toBeGreaterThan(0);
    expect(offer.some((h) => state.heroes.some((x) => x.id === h.id))).toBe(false);
    const hired = hire(content, state, 0, castle, offer[0]?.id ?? "");
    expect(hired).not.toBeNull();
    expect(activeHero(state, 0)).toBe(hired);
    // The castle was taken by the first hero, so the new one waits beside it.
    expect(hired && Math.max(Math.abs(hired.x - castle.x), Math.abs(hired.y - castle.y))).toBe(1);
    while (heroesOf(state, 0).length < content.rules.maxHeroes) {
      const next = tavernHeroes(content, state, castle)[0];
      if (!next || !hire(content, state, 0, castle, next.id)) break;
    }
    expect(heroesOf(state, 0)).toHaveLength(content.rules.maxHeroes);
    expect(hireBlocker(content, state, 0, castle)).toBe("limit");
    expect(first && state.heroes.includes(first)).toBe(true);
  });

  it("will not hire without the gold", () => {
    const state = newGame();
    const castle = castles(state, 0)[0];
    if (!castle) throw new Error("no castle");
    purseOf(state, 0).gold = content.rules.heroHireCost - 1;
    expect(hireBlocker(content, state, 0, castle)).toBe("gold");
    expect(
      hire(content, state, 0, castle, tavernHeroes(content, state, castle)[0]?.id ?? ""),
    ).toBeNull();
  });

  it("moves the selection on when the selected hero falls", () => {
    const state = newGame();
    const castle = castles(state, 0)[0];
    if (!castle) throw new Error("no castle");
    purseOf(state, 0).gold = 1_000_000;
    const first = activeHero(state, 0);
    const second = hire(
      content,
      state,
      0,
      castle,
      tavernHeroes(content, state, castle)[0]?.id ?? "",
    );
    if (!first || !second) throw new Error("no heroes");
    expect(activeHero(state, 0)).toBe(second);
    removeHero(state, second);
    expect(activeHero(state, 0)).toBe(first);
    removeHero(state, first);
    expect(activeHero(state, 0)).toBeNull();
  });
});

describe("guards", () => {
  it("know which monster watches a tile, and routes go around them when they can", () => {
    const state = createGame(content, "ai", defaultSetup(content), 11);
    const hero = activeHero(state, 0);
    if (!hero) throw new Error("no hero");
    state.objects = state.objects.filter((o) => o.kind === "castle");
    // An open field: a camp two tiles east of the hero, the goal four tiles east.
    for (let x = hero.x - 3; x <= hero.x + 6; x++)
      for (let y = hero.y - 3; y <= hero.y + 3; y++)
        if (x >= 0 && y >= 0 && x < state.width && y < state.height)
          state.terrain[tileIndex(state, x, y)] = content.terrain.findIndex(
            (t) => t.id === "grass",
          );
    state.objects = state.objects.filter(
      (o) => Math.abs(o.x - hero.x) > 7 || Math.abs(o.y - hero.y) > 4,
    );
    state.objects.push({ kind: "monster", x: hero.x + 2, y: hero.y, unit: "goblin", count: 5 });
    expect(guardianOf(state, hero.x + 1, hero.y)?.unit).toBe("goblin");
    expect(guardianOf(state, hero.x + 2, hero.y)).toBeUndefined();
    const route = routeTo(findPaths(content, state, hero), tileIndex(state, hero.x + 4, hero.y));
    expect(route.length).toBeGreaterThan(0);
    for (const i of route) {
      const { x, y } = { x: i % state.width, y: Math.floor(i / state.width) };
      expect(guardianOf(state, x, y)).toBeUndefined();
    }
  });
});

describe("necromancy", () => {
  it("comes from the skill and from a necromancer's specialty", () => {
    const state = createGame(content, "ai", defaultSetup(content), 3);
    const hero = activeHero(state, 0);
    if (!hero) throw new Error("no hero");
    const base = skillBonus(content, hero, "necromancy");
    hero.skills.push("necromancy");
    expect(skillBonus(content, hero, "necromancy")).toBe(base + 10);
    const malachar = { ...hero, id: "malachar", skills: [] };
    expect(skillBonus(content, malachar, "necromancy")).toBe(10);
  });
});

describe("skill trees", () => {
  const heroOf = (faction: string) => {
    const state = createGame(content, "ai", defaultSetup(content), 5);
    const hero = activeHero(state, 0);
    if (!hero) throw new Error("no hero");
    return { ...hero, faction, skills: [] as string[] };
  };

  it("gives every faction the shared paths plus its own branch", () => {
    for (const [id, faction] of Object.entries(content.factions)) {
      const tree = content.skillTrees[faction.skillTree];
      if (!tree) throw new Error(`no tree for ${id}`);
      expect(tree.nodes.offense).toBeDefined();
      expect(tree.factionBranch).not.toBeNull();
      const own = Object.values(tree.nodes).filter((n) => n.branch === tree.factionBranch);
      expect(own.length).toBeGreaterThanOrEqual(4);
      expect(own.some((n) => n.hidden)).toBe(true);
    }
  });

  it("learns skills rank by rank, each rank adding its effect again", () => {
    const hero = heroOf("vale");
    const tree = skillTreeOf(content, hero);
    const offense = tree.nodes.offense;
    if (!offense) throw new Error("no offense");
    expect(canLearnSkill(hero, offense)).toBe(false);
    hero.skills.push("might1");
    for (let rank = 1; rank <= offense.ranks; rank++) {
      expect(canLearnSkill(hero, offense)).toBe(true);
      hero.skills.push("offense");
      expect(skillRank(hero, "offense")).toBe(rank);
      expect(skillBonus(content, hero, "offense")).toBe(rank * (offense.effects.offense ?? 0));
    }
    expect(canLearnSkill(hero, offense)).toBe(false);
  });

  it("keeps secret combinations hidden until both halves are learned", () => {
    const hero = heroOf("vale");
    const spellblade = skillTreeOf(content, hero).nodes.spellblade;
    if (!spellblade) throw new Error("no spellblade");
    expect(isRevealed(hero, spellblade)).toBe(false);
    hero.skills.push("might1", "offense", "magic1", "sorcery");
    expect(isRevealed(hero, spellblade)).toBe(true);
    expect(canLearnSkill(hero, spellblade)).toBe(true);
  });

  it("gates spell circles by wisdom and trims spell costs with mysticism", () => {
    const hero = heroOf("vale");
    expect(maxSpellCircle(content, hero)).toBe(2);
    hero.skills.push("magic1", "wisdom", "wisdom");
    expect(maxSpellCircle(content, hero)).toBe(4);
    const cost = content.spells.fireball?.manaCost ?? 0;
    hero.skills.push("meditation", "mysticism", "mysticism");
    expect(spellCost(content, hero, "fireball")).toBe(cost - 2);
    expect(spellCost(content, hero, "arrow")).toBeGreaterThanOrEqual(1);
  });
});

describe("skills in battle", () => {
  const battleWith = (skills: string[], enemy: [string, number][] = [["goblin", 20]]) => {
    const state = createGame(content, "ai", defaultSetup(content), 9);
    const hero = activeHero(state, 0);
    if (!hero) throw new Error("no hero");
    hero.skills = skills;
    hero.mana = 999;
    hero.army = emptyArmy();
    addTroops(hero.army, "militia", 30);
    addTroops(hero.army, "pikeman", 10);
    const foe = emptyArmy();
    for (const [unit, n] of enemy) addTroops(foe, unit, n);
    const battle = createBattle(
      content,
      { owner: 0, hero, army: hero.army, kind: "hero" },
      { owner: null, hero: null, army: foe, kind: "creatures" },
      mulberry32(4),
    );
    return { battle, hero };
  };

  it("deploys forward with tactics and strikes back more often with extra retaliations", () => {
    const { battle } = battleWith(["might1", "offense", "tactics", "tactics"]);
    const mine = battle.stacks.filter((s) => s.side === 0);
    expect(mine.every((s) => s.col === 2)).toBe(true);
    const vowed = battleWith(["might1", "offense", "shieldwall", "tactics", "leadership"]).battle;
    beginRound(content, vowed);
    expect(vowed.stacks[0]?.retaliations).toBe(content.rules.battle.retaliationsPerRound);
  });

  it("patches up the top creature every round with first aid", () => {
    const { battle } = battleWith(["might1", "offense", "shieldwall", "firstaid", "firstaid"]);
    const stack = battle.stacks[0];
    if (!stack) throw new Error("no stack");
    beginRound(content, battle);
    stack.hp = 1;
    beginRound(content, battle);
    expect(stack.hp).toBe(Math.min(content.units.militia?.hp ?? 1, 13));
  });

  it("casts two spells a round as a battle mage", () => {
    const { battle } = battleWith([
      "might1",
      "offense",
      "shieldwall",
      "warlord",
      "magic1",
      "sorcery",
      "mastery",
      "archmage",
      "battlemage",
    ]);
    const hero = battle.sides[0].hero;
    if (!hero) throw new Error("no hero");
    hero.spells = ["arrow"];
    beginRound(content, battle);
    const foe = battle.stacks.find((s) => s.side === 1);
    if (!foe) throw new Error("no foe");
    castSpell(content, battle, 0, "arrow", foe);
    expect(castableSpells(content, battle, 0)).toEqual(["arrow"]);
    castSpell(content, battle, 0, "arrow", foe);
    expect(castableSpells(content, battle, 0)).toEqual([]);
  });

  it("burns neighbours with area spells, leaps with chains and hits everyone with mass spells", () => {
    const { battle } = battleWith(
      [],
      [
        ["goblin", 30],
        ["ogre", 4],
        ["slinger", 10],
      ],
    );
    const foes = battle.stacks.filter((s) => s.side === 1);
    const [a, b, c] = foes;
    if (!a || !b || !c) throw new Error("no foes");
    Object.assign(a, { col: 5, row: 4 });
    Object.assign(b, { col: 6, row: 4 });
    Object.assign(c, { col: 9, row: 0 });
    beginRound(content, battle);
    const fire = castSpell(content, battle, 0, "fireball", a);
    expect(fire.hits.map((h) => h.target).sort()).toEqual([a.id, b.id].sort());
    battle.spellCast[0] = 0;
    const chain = castSpell(content, battle, 0, "chain", a);
    expect(chain.hits.length).toBe(
      Math.min(4, foes.filter((s) => s.count > 0).length + (chain.hits.length ? 0 : 0)),
    );
    expect(chain.hits[1]?.amount).toBeLessThan(chain.hits[0]?.amount ?? 0);
    battle.spellCast[0] = 0;
    const meteor = castSpell(content, battle, 0, "meteor", a);
    expect(meteor.hits.length).toBe(
      foes.filter((s) => s.count > 0 || meteor.hits.some((h) => h.target === s.id)).length,
    );
  });

  it("shields, blesses, slows and raises the dead", () => {
    const { battle } = battleWith([]);
    const [mine] = battle.stacks;
    const foe = battle.stacks.find((s) => s.side === 1);
    if (!mine || !foe) throw new Error("no stacks");
    beginRound(content, battle);
    const plain = damageRange(content, battle, foe, mine, false).max;
    castSpell(content, battle, 0, "shield", mine);
    expect(damageRange(content, battle, foe, mine, false).max).toBeLessThan(plain);
    castSpell(content, battle, 0, "bless", mine);
    const blessed = damageRange(content, battle, mine, foe, false);
    expect(blessed.min).toBe(blessed.max);
    castSpell(content, battle, 0, "slow", foe);
    expect(foe.speedBonus).toBeLessThan(0);
    applyDamage(content, mine, (content.units.militia?.hp ?? 1) * 10);
    const before = mine.count;
    castSpell(content, battle, 0, "resurrection", mine);
    expect(mine.count).toBeGreaterThan(before);
    expect(mine.count).toBeLessThanOrEqual(mine.initialCount);
  });
});

describe("troop upgrades", () => {
  const town = () => {
    const state = createGame(content, "ai", defaultSetup(content), 13);
    const castle = castles(state, 0)[0];
    if (!castle) throw new Error("no castle");
    return { state, castle };
  };

  it("gives every unit an upgraded form that is stronger and dearer", () => {
    for (const faction of Object.values(content.factions))
      for (const id of faction.units) {
        const base = content.units[id];
        const up = base?.upgrade ? content.units[base.upgrade] : undefined;
        if (!base || !up) throw new Error(`${id} has no upgrade`);
        expect(up.upgradeOf).toBe(id);
        expect(up.attack).toBeGreaterThan(base.attack);
        expect(up.hp).toBeGreaterThan(base.hp);
        expect(up.cost).toBeGreaterThan(base.cost);
      }
  });

  it("recruits the upgraded unit once the dwelling is upgraded", () => {
    const { castle } = town();
    const base = baseUnit(content, castle, 0);
    expect(dwellingUnit(content, castle, 0)).toBe(base);
    castle.built.u0 = true;
    expect(dwellingUnit(content, castle, 0)).toBe(content.units[base]?.upgrade);
  });

  it("upgrades stacks for the difference in price, as many as the gold pays for", () => {
    const { state, castle } = town();
    const base = baseUnit(content, castle, 0);
    const up = content.units[base]?.upgrade ?? "";
    const price = upgradePrice(content, base);
    castle.garrison = emptyArmy();
    addTroops(castle.garrison, base, 10);
    expect(upgradeTroops(content, state, castle, 0, [castle.garrison])).toBe(0);
    castle.built.u0 = true;
    purseOf(state, 0).gold = price * 4;
    expect(upgradeTroops(content, state, castle, 0, [castle.garrison])).toBe(4);
    expect(purseOf(state, 0).gold).toBe(0);
    const count = (id: string) =>
      castle.garrison.reduce((n, s) => n + (s?.unit === id ? s.count : 0), 0);
    expect(count(base)).toBe(6);
    expect(count(up)).toBe(4);
    purseOf(state, 0).gold = price * 100;
    expect(upgradeTroops(content, state, castle, 0, [castle.garrison])).toBe(6);
    expect(count(up)).toBe(10);
    expect(castle.garrison.filter((s) => s?.unit === up)).toHaveLength(1);
  });
});

describe("game settings", () => {
  it("sets up three or four players with their own castles, heroes, treasuries and fog", () => {
    const seats = extraSeats(content, defaultSetup(content), 4, true, mulberry32(2));
    expect(seats).toHaveLength(4);
    expect(new Set(seats.map((s) => s.faction)).size).toBe(4);
    expect(seats.slice(1).every((s) => s.computer)).toBe(true);
    const state = createGame(content, "ai", seats, 21);
    expect(castles(state)).toHaveLength(4);
    for (const p of [0, 1, 2, 3]) {
      expect(castles(state, p)).toHaveLength(1);
      expect(heroesOf(state, p)).toHaveLength(1);
      expect(state.resources[p]).toBeDefined();
      expect(state.fog[p]?.some(Boolean)).toBe(true);
    }
  });

  it("builds maps of every size with every castle reachable from every other", () => {
    for (const [size, def] of Object.entries(content.rules.mapSizes))
      for (const players of [2, 4]) {
        const seats = extraSeats(content, defaultSetup(content), players, true, mulberry32(3));
        const state = createGame(content, "ai", seats, 31 + players, {
          difficulty: "normal",
          mapSize: size,
        });
        expect([state.width, state.height]).toEqual([def.width, def.height]);
        const hero = activeHero(state, 0);
        if (!hero) throw new Error("no hero");
        // Monsters can be fought, so only terrain and fixed objects must leave a way through.
        const open = { ...state, objects: state.objects.filter((o) => o.kind !== "monster") };
        const field = findPaths(content, { ...open, heroes: [hero] }, hero);
        for (const c of castles(state).slice(1))
          expect(
            routeTo(field, tileIndex(state, c.x, c.y)).length,
            `${size}/${players}`,
          ).toBeGreaterThan(0);
      }
  });

  it("grows the new terrain, obstacles included", () => {
    const seen = new Set<string>();
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const state = createGame(content, "ai", defaultSetup(content), seed, {
        difficulty: "normal",
        mapSize: "huge",
      });
      for (const t of state.terrain) seen.add(content.terrain[t]?.id ?? "");
    }
    for (const id of ["woods", "boulders", "snow", "hills", "swamp", "desert"])
      expect(seen).toContain(id);
    for (const id of ["woods", "boulders", "lava", "pinewoods"])
      expect(content.terrain.find((t) => t.id === id)?.cost).toBe(Number.POSITIVE_INFINITY);
  });

  it("gives the computer more gold on harder levels and the player more on easy", () => {
    const gold = (difficulty: string, p: number) =>
      createGame(content, "ai", defaultSetup(content), 4, { difficulty, mapSize: "small" })
        .resources[p]?.gold ?? 0;
    expect(gold("hard", 1)).toBeGreaterThan(gold("normal", 1));
    expect(gold("easy", 0)).toBeGreaterThan(gold("normal", 0));
    expect(gold("impossible", 0)).toBeLessThan(gold("normal", 0));
  });
});
