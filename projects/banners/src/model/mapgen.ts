import type { Content, MapFile } from "../content/types";
import { MinHeap } from "../core/min-heap";
import { mulberry32, type Random } from "../core/random";
import { DIRECTIONS_8 } from "./rules/pathfinding";
import type { MapObject } from "./state";

/** A map before players are placed on it: terrain, neutral objects and two castle sites. */
export interface WorldMap {
  width: number;
  height: number;
  terrain: number[];
  objects: MapObject[];
  starts: [Site, Site];
}

interface Site {
  x: number;
  y: number;
  name?: string | undefined;
}

const chebyshev = (a: Site, b: Site) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Smooth value noise on a grid of `scale` tiles. */
function valueNoise(rng: Random, width: number, height: number, scale: number) {
  const gw = Math.ceil(width / scale) + 2;
  const gh = Math.ceil(height / scale) + 2;
  const grid = Array.from({ length: gw * gh }, rng);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  return (x: number, y: number): number => {
    const fx = x / scale;
    const fy = y / scale;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const u = smooth(fx - ix);
    const v = smooth(fy - iy);
    const at = (dx: number, dy: number) => grid[(iy + dy) * gw + ix + dx] as number;
    const [a, b, c, d] = [at(0, 0), at(1, 0), at(0, 1), at(1, 1)];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

/** Generates a random map from game.json → map, deterministic for a given seed. */
export function generateMap(content: Content, seed: number): WorldMap {
  const cfg = content.rules.map;
  const { width: W, height: H } = cfg;
  const rng = mulberry32(seed);
  const terrainId = (id: string) =>
    Math.max(
      0,
      content.terrain.findIndex((t) => t.id === id),
    );
  const [GRASS, DIRT, FOREST, MOUNTAIN, WATER, ROAD, SAND] = [
    "grass",
    "dirt",
    "forest",
    "mountain",
    "water",
    "road",
    "sand",
  ].map(terrainId) as [number, number, number, number, number, number, number];
  const moveCost = (t: number) => content.terrain[t]?.cost ?? Number.POSITIVE_INFINITY;

  // Terrain from two octaves of elevation and one of moisture.
  const elevation1 = valueNoise(rng, W, H, 7);
  const elevation2 = valueNoise(rng, W, H, 3);
  const moisture = valueNoise(rng, W, H, 5);
  const terrain: number[] = new Array(W * H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const e = elevation1(x, y) * 0.7 + elevation2(x, y) * 0.3;
      const m = moisture(x, y);
      let t =
        e < 0.28
          ? WATER
          : e < 0.32
            ? SAND
            : e > 0.69
              ? MOUNTAIN
              : m > 0.6
                ? FOREST
                : m < 0.33
                  ? DIRT
                  : GRASS;
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) t = t === WATER ? WATER : MOUNTAIN;
      terrain[y * W + x] = t;
    }

  const home: Site = { x: 3, y: H - 4 };
  const away: Site = { x: W - 4, y: 3 };
  for (const p of [home, away])
    for (let dy = -2; dy <= 2; dy++)
      for (let dx = -2; dx <= 2; dx++) terrain[(p.y + dy) * W + p.x + dx] = GRASS;

  // Roads: cheapest walk between the castles and through a random midpoint.
  const carveRoad = (a: Site, b: Site) => {
    const cost = new Float64Array(W * H).fill(Number.POSITIVE_INFINITY);
    const previous = new Int32Array(W * H).fill(-1);
    const start = a.y * W + a.x;
    const end = b.y * W + b.x;
    const queue = new MinHeap();
    cost[start] = 0;
    queue.push(0, start);
    for (let next = queue.pop(); next; next = queue.pop()) {
      const { priority: d, value: i } = next;
      if (i === end) break;
      if (d > (cost[i] as number)) continue;
      const x = i % W;
      const y = Math.floor(i / W);
      for (const [dx, dy] of DIRECTIONS_8.slice(0, 4)) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 1 || ny < 1 || nx > W - 2 || ny > H - 2) continue;
        const j = ny * W + nx;
        const t = terrain[j] as number;
        const c = t === ROAD ? 40 : Number.isFinite(moveCost(t)) ? moveCost(t) + rng() * 60 : 700;
        if (d + c < (cost[j] as number)) {
          cost[j] = d + c;
          previous[j] = i;
          queue.push(d + c, j);
        }
      }
    }
    for (let k = end; k !== start && k >= 0; k = previous[k] as number) terrain[k] = ROAD;
  };
  const middle: Site = { x: 8 + Math.floor(rng() * (W - 16)), y: 8 + Math.floor(rng() * (H - 16)) };
  carveRoad(home, away);
  carveRoad(home, middle);
  carveRoad(middle, away);

  // Only tiles reachable from home may hold objects.
  const reachable = new Uint8Array(W * H);
  const stack = [home.y * W + home.x];
  reachable[stack[0] as number] = 1;
  for (let i = stack.pop(); i !== undefined; i = stack.pop()) {
    const x = i % W;
    const y = Math.floor(i / W);
    for (const [dx, dy] of DIRECTIONS_8) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const j = ny * W + nx;
      if (!reachable[j] && Number.isFinite(moveCost(terrain[j] as number))) {
        reachable[j] = 1;
        stack.push(j);
      }
    }
  }

  const objects: MapObject[] = [];
  const isFree = (x: number, y: number, spacing: number, castleGap: number) => {
    if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return false;
    const i = y * W + x;
    if (!reachable[i] || terrain[i] === ROAD) return false;
    if (objects.some((o) => chebyshev(o, { x, y }) < spacing)) return false;
    return chebyshev(home, { x, y }) >= castleGap && chebyshev(away, { x, y }) >= castleGap;
  };
  const findSpot = (
    spacing: number,
    castleGap: number,
    accept?: (x: number, y: number) => boolean,
  ) => {
    for (let tries = 0; tries < 4000; tries++) {
      const x = 1 + Math.floor(rng() * (W - 2));
      const y = 1 + Math.floor(rng() * (H - 2));
      if (isFree(x, y, spacing, castleGap) && (!accept || accept(x, y))) return { x, y };
    }
    return null;
  };

  // Wandering monsters get stronger with distance from the nearest castle.
  const factionIds = Object.keys(content.factions);
  const growth = cfg.monsterGrowth;
  const placeMonster = (x: number, y: number) => {
    const d = Math.min(chebyshev(home, { x, y }), chebyshev(away, { x, y }));
    const tier = Math.max(
      0,
      Math.min(5, Math.floor((d - 3) / 3.5) + (rng() < 0.3 ? 1 : 0) - (rng() < 0.25 ? 1 : 0)),
    );
    const faction = content.factions[factionIds[Math.floor(rng() * factionIds.length)] as string];
    const unit = faction?.units[Math.min(tier, (faction?.units.length ?? 1) - 1)] ?? "";
    const base = content.units[unit]?.growth ?? 1;
    const count = Math.max(
      2,
      Math.round(
        base * (growth.min + rng() * (growth.max - growth.min)) * (1 + d * growth.perDistance),
      ),
    );
    objects.push({ kind: "monster", x, y, unit, count });
  };
  const guard = (o: Site) => {
    const options = DIRECTIONS_8.map(([dx, dy]) => ({ x: o.x + dx, y: o.y + dy })).filter(
      (p) =>
        p.x > 0 &&
        p.y > 0 &&
        p.x < W - 1 &&
        p.y < H - 1 &&
        reachable[p.y * W + p.x] &&
        !objects.some((q) => q.x === p.x && q.y === p.y) &&
        chebyshev(home, p) >= 3 &&
        chebyshev(away, p) >= 3,
    );
    const p = options[Math.floor(rng() * options.length)];
    if (p) placeMonster(p.x, p.y);
  };

  const MINE_RINGS = [
    ["wood", 4, 7, false],
    ["ore", 4, 7, false],
    ["gold", 7, 12, true],
    ["wood", 8, 13, true],
    ["ore", 8, 13, true],
  ] as const;
  for (const castle of [home, away])
    for (const [resource, near, far, guarded] of MINE_RINGS) {
      const p = findSpot(3, 4, (x, y) => {
        const d = chebyshev(castle, { x, y });
        return d >= near && d <= far;
      });
      if (!p) continue;
      objects.push({ kind: "mine", ...p, resource, owner: null });
      if (guarded) guard(p);
    }
  const counts = cfg.counts;
  for (let i = 0; i < counts.middleGoldMines; i++) {
    const p = findSpot(
      3,
      8,
      (x, y) => Math.abs(chebyshev(home, { x, y }) - chebyshev(away, { x, y })) < 5,
    );
    if (!p) continue;
    objects.push({ kind: "mine", ...p, resource: "gold", owner: null });
    guard(p);
  }
  for (const artifact of Object.keys(content.artifacts)) {
    const p = findSpot(3, 9);
    if (!p) continue;
    objects.push({ kind: "artifact", ...p, artifact });
    guard(p);
  }
  for (const spell of cfg.shrineSpells) {
    const p = findSpot(3, 8);
    if (!p) continue;
    objects.push({ kind: "shrine", ...p, spell });
    guard(p);
  }
  for (let i = 0; i < counts.wells; i++) {
    const p = findSpot(3, 6);
    if (p) objects.push({ kind: "well", ...p });
  }
  for (let i = 0; i < counts.chests; i++) {
    const p = findSpot(2, 3);
    if (p) objects.push({ kind: "chest", ...p });
  }
  for (let i = 0; i < counts.piles; i++) {
    const p = findSpot(2, 3);
    if (!p) continue;
    const resource = (["gold", "gold", "wood", "ore"] as const)[Math.floor(rng() * 4)] ?? "gold";
    const amount =
      resource === "gold" ? 500 + 100 * Math.floor(rng() * 6) : 4 + Math.floor(rng() * 6);
    objects.push({ kind: "pile", ...p, resource, amount });
  }
  for (let i = 0; i < counts.monsters; i++) {
    const p = findSpot(2, 5);
    if (p) placeMonster(p.x, p.y);
  }
  const roadTiles: Site[] = [];
  for (let i = 0; i < W * H; i++) {
    const p = { x: i % W, y: Math.floor(i / W) };
    if (
      terrain[i] === ROAD &&
      chebyshev(home, p) > 7 &&
      chebyshev(away, p) > 7 &&
      !objects.some((o) => chebyshev(o, p) < 2)
    )
      roadTiles.push(p);
  }
  for (let i = 0; i < counts.roadGuards && roadTiles.length; i++) {
    const [p] = roadTiles.splice(Math.floor(rng() * roadTiles.length), 1);
    if (p && !objects.some((o) => chebyshev(o, p) < 3)) placeMonster(p.x, p.y);
  }
  return { width: W, height: H, terrain, objects, starts: [home, away] };
}

/** Reads a hand-made map file (see README → Maps). */
export function parseMapFile(content: Content, file: MapFile): WorldMap {
  const { width: W, height: H } = file;
  const byChar = new Map(content.terrain.map((t, i) => [t.char, i]));
  if (file.layout.length !== H) throw new Error(`Map layout needs ${H} rows`);
  const terrain: number[] = [];
  file.layout.forEach((row, y) => {
    const chars = [...row];
    if (chars.length !== W) throw new Error(`Map row ${y} must have ${W} characters`);
    for (const ch of chars) {
      const t = byChar.get(ch);
      if (t === undefined) throw new Error(`Unknown terrain character "${ch}" in row ${y}`);
      terrain.push(t);
    }
  });
  const objects: MapObject[] = [];
  const starts: Partial<[Site, Site]> = [];
  for (const o of file.objects) {
    const { x, y } = o;
    switch (o.type) {
      case "castle":
        starts[o.player] = { x, y, name: o.name };
        break;
      case "mine":
        objects.push({ kind: "mine", x, y, resource: o.res, owner: null });
        break;
      case "pile":
        objects.push({ kind: "pile", x, y, resource: o.res, amount: o.amount });
        break;
      case "monster":
        objects.push({ kind: "monster", x, y, unit: o.unit, count: o.count });
        break;
      case "artifact":
        objects.push({ kind: "artifact", x, y, artifact: o.id });
        break;
      case "shrine":
        objects.push({ kind: "shrine", x, y, spell: o.spell });
        break;
      case "chest":
      case "well":
        objects.push({ kind: o.type, x, y });
        break;
    }
  }
  const [a, b] = starts;
  if (!a || !b) throw new Error("A map needs a castle for player 0 and player 1");
  return { width: W, height: H, terrain, objects, starts: [a, b] };
}
