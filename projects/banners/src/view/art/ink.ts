import { mulberry32, type Random } from "../../core/random";

/**
 * Drawing primitives for the procedural "inked chronicle" art. Everything is drawn once with
 * Canvas 2D and then uploaded to WebGL as a texture.
 */

export type Ctx = CanvasRenderingContext2D;

export const INK = "#24160c";
export const PARCHMENT = "#e6d4ab";

export function makeCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.ceil(width));
  c.height = Math.max(1, Math.ceil(height));
  return c;
}

export function context2d(canvas: HTMLCanvasElement): Ctx {
  const g = canvas.getContext("2d");
  if (!g) throw new Error("2D canvas unavailable");
  return g;
}

/** Lightens (amount > 0) or darkens a #rrggbb colour. */
export function shade(hex: string, amount: number): string {
  if (!hex.startsWith("#")) return hex;
  const n = Number.parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, v + amount));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

export function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export function disc(g: Ctx, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

export function line(
  g: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  width: number,
): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
}

/** Strokes the current path with ink. */
export function inked(g: Ctx, width = 0.9): void {
  g.strokeStyle = INK;
  g.lineWidth = width;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.stroke();
}

/** Fills the current path, then inks its outline. */
export function fillInked(g: Ctx, color: string, width?: number): void {
  g.fillStyle = color;
  g.fill();
  inked(g, width);
}

/** A limb or a pole: an ink line with colour on top. */
export function stick(
  g: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  width: number,
): void {
  line(g, x0, y0, x1, y1, INK, width + 1.6);
  line(g, x0, y0, x1, y1, color, width);
}

/** Parallel strokes, used for shading slopes and roofs. */
export function hatch(
  g: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  n: number,
  color: string,
  width: number,
): void {
  g.strokeStyle = color;
  g.lineWidth = width;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    g.beginPath();
    g.moveTo(x0 + (x1 - x0) * t, y0);
    g.lineTo(x0 + (x1 - x0) * t - 4, y1);
    g.stroke();
  }
}

/** Surrounds everything drawn on `source` with a hand-inked outline. */
export function inkOutline(source: HTMLCanvasElement, px = 3, color = INK): HTMLCanvasElement {
  const silhouette = makeCanvas(source.width, source.height);
  const sg = context2d(silhouette);
  sg.drawImage(source, 0, 0);
  sg.globalCompositeOperation = "source-in";
  sg.fillStyle = color;
  sg.fillRect(0, 0, silhouette.width, silhouette.height);
  const out = makeCanvas(source.width, source.height);
  const g = context2d(out);
  for (let a = 0; a < 12; a++) {
    const t = (a / 12) * Math.PI * 2;
    g.drawImage(silhouette, Math.cos(t) * px, Math.sin(t) * px);
  }
  g.drawImage(source, 0, 0);
  return out;
}

/** Aged paper: mottled base colour plus grain. */
export function parchment(
  width: number,
  height: number,
  seed = 3,
  base = PARCHMENT,
): HTMLCanvasElement {
  const c = makeCanvas(width, height);
  const g = context2d(c);
  const rng = mulberry32(seed);
  g.fillStyle = base;
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < (width * height) / 900; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 20 + rng() * 90;
    const gradient = g.createRadialGradient(x, y, 0, x, y, r);
    gradient.addColorStop(0, rng() < 0.55 ? "rgba(120,85,40,.07)" : "rgba(255,250,230,.08)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gradient;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const image = g.getImageData(0, 0, width, height);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rng() - 0.5) * 14;
    d[i] = (d[i] ?? 0) + n;
    d[i + 1] = (d[i + 1] ?? 0) + n;
    d[i + 2] = (d[i + 2] ?? 0) + n * 0.8;
  }
  g.putImageData(image, 0, 0);
  return c;
}

const OAK_GREENS = ["#3e7a35", "#4f8c3c", "#356b2e"];

export function oak(g: Ctx, x: number, y: number, s: number, rng: Random): void {
  stick(g, x, y, x, y - 7 * s, "#5a3a20", 2.2 * s);
  g.beginPath();
  for (const [bx, by, br] of [
    [0, -14, 7],
    [-5, -11, 5.5],
    [5, -11, 5.5],
    [0, -18, 5],
  ] as const) {
    g.moveTo(x + bx * s + br * s, y + by * s);
    g.arc(x + bx * s, y + by * s, br * s, 0, Math.PI * 2);
  }
  g.fillStyle = OAK_GREENS[Math.floor(rng() * 3)] ?? "#3e7a35";
  g.fill();
  inked(g, 0.9);
  g.fillStyle = "rgba(255,255,220,.22)";
  disc(g, x - 2 * s, y - 17 * s, 3 * s);
  g.fillStyle = "rgba(0,0,0,.16)";
  disc(g, x + 3 * s, y - 10 * s, 4 * s);
}

export function pine(g: Ctx, x: number, y: number, s: number): void {
  stick(g, x, y, x, y - 5 * s, "#5a3a20", 2 * s);
  for (let i = 0; i < 3; i++) {
    const ty = y - 4 * s - i * 6 * s;
    const w = (9 - i * 2) * s;
    g.beginPath();
    g.moveTo(x - w, ty);
    g.lineTo(x, ty - 10 * s);
    g.lineTo(x + w, ty);
    g.closePath();
    g.fillStyle = i % 2 ? "#2f6234" : "#285a2e";
    g.fill();
    inked(g, 0.8);
  }
}

export function bricks(g: Ctx, x: number, y: number, w: number, h: number): void {
  g.strokeStyle = "rgba(40,25,10,.28)";
  g.lineWidth = 0.5;
  for (let row = 0, yy = y + 3; yy < y + h; yy += 3.4, row++) {
    g.beginPath();
    g.moveTo(x, yy);
    g.lineTo(x + w, yy);
    g.stroke();
    for (let xx = x + (row % 2) * 2.5; xx < x + w; xx += 5) {
      g.beginPath();
      g.moveTo(xx, yy - 3.4);
      g.lineTo(xx, yy);
      g.stroke();
    }
  }
}

export function crenels(g: Ctx, x: number, y: number, w: number, color: string, n: number): void {
  const step = w / (n * 2 - 1);
  for (let i = 0; i < n; i++) {
    g.beginPath();
    g.rect(x + i * step * 2, y - 3, step, 3);
    fillInked(g, color, 0.6);
  }
}

/** A square tower; with a roof colour it gets a pointed roof, otherwise battlements. */
export function tower(
  g: Ctx,
  x: number,
  baseY: number,
  w: number,
  h: number,
  stone: string,
  roof: string | null,
  window = true,
): void {
  g.beginPath();
  g.rect(x - w / 2, baseY - h, w, h);
  fillInked(g, stone);
  bricks(g, x - w / 2, baseY - h, w, h);
  g.fillStyle = "rgba(0,0,0,.18)";
  g.fillRect(x + w / 4, baseY - h, w / 4, h);
  if (roof) {
    g.beginPath();
    g.moveTo(x - w / 2 - 2, baseY - h);
    g.lineTo(x, baseY - h - w * 1.25);
    g.lineTo(x + w / 2 + 2, baseY - h);
    g.closePath();
    fillInked(g, roof);
    g.fillStyle = "rgba(0,0,0,.2)";
    g.beginPath();
    g.moveTo(x, baseY - h - w * 1.25);
    g.lineTo(x + w / 2 + 2, baseY - h);
    g.lineTo(x + 2, baseY - h);
    g.fill();
  } else crenels(g, x - w / 2, baseY - h, w, stone, Math.max(2, Math.round(w / 5)));
  if (window) {
    g.beginPath();
    g.moveTo(x - 1.2, baseY - h * 0.55);
    g.lineTo(x - 1.2, baseY - h * 0.65);
    g.arc(x, baseY - h * 0.65, 1.2, Math.PI, 0);
    g.lineTo(x + 1.2, baseY - h * 0.55);
    g.closePath();
    g.fillStyle = "#1b120a";
    g.fill();
  }
}
