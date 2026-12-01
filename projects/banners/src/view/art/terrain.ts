import type { TerrainDef } from "../../content/types";
import { mulberry32, type Random } from "../../core/random";
import {
  type Ctx,
  context2d,
  hatch,
  INK,
  inked,
  makeCanvas,
  oak,
  parchment,
  pine,
  shade,
} from "./ink";

/** The adventure map: terrain baked once into a single texture, plus the fog of the unknown. */

function peak(g: Ctx, x: number, base: number, w: number, h: number, color: string): void {
  g.beginPath();
  g.moveTo(x - w / 2, base);
  g.lineTo(x - w * 0.08, base - h);
  g.lineTo(x + w * 0.06, base - h + 3);
  g.lineTo(x + w / 2, base);
  g.closePath();
  g.fillStyle = shade(color, 18);
  g.fill();
  g.save();
  g.clip();
  g.beginPath();
  g.moveTo(x - w * 0.08, base - h);
  g.lineTo(x + w * 0.06, base - h + 3);
  g.lineTo(x + w / 2, base);
  g.lineTo(x + w * 0.02, base);
  g.closePath();
  g.fillStyle = shade(color, -18);
  g.fill();
  hatch(g, x, base - h, x + w / 2 + 6, base, 7, "rgba(36,22,12,.45)", 0.7);
  g.beginPath();
  g.moveTo(x - w * 0.08, base - h);
  g.lineTo(x - w * 0.2, base - h * 0.62);
  g.lineTo(x - w * 0.05, base - h * 0.72);
  g.lineTo(x + w * 0.08, base - h * 0.6);
  g.lineTo(x + w * 0.06, base - h + 3);
  g.closePath();
  g.fillStyle = "#f4f1e6";
  g.fill();
  g.restore();
  g.beginPath();
  g.moveTo(x - w / 2, base);
  g.lineTo(x - w * 0.08, base - h);
  g.lineTo(x + w * 0.06, base - h + 3);
  g.lineTo(x + w / 2, base);
  inked(g, 1.1);
}

export interface TerrainInput {
  terrain: number[];
  width: number;
  height: number;
  tileSize: number;
  defs: TerrainDef[];
  /** Optional tile images, by terrain index. */
  tiles: (HTMLImageElement | null)[];
  seed: number;
}

/** A grey rock with a lit face, for boulder fields. */
function boulder(g: Ctx, x: number, y: number, s: number, color: string): void {
  g.beginPath();
  g.moveTo(x - 9 * s, y);
  g.quadraticCurveTo(x - 10 * s, y - 9 * s, x - 2 * s, y - 11 * s);
  g.quadraticCurveTo(x + 8 * s, y - 12 * s, x + 10 * s, y - 3 * s);
  g.quadraticCurveTo(x + 9 * s, y + 1 * s, x - 9 * s, y);
  g.fillStyle = color;
  g.fill();
  inked(g, 1);
  g.fillStyle = "rgba(255,255,255,.28)";
  g.beginPath();
  g.ellipse(x - 3 * s, y - 8 * s, 4 * s, 2 * s, -0.4, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "rgba(0,0,0,.18)";
  g.beginPath();
  g.ellipse(x + 5 * s, y - 3 * s, 4 * s, 2.5 * s, 0, 0, Math.PI * 2);
  g.fill();
}

/** A soft grassy mound, for hills. */
function mound(g: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  g.beginPath();
  g.moveTo(x - w / 2, y);
  g.quadraticCurveTo(x - w / 4, y - h, x, y - h);
  g.quadraticCurveTo(x + w / 4, y - h, x + w / 2, y);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  inked(g, 0.9);
  hatch(g, x, y - h, x + w / 2, y, 5, "rgba(36,22,12,.3)", 0.6);
}

/**
 * Paints the whole map in an inked, old-chart style. Each terrain names a `decor` in
 * terrain.json and is painted by it over the colour of its `ground`; a terrain with a `tile`
 * image is drawn from that image instead, decor and all.
 */
export function bakeTerrain({
  terrain,
  width: W,
  height: H,
  tileSize: TS,
  defs,
  tiles,
  seed,
}: TerrainInput): HTMLCanvasElement {
  const c = makeCanvas(W * TS, H * TS);
  const g = context2d(c);
  const rng: Random = mulberry32(seed + 7);
  const k = TS / 40;
  const at = (x: number, y: number) => terrain[y * W + x] ?? 0;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H;
  const decorAt = (x: number, y: number) => (inside(x, y) ? (defs[at(x, y)]?.decor ?? null) : null);
  const has = (x: number, y: number, decor: string) => decorAt(x, y) === decor;
  const tiled = (x: number, y: number) => !!tiles[at(x, y)];
  const colorOf = (id: string | null) => defs.find((d) => d.id === id)?.color;

  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = at(x, y);
      const image = tiles[t];
      if (image) {
        g.drawImage(image, x * TS, y * TS, TS, TS);
        continue;
      }
      const def = defs[t];
      g.fillStyle = colorOf(def?.ground ?? null) ?? def?.color ?? "#6a9c42";
      g.fillRect(x * TS, y * TS, TS, TS);
    }

  // Painterly mottling.
  for (let i = 0; i < (W * H) / 3; i++) {
    const x = rng() * W * TS;
    const y = rng() * H * TS;
    const r = (10 + rng() * 34) * k;
    const gradient = g.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, rng() < 0.5 ? "rgba(30,50,10,.10)" : "rgba(255,245,200,.09)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gradient;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const ORTHO = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const;

  // Water: deeper centre and wave glyphs.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!has(x, y, "water") || tiled(x, y)) continue;
      const px = x * TS;
      const py = y * TS;
      const deep = ORTHO.every(
        ([dx, dy]) => has(x + dx, y + dy, "water") || !inside(x + dx, y + dy),
      );
      if (deep) {
        g.fillStyle = "rgba(10,30,60,.16)";
        g.fillRect(px, py, TS, TS);
      }
      g.strokeStyle = "rgba(235,245,250,.55)";
      g.lineWidth = 1.1 * k;
      for (let i = 0; i < 2; i++) {
        const wx = px + (6 + rng() * 20) * k;
        const wy = py + (10 + i * 16 + rng() * 6) * k;
        g.beginPath();
        g.arc(wx, wy, 3.5 * k, Math.PI * 1.05, Math.PI * 1.95);
        g.arc(wx + 7 * k, wy, 3.5 * k, Math.PI * 1.05, Math.PI * 1.95);
        g.stroke();
      }
    }
  // Inked coastlines.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!has(x, y, "water")) continue;
      for (const [dx, dy] of ORTHO) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inside(nx, ny) || has(nx, ny, "water")) continue;
        const px = x * TS;
        const py = y * TS;
        const ex = dx > 0 ? px + TS : px;
        const ey = dy > 0 ? py + TS : py;
        g.fillStyle = "rgba(240,248,250,.35)";
        g.fillRect(
          dx ? (dx > 0 ? ex - 6 * k : ex) : px,
          dy ? (dy > 0 ? ey - 6 * k : ey) : py,
          dx ? 6 * k : TS,
          dy ? 6 * k : TS,
        );
        g.strokeStyle = INK;
        g.lineWidth = 1.3 * k;
        g.beginPath();
        if (dx) {
          g.moveTo(ex, py);
          g.lineTo(ex, py + TS);
        } else {
          g.moveTo(px, ey);
          g.lineTo(px + TS, ey);
        }
        g.stroke();
      }
    }

  // Flat decor: stipple, grass strokes, dunes, swamp reeds, ash cracks and lava.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (tiled(x, y)) continue;
      const def = defs[at(x, y)];
      const px = x * TS;
      const py = y * TS;
      switch (def?.decor) {
        case "stipple":
          g.fillStyle = shade(def.color, -70);
          g.globalAlpha = 0.35;
          for (let i = 0; i < 9; i++)
            g.fillRect(px + rng() * TS, py + rng() * TS, 1.2 * k, 1.2 * k);
          g.globalAlpha = 1;
          break;
        case "strokes":
          g.strokeStyle = "rgba(36,60,20,.45)";
          g.lineWidth = 0.8 * k;
          for (let i = 0; i < 3; i++) {
            const gx = px + rng() * TS;
            const gy = py + rng() * TS;
            g.beginPath();
            g.moveTo(gx, gy);
            g.lineTo(gx - 1.5 * k, gy - 4 * k);
            g.moveTo(gx + 2 * k, gy);
            g.lineTo(gx + 2.5 * k, gy - 4.5 * k);
            g.stroke();
          }
          break;
        case "dunes":
          g.strokeStyle = shade(def.color, -50);
          g.lineWidth = 1 * k;
          for (let i = 0; i < 2; i++) {
            const dx = px + (4 + rng() * 14) * k;
            const dy = py + (12 + i * 14 + rng() * 4) * k;
            g.beginPath();
            g.moveTo(dx, dy);
            g.quadraticCurveTo(dx + 9 * k, dy - 6 * k, dx + 20 * k, dy);
            g.stroke();
          }
          break;
        case "reeds":
          g.fillStyle = "rgba(30,50,60,.55)";
          for (let i = 0; i < 2; i++) {
            g.beginPath();
            g.ellipse(
              px + (8 + rng() * 22) * k,
              py + (10 + rng() * 22) * k,
              7 * k,
              3 * k,
              0,
              0,
              Math.PI * 2,
            );
            g.fill();
          }
          g.strokeStyle = "#3a4a20";
          g.lineWidth = 1 * k;
          for (let i = 0; i < 5; i++) {
            const rx = px + rng() * TS;
            const ry = py + (14 + rng() * 22) * k;
            g.beginPath();
            g.moveTo(rx, ry);
            g.lineTo(rx + (rng() - 0.5) * 3 * k, ry - 8 * k);
            g.stroke();
          }
          break;
        case "cracks":
          g.strokeStyle = "rgba(20,12,10,.6)";
          g.lineWidth = 1 * k;
          g.beginPath();
          g.moveTo(px + rng() * TS, py + rng() * TS);
          for (let i = 0; i < 3; i++) g.lineTo(px + rng() * TS, py + rng() * TS);
          g.stroke();
          g.fillStyle = "rgba(255,120,40,.7)";
          if (rng() < 0.5) g.fillRect(px + rng() * TS, py + rng() * TS, 1.6 * k, 1.6 * k);
          break;
        case "lava": {
          const glow = g.createRadialGradient(
            px + TS / 2,
            py + TS / 2,
            2 * k,
            px + TS / 2,
            py + TS / 2,
            TS * 0.6,
          );
          glow.addColorStop(0, "#ffd060");
          glow.addColorStop(0.45, "#f06a20");
          glow.addColorStop(1, "rgba(120,30,10,0)");
          g.fillStyle = glow;
          g.fillRect(px, py, TS, TS);
          g.strokeStyle = "rgba(20,10,8,.8)";
          g.lineWidth = 1.4 * k;
          for (let i = 0; i < 3; i++) {
            g.beginPath();
            g.moveTo(px + rng() * TS, py + rng() * TS);
            g.lineTo(px + rng() * TS, py + rng() * TS);
            g.stroke();
          }
          break;
        }
      }
    }

  // Roads: an ink pass, an earth pass, then cobbles.
  const roads: [number, number][] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (has(x, y, "road") && !tiled(x, y)) roads.push([x, y]);
  const roadPass = (color: string, width: number) => {
    g.strokeStyle = color;
    g.lineWidth = width * k;
    g.lineCap = "round";
    for (const [x, y] of roads) {
      const cx = x * TS + TS / 2;
      const cy = y * TS + TS / 2;
      let joined = false;
      for (const [dx, dy] of [
        [1, 0],
        [0, 1],
        [1, 1],
        [-1, 1],
      ] as const) {
        if (!has(x + dx, y + dy, "road")) continue;
        if (dx && dy && (has(x + dx, y, "road") || has(x, y + dy, "road"))) continue;
        joined = true;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + dx * TS, cy + dy * TS);
        g.stroke();
      }
      if (!joined) {
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + 0.1, cy);
        g.stroke();
      }
    }
  };
  roadPass(INK, 17);
  roadPass(defs.find((d) => d.decor === "road")?.color ?? "#b9a27a", 14.5);
  g.fillStyle = "rgba(90,65,35,.45)";
  for (const [x, y] of roads)
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.ellipse(
        x * TS + (12 + rng() * 16) * k,
        y * TS + (12 + rng() * 16) * k,
        1.6 * k,
        1.1 * k,
        0,
        0,
        Math.PI * 2,
      );
      g.fill();
    }

  // Standing decor (trees, peaks, hills, boulders), row by row so nearer things overlap.
  const SPARSE = [
    [12, 20],
    [29, 30],
  ] as const;
  const DENSE = [
    [8, 12],
    [22, 9],
    [34, 14],
    [14, 24],
    [28, 25],
    [6, 36],
    [20, 38],
    [35, 36],
  ] as const;
  for (let y = 0; y < H; y++) {
    const row: { y: number; paint: () => void }[] = [];
    for (let x = 0; x < W; x++) {
      if (tiled(x, y)) continue;
      const t = at(x, y);
      const def = defs[t];
      const px = x * TS;
      const py = y * TS;
      const color = def?.color ?? "#7b7268";
      switch (def?.decor) {
        case "trees":
          // Light woods: a few trees with open ground between them, easy to walk through.
          for (const [ox, oy] of SPARSE) {
            if (rng() < 0.15) continue;
            const s = (0.62 + rng() * 0.2) * k;
            const tx = px + (ox + rng() * 5) * k;
            const ty = py + (oy + rng() * 4) * k;
            row.push({
              y: ty,
              paint: () => (rng() < 0.35 ? pine(g, tx, ty, s) : oak(g, tx, ty, s, rng)),
            });
          }
          break;
        case "denseTrees":
        case "pines":
          // A wall of trees: dark undergrowth and a crowd of trunks, too thick to pass.
          g.fillStyle = shade(color, -25);
          g.beginPath();
          g.ellipse(px + TS / 2, py + TS * 0.62, TS * 0.52, TS * 0.42, 0, 0, Math.PI * 2);
          g.fill();
          for (const [ox, oy] of DENSE) {
            const s = (0.85 + rng() * 0.3) * k;
            const tx = px + (ox + rng() * 3) * k;
            const ty = py + (oy + rng() * 3) * k;
            const piney = def.decor === "pines" || rng() < 0.3;
            row.push({ y: ty, paint: () => (piney ? pine(g, tx, ty, s) : oak(g, tx, ty, s, rng)) });
          }
          break;
        case "peaks":
        case "snowPeaks": {
          const h = (28 + rng() * 16) * k;
          const tone = def.decor === "snowPeaks" ? shade(color, 30) : color;
          row.push({
            y: py + TS,
            paint: () => {
              peak(g, px + 20 * k, py + TS + 2 * k, 46 * k, h, tone);
              if (rng() < 0.5)
                peak(g, px + (8 + rng() * 6) * k, py + TS + 3 * k, 24 * k, h * 0.55, tone);
            },
          });
          break;
        }
        case "hills":
          row.push({
            y: py + TS * 0.9,
            paint: () => {
              mound(g, px + (14 + rng() * 6) * k, py + 30 * k, 26 * k, 14 * k, shade(color, 10));
              mound(g, px + (28 + rng() * 4) * k, py + 38 * k, 22 * k, 11 * k, color);
            },
          });
          break;
        case "boulders":
          for (const [ox, oy, s] of [
            [12, 22, 1.1],
            [28, 30, 0.9],
            [18, 36, 0.7],
          ] as const) {
            const bx = px + (ox + rng() * 4) * k;
            const by = py + (oy + rng() * 3) * k;
            row.push({ y: by, paint: () => boulder(g, bx, by, s * k, "#9a948a") });
          }
          break;
      }
    }
    row.sort((a, b) => a.y - b.y);
    for (const item of row) item.paint();
  }

  // Paper grain over everything.
  g.globalCompositeOperation = "multiply";
  g.globalAlpha = 0.35;
  g.drawImage(parchment(512, 512, seed + 11, "#f3e6c4"), 0, 0, W * TS, H * TS);
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
  return c;
}

/**
 * The unexplored: drifting night cloud over dark land. Tiles at the edge of what the player
 * has seen fade into it, so the known world glows out of the dark.
 */
export function bakeUnknown(width: number, height: number, seed: number): HTMLCanvasElement {
  const c = makeCanvas(width, height);
  const g = context2d(c);
  const rng = mulberry32(seed + 5);
  const base = g.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, "#14110e");
  base.addColorStop(1, "#0d0b0a");
  g.fillStyle = base;
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < (width * height) / 2600; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 30 + rng() * 120;
    const cloud = g.createRadialGradient(x, y, 0, x, y, r);
    const warm = rng() < 0.5;
    cloud.addColorStop(0, warm ? "rgba(120,96,64,.10)" : "rgba(70,80,96,.10)");
    cloud.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = cloud;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Faint rhumb lines, the ghost of an unfinished chart.
  const cx = width * 0.62;
  const cy = height * 0.38;
  g.strokeStyle = "rgba(226,187,104,.05)";
  g.lineWidth = 1;
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    g.beginPath();
    g.moveTo(cx, cy);
    g.lineTo(cx + Math.cos(a) * 4000, cy + Math.sin(a) * 4000);
    g.stroke();
  }
  return c;
}

/** A soft gradient tile used to feather the edge between seen and unseen tiles. */
export function fogEdge(size: number): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const g = context2d(c);
  const gradient = g.createLinearGradient(0, 0, size, 0);
  gradient.addColorStop(0, "rgba(16,13,11,.92)");
  gradient.addColorStop(1, "rgba(16,13,11,0)");
  g.fillStyle = gradient;
  g.fillRect(0, 0, size, size);
  return c;
}
