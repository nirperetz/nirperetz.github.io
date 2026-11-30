import type { Charge, Heraldry } from "../../content/types";
import { type Ctx, context2d, disc, inked, makeCanvas } from "./ink";

/** Coats of arms: a heater shield with a field colour and one charge. */

function heaterPath(g: Ctx, x: number, y: number, w: number, h: number): void {
  g.beginPath();
  g.moveTo(x - w / 2, y - h / 2);
  g.lineTo(x + w / 2, y - h / 2);
  g.lineTo(x + w / 2, y - h * 0.05);
  g.quadraticCurveTo(x + w / 2, y + h * 0.32, x, y + h / 2);
  g.quadraticCurveTo(x - w / 2, y + h * 0.32, x - w / 2, y - h * 0.05);
  g.closePath();
}

export function drawCharge(
  g: Ctx,
  charge: Charge,
  color: string,
  x: number,
  y: number,
  s: number,
): void {
  g.save();
  g.fillStyle = color;
  g.strokeStyle = color;
  switch (charge) {
    case "cross":
      g.fillRect(x - s * 0.12, y - s * 0.5, s * 0.24, s);
      g.fillRect(x - s * 0.42, y - s * 0.2, s * 0.84, s * 0.24);
      break;
    case "saltire":
      g.translate(x, y);
      for (const r of [0.785, -0.785]) {
        g.save();
        g.rotate(r);
        g.fillRect(-s * 0.1, -s * 0.55, s * 0.2, s * 1.1);
        g.restore();
      }
      break;
    case "chevron":
      g.beginPath();
      g.moveTo(x - s * 0.5, y + s * 0.25);
      g.lineTo(x, y - s * 0.25);
      g.lineTo(x + s * 0.5, y + s * 0.25);
      g.lineTo(x + s * 0.5, y + s * 0.45);
      g.lineTo(x, y);
      g.lineTo(x - s * 0.5, y + s * 0.45);
      g.fill();
      break;
    case "fleur":
      g.beginPath();
      g.ellipse(x, y - s * 0.18, s * 0.1, s * 0.3, 0, 0, Math.PI * 2);
      g.fill();
      for (const d of [-1, 1]) {
        g.beginPath();
        g.moveTo(x, y + s * 0.05);
        g.quadraticCurveTo(x + d * s * 0.45, y - s * 0.05, x + d * s * 0.3, y - s * 0.35);
        g.quadraticCurveTo(x + d * s * 0.22, y - s * 0.05, x + d * s * 0.05, y + s * 0.12);
        g.fill();
      }
      g.fillRect(x - s * 0.25, y + s * 0.05, s * 0.5, s * 0.1);
      g.beginPath();
      g.moveTo(x - s * 0.08, y + s * 0.15);
      g.lineTo(x, y + s * 0.42);
      g.lineTo(x + s * 0.08, y + s * 0.15);
      g.fill();
      break;
    case "skull":
      disc(g, x, y - s * 0.08, s * 0.3);
      g.fillRect(x - s * 0.17, y + s * 0.1, s * 0.34, s * 0.2);
      g.fillStyle = "rgba(20,10,5,.85)";
      disc(g, x - s * 0.11, y - s * 0.08, s * 0.08);
      disc(g, x + s * 0.11, y - s * 0.08, s * 0.08);
      g.fillRect(x - s * 0.1, y + s * 0.18, s * 0.04, s * 0.1);
      g.fillRect(x + s * 0.06, y + s * 0.18, s * 0.04, s * 0.1);
      break;
    case "star":
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? s * 0.2 : s * 0.45;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        if (i) g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
        else g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      break;
    case "tower":
      g.fillRect(x - s * 0.25, y - s * 0.2, s * 0.5, s * 0.6);
      for (const dx of [-0.25, -0.05, 0.15])
        g.fillRect(x + dx * s, y - s * 0.35, s * 0.1, s * 0.15);
      g.fillStyle = "rgba(20,10,5,.8)";
      g.fillRect(x - s * 0.07, y + s * 0.15, s * 0.14, s * 0.25);
      break;
    case "axes":
      g.translate(x, y);
      for (const r of [0.6, -0.6]) {
        g.save();
        g.rotate(r);
        g.fillRect(-s * 0.04, -s * 0.45, s * 0.08, s * 0.9);
        g.beginPath();
        g.moveTo(0, -s * 0.45);
        g.quadraticCurveTo(s * 0.32, -s * 0.4, s * 0.3, -s * 0.12);
        g.lineTo(0, -s * 0.2);
        g.fill();
        g.restore();
      }
      break;
    case "dragon": {
      // A wyvern rampant: neck and head to the right, one wing raised, a curled tail.
      g.translate(x, y);
      g.scale(s / 100, s / 100);
      g.beginPath();
      g.moveTo(-8, 30);
      g.quadraticCurveTo(-30, 30, -36, 12);
      g.quadraticCurveTo(-40, -2, -26, 2);
      g.quadraticCurveTo(-34, 8, -28, 18);
      g.quadraticCurveTo(-20, 24, -6, 18);
      g.quadraticCurveTo(-14, 2, 2, -8);
      g.quadraticCurveTo(10, -16, 14, -28);
      g.lineTo(30, -26);
      g.lineTo(38, -18);
      g.lineTo(22, -18);
      g.quadraticCurveTo(18, -4, 10, 6);
      g.quadraticCurveTo(16, 18, 12, 32);
      g.lineTo(4, 26);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(-2, -4);
      g.lineTo(-40, -42);
      g.lineTo(-32, -24);
      g.lineTo(-44, -20);
      g.lineTo(-30, -10);
      g.lineTo(-40, -2);
      g.lineTo(-12, 4);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(18, -27);
      g.lineTo(14, -40);
      g.lineTo(23, -28);
      g.fill();
      break;
    }
  }
  g.restore();
}

export function drawShield(
  g: Ctx,
  arms: Heraldry,
  x: number,
  y: number,
  w: number,
  h: number,
  lineWidth = 1,
): void {
  g.save();
  heaterPath(g, x, y, w, h);
  g.fillStyle = arms.field;
  g.fill();
  g.clip();
  if (arms.charge)
    drawCharge(g, arms.charge, arms.tincture, x, y - h * 0.04, Math.min(w, h) * 0.78);
  const sheen = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0);
  sheen.addColorStop(0, "rgba(255,255,255,.28)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,.25)");
  g.fillStyle = sheen;
  g.fillRect(x - w / 2, y - h / 2, w, h);
  g.restore();
  heaterPath(g, x, y, w, h);
  inked(g, lineWidth);
}

const shieldCache = new Map<string, string>();

/** A shield as a data URL for <img>, cached per coat of arms. */
export function shieldDataUrl(arms: Heraldry, width = 48, height = 56): string {
  const key = `${arms.field}|${arms.charge}|${arms.tincture}|${width}x${height}`;
  const cached = shieldCache.get(key);
  if (cached) return cached;
  const c = makeCanvas(width * 2, height * 2);
  const g = context2d(c);
  g.scale(2, 2);
  drawShield(g, arms, width / 2, height / 2, width - 6, height - 6, 1.6);
  const url = c.toDataURL();
  shieldCache.set(key, url);
  return url;
}
