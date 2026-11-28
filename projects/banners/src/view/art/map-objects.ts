import type { Charge, Heraldry, ResourceId, TownStyle } from "../../content/types";
import type { MapObject } from "../../model/state";
import { drawCharge, drawShield } from "./heraldry";
import {
  bricks,
  type Ctx,
  context2d,
  crenels,
  disc,
  fillInked,
  inkOutline,
  makeCanvas,
  roundRect,
  stick,
  tower,
} from "./ink";

/**
 * Adventure-map objects, drawn in tile space (a 40 × 40 tile with its origin top-left) and baked
 * into a 256 × 256 cell at 2× so tall castles can overhang the tiles above.
 */
export const OBJECT_CELL = { size: 256, originX: 44, originY: 64, world: 128 } as const;

export interface ObjectStyle {
  /** Owner colour for flags; null for neutral objects. */
  flag: string | null;
  /** Castle stone and coat of arms. */
  stone?: string;
  arms?: Heraldry;
  townStyle?: TownStyle;
}

export function flag(
  g: Ctx,
  x: number,
  y: number,
  color: string,
  charge: Charge | null = null,
): void {
  stick(g, x, y, x, y - 20, "#3a2a1a", 1.3);
  g.beginPath();
  g.moveTo(x, y - 20);
  g.quadraticCurveTo(x + 7, y - 21, x + 13, y - 17);
  g.quadraticCurveTo(x + 7, y - 15, x, y - 12);
  fillInked(g, color, 0.7);
  if (charge) drawCharge(g, charge, "#f1e3b8", x + 5, y - 16.5, 5);
}

export function resourceGlyph(g: Ctx, resource: ResourceId, x: number, y: number, s: number): void {
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  if (resource === "gold") {
    g.beginPath();
    g.moveTo(-9, 5);
    g.quadraticCurveTo(0, -10, 9, 5);
    g.closePath();
    fillInked(g, "#e8b83a", 0.8);
    for (const [ox, oy] of [
      [-4, 0],
      [3, -1],
      [0, -5],
      [5, 3],
      [-5, 4],
    ] as const) {
      g.beginPath();
      g.arc(ox, oy, 2.6, 0, Math.PI * 2);
      fillInked(g, "#f7d460", 0.5);
    }
  } else if (resource === "wood") {
    for (const [oy, ox] of [
      [3, 0],
      [-2, -2],
      [-1, 3],
    ] as const) {
      roundRect(g, -9 + ox, oy - 2.6, 17, 5.2, 2.6);
      fillInked(g, "#7a4b22", 0.8);
      g.beginPath();
      g.arc(8 + ox, oy, 2.4, 0, Math.PI * 2);
      fillInked(g, "#d9b07a", 0.6);
    }
  } else {
    g.beginPath();
    g.moveTo(-10, 5);
    g.lineTo(-6, -5);
    g.lineTo(2, -7);
    g.lineTo(8, -2);
    g.lineTo(10, 5);
    g.closePath();
    fillInked(g, "#6b7075", 0.8);
    g.beginPath();
    g.moveTo(-6, -5);
    g.lineTo(2, -7);
    g.lineTo(0, 1);
    g.closePath();
    g.fillStyle = "#a2a9af";
    g.fill();
    g.fillStyle = "#c46a3a";
    disc(g, 4, 1, 1.8);
    disc(g, -3, 2, 1.2);
  }
  g.restore();
}

function shadow(g: Ctx, object: MapObject): void {
  const r = object.kind === "castle" ? 34 : object.kind === "mine" ? 20 : 13;
  g.fillStyle = "rgba(30,20,10,.3)";
  g.beginPath();
  g.ellipse(20, object.kind === "castle" ? 38 : 37, r, r * 0.22, 0, 0, Math.PI * 2);
  g.fill();
}

function castle(g: Ctx, style: ObjectStyle): void {
  const cx = 20;
  const by = 36;
  const color = style.flag ?? "#888888";
  const stone = style.stone ?? "#b9b3a6";
  const charge = style.arms?.charge ?? null;
  // Clans and northmen build timber holds.
  if (style.townStyle === "rough" || style.townStyle === "frost") {
    for (let i = 0; i < 13; i++) {
      const x = cx - 30 + i * 5;
      const h = (i % 3) * 2;
      g.beginPath();
      g.moveTo(x, by);
      g.lineTo(x, by - 16 - h);
      g.lineTo(x + 2.4, by - 20 - h);
      g.lineTo(x + 4.8, by - 16 - h);
      g.lineTo(x + 4.8, by);
      g.closePath();
      fillInked(g, i % 2 ? "#7a5230" : "#8a6038", 0.6);
    }
    tower(g, cx, by - 4, 22, 40, stone, null);
    g.beginPath();
    g.moveTo(cx - 13, by - 44);
    g.lineTo(cx, by - 58);
    g.lineTo(cx + 13, by - 44);
    g.closePath();
    fillInked(g, "#5a3a22");
    for (const sx of [-24, 22]) {
      stick(g, cx + sx, by - 18, cx + sx, by - 30, "#5a3a22", 1);
      g.beginPath();
      g.arc(cx + sx, by - 31, 2.4, 0, Math.PI * 2);
      fillInked(g, "#e8e0cc", 0.5);
    }
    roundRect(g, cx - 5, by - 14, 10, 14, 4);
    fillInked(g, "#1b120a", 0.6);
    flag(g, cx + 1, by - 56, color, charge);
    return;
  }
  g.beginPath();
  g.rect(cx - 28, by - 22, 56, 22);
  fillInked(g, stone);
  bricks(g, cx - 28, by - 22, 56, 22);
  crenels(g, cx - 28, by - 22, 56, stone, 8);
  for (const tx of [-24, 24]) tower(g, cx + tx, by, 13, 38, stone, color);
  tower(g, cx, by - 6, 20, 46, stone, null);
  crenels(g, cx - 10, by - 52, 20, stone, 3);
  g.beginPath();
  g.moveTo(cx - 6, by);
  g.lineTo(cx - 6, by - 9);
  g.arc(cx, by - 9, 6, Math.PI, 0);
  g.lineTo(cx + 6, by);
  g.closePath();
  fillInked(g, "#1b120a", 0.8);
  g.strokeStyle = "#6a6a6a";
  g.lineWidth = 0.7;
  for (let x = cx - 4; x <= cx + 4; x += 2) {
    g.beginPath();
    g.moveTo(x, by - 13);
    g.lineTo(x, by - 3);
    g.stroke();
  }
  for (let y = by - 12; y < by - 2; y += 2.5) {
    g.beginPath();
    g.moveTo(cx - 5, y);
    g.lineTo(cx + 5, y);
    g.stroke();
  }
  if (style.arms) drawShield(g, style.arms, cx, by - 33, 8, 10, 0.6);
  flag(g, cx, by - 55, color, charge);
}

function mine(g: Ctx, resource: ResourceId, owner: string | null): void {
  const cx = 20;
  const by = 36;
  g.beginPath();
  g.moveTo(cx - 20, by);
  g.quadraticCurveTo(cx - 12, by - 30, cx + 2, by - 28);
  g.quadraticCurveTo(cx + 16, by - 26, cx + 20, by);
  g.closePath();
  fillInked(g, "#7a6a58");
  g.strokeStyle = "rgba(40,25,10,.4)";
  g.lineWidth = 0.7;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(cx + 6 + i * 2.4, by - 22 + i * 3);
    g.lineTo(cx + 12 + i * 2, by - 18 + i * 3);
    g.stroke();
  }
  g.beginPath();
  g.moveTo(cx - 8, by);
  g.lineTo(cx - 8, by - 10);
  g.quadraticCurveTo(cx, by - 18, cx + 8, by - 10);
  g.lineTo(cx + 8, by);
  g.closePath();
  fillInked(g, "#1b1411");
  stick(g, cx - 9, by, cx - 9, by - 13, "#7a5230", 2);
  stick(g, cx + 9, by, cx + 9, by - 13, "#7a5230", 2);
  stick(g, cx - 11, by - 13.5, cx + 11, by - 13.5, "#7a5230", 2);
  resourceGlyph(g, resource, cx + 13, by - 3, 0.85);
  if (owner) flag(g, cx - 2, by - 26, owner);
}

function glow(g: Ctx, x: number, y: number, r: number, rgb: string, alpha: number): void {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, `rgba(${rgb},${alpha})`);
  gradient.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = gradient;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function drawObject(g: Ctx, object: MapObject, style: ObjectStyle): void {
  const cx = 20;
  const by = 36;
  switch (object.kind) {
    case "castle":
      castle(g, style);
      return;
    case "mine":
      mine(g, object.resource, style.flag);
      return;
    case "pile":
      resourceGlyph(g, object.resource, cx, by - 6, 1.3);
      return;
    case "chest":
      roundRect(g, cx - 12, by - 14, 24, 14, 1.5);
      fillInked(g, "#7a4b22");
      g.beginPath();
      g.moveTo(cx - 12, by - 13);
      g.lineTo(cx - 12, by - 17);
      g.quadraticCurveTo(cx, by - 25, cx + 12, by - 17);
      g.lineTo(cx + 12, by - 13);
      g.closePath();
      fillInked(g, "#9a6330");
      g.fillStyle = "#d9b24a";
      for (const x of [cx - 8, cx + 6]) g.fillRect(x, by - 22, 2, 22);
      g.beginPath();
      g.rect(cx - 2.5, by - 14, 5, 6);
      fillInked(g, "#d9b24a", 0.6);
      return;
    case "artifact":
      glow(g, cx, by - 18, 16, "255,225,130", 0.6);
      g.beginPath();
      g.rect(cx - 7, by - 8, 14, 8);
      fillInked(g, "#a39a8a");
      g.beginPath();
      g.rect(cx - 9, by - 10, 18, 3);
      fillInked(g, "#b9b0a0", 0.7);
      g.beginPath();
      g.moveTo(cx, by - 28);
      g.lineTo(cx + 6, by - 19);
      g.lineTo(cx, by - 11);
      g.lineTo(cx - 6, by - 19);
      g.closePath();
      fillInked(g, "#e8c04a");
      g.fillStyle = "rgba(255,255,255,.55)";
      g.beginPath();
      g.moveTo(cx, by - 28);
      g.lineTo(cx - 6, by - 19);
      g.lineTo(cx, by - 19);
      g.fill();
      return;
    case "well":
      g.beginPath();
      g.ellipse(cx, by - 4, 12, 5, 0, 0, Math.PI * 2);
      fillInked(g, "#9a9384");
      bricks(g, cx - 12, by - 9, 24, 7);
      g.beginPath();
      g.ellipse(cx, by - 8, 9, 3, 0, 0, Math.PI * 2);
      fillInked(g, "#3f8fc4", 0.7);
      stick(g, cx - 11, by - 4, cx - 11, by - 24, "#6b4a2a", 1.8);
      stick(g, cx + 11, by - 4, cx + 11, by - 24, "#6b4a2a", 1.8);
      g.beginPath();
      g.moveTo(cx - 15, by - 22);
      g.lineTo(cx, by - 32);
      g.lineTo(cx + 15, by - 22);
      g.closePath();
      fillInked(g, "#8a3a2a");
      return;
    case "shrine":
      glow(g, cx, by - 18, 18, "170,130,240", 0.5);
      g.beginPath();
      g.rect(cx - 10, by - 20, 20, 20);
      fillInked(g, "#d6cfc0");
      bricks(g, cx - 10, by - 20, 20, 20);
      g.beginPath();
      g.moveTo(cx - 13, by - 20);
      g.lineTo(cx, by - 31);
      g.lineTo(cx + 13, by - 20);
      g.closePath();
      fillInked(g, "#5b4a8a");
      g.beginPath();
      g.moveTo(cx - 3, by);
      g.lineTo(cx - 3, by - 7);
      g.arc(cx, by - 7, 3, Math.PI, 0);
      g.lineTo(cx + 3, by);
      g.closePath();
      fillInked(g, "#2a1d3a", 0.6);
      drawCharge(g, "star", "#e8c04a", cx, by - 25, 6);
      return;
    case "monster":
      return;
  }
}

/** Bakes an object, with its shadow and ink outline, into a cell canvas. */
export function bakeObject(object: MapObject, style: ObjectStyle): HTMLCanvasElement {
  const { size, originX, originY } = OBJECT_CELL;
  const figure = makeCanvas(size, size);
  const fg = context2d(figure);
  fg.scale(2, 2);
  fg.translate(originX, originY);
  drawObject(fg, object, style);
  const cell = makeCanvas(size, size);
  const g = context2d(cell);
  g.save();
  g.scale(2, 2);
  g.translate(originX, originY);
  shadow(g, object);
  g.restore();
  g.drawImage(inkOutline(figure, 2.4), 0, 0);
  return cell;
}
