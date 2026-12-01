import { context2d, INK, inkOutline, makeCanvas, roundRect } from "../src/view/art/ink";
import { paintAura, paintBust } from "./bust";
import { CLIP_SPECS, type ClipName, clipsFor, type Effects, frameOf } from "./clips";
import { type Marks, paintFigure } from "./figure";
import type { Look } from "./look";

/**
 * Bakes a look into the files the game loads: a sprite sheet (one clip per row), a banner mask
 * for heroes, and a 128 px portrait icon. Layout and sizes follow docs/ASSET-SPEC.md.
 */

export const FRAME = 192;
export const FOOT_X = 96;
export const FOOT_Y = 168;
/**
 * Canvas pixels per figure unit when the game draws the sheet at its `scale`, calibrated so
 * forged figures stand as tall as the existing art (riders are drawn a little larger).
 */
const WORLD_UNIT = 3.0;
const MOUNTED_WORLD_UNIT = 3.314;
/** Largest figure unit inside a frame, so big creatures and riders still fit. */
const MAX_FRAME_UNIT = 3.0;
const MOUNTED_FRAME_UNIT = 2.64;

export interface ForgeOptions {
  ranged: boolean;
  caster: boolean;
  /** Heroes get a banner mask so the game can tint the flag. */
  banner: boolean;
}

export interface AnimationJson {
  sheet: string;
  mask?: string;
  frameWidth: number;
  frameHeight: number;
  footY: number;
  scale: number;
  pixelArt: false;
  clips: Record<string, { row: number; frames: number; fps: number; loop?: false }>;
}

export interface Forged {
  sheet: HTMLCanvasElement;
  mask: HTMLCanvasElement | null;
  icon: HTMLCanvasElement;
  animation: Omit<AnimationJson, "sheet" | "mask">;
  /** Every frame by clip, for previews. */
  frames: Record<string, HTMLCanvasElement[]>;
}

/** Beasts are painted at full size and need a smaller unit to fit the frame. */
const BEAST_FRAME_UNIT = { dragon: 1.55, griffin: 2.45, hydra: 2.2 } as const;

const mounted = (look: Look) => Boolean(look.mount || look.centaur);

export function frameUnit(look: Look): number {
  const scale = look.scale ?? 1;
  if (look.beast) return BEAST_FRAME_UNIT[look.beast];
  return mounted(look) ? MOUNTED_FRAME_UNIT * scale : Math.min(MAX_FRAME_UNIT, 3.1 * scale);
}

/** Room left between the figure and the frame edge, for the ink outline. */
const EDGE = 5;

/**
 * Shrinks the unit until every frame of every clip fits inside the frame, so banners, lances,
 * wings and fallen bodies are never cut off. The game scales the sheet back up (see `scale`).
 */
export function fittedUnit(look: Look, clips: ClipName[], unit: number): number {
  const W = FRAME * 3;
  const ox = W / 2;
  const oy = W * 0.7;
  const c = makeCanvas(W, W);
  const g = context2d(c);
  let up = 0;
  let left = 0;
  let right = 0;
  for (const clip of clips)
    for (let i = 0; i < CLIP_SPECS[clip].frames; i++) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, W, W);
      g.translate(ox, oy);
      g.scale(unit, unit);
      paintFigure(g, look, frameOf(look, clip, i).pose);
      const box = opaqueBounds(c, 8);
      if (!box) continue;
      up = Math.max(up, oy - box.y);
      left = Math.max(left, ox - box.x);
      right = Math.max(right, box.x + box.w - ox);
    }
  const k = Math.min(
    1,
    (FOOT_Y - EDGE) / Math.max(1, up),
    (FOOT_X - EDGE) / Math.max(1, left),
    (FRAME - FOOT_X - EDGE) / Math.max(1, right),
  );
  return unit * k;
}

export function forge(look: Look, options: ForgeOptions): Forged {
  const clips = clipsFor(options);
  const unit = fittedUnit(look, clips, frameUnit(look));
  const columns = Math.max(...clips.map((c) => CLIP_SPECS[c].frames));
  const sheet = makeCanvas(columns * FRAME, clips.length * FRAME);
  const mask = options.banner ? makeCanvas(columns * FRAME, clips.length * FRAME) : null;
  const sg = context2d(sheet);
  const mg = mask ? context2d(mask) : null;
  const frames: Record<string, HTMLCanvasElement[]> = {};
  const animClips: AnimationJson["clips"] = {};

  clips.forEach((clip, row) => {
    const spec = CLIP_SPECS[clip];
    animClips[clip] = {
      row,
      frames: spec.frames,
      fps: spec.fps,
      ...(spec.loop ? {} : { loop: false as const }),
    };
    frames[clip] = [];
    for (let i = 0; i < spec.frames; i++) {
      const cell = renderFrame(look, clip, i, unit);
      sg.drawImage(cell, i * FRAME, row * FRAME);
      frames[clip]?.push(cell);
      if (mg) mg.drawImage(renderMask(look, clip, i, unit), i * FRAME, row * FRAME);
    }
  });

  const idle = frames.idle?.[0] ?? makeCanvas(FRAME, FRAME);
  return {
    sheet,
    mask,
    icon: renderIcon(idle),
    frames,
    animation: {
      frameWidth: FRAME,
      frameHeight: FRAME,
      footY: FOOT_Y,
      scale:
        Math.round(
          (((mounted(look) ? MOUNTED_WORLD_UNIT : WORLD_UNIT) * (look.scale ?? 1)) / unit) * 10000,
        ) / 10000,
      pixelArt: false,
      clips: animClips,
    },
  };
}

function renderFrame(look: Look, clip: ClipName, i: number, unit: number): HTMLCanvasElement {
  const { pose, fx } = frameOf(look, clip, i);
  const figure = makeCanvas(FRAME, FRAME);
  const fg = context2d(figure);
  fg.translate(FOOT_X, FOOT_Y);
  fg.scale(unit, unit);
  const marks = paintFigure(fg, look, pose);
  let body = inkOutline(figure, 2.6);
  if (fx.tint) body = tinted(body, fx.tint);

  const out = makeCanvas(FRAME, FRAME);
  const g = context2d(out);
  // The shadow stays on the ground whatever the figure does.
  const lying = clip === "death" && !look.beast ? Math.min(1, i / 6) : 0;
  const shadowW =
    (look.beast ? 24 : mounted(look) ? 18 : 10) * unit * (1 + lying * (look.beast ? 0.2 : 0.6));
  g.fillStyle = "rgba(30,20,10,.32)";
  g.beginPath();
  g.ellipse(FOOT_X + lying * 10 * unit, FOOT_Y, shadowW, 3.6 * unit, 0, 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = fx.alpha ?? (look.ghost ? 0.88 : 1);
  g.drawImage(body, 0, 0);
  g.globalAlpha = 1;
  drawEffects(g, fx, marks, unit);
  return out;
}

function renderMask(look: Look, clip: ClipName, i: number, unit: number): HTMLCanvasElement {
  const { pose } = frameOf(look, clip, i);
  const c = makeCanvas(FRAME, FRAME);
  const g = context2d(c);
  g.translate(FOOT_X, FOOT_Y);
  g.scale(unit, unit);
  paintFigure(g, look, pose, "mask");
  return c;
}

function tinted(source: HTMLCanvasElement, amount: number): HTMLCanvasElement {
  const c = makeCanvas(source.width, source.height);
  const g = context2d(c);
  g.drawImage(source, 0, 0);
  g.globalCompositeOperation = "source-atop";
  g.fillStyle = `rgba(220,40,30,${amount})`;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function drawEffects(g: CanvasRenderingContext2D, fx: Effects, marks: Marks, unit: number): void {
  if (fx.fire !== undefined) fire(g, marks.mouth, fx.fire, unit);
  if (fx.slash !== undefined) {
    const { x, y } = marks.chest;
    const a0 = -1.5 + fx.slash * 0.6;
    const a1 = -0.2 + fx.slash * 1.6;
    g.save();
    g.lineCap = "round";
    for (const [w, alpha] of [
      [5, 0.25],
      [2.2, 0.75],
    ] as const) {
      g.strokeStyle = `rgba(255,250,235,${alpha * (1 - fx.slash * 0.5)})`;
      g.lineWidth = w * (unit / 3);
      g.beginPath();
      g.arc(x + 3 * unit, y - 2 * unit, 13 * unit, a0, a1);
      g.stroke();
    }
    g.restore();
  }
  if (fx.glow && fx.glow.strength > 0.02) {
    const at = fx.glow.at === "hand" ? marks.hand : marks.tip;
    const r = (6 + fx.glow.strength * 8) * unit;
    const grad = g.createRadialGradient(at.x, at.y, 0, at.x, at.y, r);
    grad.addColorStop(0, `rgba(255,255,255,${0.9 * fx.glow.strength})`);
    grad.addColorStop(0.35, withAlpha(fx.glow.color, 0.6 * fx.glow.strength));
    grad.addColorStop(1, withAlpha(fx.glow.color, 0));
    g.fillStyle = grad;
    g.fillRect(at.x - r, at.y - r, r * 2, r * 2);
    g.fillStyle = `rgba(255,255,255,${fx.glow.strength})`;
    for (let k = 0; k < 4; k++) {
      const a = k * 1.7 + fx.glow.strength * 3;
      const d = (5 + k * 1.5) * unit * fx.glow.strength;
      sparkle(g, at.x + Math.cos(a) * d, at.y + Math.sin(a) * d, unit * 1.1);
    }
  }
  if (fx.release !== undefined) {
    const { x, y } = marks.tip;
    g.save();
    g.strokeStyle = `rgba(255,250,235,${0.8 * (1 - fx.release)})`;
    g.lineWidth = unit * 0.7;
    g.lineCap = "round";
    for (const dy of [-2.4, 0, 2.4]) {
      const x0 = x + (4 + fx.release * 6) * unit;
      g.beginPath();
      g.moveTo(x0, y + dy * unit);
      g.lineTo(x0 + 6 * unit, y + dy * unit);
      g.stroke();
    }
    g.restore();
  }
}

/** A gout of flame rolling out of the mouth and fading, kept inside the frame. */
function fire(
  g: CanvasRenderingContext2D,
  at: { x: number; y: number },
  k: number,
  unit: number,
): void {
  const grow = Math.min(1, k * 2.2);
  const fade = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
  // Flame rolls forward and down toward the enemy, as far as the frame allows.
  const room = Math.min((FRAME - at.x - 6) / 0.8, (FRAME - 10 - at.y) / 0.6);
  const reach = Math.min(room, (10 + grow * 22) * unit);
  if (reach <= 4) return;
  g.save();
  g.globalCompositeOperation = "lighter";
  const puffs = 9;
  for (let i = 0; i < puffs; i++) {
    const f = i / (puffs - 1);
    const x = at.x + f * reach * 0.8;
    const y = at.y + f * reach * 0.6 + Math.sin(i * 2.1 + k * 9) * unit;
    const r = (2.6 + f * 9.5) * unit * (0.6 + grow * 0.4);
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(255,248,200,${0.9 * fade * (1 - f * 0.5)})`);
    grad.addColorStop(0.45, `rgba(255,150,40,${0.75 * fade})`);
    grad.addColorStop(1, "rgba(200,40,10,0)");
    g.fillStyle = grad;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.restore();
}

function sparkle(g: CanvasRenderingContext2D, x: number, y: number, s: number): void {
  g.beginPath();
  g.moveTo(x, y - s * 2);
  g.lineTo(x + s * 0.5, y - s * 0.5);
  g.lineTo(x + s * 2, y);
  g.lineTo(x + s * 0.5, y + s * 0.5);
  g.lineTo(x, y + s * 2);
  g.lineTo(x - s * 0.5, y + s * 0.5);
  g.lineTo(x - s * 2, y);
  g.lineTo(x - s * 0.5, y - s * 0.5);
  g.closePath();
  g.fill();
}

function withAlpha(hex: string, alpha: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** Frames in one loop of a hero portrait, and how long each shows. */
export const PORTRAIT_FRAMES = 16;
export const PORTRAIT_DELAY = 140;

/**
 * A hero's face for hero cards, the hero screen and the lobby: head and shoulders, seen from the
 * front, over the faction's colour. One loop of breathing with a blink near the end.
 */
export function renderPortraitFrames(
  look: Look,
  backdrop: string,
  size = 224,
  count = PORTRAIT_FRAMES,
): HTMLCanvasElement[] {
  const card = portraitCard(backdrop, size);
  const frame = portraitFrame(size);
  return Array.from({ length: count }, (_, i) => {
    const t = i / count;
    const blink = i === count - 3 ? 1 : i === count - 4 || i === count - 2 ? 0.55 : 0;
    const layer = makeCanvas(size, size);
    const lg = context2d(layer);
    lg.scale(size / 100, size / 100);
    paintBust(lg, look, { t, blink });
    const body = inkOutline(layer, size / 96);
    const c = makeCanvas(size, size);
    const g = context2d(c);
    g.drawImage(card, 0, 0);
    g.save();
    portraitClip(g, size);
    g.clip();
    if (look.aura) {
      g.save();
      g.scale(size / 100, size / 100);
      paintAura(g, look, t);
      g.restore();
    }
    g.drawImage(body, 0, 0);
    const shadeGrad = g.createLinearGradient(0, size * 0.78, 0, size);
    shadeGrad.addColorStop(0, "rgba(11,10,8,0)");
    shadeGrad.addColorStop(1, "rgba(11,10,8,.5)");
    g.fillStyle = shadeGrad;
    g.fillRect(0, 0, size, size);
    g.restore();
    g.drawImage(frame, 0, 0);
    return c;
  });
}

/** The still first frame, for previews. */
export const renderPortrait = (look: Look, backdrop: string, size = 224): HTMLCanvasElement =>
  renderPortraitFrames(look, backdrop, size, 1)[0] ?? makeCanvas(size, size);

function portraitClip(g: CanvasRenderingContext2D, size: number): void {
  const inset = size * 0.035;
  roundRect(g, inset, inset, size - inset * 2, size - inset * 2, size * 0.11);
}

/** The background: the faction's colour lit from behind the head, with a faint sunburst. */
function portraitCard(backdrop: string, size: number): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const g = context2d(c);
  const cx = size / 2;
  const cy = size * 0.42;
  portraitClip(g, size);
  const bg = g.createRadialGradient(cx, cy, size * 0.05, cx, size / 2, size * 0.7);
  bg.addColorStop(0, mix(backdrop, "#f6e8c6", 0.55));
  bg.addColorStop(0.55, backdrop);
  bg.addColorStop(1, mix(backdrop, "#0b0a08", 0.6));
  g.fillStyle = bg;
  g.fill();
  g.save();
  g.clip();
  g.globalAlpha = 0.12;
  g.fillStyle = "#fff6dc";
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, size, a, a + Math.PI / 32);
    g.closePath();
    g.fill();
  }
  g.restore();
  return c;
}

/** The dark rounded frame drawn over everything. */
function portraitFrame(size: number): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const g = context2d(c);
  const inset = size * 0.035;
  portraitClip(g, size);
  g.strokeStyle = INK;
  g.lineWidth = size * 0.045;
  g.stroke();
  roundRect(g, inset * 2.2, inset * 2.2, size - inset * 4.4, size - inset * 4.4, size * 0.088);
  g.strokeStyle = "rgba(255,240,200,.35)";
  g.lineWidth = size * 0.012;
  g.stroke();
  return c;
}

function mix(a: string, b: string, t: number): string {
  const pa = Number.parseInt(a.slice(1), 16);
  const pb = Number.parseInt(b.slice(1), 16);
  const ch = (shift: number) =>
    Math.round(((pa >> shift) & 255) * (1 - t) + ((pb >> shift) & 255) * t);
  return `rgb(${ch(16)},${ch(8)},${ch(0)})`;
}

/** A portrait card: parchment, a dark rounded frame, the figure from the head down. */
export function renderIcon(frame: HTMLCanvasElement, size = 128): HTMLCanvasElement {
  const box = opaqueBounds(frame) ?? { x: 0, y: 0, w: frame.width, h: frame.height };
  const c = makeCanvas(size, size);
  const g = context2d(c);
  const inset = 5;
  roundRect(g, inset, inset, size - inset * 2, size - inset * 2, 14);
  const bg = g.createRadialGradient(size / 2, size * 0.4, 4, size / 2, size / 2, size * 0.62);
  bg.addColorStop(0, "#f6e8c6");
  bg.addColorStop(1, "#d6b47e");
  g.fillStyle = bg;
  g.fill();
  g.save();
  g.clip();
  const side = Math.max(box.w * 0.82, box.h * 0.86, 40);
  const sx = box.x + box.w / 2 - side / 2;
  const sy = box.y - side * 0.08;
  const k = (size - inset * 2) / side;
  g.drawImage(frame, sx, sy, side, side, inset, inset + 6, side * k, side * k);
  g.restore();
  roundRect(g, inset, inset, size - inset * 2, size - inset * 2, 14);
  g.strokeStyle = INK;
  g.lineWidth = 6;
  g.stroke();
  roundRect(g, inset + 4, inset + 4, size - inset * 2 - 8, size - inset * 2 - 8, 11);
  g.strokeStyle = "rgba(255,240,200,.35)";
  g.lineWidth = 1.5;
  g.stroke();
  return c;
}

function opaqueBounds(
  c: HTMLCanvasElement,
  threshold?: number,
): { x: number; y: number; w: number; h: number } | null {
  const data = context2d(c).getImageData(0, 0, c.width, c.height).data;
  const limit = threshold ?? 120;
  let x0 = c.width;
  let y0 = c.height;
  let x1 = 0;
  let y1 = 0;
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if ((data[(y * c.width + x) * 4 + 3] ?? 0) > limit) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
      }
  if (x1 < x0) return threshold === undefined ? { x: 0, y: 0, w: c.width, h: c.height } : null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
