import { CHARGES, type Charge } from "../src/content/types";
import { drawCharge, drawShield } from "../src/view/art/heraldry";
import {
  type Ctx,
  disc,
  fillInked,
  INK,
  inked,
  line,
  roundRect,
  shade,
  stick,
} from "../src/view/art/ink";
import { bullHead, lizardHead, paintDragon, paintGriffin, paintHydra, reptileTail } from "./beasts";
import type { Look } from "./look";

/**
 * The figure painter: one character in one pose, in "figure units". The feet stand on (0, 0),
 * y points down, a man is about 40 units tall and faces right. The sheet code scales it into a
 * frame and adds the ink outline, shadow and effects.
 */

/** Everything that moves. Angles are radians; 0 points right, +π/2 points down. */
export interface Pose {
  /** 0..1 through the clip, drives flags and capes. */
  t: number;
  /** Whole figure: rotation about the feet, sideways shift, and lift off the ground. */
  lean: number;
  dx: number;
  lift: number;
  /** Body drop (positive is down). */
  bob: number;
  legs: [number, number];
  backArm: number;
  frontArm: number;
  /** Extra weapon rotation in the hand. */
  weaponTurn: number;
  /** Hand pushed out along the arm: a thrust. */
  reach: number;
  /** Bowstring pull, 0..1. */
  draw: number;
  /** Shield raised, 0..1. */
  guard: number;
  /** Mount leg angles: back-far, back-near, front-far, front-near. */
  gait: [number, number, number, number];
  mountBob: number;
  /** Mount sinks and tips over (death), 0..1. */
  mountFall: number;
  /** Rider topples off the saddle (death), 0..1. */
  riderFall: number;
  /** Beasts: wing beat (-1 raised, 1 swept down), mouth open 0..1, neck thrust -1..1. */
  wing: number;
  jaw: number;
  neck: number;
}

export const FRONT_REST = Math.PI / 4;
export const BACK_REST = Math.atan2(8, -4);
const FRONT_SHOULDER = { x: 2, y: -22 };
const BACK_SHOULDER = { x: -2, y: -22 };
const FRONT_LENGTH = Math.hypot(5, 5);
const BACK_LENGTH = Math.hypot(4, 8);

export function restPose(look: Look): Pose {
  const shamble = look.shamble ? 0.5 : 0;
  return {
    t: 0,
    lean: look.shamble ? 0.12 : 0,
    dx: 0,
    lift: 0,
    bob: 0,
    legs: [0, 0],
    // A falconer holds the bird out on a gloved fist, clear of the head.
    backArm: look.falcon ? -2.92 : BACK_REST - shamble * 1.6,
    frontArm: FRONT_REST - shamble,
    weaponTurn: 0,
    reach: 0,
    draw: 0,
    guard: 0,
    gait: [0, 0, 0, 0],
    mountBob: 0,
    mountFall: 0,
    riderFall: 0,
    wing: 0,
    jaw: 0,
    neck: 0,
  };
}

/** Where the painter left things, in canvas pixels, for effects drawn on top. */
export interface Marks {
  hand: { x: number; y: number };
  tip: { x: number; y: number };
  chest: { x: number; y: number };
  /** A beast's open mouth, where fire comes from. */
  mouth: { x: number; y: number };
}

/** "mask" paints only the banner cloth, in greys, for the player-colour tint. */
export type PaintMode = "full" | "mask";

const isCharge = (c: string | undefined): c is Charge =>
  c !== undefined && (CHARGES as readonly string[]).includes(c);

/** Paints `look` in `pose` with its feet at the current origin. */
export function paintFigure(g: Ctx, look: Look, pose: Pose, mode: PaintMode = "full"): Marks {
  const p = new Painter(g, look, pose, mode);
  return p.paint();
}

class Painter {
  readonly g: Ctx;
  readonly L: Look;
  readonly P: Pose;
  readonly mask: boolean;
  readonly fat: number;
  readonly marks: Marks = {
    hand: { x: 0, y: 0 },
    tip: { x: 0, y: 0 },
    chest: { x: 0, y: 0 },
    mouth: { x: 0, y: 0 },
  };

  constructor(g: Ctx, look: Look, pose: Pose, mode: PaintMode) {
    this.g = g;
    this.L = look;
    this.P = pose;
    this.mask = mode === "mask";
    this.fat = look.bulky ? 4 : 0;
  }

  paint(): Marks {
    const { g, L, P } = this;
    g.save();
    // In mask mode everything except the banner cloth erases, so the cloth keeps its occlusion.
    if (this.mask) g.globalCompositeOperation = "destination-out";
    g.translate(P.dx, -P.lift);
    g.rotate(P.lean);
    if (L.beast) {
      const pose = {
        t: P.t,
        gait: P.gait,
        wing: P.wing,
        jaw: P.jaw,
        neck: P.neck,
        fall: P.mountFall,
      };
      const mark = (x: number, y: number) => this.#mark(x, y);
      const paint = { dragon: paintDragon, griffin: paintGriffin, hydra: paintHydra }[L.beast];
      const m = paint(g, L, pose, mark);
      this.marks.mouth = m.mouth;
      this.marks.chest = m.chest;
      this.marks.hand = m.mouth;
      this.marks.tip = m.mouth;
      g.restore();
      return this.marks;
    }
    if (L.centaur) {
      // One body: the man rises from the horse's chest and falls with it.
      g.translate(0, P.mountFall * 6);
      g.rotate(-P.mountFall * 0.12);
      this.mount();
      g.translate(9, -8 + P.mountBob);
    } else if (L.mount) {
      g.save();
      g.translate(0, P.mountFall * 6);
      g.rotate(-P.mountFall * 0.12);
      this.mount();
      g.restore();
      g.translate(-1, -12 + P.mountBob + P.mountFall * 6);
      if (P.riderFall > 0) {
        g.translate(P.riderFall * 14, P.riderFall * 8);
        g.rotate(P.riderFall * 1.45);
      }
    }
    g.translate(0, P.bob);
    this.person();
    g.restore();
    return this.marks;
  }

  #mark(x: number, y: number): { x: number; y: number } {
    const m = this.g.getTransform();
    return { x: m.a * x + m.c * y + m.e, y: m.b * x + m.d * y + m.f };
  }

  // ------------------------------------------------------------------ mounts

  mount(): void {
    const { g, L, P } = this;
    const kind = L.mount ?? "horse";
    if (kind === "bear") {
      this.bear();
      return;
    }
    if (kind === "drake") {
      const pose = { t: P.t, gait: P.gait, wing: 0, jaw: 0, neck: -0.2, fall: P.mountFall };
      paintDragon(
        g,
        { ...L, body: L.mountColor ?? "#5a7a3a", trim: L.mane ?? "#d8c48a" },
        pose,
        (x, y) => ({ x, y }),
        {
          wings: false,
          scale: 0.6,
        },
      );
      return;
    }
    const wolf = kind === "wolf";
    const bone = kind === "bonehorse";
    const c = L.mountColor ?? (wolf ? "#7d7f86" : bone ? "#d8d2c0" : "#8a5a32");
    const dark = shade(c, -45);
    const legX = [-9, -5, 6, 10];
    legX.forEach((lx, i) => {
      const back = i === 1 || i === 3;
      const a = P.gait[i] ?? 0;
      const fold = P.mountFall;
      const ex = lx + Math.sin(a) * 7 + (lx > 0 ? 1.5 : -1.5) - fold * 3;
      const ey = -8 + Math.cos(a) * 7 * (1 - fold * 0.6);
      stick(g, lx, -8, ex, ey, back ? dark : c, 2.6);
      g.fillStyle = INK;
      g.fillRect(ex - 1.6, ey - 0.6, 3.2, 1.8);
    });
    // tail
    const sway = Math.sin(P.t * Math.PI * 2) * 1.2;
    g.beginPath();
    g.moveTo(-12, -13);
    g.quadraticCurveTo(-19, -12 + sway, -18 + sway, -3);
    g.quadraticCurveTo(-15, -9, -11, -10);
    fillInked(g, bone ? (L.mane ?? "#7cff8a") : wolf ? c : shade(c, -60), 0.8);
    // body, neck, head
    g.beginPath();
    g.ellipse(0, -11.5, 13, 6, 0, 0, Math.PI * 2);
    fillInked(g, c);
    if (bone) {
      g.save();
      g.strokeStyle = "rgba(40,30,30,.6)";
      g.lineWidth = 0.7;
      for (let x = -6; x <= 6; x += 3) {
        g.beginPath();
        g.moveTo(x, -16.5);
        g.quadraticCurveTo(x + 1.5, -11, x, -6.5);
        g.stroke();
      }
      g.restore();
    }
    if (L.centaur) return;
    g.beginPath();
    g.moveTo(7, -15);
    g.lineTo(12, -24);
    g.lineTo(18, -23);
    g.lineTo(21, -18);
    g.lineTo(15, -17);
    g.lineTo(11, -9);
    g.closePath();
    fillInked(g, c);
    if (wolf) {
      g.beginPath();
      g.moveTo(12, -23);
      g.lineTo(13, -29);
      g.lineTo(16, -23.5);
      fillInked(g, c, 0.7);
      g.beginPath();
      for (let i = 0; i < 6; i++) g.lineTo(-11 + i * 3.6, -16.5 - (i % 2) * 2.4);
      g.lineTo(9, -15);
      g.lineTo(-11, -14);
      g.closePath();
      fillInked(g, shade(c, -25), 0.6);
      g.fillStyle = "#f5e7a0";
      disc(g, 16.2, -21.3, 0.9);
      g.fillStyle = "#fff";
      g.beginPath();
      g.moveTo(19, -18);
      g.lineTo(19.6, -16.6);
      g.lineTo(20.2, -18);
      g.fill();
    } else {
      // mane
      g.beginPath();
      g.moveTo(8, -16);
      g.lineTo(12, -24.5);
      g.lineTo(13, -21);
      g.lineTo(10, -14);
      g.closePath();
      fillInked(g, L.mane ?? shade(c, -70), 0.6);
      line(g, 15, -23, 20, -18.5, bone ? "#4a4040" : "#3a2414", 0.8);
      g.fillStyle = bone ? (L.eyeGlow ?? L.mane ?? "#7cff8a") : INK;
      disc(g, 15.6, -21.3, bone ? 1.1 : 0.8);
    }
    if (L.caparison) {
      const cp = L.caparison;
      g.beginPath();
      g.moveTo(-13, -14);
      g.quadraticCurveTo(0, -19, 10, -15);
      g.lineTo(12, -6);
      for (let i = 0; i <= 6; i++) {
        const x = 12 - i * 4.2;
        g.quadraticCurveTo(x - 1, -3, x - 2.1, -5.5);
      }
      g.closePath();
      fillInked(g, cp);
      line(g, -13, -7, 12, -7, L.trim ?? "#d9b24a", 1);
      if (isCharge(L.charge)) drawCharge(g, L.charge, L.chargeColor ?? "#e2bd57", -1, -11, 7);
    } else if (!bone) {
      g.fillStyle = "rgba(255,255,255,.2)";
      g.beginPath();
      g.ellipse(-1, -15, 9, 1.6, 0, 0, Math.PI * 2);
      g.fill();
    }
  }

  bear(): void {
    const { g, L, P } = this;
    const c = L.mountColor ?? "#6b4a2e";
    const dark = shade(c, -35);
    [-10, -6, 7, 11].forEach((lx, i) => {
      const a = P.gait[i] ?? 0;
      const ex = lx + Math.sin(a) * 6;
      const ey = -9 + Math.cos(a) * 8 * (1 - P.mountFall * 0.6);
      stick(g, lx, -9, ex, ey, i % 2 ? dark : c, 4.2);
      g.fillStyle = INK;
      g.fillRect(ex - 2.2, ey - 0.8, 4.4, 2);
    });
    g.beginPath();
    g.ellipse(0, -13, 15, 7.5, 0, 0, Math.PI * 2);
    fillInked(g, c);
    g.fillStyle = "rgba(255,255,255,.16)";
    g.beginPath();
    g.ellipse(-2, -17.5, 10, 2, 0, 0, Math.PI * 2);
    g.fill();
    // hump, head, snout, ears
    g.beginPath();
    g.ellipse(7, -18, 6, 4, -0.4, 0, Math.PI * 2);
    fillInked(g, c);
    g.beginPath();
    g.arc(16, -16, 5.2, 0, Math.PI * 2);
    fillInked(g, c);
    g.beginPath();
    g.ellipse(20.5, -14.5, 3, 2.2, 0.2, 0, Math.PI * 2);
    fillInked(g, shade(c, 30), 0.7);
    g.fillStyle = INK;
    disc(g, 22.6, -15, 0.9);
    disc(g, 17.2, -18, 0.8);
    for (const ex of [12.5, 15.5]) {
      g.beginPath();
      g.arc(ex, -20.5, 1.8, 0, Math.PI * 2);
      fillInked(g, dark, 0.6);
    }
    if (L.caparison) {
      g.beginPath();
      g.moveTo(-8, -20);
      g.quadraticCurveTo(0, -22, 7, -19);
      g.lineTo(6, -11);
      g.lineTo(-7, -11);
      g.closePath();
      fillInked(g, L.caparison, 0.8);
      line(g, -7, -12, 6, -12, L.trim ?? "#d9b24a", 1);
    }
  }

  // ------------------------------------------------------------------ the person

  person(): void {
    const { g, L, P, fat } = this;
    const bd = L.body ?? "#777";
    const sk = L.skin ?? "#e5b58c";
    const hose = L.hose ?? shade(bd, -45);
    const sleeve = L.ribs ? sk : L.mail ? "#8d949b" : shade(bd, -18);
    const flutter = Math.sin(P.t * Math.PI * 2);

    if (L.tail) reptileTail(g, L.tail, P.t);
    if (L.braids && L.hair) {
      g.beginPath();
      g.moveTo(-4, -33);
      g.quadraticCurveTo(-9, -26, -7.5 + flutter * 0.5, -17);
      g.lineTo(-4.5, -18);
      g.quadraticCurveTo(-5.5, -26, -1, -31);
      g.closePath();
      fillInked(g, L.hair, 0.7);
    }
    if (L.cape) {
      g.beginPath();
      g.moveTo(-3, -25);
      g.quadraticCurveTo(-11 - flutter, -14, -13 - flutter * 1.5, -1);
      g.lineTo(2, -4);
      g.closePath();
      fillInked(g, L.cape);
    }
    if (L.collar) {
      g.beginPath();
      g.moveTo(-5, -24);
      g.lineTo(-8.5, -36);
      g.quadraticCurveTo(-3, -33, -1, -26);
      g.closePath();
      fillInked(g, L.collar, 0.8);
    }
    if (L.quiver) {
      g.save();
      g.translate(-5, -24);
      g.rotate(-0.35);
      roundRect(g, -2.5, -2, 5, 13, 1.5);
      fillInked(g, "#6b4423", 0.7);
      for (const fx of [-1.5, 0, 1.5]) line(g, fx, -2, fx, -5, "#e8e0cc", 1);
      g.restore();
    }

    // back arm (and the falcon on it)
    const bh = this.#limbEnd(BACK_SHOULDER, P.backArm, BACK_LENGTH);
    stick(g, BACK_SHOULDER.x, BACK_SHOULDER.y, bh.x, bh.y, sleeve, 3.2 + fat * 0.3);
    if (L.falcon) this.falcon(bh.x, bh.y);

    // legs
    if (L.ghost) {
      g.beginPath();
      g.moveTo(-6 - fat, -12);
      g.quadraticCurveTo(-5, -4, -1 + flutter * 1.5, 0);
      g.quadraticCurveTo(2, -4, 6 + fat, -12);
      g.closePath();
      fillInked(g, L.body ?? "#bfe0e6", 0.8);
    } else if (L.centaur) {
      // the horse is the legs
    } else if (!this.L.mount) {
      const xs = [-2.3 - fat / 2, 2.3 + fat / 2];
      xs.forEach((lx, i) => {
        const a = P.legs[i] ?? 0;
        const fx = lx + Math.sin(a) * 9;
        const fy = -12 + Math.cos(a) * 9;
        if (!L.robe) stick(g, lx, -12, fx, fy, L.ribs ? sk : hose, 3.2 + fat * 0.25);
        roundRect(g, fx - 2.2, fy - 0.4, 5.2, 3.4, 1.4);
        fillInked(g, L.ribs ? sk : (L.boots ?? "#3a2414"), 0.7);
      });
    } else {
      stick(g, 1, -13, 2.5, -5, hose, 3.2);
      roundRect(g, 0.5, -5.5, 5, 3.2, 1.3);
      fillInked(g, L.boots ?? "#3a2414", 0.7);
    }
    if (L.robe) {
      g.beginPath();
      g.moveTo(-6 - fat, -14);
      g.lineTo(6 + fat, -14);
      g.lineTo(8 + fat, -1.5);
      g.quadraticCurveTo(0, 0.5, -8 - fat, -1.5);
      g.closePath();
      fillInked(g, L.robe);
      if (L.trim) line(g, -7.6 - fat, -2.6, 7.6 + fat, -2.6, L.trim, 1.2);
    }

    // torso
    roundRect(g, -6 - fat, -25, 12 + fat * 2, 15, 4);
    fillInked(g, L.ribs ? "#2e2a30" : L.mail ? "#8d949b" : bd);
    this.marks.chest = this.#mark(0, -18);
    if (L.ribs) {
      line(g, 0, -24, 0, -11, sk, 1.4);
      for (let y = -22.5; y < -12; y += 2.6) {
        g.strokeStyle = sk;
        g.lineWidth = 1.1;
        g.beginPath();
        g.moveTo(-4.5, y + 1.2);
        g.quadraticCurveTo(0, y - 1, 4.5, y + 1.2);
        g.stroke();
      }
    }
    if (L.mail) {
      g.save();
      roundRect(g, -6 - fat, -25, 12 + fat * 2, 15, 4);
      g.clip();
      g.strokeStyle = "rgba(40,40,50,.55)";
      g.lineWidth = 0.5;
      for (let y = -24; y < -9; y += 1.6)
        for (let x = -7 - fat; x < 7 + fat; x += 1.8) {
          g.beginPath();
          g.arc(x + ((y * 1.3) % 1.8), y, 0.6, 0, Math.PI);
          g.stroke();
        }
      g.restore();
    }
    if (L.tabard) {
      g.beginPath();
      g.moveTo(-4.5 - fat * 0.6, -24.5);
      g.lineTo(4.5 + fat * 0.6, -24.5);
      g.lineTo(4 + fat * 0.6, -7);
      g.lineTo(-4 - fat * 0.6, -7);
      g.closePath();
      fillInked(g, L.tabard, 0.8);
      if (isCharge(L.charge)) drawCharge(g, L.charge, L.chargeColor ?? "#e2bd57", 0, -17, 7);
    } else if (!L.ribs) {
      g.fillStyle = "rgba(255,255,255,.14)";
      g.fillRect(-5 - fat, -24, 3, 12);
    }
    if (L.cross && !L.tabard) drawCharge(g, "cross", "#b8262b", 0, -18, 9);
    if (L.rags) {
      g.beginPath();
      g.moveTo(-6 - fat, -11);
      for (let i = 0; i <= 6; i++)
        g.lineTo(-6 - fat + (i * (12 + fat * 2)) / 6, i % 2 ? -7.5 : -10.5);
      g.lineTo(6 + fat, -11);
      g.closePath();
      fillInked(g, shade(bd, -15), 0.6);
    }
    if (!L.ribs && !L.robe) {
      g.fillStyle = "#4a2c16";
      g.fillRect(-6 - fat, -13.8, 12 + fat * 2, 2.2);
      g.fillStyle = "#d9b24a";
      g.fillRect(-0.8, -14, 1.8, 2.6);
    } else if (L.robe && L.trim) {
      g.fillStyle = L.trim;
      g.fillRect(-6 - fat, -14.2, 12 + fat * 2, 1.6);
    }
    if (L.fur) {
      g.beginPath();
      g.moveTo(-7 - fat, -21);
      for (let i = 0; i <= 8; i++) {
        const x = -7 - fat + (i * (14 + fat * 2)) / 8;
        g.lineTo(x, i % 2 ? -18.5 : -21.5);
      }
      g.lineTo(6 + fat, -25.5);
      g.quadraticCurveTo(0, -27.5, -6 - fat, -25.5);
      g.closePath();
      fillInked(g, L.fur, 0.7);
    }

    this.head(sk);
    this.frontArmAndWeapon(sleeve, sk);
    if (L.shield) this.shield();
  }

  head(sk: string): void {
    const { g, L, fat } = this;
    const r = 5.6 + fat * 0.25;
    if (L.head === "bull") {
      bullHead(g, L, r);
      return;
    }
    if (L.head === "lizard") {
      lizardHead(g, L, r);
      this.helmet();
      return;
    }
    if (L.hair && !L.skull) {
      g.beginPath();
      g.arc(-0.6, -30.6, r + 0.9, Math.PI * 0.55, Math.PI * 1.9);
      g.closePath();
      fillInked(g, L.hair, 0.8);
    }
    g.beginPath();
    g.arc(0, -30, r, 0, Math.PI * 2);
    fillInked(g, L.skull ? (L.skin ?? "#e8e2cc") : sk);
    if (L.skull) {
      g.fillStyle = "#2a1e1a";
      g.beginPath();
      g.ellipse(2.6, -30.6, 1.6, 1.9, 0, 0, Math.PI * 2);
      g.fill();
      g.beginPath();
      g.moveTo(5, -28.6);
      g.lineTo(4.2, -27.2);
      g.lineTo(5.4, -27.2);
      g.fill();
      for (let x = 0; x < 5; x += 1.4) line(g, x, -26.4, x, -25, "#2a1e1a", 0.5);
    } else {
      g.fillStyle = "rgba(0,0,0,.13)";
      g.beginPath();
      g.arc(0, -30, r, Math.PI * 0.6, Math.PI * 1.4);
      g.fill();
    }
    if (L.hair && !L.skull && !L.helm && !L.hood && !L.wizardHat) {
      // fringe over the brow
      g.beginPath();
      g.arc(0, -30.4, r + 0.2, Math.PI * 1.05, Math.PI * 1.85);
      g.quadraticCurveTo(1, -32.5, -4, -31);
      g.closePath();
      fillInked(g, L.hair, 0.6);
    }
    if (L.ears) {
      const ears: [number, number][][] = [
        [
          [-3, -31],
          [-10, -35],
          [-4, -28],
        ],
        [
          [3, -32],
          [8, -37],
          [5, -29],
        ],
      ];
      for (const [a, b, c] of ears) {
        if (!a || !b || !c) continue;
        g.beginPath();
        g.moveTo(...a);
        g.lineTo(...b);
        g.lineTo(...c);
        fillInked(g, sk, 0.7);
      }
    }
    if (L.beard) {
      g.beginPath();
      g.moveTo(-2, -27.5);
      g.quadraticCurveTo(2, -21.5, 6, -27);
      g.quadraticCurveTo(3, -26, -2, -27.5);
      fillInked(g, L.beard, 0.6);
    }
    const covered = this.helmet();
    if (!covered && !L.skull) {
      if (L.oneEye) {
        g.beginPath();
        g.arc(2.2, -31, 2.5, 0, Math.PI * 2);
        fillInked(g, "#fff", 0.6);
        g.fillStyle = "#000";
        disc(g, 3, -31, 1.1);
      } else {
        g.fillStyle = L.eyeGlow ?? INK;
        disc(g, 3, -30.6, L.eyeGlow ? 1.15 : 0.95);
        g.fillStyle = INK;
        g.fillRect(2.2, -33, 2.2, 0.6);
      }
      line(g, 5.2, -30, 6, -28.4, shade(sk, -50), 0.7);
      if (L.glasses) {
        line(g, -2.6, -30.4, 1.4, -30.8, L.glassesFrame ?? INK, 0.6);
        g.beginPath();
        g.arc(3.1, -30.7, 1.9, 0, Math.PI * 2);
        fillInked(g, L.glasses, 0.6);
        g.fillStyle = "rgba(255,255,255,.45)";
        disc(g, 2.5, -31.3, 0.5);
      }
    } else if (L.skull && L.eyeGlow) {
      g.fillStyle = L.eyeGlow;
      disc(g, 2.7, -30.6, 0.9);
    }
    if (L.hood) {
      g.beginPath();
      g.arc(0, -30.5, 6.9, Math.PI * 0.82, Math.PI * 2.12);
      g.lineTo(-6.5, -25);
      fillInked(g, shade(L.hood === true ? (L.body ?? "#777") : L.hood, -18));
      if (L.skull || L.eyeGlow) {
        g.fillStyle = "rgba(10,6,12,.75)";
        g.beginPath();
        g.arc(1, -30, 4.6, Math.PI * 1.15, Math.PI * 2.4);
        g.fill();
        if (L.eyeGlow) {
          g.fillStyle = L.eyeGlow;
          disc(g, 3, -30.4, 0.9);
        }
      }
    }
    if (L.cap) {
      g.beginPath();
      g.ellipse(0, -34.5, 8, 2.2, 0, 0, Math.PI * 2);
      fillInked(g, L.cap, 0.7);
      g.beginPath();
      g.ellipse(0, -36, 4.5, 2.6, 0, Math.PI, 0);
      fillInked(g, L.cap, 0.7);
    }
    if (L.wizardHat) {
      const sway = Math.sin(this.P.t * Math.PI * 2) * 0.8;
      g.beginPath();
      g.moveTo(-5, -35);
      g.quadraticCurveTo(-1, -41, -6 + sway, -50);
      g.quadraticCurveTo(2, -44, 5, -35);
      g.closePath();
      fillInked(g, L.wizardHat, 0.8);
      g.beginPath();
      g.ellipse(0, -34.8, 8.5, 2.1, 0, 0, Math.PI * 2);
      fillInked(g, L.wizardHat, 0.7);
      if (L.trim) line(g, -4.6, -36.2, 4.6, -36.2, L.trim, 1);
    }
    if (L.plume) {
      g.beginPath();
      g.moveTo(0, -37);
      g.quadraticCurveTo(-8, -45, -12, -36);
      g.quadraticCurveTo(-5, -39, 0, -35);
      fillInked(g, L.plume, 0.7);
    }
  }

  /** Draws the helmet; true when it hides the face. */
  helmet(): boolean {
    const { g, L } = this;
    const type = L.helmType ?? (L.helm ? "nasal" : null);
    if (!type) return false;
    const c = L.helm ?? "#c9d0d8";
    switch (type) {
      case "great": {
        g.beginPath();
        g.moveTo(-6, -24.5);
        g.lineTo(-6.3, -34);
        g.quadraticCurveTo(0, -39.5, 6.3, -34);
        g.lineTo(6.3, -24.5);
        g.closePath();
        fillInked(g, c);
        g.fillStyle = INK;
        g.fillRect(0.5, -31.5, 6, 1.4);
        for (let i = 0; i < 3; i++) disc(g, 4 + i * 0.9 - 1, -27.5 + i * 0.4, 0.35);
        g.fillStyle = L.trim ?? shade(c, 30);
        g.fillRect(-0.4, -36, 0.9, 11);
        if (L.crest) {
          g.beginPath();
          g.moveTo(-3, -37.5);
          g.quadraticCurveTo(0, -44, 3, -37.5);
          fillInked(g, L.crest, 0.7);
        }
        return true;
      }
      case "kettle":
        g.beginPath();
        g.arc(0, -31, 6, Math.PI, 0);
        fillInked(g, c);
        g.beginPath();
        g.ellipse(0, -31, 9.5, 1.9, 0, 0, Math.PI * 2);
        fillInked(g, shade(c, -15), 0.8);
        return false;
      case "crown": {
        g.beginPath();
        g.moveTo(-5.6, -33);
        for (let i = 0; i <= 4; i++) g.lineTo(-5.6 + i * 2.8, i % 2 ? -34.6 : -38);
        g.lineTo(5.6, -33);
        g.closePath();
        fillInked(g, c, 0.7);
        g.fillStyle = L.crest ?? "#c23a2e";
        disc(g, 0, -34.4, 0.8);
        return false;
      }
      default: {
        g.beginPath();
        g.arc(0, -31, 6.1, Math.PI, 0);
        g.lineTo(6.1, -31);
        fillInked(g, c);
        g.fillStyle = "rgba(255,255,255,.45)";
        g.fillRect(-3, -36, 1.6, 3);
        g.beginPath();
        g.rect(3.4, -31.5, 1.6, 5);
        fillInked(g, c, 0.6);
        if (type === "horned") {
          const horn = L.trim ?? "#efe6cf";
          for (const d of [-1, 1]) {
            g.beginPath();
            g.moveTo(d * 4.6, -34.5);
            g.quadraticCurveTo(d * 10, -36, d * 9.5, -42.5);
            g.quadraticCurveTo(d * 7.5, -37.5, d * 3.2, -36.6);
            g.closePath();
            fillInked(g, horn, 0.7);
          }
        }
        if (L.crest) {
          g.beginPath();
          g.moveTo(-3, -37);
          g.quadraticCurveTo(0, -42, 3, -37);
          fillInked(g, L.crest, 0.7);
        }
        return false;
      }
    }
  }

  falcon(x: number, y: number): void {
    const { g, L } = this;
    const c = L.falcon ?? "#8a6a4a";
    g.save();
    g.translate(x, y - 0.6);
    // glove
    roundRect(g, -1.8, -1.2, 3.6, 3, 1);
    fillInked(g, "#c9a46a", 0.6);
    // tail, body, wing, head, beak
    g.beginPath();
    g.moveTo(-1.5, -2);
    g.lineTo(-4.5, 1.5);
    g.lineTo(-2.5, 1.8);
    g.closePath();
    fillInked(g, shade(c, -25), 0.6);
    g.beginPath();
    g.ellipse(0, -4.2, 2.5, 3.4, -0.35, 0, Math.PI * 2);
    fillInked(g, c, 0.7);
    g.beginPath();
    g.ellipse(-0.8, -4, 1.6, 2.8, -0.5, 0, Math.PI * 2);
    fillInked(g, shade(c, -30), 0.5);
    g.beginPath();
    g.arc(1.2, -7.6, 1.9, 0, Math.PI * 2);
    fillInked(g, shade(c, 25), 0.6);
    g.fillStyle = "#e8b440";
    g.beginPath();
    g.moveTo(2.8, -8.1);
    g.lineTo(4.4, -7.2);
    g.lineTo(2.9, -6.7);
    g.fill();
    g.fillStyle = INK;
    disc(g, 1.8, -8, 0.45);
    g.restore();
  }

  #limbEnd(shoulder: { x: number; y: number }, angle: number, length: number) {
    return { x: shoulder.x + Math.cos(angle) * length, y: shoulder.y + Math.sin(angle) * length };
  }

  frontArmAndWeapon(sleeve: string, sk: string): void {
    const { g, L, P } = this;
    const len = FRONT_LENGTH + P.reach;
    const hand = this.#limbEnd(FRONT_SHOULDER, P.frontArm, len);
    const weapon = L.weapon;
    // Long weapons are held across the body, so they are drawn before the arm.
    g.save();
    g.translate(hand.x, hand.y);
    g.rotate(P.frontArm - FRONT_REST + P.weaponTurn);
    this.marks.hand = this.#mark(0, 0);
    this.marks.tip = this.#mark(0, 0);
    if (weapon) this.weapon(weapon);
    g.restore();
    stick(g, FRONT_SHOULDER.x, FRONT_SHOULDER.y, hand.x, hand.y, sleeve, 3.2 + this.fat * 0.3);
    g.beginPath();
    g.arc(hand.x, hand.y, 1.7 + this.fat * 0.15, 0, Math.PI * 2);
    fillInked(g, L.ribs ? (L.skin ?? sk) : sk, 0.6);
  }

  weapon(w: NonNullable<Look["weapon"]>): void {
    const { g, L, P } = this;
    const steel = "#e4e8ec";
    const wood = "#7a5230";
    switch (w) {
      case "sword":
        g.beginPath();
        g.moveTo(0.3, -1);
        g.lineTo(9.3, -18);
        g.lineTo(10.8, -17.2);
        g.lineTo(1.8, 0);
        g.closePath();
        fillInked(g, steel, 0.6);
        stick(g, -1.7, -3.5, 3.8, 1.5, "#c9a23a", 1.4);
        this.marks.tip = this.#mark(10, -17.6);
        break;
      case "axe":
        stick(g, -0.6, 4, 4.2, -15.5, "#6b4626", 1.7);
        g.beginPath();
        g.moveTo(2.8, -16.8);
        g.quadraticCurveTo(9.6, -20.5, 10, -10.6);
        g.quadraticCurveTo(6.6, -12.4, 3.6, -11.6);
        g.closePath();
        fillInked(g, "#d5dbe0", 0.7);
        this.marks.tip = this.#mark(8, -14);
        break;
      case "hammer":
        stick(g, -0.4, 3, 4, -16, "#6b4626", 1.8);
        g.save();
        g.translate(4.2, -16.5);
        g.rotate(0.23);
        roundRect(g, -4.5, -2.6, 9, 5.2, 1);
        fillInked(g, "#9aa3ab", 0.8);
        g.restore();
        this.marks.tip = this.#mark(4.2, -16.5);
        break;
      case "club":
        stick(g, -0.2, 1, 5.8, -19, "#6b4626", 3.6);
        g.beginPath();
        g.arc(6.3, -20, 4.2, 0, Math.PI * 2);
        fillInked(g, "#6b4626");
        g.fillStyle = "#d9cfb8";
        for (const [a, b] of [
          [2.8, -22],
          [8.8, -21],
          [5.8, -24.5],
        ] as const) {
          g.beginPath();
          g.moveTo(a, b);
          g.lineTo(a + 1, b - 2.5);
          g.lineTo(a + 2, b);
          g.fill();
        }
        this.marks.tip = this.#mark(6.3, -20);
        break;
      case "scythe":
        stick(g, -0.6, 14, 1, -24, "#4a3a2a", 1.6);
        g.beginPath();
        g.moveTo(0.8, -24);
        g.quadraticCurveTo(10, -27.5, 15.5, -19);
        g.quadraticCurveTo(9, -23.2, 1, -21);
        g.closePath();
        fillInked(g, "#d5dbe0", 0.7);
        this.marks.tip = this.#mark(15, -19.5);
        break;
      case "claws":
        for (const [dx, dy] of [
          [1.4, -0.8],
          [1.8, 0.6],
          [1.2, 1.8],
        ] as const)
          line(g, dx, dy, dx + 3.2, dy - 1.6, "#efe6cf", 0.8);
        break;
      case "fork":
        stick(g, -0.2, 13, 2.3, -23, wood, 1.8);
        line(g, -1.2, -23, 5.8, -24, "#9aa0a6", 1.4);
        for (const fx of [-1.2, 2.3, 5.8]) line(g, fx, -23.5, fx + 0.3, -29, "#9aa0a6", 1.3);
        this.marks.tip = this.#mark(2.5, -29);
        break;
      case "pike":
        stick(g, -3.2, 13, 5.8, -33, wood, 1.8);
        g.beginPath();
        g.moveTo(4.8, -32);
        g.lineTo(7.3, -40);
        g.lineTo(8, -31.5);
        fillInked(g, "#d5dbe0", 0.6);
        this.marks.tip = this.#mark(7.3, -40);
        break;
      case "spear":
      case "javelin": {
        const k = w === "javelin" ? 0.8 : 1;
        stick(g, -2.2 * k, 9 * k, 3.8 * k, -21 * k, wood, 1.6);
        g.beginPath();
        g.moveTo(2.8 * k, -20 * k);
        g.lineTo(4.8 * k, -27 * k);
        g.lineTo(5.4 * k, -19.5 * k);
        fillInked(g, "#c7ccd1", 0.6);
        this.marks.tip = this.#mark(4.8 * k, -27 * k);
        break;
      }
      case "lance":
        stick(g, -15.2, 4, 24.8, -7, "#c9a46a", 2.4);
        g.beginPath();
        g.moveTo(23.8, -9.2);
        g.lineTo(30.8, -8.4);
        g.lineTo(24.3, -4.8);
        fillInked(g, steel, 0.6);
        if (L.tabard || L.caparison) {
          g.beginPath();
          g.moveTo(19.8, -6);
          g.lineTo(13.8, -13);
          g.lineTo(15.8, -7.6);
          g.lineTo(11.8, -9);
          g.lineTo(13.8, -4.5);
          g.closePath();
          fillInked(g, L.tabard ?? L.caparison ?? "#888", 0.6);
        }
        this.marks.tip = this.#mark(30.8, -8.4);
        break;
      case "bow": {
        g.save();
        g.strokeStyle = INK;
        g.lineWidth = 3.4;
        g.beginPath();
        g.arc(-2.2, -2, 11, -1.15, 1.15);
        g.stroke();
        g.strokeStyle = wood;
        g.lineWidth = 2;
        g.stroke();
        g.restore();
        const pull = P.draw * 7;
        g.strokeStyle = "#eee";
        g.lineWidth = 0.7;
        g.beginPath();
        g.moveTo(2.3, -12);
        g.lineTo(2.3 - pull, -2);
        g.lineTo(2.3, 8);
        g.stroke();
        if (P.draw > 0.05) {
          line(g, 2.3 - pull, -2, 12, -2, "#c9a46a", 0.9);
          g.fillStyle = "#d5dbe0";
          g.beginPath();
          g.moveTo(12, -3.2);
          g.lineTo(14.6, -2);
          g.lineTo(12, -0.8);
          g.fill();
        }
        this.marks.tip = this.#mark(12, -2);
        break;
      }
      case "sling":
        line(g, -0.2, 0, 5.8, -11, "#a07a50", 1.2);
        g.beginPath();
        g.arc(5.8, -11, 2, 0, Math.PI * 2);
        fillInked(g, "#9a9a9a", 0.5);
        this.marks.tip = this.#mark(5.8, -11);
        break;
      case "rock":
        g.beginPath();
        g.arc(2.8, -7, 5.5, 0, Math.PI * 2);
        fillInked(g, "#8a8f8a");
        g.fillStyle = "rgba(255,255,255,.25)";
        disc(g, 1.3, -9, 1.8);
        this.marks.tip = this.#mark(2.8, -7);
        break;
      case "staff": {
        stick(g, -0.4, 14, 0.4, -22, "#5a3a22", 1.8);
        const orb = L.orb ?? "#8fd0ff";
        g.save();
        g.shadowColor = orb;
        g.shadowBlur = 6;
        g.beginPath();
        g.arc(0.4, -24.4, 2.5, 0, Math.PI * 2);
        fillInked(g, orb, 0.6);
        g.restore();
        g.fillStyle = "rgba(255,255,255,.7)";
        disc(g, -0.3, -25.2, 0.8);
        this.marks.tip = this.#mark(0.4, -24.4);
        break;
      }
      case "banner":
        this.banner();
        break;
    }
  }

  /** The hero's banner: pole and swallow-tailed cloth that flutters. */
  banner(): void {
    const { g, L, P } = this;
    stick(g, -0.2, 15, -0.2, -36, "#6b4a2a", 1.8);
    const ph = P.t * Math.PI * 2;
    const w = (k: number) => Math.sin(ph + k * 1.7) * 1.1;
    const pts: [number, number][] = [
      [-0.2, -36],
      [9, -36.5 + w(1)],
      [19, -35 + w(2)],
      [15, -30.5 + w(2.5)],
      [19, -26 + w(3)],
      [9, -26.5 + w(1.5)],
      [-0.2, -26],
    ];
    if (this.mask) g.globalCompositeOperation = "source-over";
    g.beginPath();
    for (const [i, [x, y]] of pts.entries()) {
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    if (this.mask) {
      g.fillStyle = "#ffffff";
      g.fill();
    } else fillInked(g, L.flag ?? "#e8e8e8", 0.7);
    g.save();
    g.beginPath();
    for (const [i, [x, y]] of pts.entries()) {
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
    g.clip();
    g.fillStyle = this.mask ? "#d0d0d0" : "rgba(0,0,0,.12)";
    g.fillRect(-1, -29 + w(1.2), 22, 3.5);
    if (isCharge(L.charge))
      drawCharge(g, L.charge, this.mask ? "#9a9a9a" : "#8a8a8a", 7.5, -31 + w(1), 6);
    g.restore();
    if (this.mask) g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.arc(-0.2, -37, 1.6, 0, Math.PI * 2);
    fillInked(g, "#e2bd57", 0.5);
    this.marks.tip = this.#mark(9, -31);
  }

  shield(): void {
    const { g, L, P } = this;
    const x = 1.5 + P.guard * 2.5;
    const y = -17 - P.guard * 4;
    const field = L.shield ?? "#777";
    const chargeName = L.shieldCharge ?? L.charge;
    const charge = isCharge(chargeName) ? chargeName : null;
    if (L.shieldShape === "round") {
      g.beginPath();
      g.arc(x, y, 6.6, 0, Math.PI * 2);
      fillInked(g, field, 0.9);
      g.save();
      g.beginPath();
      g.arc(x, y, 6.6, 0, Math.PI * 2);
      g.clip();
      if (charge) drawCharge(g, charge, L.chargeColor ?? "#e2bd57", x, y, 8);
      else {
        g.fillStyle = shade(field, -30);
        g.beginPath();
        g.moveTo(x, y);
        g.arc(x, y, 7, -Math.PI / 2, 0);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(x, y);
        g.arc(x, y, 7, Math.PI / 2, Math.PI);
        g.closePath();
        g.fill();
      }
      g.restore();
      g.beginPath();
      g.arc(x, y, 6.6, 0, Math.PI * 2);
      g.strokeStyle = L.trim ?? "#9aa0a6";
      g.lineWidth = 1.1;
      g.stroke();
      g.beginPath();
      g.arc(x, y, 7.2, 0, Math.PI * 2);
      inked(g, 0.8);
      g.beginPath();
      g.arc(x, y, 1.6, 0, Math.PI * 2);
      fillInked(g, "#c9ced3", 0.5);
      return;
    }
    drawShield(g, { field, charge, tincture: L.chargeColor ?? "#e2bd57" }, x, y, 10, 12.5, 0.9);
  }
}
