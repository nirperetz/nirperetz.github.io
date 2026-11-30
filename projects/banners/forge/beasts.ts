import { type Ctx, disc, fillInked, INK, line, shade, stick } from "../src/view/art/ink";
import type { Look } from "./look";

/**
 * Mythical bodies for the forge: dragons, griffins and hydras, plus the bull and lizard heads and
 * the tail that dress an ordinary figure as a minotaur or a kobold. Same conventions as
 * figure.ts: figure units, feet on (0, 0), y down, facing right.
 */

type Point = { x: number; y: number };

/** The parts of a pose the beast painters read. */
export interface BeastPose {
  t: number;
  /** Leg angles: back-far, back-near, front-far, front-near. */
  gait: [number, number, number, number];
  /** Wing beat: -1 raised high, 0 spread, 1 swept down. */
  wing: number;
  /** Mouth open, 0..1. */
  jaw: number;
  /** Neck thrust forward and down, -1..1. */
  neck: number;
  /** Sinks to the ground (death), 0..1. */
  fall: number;
}

/** Where the painter left the mouth and chest, for effects drawn on top. */
export interface BeastMarks {
  mouth: Point;
  chest: Point;
}

type Mark = (x: number, y: number) => Point;

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Points along a quadratic curve. */
function curve(p0: Point, p1: Point, p2: Point, steps = 12): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    const u = 1 - t;
    return {
      x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
      y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
    };
  });
}

/** A limb or tail that narrows from w0 to w1 along a centre line. */
function taper(g: Ctx, pts: Point[], w0: number, w1: number, color: string, ink = 1): void {
  const left: Point[] = [];
  const right: Point[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)] ?? p;
    const b = pts[Math.min(pts.length - 1, i + 1)] ?? p;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const nx = -(b.y - a.y) / len;
    const ny = (b.x - a.x) / len;
    const w = lerp(w0, w1, i / Math.max(1, pts.length - 1)) / 2;
    left.push({ x: p.x + nx * w, y: p.y + ny * w });
    right.push({ x: p.x - nx * w, y: p.y - ny * w });
  });
  g.beginPath();
  for (const p of left) g.lineTo(p.x, p.y);
  for (const p of right.reverse()) g.lineTo(p.x, p.y);
  g.closePath();
  fillInked(g, color, ink);
}

/** A leg from the hip, swinging with the gait, with claws or talons at the foot. */
function leg(
  g: Ctx,
  hip: Point,
  length: number,
  angle: number,
  fall: number,
  color: string,
  width: number,
  claw: string,
): void {
  const ex = hip.x + Math.sin(angle) * length * 0.5 - fall * 2;
  const ey = hip.y + Math.cos(angle) * length * (1 - fall * 0.55);
  const knee = { x: (hip.x + ex) / 2 + 1.5, y: (hip.y + ey) / 2 };
  taper(g, [hip, knee, { x: ex, y: ey }], width, width * 0.6, color, 0.9);
  g.fillStyle = claw;
  for (const d of [-1, 0, 1]) {
    g.beginPath();
    g.moveTo(ex + d * 1.3 - 0.6, ey - 0.4);
    g.lineTo(ex + d * 1.3 + 2.4, ey + 0.9);
    g.lineTo(ex + d * 1.3 - 0.4, ey + 1.2);
    g.closePath();
    g.fill();
  }
}

/**
 * A wing rooted at the origin, reaching up and back. `feather` paints primaries instead of a
 * bat-like membrane.
 */
function wing(
  g: Ctx,
  root: Point,
  beat: number,
  size: number,
  color: string,
  bone: string,
  feather: boolean,
): void {
  g.save();
  g.translate(root.x, root.y);
  g.rotate(-beat * 0.95 - (feather ? 0.05 : 0.45));
  // A downstroke is seen edge-on, so the wing shortens as it sweeps down.
  g.scale(size, size * (1 - Math.max(0, beat) * 0.45));
  const elbow = feather ? { x: -9, y: -20 } : { x: -6, y: -25 };
  const tips: Point[] = feather
    ? [
        { x: -30, y: -24 },
        { x: -36, y: -14 },
        { x: -34, y: -4 },
        { x: -26, y: 3 },
        { x: -16, y: 6 },
      ]
    : [
        { x: -38, y: -31 },
        { x: -46, y: -16 },
        { x: -41, y: -1 },
        { x: -27, y: 7 },
      ];
  g.beginPath();
  g.moveTo(3, 2);
  g.lineTo(elbow.x, elbow.y);
  const first = tips[0] as Point;
  g.lineTo(first.x, first.y);
  for (let i = 1; i < tips.length; i++) {
    const a = tips[i - 1] as Point;
    const b = tips[i] as Point;
    if (feather) g.lineTo(b.x, b.y);
    else g.quadraticCurveTo((a.x + b.x) / 2 + 5, (a.y + b.y) / 2 + 2, b.x, b.y);
  }
  g.quadraticCurveTo(-6, 8, 3, 4);
  g.closePath();
  fillInked(g, color, 1);
  if (feather) {
    g.save();
    g.strokeStyle = shade(color, -45);
    g.lineWidth = 0.8;
    for (const tip of tips) {
      g.beginPath();
      g.moveTo(lerp(elbow.x, 0, 0.3), lerp(elbow.y, 0, 0.3));
      g.lineTo(lerp(tip.x, elbow.x, 0.08), lerp(tip.y, elbow.y, 0.08));
      g.stroke();
    }
    g.restore();
    // a band of covert feathers along the leading edge
    g.beginPath();
    g.moveTo(3, 2);
    g.lineTo(elbow.x, elbow.y);
    g.lineTo(first.x * 0.75, first.y * 0.9);
    g.quadraticCurveTo(-14, -6, -2, 4);
    g.closePath();
    fillInked(g, shade(color, 22), 0.6);
  } else {
    stick(g, 2, 1, elbow.x, elbow.y, bone, 2.2);
    for (const tip of tips) line(g, elbow.x, elbow.y, tip.x, tip.y, bone, 1.1);
    disc(g, elbow.x, elbow.y, 1.2);
  }
  g.restore();
}

/** Back spines or a crest of plates along a curve. */
function spines(g: Ctx, pts: Point[], size: number, color: string): void {
  for (let i = 1; i < pts.length - 1; i += 2) {
    const p = pts[i] as Point;
    const q = pts[i + 1] as Point;
    const dx = q.x - p.x;
    const dy = q.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = dy / len;
    const ny = -dx / len;
    const s = size * (1 - Math.abs(i / pts.length - 0.45));
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(p.x + nx * s - dx * 0.3, p.y + ny * s - dy * 0.3);
    g.lineTo(q.x, q.y);
    g.closePath();
    fillInked(g, color, 0.6);
  }
}

/** A reptile head at the origin, snout to the right; returns the mouth in local units. */
function reptileHead(
  g: Ctx,
  size: number,
  jaw: number,
  skin: string,
  belly: string,
  horn: string | null,
  eye: string,
): Point {
  g.save();
  g.scale(size, size);
  if (horn) {
    for (const [dx, k] of [
      [-1.5, 0.85],
      [0, 1],
    ] as const) {
      g.beginPath();
      g.moveTo(-5 + dx, -3);
      g.quadraticCurveTo(-11 + dx, -7 * k, -15 + dx, -12 * k);
      g.quadraticCurveTo(-6 + dx, -9, 0 + dx, -5.5);
      g.closePath();
      fillInked(g, dx ? shade(horn, -30) : horn, 0.7);
    }
  }
  // lower jaw hinges open below the skull
  g.save();
  g.translate(-4, 1);
  g.rotate(jaw * 0.65);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(15, 0.4);
  g.quadraticCurveTo(15, 2.6, 13, 3);
  g.lineTo(1, 4.4);
  g.closePath();
  fillInked(g, belly, 0.8);
  if (jaw > 0.2) {
    g.fillStyle = "#f4ecd8";
    for (let x = 4; x < 14; x += 2.6) {
      g.beginPath();
      g.moveTo(x, 0.4);
      g.lineTo(x + 0.8, -1.4);
      g.lineTo(x + 1.6, 0.4);
      g.fill();
    }
  }
  g.restore();
  // mouth glow when it opens
  if (jaw > 0.2) {
    g.fillStyle = `rgba(255,140,40,${0.6 * jaw})`;
    g.beginPath();
    g.moveTo(-3, 1);
    g.lineTo(13, 1);
    g.lineTo(11, 1 + jaw * 6);
    g.closePath();
    g.fill();
  }
  // skull and snout
  g.beginPath();
  g.moveTo(-7, -2);
  g.quadraticCurveTo(-6, -7, 0, -6.6);
  g.quadraticCurveTo(6, -5.6, 13.5, -2.6);
  g.quadraticCurveTo(16, -1.2, 15, 1.2);
  g.lineTo(-4, 1.6);
  g.quadraticCurveTo(-7.5, 1.5, -7, -2);
  g.closePath();
  fillInked(g, skin, 0.9);
  // brow ridge, eye, nostril, cheek scales
  g.beginPath();
  g.moveTo(-1.5, -6.6);
  g.quadraticCurveTo(2.5, -8.2, 5, -5.4);
  g.quadraticCurveTo(2, -5.6, -1.5, -5.4);
  fillInked(g, shade(skin, -28), 0.5);
  g.fillStyle = eye;
  disc(g, 2.2, -4.2, 1.15);
  g.fillStyle = INK;
  g.fillRect(2, -5.1, 0.5, 1.8);
  disc(g, 13, -1.8, 0.55);
  g.fillStyle = "rgba(0,0,0,.14)";
  g.beginPath();
  g.ellipse(-2, -1, 3.5, 2.2, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  return { x: 15 * size, y: (1 + jaw * 2) * size };
}

// ------------------------------------------------------------------ dragon

/** A great dragon: four legs, bat wings, a long neck and fire. About twice a horse. */
export function paintDragon(
  g: Ctx,
  L: Look,
  P: BeastPose,
  mark: Mark,
  options: { wings: boolean; scale?: number } = { wings: true },
): BeastMarks {
  const s = options.scale ?? 1;
  g.save();
  // A free dragon stands a little back from its hex centre, so its fire has room in the frame.
  const shift = options.wings ? -7 : 0;
  g.translate(shift * s, 0);
  g.scale(s, s);
  const skin = L.body ?? "#8a2a22";
  const belly = L.trim ?? "#e0b070";
  const membrane = L.wings ?? shade(skin, -10);
  const dark = shade(skin, -38);
  const sway = Math.sin(P.t * Math.PI * 2);
  const sink = P.fall * 7;

  // far wing and far legs sit behind the body
  if (options.wings)
    wing(g, { x: 3, y: -34 + sink }, P.wing * 0.8 - 0.25, 1.05, shade(membrane, -35), dark, false);
  leg(g, { x: -13, y: -18 + sink }, 18, P.gait[0], P.fall, dark, 6.5, "#efe6cf");
  leg(g, { x: 11, y: -18 + sink }, 18, P.gait[2], P.fall, dark, 5.5, "#efe6cf");

  // tail
  const tail = curve(
    { x: -18, y: -25 + sink },
    { x: -38, y: -24 + sway * 2 + sink },
    { x: -44, y: -6 + sway * 3 + sink * 0.4 },
  );
  taper(g, tail, 11, 2, skin);
  spines(g, tail, 3.2, dark);
  const tip = tail[tail.length - 1] as Point;
  g.beginPath();
  g.moveTo(tip.x, tip.y);
  g.lineTo(tip.x - 5, tip.y + 3);
  g.lineTo(tip.x - 1, tip.y + 7);
  g.lineTo(tip.x + 2.5, tip.y + 2);
  g.closePath();
  fillInked(g, dark, 0.7);

  // body
  g.beginPath();
  g.ellipse(-2, -25 + sink, 21, 11, -0.04, 0, Math.PI * 2);
  fillInked(g, skin);
  g.beginPath();
  g.ellipse(0, -18.5 + sink, 16, 4.5, 0, 0, Math.PI);
  fillInked(g, belly, 0.6);
  g.save();
  g.strokeStyle = shade(belly, -35);
  g.lineWidth = 0.6;
  for (let x = -12; x <= 12; x += 3.5)
    line(g, x, -18 + sink, x + 0.6, -14.6 + sink, shade(belly, -35), 0.6);
  g.restore();
  spines(
    g,
    curve({ x: -18, y: -32 + sink }, { x: -2, y: -40 + sink }, { x: 14, y: -33 + sink }, 10),
    4.2,
    dark,
  );

  // neck and head
  const nk = P.neck;
  const base = { x: 13, y: -30 + sink };
  const head = { x: 24 + nk * 9, y: -49 + nk * 9 + sink * 1.6 + sway * 0.6 };
  const neck = curve(base, { x: 26 + nk * 2, y: -34 + sink }, head, 10);
  taper(g, neck, 12, 7, skin);
  spines(g, neck, 2.6, dark);
  g.save();
  g.translate(head.x, head.y);
  g.rotate(0.18 + nk * 0.22 + P.fall * 0.5);
  const mouth = reptileHead(
    g,
    1.25,
    P.jaw,
    skin,
    belly,
    L.horns ?? "#efe6cf",
    L.eyeGlow ?? "#ffd24a",
  );
  g.restore();
  const ang = 0.18 + nk * 0.22 + P.fall * 0.5;
  const mx = head.x + Math.cos(ang) * mouth.x - Math.sin(ang) * mouth.y;
  const my = head.y + Math.sin(ang) * mouth.x + Math.cos(ang) * mouth.y;

  // near legs and wing in front
  leg(g, { x: -9, y: -19 + sink }, 18, P.gait[1], P.fall, skin, 7, "#efe6cf");
  leg(g, { x: 14, y: -19 + sink }, 18, P.gait[3], P.fall, skin, 6, "#efe6cf");
  if (options.wings) wing(g, { x: -3, y: -31 + sink }, P.wing, 1.15, membrane, dark, false);
  g.restore();
  return { mouth: mark((mx + shift) * s, my * s), chest: mark((6 + shift) * s, -24 * s) };
}

// ------------------------------------------------------------------ griffin

/** A griffin: a lion's hindquarters, an eagle's head, wings and talons. */
export function paintGriffin(g: Ctx, L: Look, P: BeastPose, mark: Mark): BeastMarks {
  const fur = L.body ?? "#b98a4a";
  const plumage = L.wings ?? "#7a5230";
  const head = L.skin ?? "#f1ece0";
  const talon = "#e8b440";
  const dark = shade(fur, -32);
  const sway = Math.sin(P.t * Math.PI * 2);
  const sink = P.fall * 6;

  wing(g, { x: 2, y: -24 + sink }, P.wing * 0.85 - 0.1, 0.78, shade(plumage, -30), INK, true);
  leg(g, { x: -12, y: -14 + sink }, 14, P.gait[0], P.fall, dark, 5, INK);
  leg(g, { x: 9, y: -14 + sink }, 14, P.gait[2], P.fall, shade(talon, -30), 3, INK);

  // lion's tail with a tuft
  const tail = curve(
    { x: -15, y: -20 + sink },
    { x: -26, y: -24 + sway * 2 + sink },
    { x: -28, y: -10 + sway * 3 + sink * 0.5 },
  );
  taper(g, tail, 3, 1.6, fur, 0.8);
  const end = tail[tail.length - 1] as Point;
  g.beginPath();
  g.ellipse(end.x, end.y + 1, 2.4, 3.6, 0.2, 0, Math.PI * 2);
  fillInked(g, dark, 0.6);

  // body: fur behind, feathered breast in front
  g.beginPath();
  g.ellipse(-3, -19 + sink, 15, 8, 0, 0, Math.PI * 2);
  fillInked(g, fur);
  g.beginPath();
  g.ellipse(7, -21 + sink, 8.5, 8.5, 0, 0, Math.PI * 2);
  fillInked(g, head, 0.8);
  g.save();
  g.strokeStyle = shade(head, -30);
  g.lineWidth = 0.6;
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.arc(7 + (i % 2) * 2, -24 + i * 2.6 + sink, 2.6, 0.2, Math.PI - 0.2);
    g.stroke();
  }
  g.restore();

  // neck and eagle head
  const nk = P.neck;
  const hx = 13 + nk * 7;
  const hy = -32 + nk * 7 + sink * 1.4 + sway * 0.4;
  taper(
    g,
    [
      { x: 7, y: -24 + sink },
      { x: (7 + hx) / 2 + 1, y: (hy - 24 + sink) / 2 },
      { x: hx, y: hy },
    ],
    9,
    7,
    head,
    0.8,
  );
  g.save();
  g.translate(hx, hy);
  g.rotate(nk * 0.3 + P.fall * 0.5);
  g.beginPath();
  g.arc(0, 0, 5.4, 0, Math.PI * 2);
  fillInked(g, head, 0.9);
  // ear tufts
  g.beginPath();
  g.moveTo(-3, -4);
  g.lineTo(-7, -9);
  g.lineTo(-1, -5);
  g.closePath();
  fillInked(g, head, 0.6);
  // hooked beak, opening with the jaw
  g.beginPath();
  g.moveTo(3.5, -2.6);
  g.quadraticCurveTo(10.5, -3, 10, 2.4);
  g.quadraticCurveTo(8, 0, 4, 0.4 + P.jaw);
  g.closePath();
  fillInked(g, talon, 0.8);
  if (P.jaw > 0.1) {
    g.beginPath();
    g.moveTo(4, 1 + P.jaw);
    g.lineTo(8.5, 1.4 + P.jaw * 2.2);
    g.lineTo(4, 2.6 + P.jaw * 1.5);
    g.closePath();
    fillInked(g, talon, 0.6);
  }
  g.fillStyle = L.eyeGlow ?? INK;
  disc(g, 2, -1.6, 1);
  line(g, 0.4, -3.2, 3.6, -2.8, INK, 0.7);
  g.restore();
  const ang = nk * 0.3 + P.fall * 0.5;
  const mouth = { x: hx + Math.cos(ang) * 10, y: hy + Math.sin(ang) * 10 };

  leg(g, { x: -9, y: -14 + sink }, 14, P.gait[1], P.fall, fur, 5.5, INK);
  leg(g, { x: 11, y: -15 + sink }, 15, P.gait[3], P.fall, talon, 3.2, INK);
  wing(g, { x: -1, y: -23 + sink }, P.wing, 0.85, plumage, INK, true);
  return { mouth: mark(mouth.x, mouth.y), chest: mark(6, -20) };
}

// ------------------------------------------------------------------ hydra

/** A hydra: a squat serpent body on stubby legs and a fan of heads on long necks. */
export function paintHydra(g: Ctx, L: Look, P: BeastPose, mark: Mark): BeastMarks {
  const skin = L.body ?? "#4a7a3a";
  const belly = L.trim ?? "#c9c47a";
  const dark = shade(skin, -35);
  const count = Math.max(3, Math.min(7, L.heads ?? 5));
  const sink = P.fall * 6;
  const sway = Math.sin(P.t * Math.PI * 2);

  leg(g, { x: -12, y: -10 + sink }, 10, P.gait[0], P.fall, dark, 6, "#efe6cf");
  leg(g, { x: 8, y: -10 + sink }, 10, P.gait[2], P.fall, dark, 6, "#efe6cf");
  const tail = curve(
    { x: -16, y: -14 + sink },
    { x: -30, y: -12 + sway * 2 + sink },
    { x: -34, y: -2 + sink * 0.3 },
  );
  taper(g, tail, 9, 1.5, skin);

  // The heads fan from the shoulders; the far ones are drawn first, darker.
  const necks: { base: Point; head: Point; ang: number; far: boolean; i: number }[] = [];
  for (let i = 0; i < count; i++) {
    const k = i / (count - 1);
    const phase = Math.sin(P.t * Math.PI * 2 + i * 1.7);
    const reach = P.neck * (0.6 + 0.4 * ((i * 0.37) % 1));
    necks.push({
      i,
      far: i % 2 === 0,
      base: { x: -2 + k * 12, y: -22 + sink },
      head: {
        x: -12 + k * 36 + reach * 10 + phase * 1.2,
        y: -44 + Math.abs(k - 0.55) * 18 + reach * 8 + phase * 1.6 + sink * 1.8,
      },
      ang: -0.5 + k * 0.9 + reach * 0.25 + P.fall * 0.6,
    });
  }
  const drawNeck = (n: (typeof necks)[number]) => {
    const color = n.far ? shade(skin, -22) : skin;
    const mid = { x: (n.base.x + n.head.x) / 2 - 4, y: (n.base.y + n.head.y) / 2 + 2 };
    taper(g, curve(n.base, mid, n.head, 8), 6.5, 4.2, color, 0.8);
    g.save();
    g.translate(n.head.x, n.head.y);
    g.rotate(n.ang);
    reptileHead(
      g,
      0.62,
      P.jaw * (0.6 + 0.4 * (n.i % 2)),
      color,
      belly,
      null,
      L.eyeGlow ?? "#f5e05a",
    );
    g.restore();
  };
  for (const n of necks) if (n.far) drawNeck(n);

  g.beginPath();
  g.ellipse(-4, -15 + sink, 18, 10, 0, 0, Math.PI * 2);
  fillInked(g, skin);
  g.beginPath();
  g.ellipse(-3, -9 + sink, 14, 3.5, 0, 0, Math.PI);
  fillInked(g, belly, 0.6);
  g.fillStyle = "rgba(0,0,0,.12)";
  for (let i = 0; i < 9; i++) disc(g, -16 + i * 3.8, -17 - (i % 2) * 3 + sink, 1.2);
  leg(g, { x: -9, y: -10 + sink }, 10, P.gait[1], P.fall, skin, 6.5, "#efe6cf");
  leg(g, { x: 11, y: -10 + sink }, 10, P.gait[3], P.fall, skin, 6.5, "#efe6cf");

  for (const n of necks) if (!n.far) drawNeck(n);
  const lead = necks[necks.length - 2] ?? necks[0];
  const mouth = lead
    ? { x: lead.head.x + Math.cos(lead.ang) * 9, y: lead.head.y + Math.sin(lead.ang) * 9 }
    : { x: 20, y: -30 };
  return { mouth: mark(mouth.x, mouth.y), chest: mark(4, -18) };
}

// ------------------------------------------------------------------ heads and tails for people

/** A bull's head for a minotaur, replacing the human head at (0, -30). */
export function bullHead(g: Ctx, L: Look, r: number): void {
  const hide = L.skin ?? "#6a4428";
  const horn = L.horns ?? "#efe6cf";
  for (const [d, c] of [
    [-1, shade(horn, -25)],
    [1, horn],
  ] as const) {
    g.beginPath();
    g.moveTo(-1 + d * 2.4, -34.5);
    g.quadraticCurveTo(-1 + d * 9, -35, d * 7 - 4, -43.5);
    g.quadraticCurveTo(-1 + d * 6.5, -37.4, -1 + d * 1, -36.6);
    g.closePath();
    fillInked(g, c, 0.7);
  }
  g.beginPath();
  g.ellipse(0, -31, r + 0.6, r + 0.2, 0, 0, Math.PI * 2);
  fillInked(g, hide);
  // ear
  g.beginPath();
  g.ellipse(-4.6, -32.5, 3.2, 1.6, -0.5, 0, Math.PI * 2);
  fillInked(g, shade(hide, -20), 0.6);
  // long muzzle, pale nose, ring
  g.beginPath();
  g.moveTo(1, -33);
  g.quadraticCurveTo(8, -32, 9.5, -27.5);
  g.quadraticCurveTo(9, -24.4, 4, -24.6);
  g.quadraticCurveTo(0.5, -26, 1, -33);
  fillInked(g, hide);
  g.beginPath();
  g.ellipse(7.2, -26.6, 2.9, 2.3, 0.2, 0, Math.PI * 2);
  fillInked(g, shade(hide, 45), 0.6);
  g.fillStyle = INK;
  disc(g, 8.4, -27, 0.6);
  g.strokeStyle = "#d9b24a";
  g.lineWidth = 0.8;
  g.beginPath();
  g.arc(8, -24.8, 1.4, 0, Math.PI * 2);
  g.stroke();
  // brow and a red eye
  g.fillStyle = L.eyeGlow ?? "#c23a2e";
  disc(g, 2.4, -31.8, 0.95);
  line(g, 0.6, -33.4, 4.4, -32.6, INK, 0.9);
  if (L.fur) {
    g.beginPath();
    g.moveTo(-6.6, -27);
    g.quadraticCurveTo(-3, -22, 2, -24);
    g.lineTo(-1, -27);
    g.closePath();
    fillInked(g, L.fur, 0.6);
  }
}

/** A lizard's head for a kobold: a long snout and a frill, replacing the head at (0, -30). */
export function lizardHead(g: Ctx, L: Look, r: number): void {
  const skin = L.skin ?? "#7a9a4a";
  if (L.crest) {
    g.beginPath();
    g.moveTo(-5, -32);
    for (let i = 0; i < 4; i++) g.lineTo(-8 - i * 0.6, -34 - i * 2.2 + (i % 2) * 1.2);
    g.lineTo(-2, -36);
    g.closePath();
    fillInked(g, L.crest, 0.6);
  }
  g.beginPath();
  g.ellipse(-0.5, -31, r - 0.3, r - 0.8, 0, 0, Math.PI * 2);
  fillInked(g, skin);
  g.beginPath();
  g.moveTo(1, -33.4);
  g.quadraticCurveTo(7.5, -33, 10, -29.6);
  g.lineTo(9.4, -28.2);
  g.lineTo(2, -27.4);
  g.closePath();
  fillInked(g, skin, 0.8);
  line(g, 3, -29, 9.6, -29, shade(skin, -55), 0.6);
  g.fillStyle = L.eyeGlow ?? "#f5d34a";
  disc(g, 1.8, -32.4, 1.05);
  g.fillStyle = INK;
  g.fillRect(1.6, -33.3, 0.45, 1.8);
  disc(g, 9, -31, 0.4);
  g.fillStyle = "rgba(0,0,0,.14)";
  for (let i = 0; i < 4; i++) disc(g, -3 + i * 1.6, -28.8 + (i % 2) * 0.8, 0.5);
}

/** A thick reptile tail behind a kobold or a lizard-man. */
export function reptileTail(g: Ctx, color: string, t: number): void {
  const sway = Math.sin(t * Math.PI * 2);
  taper(
    g,
    curve({ x: -3, y: -13 }, { x: -12, y: -8 + sway }, { x: -17, y: -1 + sway * 1.5 }, 8),
    5,
    1.2,
    color,
    0.8,
  );
}
