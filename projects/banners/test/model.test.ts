import { beforeAll, describe, expect, it } from "vitest";
import type { Content } from "../src/content/types";
import { mulberry32 } from "../src/core/random";
import { chooseAction } from "../src/model/battle/ai";
import {
  applyDamage,
  beginRound,
  createBattle,
  damageRange,
  liveStacks,
  strike,
  summarize,
  takeNextStack,
} from "../src/model/battle/rules";
import { generateMap } from "../src/model/mapgen";
import { createGame, defaultSetup } from "../src/model/new-game";
import { addTroops, campArmy, emptyArmy } from "../src/model/rules/armies";
import { advanceDay, dailyIncome } from "../src/model/rules/economy";
import { isSeen } from "../src/model/rules/fog";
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
});
