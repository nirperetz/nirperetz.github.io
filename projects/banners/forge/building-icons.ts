import { drawCharge } from "../src/view/art/heraldry";
import { context2d, disc, fillInked, INK, makeCanvas, roundRect, stick } from "../src/view/art/ink";

/**
 * Building icons are one bold symbol on a parchment card (see public/assets/icons/buildings).
 * Add a painter here for each new unique building; the forge page saves them with
 * `forge.saveBuildingIcons()`.
 */

type Glyph = (g: CanvasRenderingContext2D) => void;

export const BUILDING_GLYPHS: Record<string, Glyph> = {
  /** Mead hall: a drinking horn. */
  meadhall: (g) => {
    g.beginPath();
    g.moveTo(34, 46);
    g.quadraticCurveTo(52, 98, 92, 88);
    g.quadraticCurveTo(96, 76, 90, 70);
    g.quadraticCurveTo(62, 74, 50, 40);
    g.closePath();
    fillInked(g, "#e8d8b0", 3);
    g.beginPath();
    g.ellipse(42, 43, 9, 4.5, -0.45, 0, Math.PI * 2);
    fillInked(g, "#c9933a", 3);
    for (const t of [0.35, 0.7]) {
      g.beginPath();
      g.moveTo(40 + t * 20, 52 + t * 30);
      g.lineTo(52 + t * 20, 46 + t * 32);
      g.strokeStyle = "#9a7a3a";
      g.lineWidth = 4;
      g.stroke();
    }
    g.fillStyle = "rgba(255,255,255,.55)";
    disc(g, 70, 80, 3);
  },
  /** Bear pens: a bear's paw. */
  bearpens: (g) => {
    g.beginPath();
    g.ellipse(64, 78, 22, 18, 0, 0, Math.PI * 2);
    fillInked(g, "#5a3e28", 3);
    for (const [x, y] of [
      [36, 50],
      [52, 38],
      [76, 38],
      [92, 50],
    ] as const) {
      g.beginPath();
      g.ellipse(x, y, 8, 10, (x - 64) / 60, 0, Math.PI * 2);
      fillInked(g, "#5a3e28", 3);
      stick(g, x, y - 9, x + (x - 64) * 0.06, y - 17, "#efe6cf", 2.2);
    }
    g.fillStyle = "rgba(255,255,255,.18)";
    disc(g, 58, 72, 7);
  },
};

/** Dragon roost: a dragon over its crag. */
BUILDING_GLYPHS.roost = (g) => {
  g.beginPath();
  g.moveTo(28, 104);
  g.lineTo(44, 74);
  g.lineTo(56, 80);
  g.lineTo(70, 62);
  g.lineTo(84, 78);
  g.lineTo(100, 104);
  g.closePath();
  fillInked(g, "#4e464a", 3);
  drawCharge(g, "dragon", "#7a2a1e", 66, 46, 70);
};

/** Dragon's hoard: a heap of gold with a gem. */
BUILDING_GLYPHS.hoard = (g) => {
  g.beginPath();
  g.ellipse(64, 92, 40, 22, 0, Math.PI, 0);
  g.closePath();
  fillInked(g, "#e8b440", 3);
  for (const [x, y] of [
    [44, 84],
    [60, 76],
    [78, 82],
    [52, 92],
    [70, 90],
    [88, 92],
  ] as const) {
    g.beginPath();
    g.ellipse(x, y, 7, 3.5, 0, 0, Math.PI * 2);
    fillInked(g, "#f6d36a", 2);
  }
  g.beginPath();
  g.moveTo(64, 46);
  g.lineTo(76, 58);
  g.lineTo(64, 72);
  g.lineTo(52, 58);
  g.closePath();
  fillInked(g, "#c23a2e", 3);
  g.fillStyle = "rgba(255,255,255,.6)";
  disc(g, 60, 56, 3);
};

export function buildingIcon(glyph: Glyph, size = 128): HTMLCanvasElement {
  const c = makeCanvas(size, size);
  const g = context2d(c);
  roundRect(g, 6, 6, size - 12, size - 12, 18);
  const bg = g.createLinearGradient(0, 6, 0, size - 6);
  bg.addColorStop(0, "#f3e6c8");
  bg.addColorStop(1, "#d9c093");
  g.fillStyle = bg;
  g.fill();
  g.strokeStyle = "#8a6a3e";
  g.lineWidth = 3;
  g.stroke();
  roundRect(g, 11, 11, size - 22, size - 22, 14);
  g.strokeStyle = "rgba(255,255,255,.45)";
  g.lineWidth = 1.5;
  g.stroke();
  g.save();
  g.scale(size / 128, size / 128);
  g.lineJoin = "round";
  g.strokeStyle = INK;
  glyph(g);
  g.restore();
  return c;
}
