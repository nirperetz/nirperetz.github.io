import { beforeAll, describe, expect, it } from "vitest";
import type { Content } from "../src/content/types";
import { mulberry32 } from "../src/core/random";
import { chooseAction } from "../src/model/battle/ai";
import { hexBeyond, hexKey, hexNeighbors } from "../src/model/battle/hex";
import {
  applyDamage,
  beginRound,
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
import { createGame, defaultSetup } from "../src/model/new-game";
import { addTroops, campArmy, emptyArmy } from "../src/model/rules/armies";
import { advanceDay, dailyIncome } from "../src/model/rules/economy";
import { isSeen } from "../src/model/rules/fog";
import { heroSpellStrength, skillBonus, unitSpecialty } from "../src/model/rules/heroes";
import { findPaths, routeTo, stepCost } from "../src/model/rules/pathfinding";
import { castles, tileIndex } from "../src/model/rules/world";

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
      const hero = state.heroes[0];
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
      const hero = state.heroes[player];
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
    const gold = state.resources[0].gold;
    const income = dailyIncome(content, state, 0).gold;
    advanceDay(content, state);
    expect(state.resources[0].gold).toBe(gold + income);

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
