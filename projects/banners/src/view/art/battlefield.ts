import { mulberry32 } from "../../core/random";
import { context2d, disc, fillInked, hatch, inked, inkOutline, makeCanvas, oak } from "./ink";

/** The battle meadow and its obstacles. */

export function bakeBattlefield(width: number, height: number, seed: number): HTMLCanvasElement {
  const c = makeCanvas(width, height);
  const g = context2d(c);
  const rng = mulberry32(seed);
  const ground = g.createLinearGradient(0, 0, 0, height);
  ground.addColorStop(0, "#6f9a4a");
  ground.addColorStop(1, "#46702f");
  g.fillStyle = ground;
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < 160; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const r = 20 + rng() * 80;
    const patch = g.createRadialGradient(x, y, 0, x, y, r);
    const k = rng();
    patch.addColorStop(
      0,
      k < 0.4 ? "rgba(30,50,10,.14)" : k < 0.8 ? "rgba(255,245,200,.08)" : "rgba(120,90,50,.18)",
    );
    patch.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = patch;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.strokeStyle = "rgba(36,60,20,.4)";
  g.lineWidth = 1;
  for (let i = 0; i < (width * height) / 900; i++) {
    const x = rng() * width;
    const y = rng() * height;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x - 2, y - 6);
    g.moveTo(x + 3, y);
    g.lineTo(x + 4, y - 6);
    g.stroke();
  }
  const flowers = ["#f2e9c8", "#e8c84a", "#c95a5a", "#b9a6e0"];
  for (let i = 0; i < (width * height) / 5000; i++) {
    g.fillStyle = flowers[Math.floor(rng() * 4)] ?? "#f2e9c8";
    disc(g, rng() * width, rng() * height, 1.6);
  }
  // Distant hills and a tree line along the top edge.
  const top = Math.max(26, height * 0.05);
  g.fillStyle = "#5c7a52";
  g.beginPath();
  g.moveTo(0, top + 6);
  for (let x = 0; x <= width; x += 40)
    g.quadraticCurveTo(x + 20, top - 16 - rng() * 14, x + 40, top + 6);
  g.lineTo(width, 0);
  g.lineTo(0, 0);
  g.closePath();
  g.fill();
  const sky = g.createLinearGradient(0, 0, 0, top);
  sky.addColorStop(0, "#c8d9e4");
  sky.addColorStop(1, "rgba(200,217,228,0)");
  g.fillStyle = sky;
  g.fillRect(0, 0, width, top * 0.7);
  for (let x = 0; x < width; x += 14 + rng() * 10)
    oak(g, x, top + 10 + rng() * 6, 0.9 + rng() * 0.4, rng);
  const vignette = g.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.35,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.75,
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(14,10,6,.55)");
  g.fillStyle = vignette;
  g.fillRect(0, 0, width, height);
  return c;
}

export type ObstacleKind = "rock" | "stump" | "tree";
export const OBSTACLES: readonly ObstacleKind[] = ["rock", "stump", "tree"];

export function bakeObstacle(kind: ObstacleKind): HTMLCanvasElement {
  const figure = makeCanvas(128, 128);
  const g = context2d(figure);
  g.scale(2, 2);
  if (kind === "rock") {
    g.beginPath();
    g.moveTo(8, 50);
    g.lineTo(16, 28);
    g.lineTo(30, 18);
    g.lineTo(46, 22);
    g.lineTo(57, 50);
    g.closePath();
    fillInked(g, "#8a8378", 1.2);
    g.beginPath();
    g.moveTo(16, 28);
    g.lineTo(30, 18);
    g.lineTo(46, 22);
    g.lineTo(33, 34);
    g.closePath();
    g.fillStyle = "#aaa395";
    g.fill();
    hatch(g, 36, 28, 56, 50, 6, "rgba(36,22,12,.4)", 0.8);
    g.beginPath();
    g.moveTo(33, 34);
    g.lineTo(30, 50);
    inked(g, 0.8);
  } else if (kind === "stump") {
    g.beginPath();
    g.moveTo(20, 50);
    g.lineTo(22, 32);
    g.lineTo(42, 32);
    g.lineTo(44, 50);
    g.closePath();
    fillInked(g, "#6b4626", 1.2);
    g.beginPath();
    g.ellipse(32, 32, 10, 4, 0, 0, Math.PI * 2);
    fillInked(g, "#c9a46a", 1);
    g.beginPath();
    g.ellipse(32, 32, 5, 2, 0, 0, Math.PI * 2);
    inked(g, 0.6);
  } else oak(g, 32, 54, 2.1, mulberry32(4));
  const c = makeCanvas(128, 128);
  const cg = context2d(c);
  cg.fillStyle = "rgba(30,20,10,.3)";
  cg.beginPath();
  cg.ellipse(64, 104, 46, 12, 0, 0, Math.PI * 2);
  cg.fill();
  cg.drawImage(inkOutline(figure, 2), 0, 0);
  return c;
}
