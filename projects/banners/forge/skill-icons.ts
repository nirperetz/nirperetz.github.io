import { CHARGES, type Charge } from "../src/content/types";
import { drawCharge } from "../src/view/art/heraldry";
import { context2d, disc, INK, makeCanvas } from "../src/view/art/ink";

/**
 * Icons for skills (a heater shield in the branch's colour) and spells (a round medallion in
 * the spell's colour), each with one bold glyph. Drawn on a 128 px canvas, like the hand-made
 * ones they sit beside.
 */

type G = CanvasRenderingContext2D;
export type Glyph = (g: G, color: string) => void;

const LIGHT = "#f4ecd8";

/** Fills the current path in `color` with a thick ink rim. */
function ink(g: G, color: string, width = 3.2): void {
  g.lineJoin = "round";
  g.lineWidth = width;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = color;
  g.fill();
}

const poly = (g: G, pts: [number, number][]) => {
  g.beginPath();
  for (const [i, [x, y]] of pts.entries()) {
    if (i) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.closePath();
};

/** A heraldic charge drawn in ink first, then in colour, so it has the same rim. */
function charge(g: G, c: Charge, color: string, size = 62): void {
  for (const [dx, dy] of [
    [-2, 0],
    [2, 0],
    [0, -2],
    [0, 2],
    [-1.5, -1.5],
    [1.5, 1.5],
    [-1.5, 1.5],
    [1.5, -1.5],
  ] as const) {
    g.save();
    g.translate(dx, dy);
    drawCharge(g, c, INK, 64, 62, size);
    g.restore();
  }
  drawCharge(g, c, color, 64, 62, size);
}

export const GLYPHS: Record<string, Glyph> = {
  sword: (g) => {
    poly(g, [
      [61, 30],
      [67, 30],
      [67, 78],
      [64, 84],
      [61, 78],
    ]);
    ink(g, "#e4e8ec");
    poly(g, [
      [48, 78],
      [80, 78],
      [80, 84],
      [48, 84],
    ]);
    ink(g, "#c9a23a");
    poly(g, [
      [61, 84],
      [67, 84],
      [67, 98],
      [61, 98],
    ]);
    ink(g, "#7a5230");
  },
  swords: (g) => {
    for (const d of [-1, 1]) {
      g.save();
      g.translate(64, 64);
      g.rotate(d * 0.62);
      g.translate(-64, -64);
      GLYPHS.sword?.(g, "");
      g.restore();
    }
  },
  bow: (g) => {
    g.beginPath();
    g.moveTo(48, 30);
    g.quadraticCurveTo(88, 62, 48, 96);
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.stroke();
    g.lineWidth = 4;
    g.strokeStyle = "#a0703a";
    g.stroke();
    g.beginPath();
    g.moveTo(48, 30);
    g.lineTo(48, 96);
    g.lineWidth = 1.6;
    g.strokeStyle = LIGHT;
    g.stroke();
    poly(g, [
      [40, 63],
      [86, 63],
      [86, 60],
      [94, 64],
      [86, 68],
      [86, 65],
      [40, 65],
    ]);
    ink(g, "#e4e8ec", 2.4);
  },
  shield: (g, color) => {
    g.beginPath();
    g.moveTo(42, 34);
    g.lineTo(86, 34);
    g.lineTo(86, 62);
    g.quadraticCurveTo(84, 86, 64, 96);
    g.quadraticCurveTo(44, 86, 42, 62);
    g.closePath();
    ink(g, LIGHT);
    g.beginPath();
    g.moveTo(64, 34);
    g.lineTo(64, 96);
    g.moveTo(42, 56);
    g.lineTo(86, 56);
    g.lineWidth = 3;
    g.strokeStyle = color;
    g.stroke();
  },
  eye: (g) => {
    g.beginPath();
    g.moveTo(32, 64);
    g.quadraticCurveTo(64, 34, 96, 64);
    g.quadraticCurveTo(64, 94, 32, 64);
    ink(g, LIGHT);
    g.beginPath();
    g.arc(64, 64, 12, 0, Math.PI * 2);
    ink(g, "#3a7a3a");
    g.fillStyle = INK;
    disc(g, 64, 64, 5);
  },
  coins: (g) => {
    for (const [x, y] of [
      [48, 82],
      [80, 82],
      [64, 70],
      [64, 50],
    ] as const) {
      g.beginPath();
      g.ellipse(x, y, 18, 7, 0, 0, Math.PI * 2);
      ink(g, "#e8b440");
    }
  },
  boot: (g) => {
    poly(g, [
      [50, 32],
      [70, 32],
      [70, 74],
      [94, 82],
      [94, 94],
      [46, 94],
    ]);
    ink(g, "#8a5a32");
    poly(g, [
      [70, 36],
      [86, 30],
      [80, 42],
      [92, 40],
      [76, 52],
      [70, 50],
    ]);
    ink(g, LIGHT, 2.4);
  },
  drop: (g) => {
    g.beginPath();
    g.moveTo(64, 28);
    g.bezierCurveTo(76, 50, 88, 62, 88, 76);
    g.arc(64, 76, 24, 0, Math.PI);
    g.bezierCurveTo(40, 62, 52, 50, 64, 28);
    ink(g, "#c0302a");
    g.fillStyle = "rgba(255,255,255,.55)";
    g.beginPath();
    g.ellipse(54, 76, 4, 8, 0.3, 0, Math.PI * 2);
    g.fill();
  },
  flame: (g) => {
    g.beginPath();
    g.moveTo(64, 26);
    g.bezierCurveTo(84, 48, 92, 62, 88, 80);
    g.bezierCurveTo(84, 96, 44, 96, 40, 80);
    g.bezierCurveTo(36, 64, 48, 56, 52, 44);
    g.bezierCurveTo(58, 52, 60, 58, 62, 62);
    g.bezierCurveTo(66, 50, 68, 40, 64, 26);
    ink(g, "#f08a2a");
    g.beginPath();
    g.moveTo(64, 56);
    g.bezierCurveTo(74, 68, 76, 80, 64, 90);
    g.bezierCurveTo(52, 80, 56, 70, 64, 56);
    g.fillStyle = "#ffe08a";
    g.fill();
  },
  bolt: (g) => {
    poly(g, [
      [70, 26],
      [44, 70],
      [62, 70],
      [54, 100],
      [86, 52],
      [68, 52],
    ]);
    ink(g, "#ffe08a");
  },
  snowflake: (g) => {
    g.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      g.save();
      g.translate(64, 64);
      g.rotate((i * Math.PI) / 3);
      for (const [w, c] of [
        [9, INK],
        [5, LIGHT],
      ] as const) {
        g.lineWidth = w;
        g.strokeStyle = c;
        g.beginPath();
        g.moveTo(0, -32);
        g.lineTo(0, 32);
        for (const s of [-1, 1]) {
          g.moveTo(0, s * 20);
          g.lineTo(-9, s * 29);
          g.moveTo(0, s * 20);
          g.lineTo(9, s * 29);
        }
        g.stroke();
      }
      g.restore();
    }
  },
  heal: (g) => {
    poly(g, [
      [56, 34],
      [72, 34],
      [72, 56],
      [94, 56],
      [94, 72],
      [72, 72],
      [72, 94],
      [56, 94],
      [56, 72],
      [34, 72],
      [34, 56],
      [56, 56],
    ]);
    ink(g, "#a8f0a0");
  },
  tent: (g) => {
    poly(g, [
      [64, 30],
      [98, 92],
      [30, 92],
    ]);
    ink(g, LIGHT);
    poly(g, [
      [64, 62],
      [76, 92],
      [52, 92],
    ]);
    ink(g, "#5a3a22", 2);
    poly(g, [
      [60, 44],
      [68, 44],
      [68, 50],
      [74, 50],
      [74, 58],
      [68, 58],
      [68, 64],
      [60, 64],
      [60, 58],
      [54, 58],
      [54, 50],
      [60, 50],
    ]);
    g.fillStyle = "#c0302a";
    g.fill();
  },
  book: (g) => {
    poly(g, [
      [34, 40],
      [62, 46],
      [62, 96],
      [34, 90],
    ]);
    ink(g, LIGHT);
    poly(g, [
      [94, 40],
      [66, 46],
      [66, 96],
      [94, 90],
    ]);
    ink(g, LIGHT);
    g.strokeStyle = "rgba(40,30,20,.45)";
    g.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(40, 56 + i * 8);
      g.lineTo(56, 59 + i * 8);
      g.moveTo(72, 59 + i * 8);
      g.lineTo(88, 56 + i * 8);
      g.stroke();
    }
  },
  hourglass: (g) => {
    poly(g, [
      [42, 30],
      [86, 30],
      [86, 36],
      [66, 64],
      [86, 92],
      [86, 98],
      [42, 98],
      [42, 92],
      [62, 64],
      [42, 36],
    ]);
    ink(g, LIGHT);
    poly(g, [
      [50, 92],
      [78, 92],
      [64, 74],
    ]);
    g.fillStyle = "#e8b440";
    g.fill();
  },
  chain: (g) => {
    for (const [x, y, r] of [
      [48, 76, -0.8],
      [64, 62, 0.8],
      [80, 48, -0.8],
    ] as const) {
      g.beginPath();
      g.ellipse(x, y, 14, 8, r, 0, Math.PI * 2);
      g.lineWidth = 9;
      g.strokeStyle = INK;
      g.stroke();
      g.lineWidth = 5;
      g.strokeStyle = "#c9d0d8";
      g.stroke();
    }
  },
  wing: (g) => {
    g.beginPath();
    g.moveTo(40, 92);
    g.quadraticCurveTo(44, 40, 94, 30);
    g.quadraticCurveTo(88, 46, 92, 50);
    g.quadraticCurveTo(80, 56, 86, 62);
    g.quadraticCurveTo(72, 68, 76, 76);
    g.quadraticCurveTo(60, 80, 40, 92);
    ink(g, LIGHT);
  },
  scales: (g) => {
    g.lineCap = "round";
    for (const [w, c] of [
      [8, INK],
      [4, "#e8b440"],
    ] as const) {
      g.lineWidth = w;
      g.strokeStyle = c;
      g.beginPath();
      g.moveTo(64, 32);
      g.lineTo(64, 94);
      g.moveTo(36, 46);
      g.lineTo(92, 46);
      g.moveTo(50, 94);
      g.lineTo(78, 94);
      g.stroke();
    }
    for (const x of [40, 88]) {
      g.beginPath();
      g.arc(x, 70, 13, 0, Math.PI);
      g.closePath();
      ink(g, "#e8b440");
    }
  },
  horn: (g) => {
    g.beginPath();
    g.moveTo(34, 40);
    g.quadraticCurveTo(54, 98, 96, 84);
    g.quadraticCurveTo(98, 70, 90, 66);
    g.quadraticCurveTo(62, 72, 52, 34);
    g.closePath();
    ink(g, "#e8d8b0");
    g.beginPath();
    g.ellipse(43, 37, 10, 5, -0.4, 0, Math.PI * 2);
    ink(g, "#c9933a");
  },
  banner: (g, color) => {
    poly(g, [
      [44, 26],
      [50, 26],
      [50, 100],
      [44, 100],
    ]);
    ink(g, "#8a5a32", 2.4);
    poly(g, [
      [50, 30],
      [92, 30],
      [92, 74],
      [71, 64],
      [50, 74],
    ]);
    ink(g, color);
  },
  moon: (g) => {
    g.beginPath();
    g.arc(64, 64, 30, 0.6, Math.PI * 2 - 0.6);
    g.arc(78, 58, 24, Math.PI * 2 - 0.9, 0.9, true);
    g.closePath();
    ink(g, "#f6e8a0");
  },
  clover: (g) => {
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI / 4;
      g.beginPath();
      g.arc(64 + Math.cos(a) * 15, 60 + Math.sin(a) * 15, 14, 0, Math.PI * 2);
      ink(g, "#7fcf7a");
    }
    g.beginPath();
    g.moveTo(64, 70);
    g.quadraticCurveTo(70, 88, 82, 98);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.stroke();
    g.lineWidth = 3;
    g.strokeStyle = "#4a8a3a";
    g.stroke();
  },
  laurel: (g) => {
    for (const d of [-1, 1]) {
      g.beginPath();
      g.arc(
        64,
        60,
        32,
        d < 0 ? Math.PI * 0.55 : Math.PI * 0.45,
        d < 0 ? Math.PI * 1.35 : -Math.PI * 0.35,
        d > 0,
      );
      g.lineWidth = 6;
      g.strokeStyle = INK;
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = "#5a8a3a";
      g.stroke();
      for (let i = 0; i < 5; i++) {
        const a = d < 0 ? Math.PI * (0.65 + i * 0.16) : Math.PI * (0.35 - i * 0.16);
        const x = 64 + Math.cos(a) * 32;
        const y = 60 + Math.sin(a) * 32;
        g.beginPath();
        g.ellipse(x, y, 8, 4, a + Math.PI / 2, 0, Math.PI * 2);
        ink(g, "#7fcf7a", 2);
      }
    }
  },
  crown: (g) => {
    poly(g, [
      [34, 88],
      [34, 44],
      [50, 62],
      [64, 36],
      [78, 62],
      [94, 44],
      [94, 88],
    ]);
    ink(g, "#e8b440");
    g.fillStyle = "#c0302a";
    disc(g, 64, 74, 6);
  },
  fist: (g) => {
    g.beginPath();
    g.moveTo(42, 56);
    g.quadraticCurveTo(42, 38, 58, 40);
    g.lineTo(84, 40);
    g.quadraticCurveTo(94, 44, 90, 64);
    g.lineTo(86, 82);
    g.lineTo(54, 86);
    g.quadraticCurveTo(42, 76, 42, 56);
    ink(g, "#e5b58c");
    g.strokeStyle = "rgba(40,20,10,.55)";
    g.lineWidth = 2;
    for (const x of [58, 68, 78]) {
      g.beginPath();
      g.moveTo(x, 40);
      g.lineTo(x, 56);
      g.stroke();
    }
    poly(g, [
      [52, 86],
      [86, 82],
      [86, 98],
      [52, 98],
    ]);
    ink(g, "#8d949b");
  },
  key: (g) => {
    g.beginPath();
    g.arc(48, 48, 14, 0, Math.PI * 2);
    ink(g, "#e8b440");
    g.fillStyle = INK;
    disc(g, 48, 48, 5);
    poly(g, [
      [56, 56],
      [94, 94],
      [88, 100],
      [82, 94],
      [76, 100],
      [70, 94],
      [52, 62],
    ]);
    ink(g, "#e8b440");
  },
  question: (g) => {
    g.font = "bold 70px Georgia, serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.strokeText("?", 64, 66);
    g.fillStyle = "#e8c860";
    g.fillText("?", 64, 66);
  },
  sparkle: (g) => {
    poly(g, [
      [64, 26],
      [72, 56],
      [100, 64],
      [72, 72],
      [64, 102],
      [56, 72],
      [28, 64],
      [56, 56],
    ]);
    ink(g, "#fff6dc");
  },
  meteor: (g) => {
    g.lineCap = "round";
    for (const [x, y, s] of [
      [48, 46, 1],
      [80, 40, 0.7],
      [70, 80, 1.2],
    ] as const) {
      for (const [w, c] of [
        [14 * s, "rgba(240,140,40,.55)"],
        [6 * s, "#ffe08a"],
      ] as const) {
        g.lineWidth = w;
        g.strokeStyle = c;
        g.beginPath();
        g.moveTo(x - 22 * s, y - 22 * s);
        g.lineTo(x, y);
        g.stroke();
      }
      g.beginPath();
      g.arc(x, y, 9 * s, 0, Math.PI * 2);
      ink(g, "#c0502a", 2.6);
    }
  },
  rise: (g) => {
    poly(g, [
      [64, 26],
      [92, 58],
      [74, 58],
      [74, 96],
      [54, 96],
      [54, 58],
      [36, 58],
    ]);
    ink(g, "#a8f0a0");
  },
  snail: (g) => {
    g.beginPath();
    g.arc(70, 62, 24, 0, Math.PI * 2);
    ink(g, "#c9a0ff");
    g.beginPath();
    for (let a = 0; a < Math.PI * 4; a += 0.2) {
      const r = 20 - a * 1.5;
      g.lineTo(70 + Math.cos(a) * r, 62 + Math.sin(a) * r);
    }
    g.lineWidth = 2.4;
    g.strokeStyle = INK;
    g.stroke();
    poly(g, [
      [30, 88],
      [96, 88],
      [96, 94],
      [30, 94],
    ]);
    ink(g, "#c9a0ff");
    g.beginPath();
    g.ellipse(36, 80, 8, 10, 0, 0, Math.PI * 2);
    ink(g, "#c9a0ff");
  },
};

/** Charges from the heraldry work as glyphs too: "charge:skull", "charge:dragon", ... */
export function glyphOf(name: string): Glyph {
  if (name.startsWith("charge:")) {
    const c = name.slice(7);
    if ((CHARGES as readonly string[]).includes(c)) return (g) => charge(g, c as Charge, LIGHT);
  }
  const glyph = GLYPHS[name];
  if (!glyph) throw new Error(`No glyph "${name}"`);
  return glyph;
}

function heater(g: G, inset: number): void {
  g.beginPath();
  g.moveTo(14 + inset, 10 + inset);
  g.lineTo(114 - inset, 10 + inset);
  g.lineTo(114 - inset, 62);
  g.quadraticCurveTo(110 - inset, 104 - inset * 0.5, 64, 120 - inset);
  g.quadraticCurveTo(18 + inset, 104 - inset * 0.5, 14 + inset, 62);
  g.closePath();
}

/** A skill: a gold-rimmed heater shield in the branch's colour. */
export function skillIcon(field: string, glyph: string, size = 128): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const g = context2d(c);
  g.scale(size / 128, size / 128);
  heater(g, 0);
  g.fillStyle = INK;
  g.fill();
  heater(g, 3);
  g.fillStyle = "#c9a23a";
  g.fill();
  heater(g, 9);
  const grad = g.createRadialGradient(54, 44, 8, 64, 64, 70);
  grad.addColorStop(0, shadeHex(field, 30));
  grad.addColorStop(1, shadeHex(field, -25));
  g.fillStyle = grad;
  g.fill();
  g.save();
  heater(g, 9);
  g.clip();
  glyphOf(glyph)(g, field);
  const sheen = g.createLinearGradient(14, 0, 114, 0);
  sheen.addColorStop(0, "rgba(255,255,255,.16)");
  sheen.addColorStop(0.5, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,.18)");
  g.fillStyle = sheen;
  g.fillRect(0, 0, 128, 128);
  g.restore();
  heater(g, 9);
  g.lineWidth = 2.4;
  g.strokeStyle = INK;
  g.stroke();
  return c;
}

/** A spell: a round medallion with a riveted gold rim. */
export function spellIcon(field: string, glyph: string, size = 128): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const g = context2d(c);
  g.scale(size / 128, size / 128);
  g.fillStyle = INK;
  disc(g, 64, 64, 60);
  g.fillStyle = "#c9a23a";
  disc(g, 64, 64, 56);
  g.fillStyle = "#8a6a2a";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    disc(g, 64 + Math.cos(a) * 52, 64 + Math.sin(a) * 52, 1.8);
  }
  const grad = g.createRadialGradient(56, 50, 6, 64, 64, 48);
  grad.addColorStop(0, shadeHex(field, 45));
  grad.addColorStop(1, shadeHex(field, -30));
  g.fillStyle = grad;
  g.beginPath();
  g.arc(64, 64, 47, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 2.4;
  g.strokeStyle = INK;
  g.stroke();
  g.save();
  g.beginPath();
  g.arc(64, 64, 46, 0, Math.PI * 2);
  g.clip();
  g.translate(64, 64);
  g.scale(0.8, 0.8);
  g.translate(-64, -64);
  glyphOf(glyph)(g, field);
  g.restore();
  return c;
}

function shadeHex(hex: string, amount: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  const ch = (v: number) => Math.max(0, Math.min(255, v + amount));
  return `rgb(${ch(n >> 16)},${ch((n >> 8) & 255)},${ch(n & 255)})`;
}
