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

/** Paints the whole map in an inked, old-chart style. */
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
  const idOf = (i: number) => defs[i]?.id ?? "";
  const is = (x: number, y: number, id: string) =>
    x >= 0 && y >= 0 && x < W && y < H && idOf(at(x, y)) === id;
  const tiled = (x: number, y: number) => !!tiles[at(x, y)];
  const grassColor = defs.find((d) => d.id === "grass")?.color ?? "#6a9c42";

  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const t = at(x, y);
      const image = tiles[t];
      if (image) {
        g.drawImage(image, x * TS, y * TS, TS, TS);
        continue;
      }
      const id = idOf(t);
      g.fillStyle =
        id === "mountain" || id === "road" || id === "forest"
          ? grassColor
          : (defs[t]?.color ?? grassColor);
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
      if (!is(x, y, "water") || tiled(x, y)) continue;
      const px = x * TS;
      const py = y * TS;
      const deep = ORTHO.every(
        ([dx, dy]) =>
          is(x + dx, y + dy, "water") || x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H,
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
      if (!is(x, y, "water")) continue;
      for (const [dx, dy] of ORTHO) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= W || ny >= H || is(nx, ny, "water")) continue;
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

  // Stipple on sand and dirt, strokes on grass.
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (tiled(x, y)) continue;
      const id = idOf(at(x, y));
      if (id === "sand" || id === "dirt") {
        g.fillStyle = id === "sand" ? "rgba(120,90,40,.35)" : "rgba(60,40,20,.35)";
        for (let i = 0; i < 9; i++)
          g.fillRect(x * TS + rng() * TS, y * TS + rng() * TS, 1.2 * k, 1.2 * k);
      }
    }
  g.strokeStyle = "rgba(36,60,20,.45)";
  g.lineWidth = 0.8 * k;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!is(x, y, "grass") || tiled(x, y)) continue;
      for (let i = 0; i < 3; i++) {
        const gx = x * TS + rng() * TS;
        const gy = y * TS + rng() * TS;
        g.beginPath();
        g.moveTo(gx, gy);
        g.lineTo(gx - 1.5 * k, gy - 4 * k);
        g.moveTo(gx + 2 * k, gy);
        g.lineTo(gx + 2.5 * k, gy - 4.5 * k);
        g.stroke();
      }
    }

  // Roads: an ink pass, an earth pass, then cobbles.
  const roads: [number, number][] = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) if (is(x, y, "road") && !tiled(x, y)) roads.push([x, y]);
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
        if (!is(x + dx, y + dy, "road")) continue;
        if (dx && dy && (is(x + dx, y, "road") || is(x, y + dy, "road"))) continue;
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
  roadPass(defs.find((d) => d.id === "road")?.color ?? "#b9a27a", 14.5);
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

  // Forests and mountains, painted row by row so nearer things overlap farther ones.
  for (let y = 0; y < H; y++) {
    const row: { y: number; paint: () => void }[] = [];
    for (let x = 0; x < W; x++) {
      if (tiled(x, y)) continue;
      const t = at(x, y);
      const id = idOf(t);
      const px = x * TS;
      const py = y * TS;
      if (id === "forest")
        for (const [ox, oy] of [
          [10, 16],
          [28, 13],
          [19, 27],
          [33, 33],
          [6, 35],
        ] as const) {
          if (rng() < 0.2) continue;
          row.push({
            y: py + oy * k,
            paint: () =>
              rng() < 0.45
                ? pine(
                    g,
                    px + (ox + rng() * 4) * k,
                    py + (oy + rng() * 3) * k,
                    (0.8 + rng() * 0.3) * k,
                  )
                : oak(
                    g,
                    px + (ox + rng() * 4) * k,
                    py + (oy + rng() * 3) * k,
                    (0.75 + rng() * 0.3) * k,
                    rng,
                  ),
          });
        }
      if (id === "mountain") {
        const h = (28 + rng() * 16) * k;
        const color = defs[t]?.color ?? "#7b7268";
        row.push({
          y: py + TS,
          paint: () => {
            peak(g, px + 20 * k, py + TS + 2 * k, 46 * k, h, color);
            if (rng() < 0.5)
              peak(g, px + (8 + rng() * 6) * k, py + TS + 3 * k, 24 * k, h * 0.55, color);
          },
        });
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
