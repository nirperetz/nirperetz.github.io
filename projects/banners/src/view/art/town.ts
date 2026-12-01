import type { BuildingDef, TownLook, TownSlot, TownStyle } from "../../content/types";
import { mulberry32 } from "../../core/random";
import { drawCharge } from "./heraldry";
import {
  bricks,
  type Ctx,
  context2d,
  crenels,
  disc,
  fillInked,
  hatch,
  INK,
  inkOutline,
  line,
  makeCanvas,
  roundRect,
  shade,
  stick,
  tower,
} from "./ink";
import { flag } from "./map-objects";

/**
 * Town panoramas, composed in a 720 × 300 scene. Each building is drawn only once it is built,
 * so the town grows as the player builds. A faction can replace any building with an image or
 * set a backdrop in factions.json → town.
 */

type Painter = (g: Ctx, x: number, groundY: number) => void;
type WallPainter = (g: Ctx, groundY: number, width: number) => void;
type Style = Record<string, Painter> & { wall: WallPainter };

interface HouseOptions {
  stone?: boolean;
  timber?: boolean;
  thatch?: boolean;
  barn?: boolean;
  door?: boolean;
}

function house(
  g: Ctx,
  x: number,
  gy: number,
  w: number,
  h: number,
  wall: string,
  roof: string,
  o: HouseOptions = {},
): void {
  g.beginPath();
  g.rect(x - w / 2, gy - h, w, h);
  fillInked(g, wall);
  if (o.stone) bricks(g, x - w / 2, gy - h, w, h);
  if (o.timber) {
    g.strokeStyle = "#4a2c16";
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x - w / 2, gy - h / 2);
    g.lineTo(x + w / 2, gy - h / 2);
    for (let i = 1; i < 4; i++) {
      g.moveTo(x - w / 2 + (i * w) / 4, gy - h);
      g.lineTo(x - w / 2 + (i * w) / 4, gy);
    }
    g.moveTo(x - w / 2, gy - h);
    g.lineTo(x - w / 4, gy - h / 2);
    g.stroke();
  }
  if (o.barn) {
    g.strokeStyle = "rgba(40,20,5,.5)";
    g.lineWidth = 0.8;
    for (let xx = x - w / 2 + 4; xx < x + w / 2; xx += 4) {
      g.beginPath();
      g.moveTo(xx, gy - h);
      g.lineTo(xx, gy);
      g.stroke();
    }
    archDoor(g, x, gy, 10, 14, "#3a2414");
  }
  const rh = Math.min(w * 0.45, h * 1.1);
  g.beginPath();
  g.moveTo(x - w / 2 - 4, gy - h);
  g.lineTo(x - w / 2 + rh * 0.7, gy - h - rh);
  g.lineTo(x + w / 2 - rh * 0.7, gy - h - rh);
  g.lineTo(x + w / 2 + 4, gy - h);
  g.closePath();
  fillInked(g, roof);
  if (o.thatch) hatch(g, x - w / 2, gy - h - rh, x + w / 2 + 4, gy - h, 12, "rgba(90,60,20,.5)", 1);
  else {
    g.strokeStyle = "rgba(0,0,0,.2)";
    g.lineWidth = 0.7;
    for (let yy = gy - h - rh + 4; yy < gy - h; yy += 4) {
      g.beginPath();
      g.moveTo(x - w / 2, yy);
      g.lineTo(x + w / 2, yy);
      g.stroke();
    }
  }
  if (o.door !== false && !o.barn) {
    roundRect(g, x - 4, gy - 12, 8, 12, 3);
    fillInked(g, "#4a2c16", 0.8);
  }
  for (const wx of [x - w / 3, x + w / 3]) {
    g.beginPath();
    g.rect(wx - 3, gy - h + 6, 6, 7);
    fillInked(g, "#f0d27a", 0.7);
  }
}

function archDoor(
  g: Ctx,
  x: number,
  gy: number,
  halfWidth: number,
  height: number,
  color: string,
): void {
  g.beginPath();
  g.moveTo(x - halfWidth, gy);
  g.lineTo(x - halfWidth, gy - height);
  g.arc(x, gy - height, halfWidth, Math.PI, 0);
  g.lineTo(x + halfWidth, gy);
  g.closePath();
  fillInked(g, color);
}

function palisade(g: Ctx, x: number, gy: number, w: number, h: number, color: string): void {
  for (let xx = x - w / 2; xx < x + w / 2; xx += 6) {
    const hh = h + ((xx * 7) % 5);
    g.beginPath();
    g.moveTo(xx, gy);
    g.lineTo(xx, gy - hh);
    g.lineTo(xx + 3, gy - hh - 5);
    g.lineTo(xx + 6, gy - hh);
    g.lineTo(xx + 6, gy);
    g.closePath();
    fillInked(g, Math.floor(xx / 6) % 2 ? color : shade(color, -15), 0.7);
  }
}

function stalls(g: Ctx, x: number, gy: number, colors: string[]): void {
  colors.forEach((color, i) => {
    const sx = x - 36 + i * 36;
    g.beginPath();
    g.rect(sx - 14, gy - 12, 28, 12);
    fillInked(g, "#8a6038");
    for (let s = 0; s < 4; s++) {
      g.beginPath();
      g.moveTo(sx - 16 + s * 8, gy - 26);
      g.lineTo(sx - 8 + s * 8, gy - 26);
      g.lineTo(sx - 7 + s * 8, gy - 18);
      g.lineTo(sx - 17 + s * 8, gy - 18);
      g.closePath();
      fillInked(g, s % 2 ? "#f1e9d2" : color, 0.6);
    }
    stick(g, sx - 14, gy, sx - 14, gy - 26, "#5a3a22", 1);
    stick(g, sx + 14, gy, sx + 14, gy - 26, "#5a3a22", 1);
  });
}

function ball(g: Ctx, x: number, y: number, r: number, color: string, width?: number): void {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  fillInked(g, color, width);
}

function mist(g: Ctx, x: number, y: number, r: number, alpha = 0.35): void {
  const gradient = g.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, `rgba(190,230,200,${alpha})`);
  gradient.addColorStop(1, "rgba(190,230,200,0)");
  g.fillStyle = gradient;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function spire(
  g: Ctx,
  x: number,
  gy: number,
  w: number,
  h: number,
  color: string,
  roof: string,
): void {
  g.beginPath();
  g.rect(x - w / 2, gy - h, w, h);
  fillInked(g, color);
  bricks(g, x - w / 2, gy - h, w, h);
  g.beginPath();
  g.moveTo(x - w / 2 - 3, gy - h);
  g.lineTo(x, gy - h - w * 1.8);
  g.lineTo(x + w / 2 + 3, gy - h);
  g.closePath();
  fillInked(g, roof);
  g.beginPath();
  g.moveTo(x - 2.5, gy - h * 0.55);
  g.lineTo(x - 2.5, gy - h * 0.7);
  g.arc(x, gy - h * 0.7, 2.5, Math.PI, 0);
  g.lineTo(x + 2.5, gy - h * 0.55);
  g.closePath();
  fillInked(g, "#9fe07a", 0.6);
}

function tomb(g: Ctx, x: number, gy: number, s: number, cross: boolean): void {
  g.beginPath();
  if (cross) {
    g.rect(x - 1.5 * s, gy - 14 * s, 3 * s, 14 * s);
    g.rect(x - 5 * s, gy - 11 * s, 10 * s, 3 * s);
  } else {
    g.moveTo(x - 5 * s, gy);
    g.lineTo(x - 5 * s, gy - 8 * s);
    g.arc(x, gy - 8 * s, 5 * s, Math.PI, 0);
    g.lineTo(x + 5 * s, gy);
    g.closePath();
  }
  fillInked(g, "#8a8690", 0.7);
}

function triangle(
  g: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
): void {
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.lineTo(x2, y2);
  g.closePath();
  fillInked(g, color);
}

/** The knights' stone town. */
const STONE: Style = {
  keep: (g, x, gy) => {
    tower(g, x - 46, gy, 22, 80, "#b9b3a6", "#2f5fa8");
    tower(g, x + 46, gy, 22, 80, "#b9b3a6", "#2f5fa8");
    tower(g, x, gy, 56, 100, "#c4bdb0", null);
    tower(g, x, gy - 100, 22, 30, "#c4bdb0", "#2f5fa8");
  },
  d0: (g, x, gy) => house(g, x, gy, 48, 26, "#e6d6b0", "#b8913f", { timber: true, thatch: true }),
  d1: (g, x, gy) => {
    house(g, x - 16, gy, 32, 20, "#d9c7a0", "#7a4b22", { timber: true });
    stick(g, x + 22, gy, x + 18, gy - 26, "#6b4a2a", 2);
    stick(g, x + 22, gy, x + 28, gy - 26, "#6b4a2a", 2);
    for (const [r, c] of [
      [12, "#f1e9d2"],
      [9, "#b8262b"],
      [6, "#f1e9d2"],
      [3, "#b8262b"],
    ] as const)
      ball(g, x + 23, gy - 26, r, c, 0.8);
  },
  d2: (g, x, gy) => {
    house(g, x, gy, 76, 32, "#aea796", "#2f5fa8", { stone: true });
    for (const bx of [-26, 26]) flag(g, x + bx, gy - 34, "#2f5fa8", "fleur");
  },
  d3: (g, x, gy) => {
    house(g, x, gy, 54, 28, "#aea796", "#4a3a30", { stone: true });
    g.beginPath();
    g.rect(x + 12, gy - 50, 8, 18);
    fillInked(g, "#8a8378");
    for (let i = 0; i < 3; i++)
      ball(g, x + 16 + i * 5, gy - 56 - i * 8, 4 + i * 2, "rgba(220,220,220,.8)", 0.6);
    g.beginPath();
    g.rect(x - 30, gy - 8, 12, 5);
    fillInked(g, "#3a3a3a");
  },
  d4: (g, x, gy) => house(g, x, gy, 66, 32, "#8a5a32", "#6a3a22", { barn: true }),
  d5: (g, x, gy) => {
    house(g, x + 10, gy, 66, 40, "#c9c2b2", "#5a6a7a", { stone: true, door: false });
    tower(g, x - 30, gy, 22, 70, "#c9c2b2", "#5a6a7a");
    ball(g, x + 10, gy - 22, 8, "#3a5aa8");
    drawCharge(g, "star", "#e8c04a", x + 10, gy - 22, 10);
    archDoor(g, x + 10, gy, 6, 9, "#3a2414");
    drawCharge(g, "cross", "#e8c04a", x - 30, gy - 102, 8);
  },
  hall: (g, x, gy) => {
    house(g, x, gy, 96, 38, "#c9c2b2", "#7a2a1e", { stone: true });
    tower(g, x + 30, gy - 38, 18, 32, "#c9c2b2", "#7a2a1e");
    ball(g, x + 30, gy - 58, 5, "#f1e9d2", 0.7);
    line(g, x + 30, gy - 58, x + 30, gy - 61, INK, 0.8);
    line(g, x + 30, gy - 58, x + 32, gy - 58, INK, 0.8);
  },
  guild: (g, x, gy) => tower(g, x, gy, 20, 64, "#b9b3a6", "#5b3a8a"),
  guild2: (g, x, gy) => {
    tower(g, x + 26, gy, 22, 96, "#b9b3a6", "#5b3a8a");
    const glow = g.createRadialGradient(x + 26, gy - 128, 0, x + 26, gy - 128, 14);
    glow.addColorStop(0, "rgba(200,170,255,.9)");
    glow.addColorStop(1, "rgba(200,170,255,0)");
    g.fillStyle = glow;
    g.fillRect(x + 10, gy - 144, 32, 32);
  },
  market: (g, x, gy) => stalls(g, x, gy, ["#b8262b", "#2f5fa8", "#d9a53a"]),
  wall: (g, gy, w) => {
    g.beginPath();
    g.rect(0, gy - 34, w, 34);
    fillInked(g, "#a9a294");
    bricks(g, 0, gy - 34, w, 34);
    crenels(g, 0, gy - 34, w, "#a9a294", 40);
  },
};

/** The clans' timber-and-rock hold. */
const ROUGH: Style = {
  keep: (g, x, gy) => {
    tower(g, x, gy, 64, 76, "#7d6a58", null);
    triangle(g, x - 38, gy - 76, x, gy - 112, x + 38, gy - 76, "#5a3a22");
    for (const sx of [-40, 40]) {
      stick(g, x + sx, gy, x + sx, gy - 90, "#5a3a22", 2.4);
      ball(g, x + sx, gy - 94, 5, "#e8e0cc");
    }
    flag(g, x, gy - 110, "#d23b2f", "skull");
  },
  d0: (g, x, gy) => {
    g.beginPath();
    g.ellipse(x, gy, 24, 22, 0, Math.PI, 0);
    fillInked(g, "#7a5a3a");
    hatch(g, x - 20, gy - 18, x + 22, gy, 9, "rgba(36,22,12,.35)", 0.8);
    g.beginPath();
    g.ellipse(x, gy, 6, 10, 0, Math.PI, 0);
    fillInked(g, "#1b120a");
  },
  d1: (g, x, gy) => palisade(g, x, gy, 64, 18, "#8a6038"),
  d2: (g, x, gy) => {
    g.beginPath();
    g.moveTo(x - 40, gy);
    g.quadraticCurveTo(x - 30, gy - 46, x, gy - 44);
    g.quadraticCurveTo(x + 34, gy - 40, x + 40, gy);
    g.closePath();
    fillInked(g, "#6e655c");
    hatch(g, x + 6, gy - 40, x + 40, gy, 8, "rgba(36,22,12,.4)", 0.8);
    g.beginPath();
    g.ellipse(x - 4, gy, 12, 18, 0, Math.PI, 0);
    fillInked(g, "#1b120a");
    g.fillStyle = "#f5e7a0";
    disc(g, x - 8, gy - 8, 1.6);
    disc(g, x - 1, gy - 8, 1.6);
  },
  d3: (g, x, gy) => {
    palisade(g, x, gy, 76, 36, "#7a5230");
    g.beginPath();
    g.rect(x - 9, gy - 22, 18, 22);
    fillInked(g, "#3a2414");
  },
  d4: (g, x, gy) => {
    g.beginPath();
    g.rect(x - 50, gy - 6, 100, 6);
    fillInked(g, "#2c6a96");
    g.beginPath();
    g.moveTo(x - 50, gy - 6);
    g.lineTo(x - 50, gy - 30);
    g.lineTo(x + 50, gy - 30);
    g.lineTo(x + 50, gy - 6);
    g.lineTo(x + 26, gy - 6);
    g.arc(x, gy - 6, 26, 0, Math.PI, true);
    g.closePath();
    fillInked(g, "#8a8378");
    bricks(g, x - 50, gy - 30, 100, 10);
  },
  d5: (g, x, gy) => {
    g.beginPath();
    g.moveTo(x - 48, gy);
    g.quadraticCurveTo(x - 46, gy - 70, x, gy - 72);
    g.quadraticCurveTo(x + 50, gy - 66, x + 48, gy);
    g.closePath();
    fillInked(g, "#7b7268");
    hatch(g, x + 8, gy - 66, x + 48, gy, 10, "rgba(36,22,12,.4)", 0.8);
    ball(g, x - 4, gy - 22, 20, "#1b120a");
    ball(g, x - 4, gy - 26, 5, "#f5e7a0");
    g.fillStyle = "#000";
    disc(g, x - 3, gy - 26, 2.2);
  },
  hall: (g, x, gy) => {
    house(g, x, gy, 96, 30, "#7a5230", "#5a3a22", { timber: true });
    for (const s of [-1, 1]) stick(g, x + s * 48, gy - 30, x + s * 40, gy - 72, "#5a3a22", 2.4);
  },
  guild: (g, x, gy) => {
    stick(g, x, gy, x, gy - 64, "#7a5230", 6);
    ["#b8262b", "#e2bd57", "#2f7a5a"].forEach((c, i) => {
      ball(g, x, gy - 22 - i * 16, 6, c);
    });
    ball(g, x, gy - 70, 6, "#e8e0cc");
  },
  guild2: (g, x, gy) => {
    tower(g, x + 26, gy, 20, 90, "#6e655c", "#3a2a4a");
    ball(g, x + 26, gy - 120, 6, "#9fe07a");
  },
  market: (g, x, gy) => {
    for (const [dx, c] of [
      [-34, "#9a7048"],
      [0, "#7a5a3a"],
      [34, "#a88458"],
    ] as const) {
      triangle(g, x + dx - 16, gy, x + dx, gy - 28, x + dx + 16, gy, c);
      stick(g, x + dx, gy - 28, x + dx, gy - 34, "#5a3a22", 1.4);
    }
  },
  wall: (g, gy, w) => palisade(g, w / 2, gy, w, 40, "#7a5230"),
};

/** A northern longhouse: low timber walls, a steep snow-capped roof, crossed gable heads. */
function longhouse(g: Ctx, x: number, gy: number, w: number, h: number, wall: string): void {
  g.beginPath();
  g.rect(x - w / 2, gy - h, w, h);
  fillInked(g, wall);
  g.strokeStyle = "rgba(40,20,5,.45)";
  g.lineWidth = 0.8;
  for (let yy = gy - h + 4; yy < gy; yy += 4.5) {
    g.beginPath();
    g.moveTo(x - w / 2, yy);
    g.lineTo(x + w / 2, yy);
    g.stroke();
  }
  const rh = h * 1.25;
  g.beginPath();
  g.moveTo(x - w / 2 - 6, gy - h + 2);
  g.quadraticCurveTo(x, gy - h - rh * 1.25, x + w / 2 + 6, gy - h + 2);
  g.closePath();
  fillInked(g, "#5a4a3a");
  hatch(g, x - w / 2, gy - h - rh * 0.55, x + w / 2, gy - h, 14, "rgba(30,18,8,.35)", 0.8);
  // snow along the ridge
  g.beginPath();
  g.moveTo(x - w / 2 + 2, gy - h - rh * 0.25);
  g.quadraticCurveTo(x, gy - h - rh * 1.3, x + w / 2 - 2, gy - h - rh * 0.25);
  g.quadraticCurveTo(x, gy - h - rh * 0.75, x - w / 2 + 2, gy - h - rh * 0.25);
  g.closePath();
  fillInked(g, "#f4f8fb", 0.7);
  for (const s of [-1, 1]) {
    const ex = x + s * (w / 2 - 2);
    stick(g, ex, gy - h, ex + s * 6, gy - h - rh * 0.7, "#6b4a2a", 1.8);
    g.beginPath();
    g.arc(ex + s * 7, gy - h - rh * 0.75, 2.4, 0, Math.PI * 2);
    fillInked(g, "#6b4a2a", 0.7);
  }
  roundRect(g, x - 5, gy - 13, 10, 13, 3);
  fillInked(g, "#3a2414", 0.8);
}

function roundShield(g: Ctx, x: number, y: number, r: number, color: string): void {
  ball(g, x, y, r, color, 0.8);
  g.fillStyle = shade(color, -35);
  g.beginPath();
  g.moveTo(x, y);
  g.arc(x, y, r, -Math.PI / 2, 0);
  g.closePath();
  g.fill();
  ball(g, x, y, r * 0.28, "#c9ced3", 0.5);
}

function standingStone(g: Ctx, x: number, gy: number, w: number, h: number, rune: boolean): void {
  g.beginPath();
  g.moveTo(x - w / 2, gy);
  g.lineTo(x - w / 2 + 2, gy - h + 4);
  g.quadraticCurveTo(x, gy - h - 4, x + w / 2 - 2, gy - h + 4);
  g.lineTo(x + w / 2, gy);
  g.closePath();
  fillInked(g, "#8d969c");
  hatch(g, x + 2, gy - h, x + w / 2, gy, 4, "rgba(30,30,40,.3)", 0.7);
  if (rune) {
    g.strokeStyle = "#8fd0ff";
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(x - 2, gy - h * 0.75);
    g.lineTo(x - 2, gy - h * 0.3);
    g.moveTo(x - 2, gy - h * 0.65);
    g.lineTo(x + 3, gy - h * 0.5);
    g.moveTo(x - 2, gy - h * 0.5);
    g.lineTo(x + 3, gy - h * 0.38);
    g.stroke();
  }
  g.beginPath();
  g.ellipse(x, gy - h + 3, w / 2 - 2, 2.4, 0, Math.PI, 0);
  fillInked(g, "#f4f8fb", 0.6);
}

/** The northmen's snowbound steading. Anything not listed falls back to the timber hold. */
const FROST: Style = {
  ...ROUGH,
  keep: (g, x, gy) => {
    longhouse(g, x, gy, 118, 34, "#7a5a3a");
    for (const dx of [-30, 0, 30]) roundShield(g, x + dx, gy - 20, 7, dx ? "#3a5a7a" : "#e8eef2");
    flag(g, x, gy - 96, "#3a5a7a", "axes");
  },
  d0: (g, x, gy) => longhouse(g, x, gy, 58, 18, "#8a6a48"),
  d1: (g, x, gy) => {
    longhouse(g, x, gy, 54, 20, "#7a6248");
    for (const s of [-1, 1]) {
      stick(g, x + s * 4, gy - 50, x + s * 12, gy - 60, "#efe6cf", 1.4);
      stick(g, x + s * 8, gy - 55, x + s * 14, gy - 52, "#efe6cf", 1.2);
    }
  },
  d2: (g, x, gy) => {
    longhouse(g, x, gy, 74, 24, "#6e5a44");
    for (const dx of [-26, -9, 9, 26])
      roundShield(g, x + dx, gy - 14, 6.5, dx % 2 ? "#3a5a7a" : "#b8262b");
  },
  d3: (g, x, gy) => {
    g.beginPath();
    g.moveTo(x - 42, gy);
    g.quadraticCurveTo(x - 34, gy - 48, x, gy - 46);
    g.quadraticCurveTo(x + 36, gy - 42, x + 42, gy);
    g.closePath();
    fillInked(g, "#7d868c");
    hatch(g, x + 6, gy - 42, x + 42, gy, 8, "rgba(30,30,40,.35)", 0.8);
    g.beginPath();
    g.moveTo(x - 32, gy - 30);
    g.quadraticCurveTo(x, gy - 54, x + 30, gy - 32);
    g.quadraticCurveTo(x, gy - 44, x - 32, gy - 30);
    fillInked(g, "#f4f8fb", 0.6);
    g.beginPath();
    g.ellipse(x - 2, gy, 13, 19, 0, Math.PI, 0);
    fillInked(g, "#1b120a");
    g.fillStyle = "#f5e7a0";
    disc(g, x - 6, gy - 9, 1.5);
    disc(g, x + 1, gy - 9, 1.5);
  },
  d4: (g, x, gy) => {
    palisade(g, x, gy, 80, 22, "#7a5230");
    for (const [dx, r] of [
      [0, 10],
      [-5, 6],
      [5, 7],
    ] as const) {
      g.beginPath();
      g.moveTo(x + dx - r * 0.6, gy - 22);
      g.quadraticCurveTo(x + dx, gy - 22 - r * 3, x + dx + r * 0.6, gy - 22);
      fillInked(g, dx ? "#f0a030" : "#e85a24", 0.6);
    }
  },
  d5: (g, x, gy) => {
    standingStone(g, x - 32, gy, 16, 46, false);
    standingStone(g, x + 32, gy, 16, 50, false);
    g.beginPath();
    g.rect(x - 40, gy - 58, 80, 12);
    fillInked(g, "#8d969c");
    g.beginPath();
    g.ellipse(x, gy - 58, 40, 3, 0, Math.PI, 0);
    fillInked(g, "#f4f8fb", 0.6);
  },
  hall: (g, x, gy) => {
    longhouse(g, x, gy, 100, 30, "#7a5230");
  },
  guild: (g, x, gy) => {
    standingStone(g, x - 18, gy, 13, 40, true);
    standingStone(g, x + 4, gy, 15, 54, true);
    standingStone(g, x + 26, gy, 12, 34, true);
  },
  wall: (g, gy, w) => palisade(g, w / 2, gy, w, 38, "#6b4a2a"),
};

const BASALT = "#4e464a";
const EMBER_ROOF = "#7a2a1e";
const LAVA = "#f07a2a";

/** A glowing crack or vent: lava light that the ink outline leaves bright. */
function lava(g: Ctx, x: number, y: number, r: number): void {
  ball(g, x, y, r, LAVA, 0.5);
  mist(g, x, y, r * 3, 0.35);
}

/** A jagged rock pinnacle. */
function crag(g: Ctx, x: number, gy: number, w: number, h: number, color = BASALT): void {
  g.beginPath();
  g.moveTo(x - w / 2, gy);
  g.lineTo(x - w * 0.35, gy - h * 0.55);
  g.lineTo(x - w * 0.15, gy - h * 0.7);
  g.lineTo(x - w * 0.05, gy - h);
  g.lineTo(x + w * 0.15, gy - h * 0.82);
  g.lineTo(x + w * 0.3, gy - h * 0.5);
  g.lineTo(x + w / 2, gy);
  g.closePath();
  fillInked(g, color);
  hatch(g, x, gy - h * 0.8, x + w / 2, gy, 7, "rgba(10,6,8,.35)", 0.8);
}

/** The Wyrm Covenant's volcanic stronghold. */
const EMBER: Style = {
  ...STONE,
  keep: (g, x, gy) => {
    crag(g, x, gy, 150, 92, "#3e3638");
    for (const sx of [-40, 40]) spire(g, x + sx, gy - 30, 18, 70, BASALT, EMBER_ROOF);
    tower(g, x, gy - 40, 30, 92, BASALT, EMBER_ROOF);
    archDoor(g, x, gy - 40, 8, 16, "#1a0c0a");
    for (const wx of [-8, 8]) lava(g, x + wx, gy - 96, 2.2);
    flag(g, x, gy - 160, EMBER_ROOF, "dragon");
  },
  d0: (g, x, gy) => {
    g.beginPath();
    g.moveTo(x - 40, gy);
    g.quadraticCurveTo(x - 6, gy - 46, x + 40, gy);
    g.closePath();
    fillInked(g, "#5a4a3e");
    hatch(g, x - 24, gy - 28, x + 30, gy, 9, "rgba(20,10,5,.35)", 0.8);
    for (const [dx, r] of [
      [-18, 6],
      [4, 8],
      [22, 5],
    ] as const) {
      g.beginPath();
      g.ellipse(x + dx, gy, r, r * 1.2, 0, Math.PI, 0);
      fillInked(g, "#140a06");
      g.fillStyle = "#f5d34a";
      disc(g, x + dx - 1.6, gy - r * 0.55, 0.9);
      disc(g, x + dx + 1.6, gy - r * 0.55, 0.9);
    }
  },
  d1: (g, x, gy) => {
    for (const [dx, c, k] of [
      [-18, "#8a5a32", 1],
      [16, "#a06a3a", 0.85],
    ] as const) {
      triangle(g, x + dx - 20 * k, gy, x + dx, gy - 38 * k, x + dx + 20 * k, gy, c);
      triangle(g, x + dx - 4 * k, gy, x + dx, gy - 14 * k, x + dx + 4 * k, gy, "#2a1a10");
    }
    stick(g, x + 36, gy, x + 36, gy - 50, "#5a3a22", 1.6);
    g.beginPath();
    g.moveTo(x + 36, gy - 48);
    g.quadraticCurveTo(x + 30, gy - 36, x + 33, gy - 28);
    g.quadraticCurveTo(x + 38, gy - 38, x + 36, gy - 48);
    fillInked(g, "#2a1a10", 0.6);
  },
  d2: (g, x, gy) => {
    crag(g, x, gy, 46, 84);
    g.beginPath();
    g.ellipse(x - 2, gy - 84, 16, 5, 0, 0, Math.PI * 2);
    fillInked(g, "#8a6a3a", 0.8);
    for (let i = 0; i < 5; i++)
      line(g, x - 14 + i * 7, gy - 86, x - 10 + i * 7, gy - 81, "#5a3a22", 0.8);
    g.fillStyle = "#f1ece0";
    disc(g, x - 4, gy - 88, 2.4);
    disc(g, x + 2, gy - 88.5, 2.2);
  },
  d3: (g, x, gy) => {
    g.beginPath();
    g.rect(x - 40, gy - 22, 80, 22);
    fillInked(g, "#6a5e58");
    bricks(g, x - 40, gy - 22, 80, 22);
    crenels(g, x - 40, gy - 22, 80, "#6a5e58", 7);
    g.beginPath();
    g.rect(x - 8, gy - 16, 16, 16);
    fillInked(g, "#140a06");
    // the bull's horns over the gate
    for (const d of [-1, 1]) {
      g.beginPath();
      g.moveTo(x + d * 4, gy - 26);
      g.quadraticCurveTo(x + d * 16, gy - 28, x + d * 14, gy - 40);
      g.quadraticCurveTo(x + d * 11, gy - 31, x + d * 2, gy - 29);
      g.closePath();
      fillInked(g, "#efe6cf", 0.7);
    }
  },
  d4: (g, x, gy) => {
    g.beginPath();
    g.ellipse(x, gy - 4, 42, 9, 0, 0, Math.PI * 2);
    fillInked(g, "#2a3a2a");
    g.beginPath();
    g.ellipse(x, gy - 4, 34, 6, 0, 0, Math.PI * 2);
    fillInked(g, "#3e5a3a", 0.6);
    for (const [dx, h, lean] of [
      [-16, 30, -0.2],
      [-4, 40, 0.05],
      [10, 34, 0.25],
    ] as const) {
      g.beginPath();
      g.moveTo(x + dx - 3, gy - 6);
      g.quadraticCurveTo(x + dx - 8 + lean * 30, gy - h * 0.6, x + dx + lean * 30, gy - h);
      g.lineTo(x + dx + 7 + lean * 30, gy - h + 2);
      g.quadraticCurveTo(x + dx + 2 + lean * 30, gy - h * 0.5, x + dx + 3, gy - 6);
      g.closePath();
      fillInked(g, "#4a7a3a", 0.8);
      g.fillStyle = "#f5e05a";
      disc(g, x + dx + 3 + lean * 30, gy - h + 0.5, 0.9);
    }
    for (const rx of [-36, 30, 38]) line(g, x + rx, gy - 4, x + rx + 2, gy - 22, "#6a7a3a", 1.2);
  },
  d5: (g, x, gy) => {
    crag(g, x, gy, 96, 70, "#3e3638");
    g.beginPath();
    g.ellipse(x, gy, 18, 24, 0, Math.PI, 0);
    fillInked(g, "#140806");
    lava(g, x, gy - 8, 4);
    g.fillStyle = "#ffd24a";
    disc(g, x - 5, gy - 14, 1.3);
    disc(g, x + 5, gy - 14, 1.3);
    drawCharge(g, "dragon", "#2a1a16", x + 22, gy - 52, 26);
  },
  hall: (g, x, gy) => {
    house(g, x, gy, 92, 34, BASALT, EMBER_ROOF, { stone: true, door: false });
    archDoor(g, x, gy, 9, 18, "#1a0c0a");
    for (const wx of [-30, 30]) lava(g, x + wx, gy - 22, 2.4);
  },
  guild: (g, x, gy) => {
    spire(g, x, gy, 20, 74, BASALT, EMBER_ROOF);
    g.beginPath();
    g.ellipse(x, gy - 82, 7, 3, 0, 0, Math.PI * 2);
    fillInked(g, "#2a1a16", 0.7);
    lava(g, x, gy - 88, 5);
  },
  guild2: (g, x, gy) => {
    tower(g, x + 26, gy, 22, 96, BASALT, EMBER_ROOF);
    lava(g, x + 26, gy - 130, 7);
  },
  market: (g, x, gy) => {
    stalls(g, x, gy, [EMBER_ROOF, "#8a5a32", "#3e3638"]);
    g.fillStyle = "#f0c040";
    for (const dx of [-36, 0, 36]) disc(g, x + dx, gy - 6, 2);
  },
  wall: (g, gy, w) => {
    g.beginPath();
    g.rect(0, gy - 30, w, 30);
    fillInked(g, BASALT);
    bricks(g, 0, gy - 30, w, 30);
    crenels(g, 0, gy - 30, w, BASALT, Math.floor(w / 18));
    for (let x = 40; x < w; x += 110) line(g, x, gy - 26, x + 6, gy - 8, LAVA, 1.2);
  },
};

/** The barrow court's necropolis. */
const GRAVE: Style = {
  keep: (g, x, gy) => {
    for (const sx of [-48, 48]) spire(g, x + sx, gy, 18, 86, "#4e4a56", "#2a2433");
    g.beginPath();
    g.rect(x - 32, gy - 108, 64, 108);
    fillInked(g, "#56525e");
    bricks(g, x - 32, gy - 108, 64, 108);
    spire(g, x, gy - 108, 26, 30, "#56525e", "#2a2433");
    archDoor(g, x, gy, 10, 22, "#140c14");
    for (const wx of [-18, 18]) ball(g, x + wx, gy - 70, 4, "#9fe07a", 0.6);
    drawCharge(g, "skull", "#d9d2bc", x, gy - 90, 14);
  },
  d0: (g, x, gy) => {
    for (let i = 0; i < 5; i++) tomb(g, x - 26 + i * 13, gy - (i % 2) * 2, 0.9, i % 2 === 1);
    g.beginPath();
    g.ellipse(x, gy, 34, 4, 0, 0, Math.PI * 2);
    g.fillStyle = "rgba(40,30,20,.35)";
    g.fill();
  },
  d1: (g, x, gy) => {
    house(g, x, gy, 52, 26, "#6a6670", "#2a2433", { stone: true, door: false });
    g.beginPath();
    g.rect(x - 7, gy - 16, 14, 16);
    fillInked(g, "#140c14");
    g.fillStyle = "#d9d2bc";
    for (let i = 0; i < 3; i++) disc(g, x - 18 + i * 6, gy - 4, 2.4);
  },
  d2: (g, x, gy) => {
    spire(g, x, gy, 22, 70, "#5e5a66", "#2a2433");
    g.beginPath();
    g.arc(x, gy - 50, 5, Math.PI, 0);
    fillInked(g, "#b08a3a", 0.7);
    for (const [gx, gy2] of [
      [x - 24, gy - 60],
      [x + 22, gy - 44],
    ] as const) {
      g.beginPath();
      g.arc(gx, gy2, 5, Math.PI, 0);
      g.lineTo(gx + 5, gy2 + 8);
      g.lineTo(gx + 2, gy2 + 5);
      g.lineTo(gx, gy2 + 8);
      g.lineTo(gx - 2, gy2 + 5);
      g.lineTo(gx - 5, gy2 + 8);
      g.closePath();
      fillInked(g, "rgba(220,240,240,.85)", 0.6);
      g.fillStyle = INK;
      disc(g, gx - 1.5, gy2 - 1, 0.9);
      disc(g, gx + 1.5, gy2 - 1, 0.9);
    }
  },
  d3: (g, x, gy) => {
    house(g, x, gy, 60, 34, "#4a3a44", "#5a1018", { stone: true });
    for (const wx of [x - 20, x + 20]) {
      g.beginPath();
      g.rect(wx - 3, gy - 28, 6, 8);
      fillInked(g, "#d02a2a", 0.7);
    }
  },
  d4: (g, x, gy) => {
    tower(g, x, gy, 26, 100, "#2e2a34", "#1a1420");
    ball(g, x, gy - 112, 6, "#9fe07a");
    mist(g, x, gy - 112, 18, 0.5);
  },
  d5: (g, x, gy) => {
    g.beginPath();
    g.rect(x - 34, gy - 34, 68, 34);
    fillInked(g, "#d9d2bc");
    g.beginPath();
    g.arc(x, gy - 34, 26, Math.PI, 0);
    fillInked(g, "#c9c2ac");
    g.fillStyle = "#5a5248";
    for (let i = 0; i < 9; i++) disc(g, x - 30 + i * 7.5, gy - 30, 2);
    drawCharge(g, "skull", "#efe9d8", x, gy - 46, 12);
    g.beginPath();
    g.rect(x - 7, gy - 16, 14, 16);
    fillInked(g, "#140c14");
  },
  hall: (g, x, gy) => {
    house(g, x, gy, 92, 36, "#5e5a66", "#2a2433", { stone: true, door: false });
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.rect(x - 40 + i * 19, gy - 36, 5, 36);
      fillInked(g, "#8a8690", 0.6);
    }
    g.beginPath();
    g.rect(x - 8, gy - 18, 16, 18);
    fillInked(g, "#140c14");
  },
  guild: (g, x, gy) => {
    g.beginPath();
    g.moveTo(x - 9, gy);
    g.lineTo(x - 5, gy - 64);
    g.lineTo(x, gy - 72);
    g.lineTo(x + 5, gy - 64);
    g.lineTo(x + 9, gy);
    g.closePath();
    fillInked(g, "#2a2433");
    line(g, x - 3, gy - 20, x + 3, gy - 40, "#9fe07a", 1.2);
    mist(g, x, gy - 70, 16, 0.55);
  },
  guild2: (g, x, gy) => {
    tower(g, x + 26, gy, 22, 96, "#3e3a46", "#3a2a4a");
    ball(g, x + 26, gy - 128, 7, "#b28cff");
    mist(g, x + 26, gy - 128, 22, 0.5);
  },
  market: (g, x, gy) => {
    stalls(g, x, gy, ["#3a2a4a", "#5a1018", "#2a2433"]);
    g.fillStyle = "#9fe07a";
    for (const dx of [-36, 0, 36]) disc(g, x + dx, gy - 6, 2);
  },
  wall: (g, gy, w) => {
    line(g, 0, gy - 20, w, gy - 20, INK, 2.4);
    line(g, 0, gy - 6, w, gy - 6, INK, 2.4);
    for (let x = 4; x < w; x += 9) {
      line(g, x, gy, x, gy - 30, INK, 2);
      g.beginPath();
      g.moveTo(x - 2.5, gy - 30);
      g.lineTo(x, gy - 36);
      g.lineTo(x + 2.5, gy - 30);
      g.closePath();
      g.fillStyle = INK;
      g.fill();
    }
  },
};

/** Faction-unique buildings, drawn at their own slot in any town style. */
const UNIQUE: Record<string, Painter> = {
  roost: (g, x, gy) => {
    crag(g, x, gy, 64, 64, "#3e3638");
    for (const [dx, dy] of [
      [-20, -40],
      [16, -54],
    ] as const) {
      g.beginPath();
      g.ellipse(x + dx, gy + dy, 9, 3, 0, 0, Math.PI * 2);
      fillInked(g, "#6a4a2a", 0.7);
      g.fillStyle = "#d8c48a";
      disc(g, x + dx - 2, gy + dy - 2.4, 2.4);
      disc(g, x + dx + 3, gy + dy - 2.2, 2);
    }
    drawCharge(g, "dragon", "#7a2a1e", x + 4, gy - 84, 36);
  },
  hoard: (g, x, gy) => {
    g.beginPath();
    g.ellipse(x, gy, 40, 30, 0, Math.PI, 0);
    fillInked(g, "#3e3638");
    g.beginPath();
    g.ellipse(x, gy, 26, 18, 0, Math.PI, 0);
    fillInked(g, "#140806");
    g.beginPath();
    g.ellipse(x, gy, 20, 9, 0, Math.PI, 0);
    fillInked(g, "#e8b440", 0.7);
    g.fillStyle = "#fff2b0";
    for (let i = 0; i < 7; i++) disc(g, x - 14 + i * 4.6, gy - 3 - (i % 3) * 2, 1.1);
    roundRect(g, x + 10, gy - 9, 9, 6, 1);
    fillInked(g, "#8a5a32", 0.6);
  },
  meadhall: (g, x, gy) => {
    longhouse(g, x, gy, 92, 28, "#8a5a32");
    stick(g, x - 30, gy, x - 30, gy - 16, "#5a3a22", 1.4);
    g.beginPath();
    g.ellipse(x - 30, gy - 18, 7, 5, 0, 0, Math.PI * 2);
    fillInked(g, "#a8743a", 0.8);
  },
  bearpens: (g, x, gy) => {
    palisade(g, x, gy, 92, 20, "#6b4a2a");
    for (const [dx, k] of [
      [-18, 1],
      [16, 0.85],
    ] as const) {
      g.beginPath();
      g.ellipse(x + dx, gy - 22 * k, 10 * k, 7 * k, 0, Math.PI, 0);
      fillInked(g, "#5a3e28", 0.8);
      for (const ex of [-6, 6]) ball(g, x + dx + ex * k, gy - 28 * k, 2.4 * k, "#5a3e28", 0.6);
      g.fillStyle = INK;
      disc(g, x + dx + 3 * k, gy - 25 * k, 0.9);
    }
  },
  cathedral: (g, x, gy) => {
    g.beginPath();
    g.rect(x - 36, gy - 40, 72, 40);
    fillInked(g, "#d6cfbf");
    bricks(g, x - 36, gy - 40, 72, 40);
    triangle(g, x - 40, gy - 40, x, gy - 64, x + 40, gy - 40, "#2f5fa8");
    tower(g, x - 30, gy, 16, 86, "#d6cfbf", "#2f5fa8");
    tower(g, x + 30, gy, 16, 86, "#d6cfbf", "#2f5fa8");
    ball(g, x, gy - 28, 9, "#c23a2e");
    for (let i = 0; i < 8; i++)
      line(g, x, gy - 28, x + Math.cos(i * 0.785) * 9, gy - 28 + Math.sin(i * 0.785) * 9, INK, 0.6);
    archDoor(g, x, gy, 7, 12, "#4a2c16");
    drawCharge(g, "cross", "#e2bd57", x, gy - 72, 9);
  },
  lists: (g, x, gy) => {
    line(g, x - 46, gy - 10, x + 46, gy - 10, "#7a5230", 2.4);
    for (let xx = x - 46; xx <= x + 46; xx += 11.5) stick(g, xx, gy, xx, gy - 14, "#7a5230", 2);
    for (const [dx, c] of [
      [-30, "#2f5fa8"],
      [30, "#b8262b"],
    ] as const) {
      triangle(g, x + dx - 14, gy - 26, x + dx, gy - 40, x + dx + 14, gy - 26, c);
      for (let s = 0; s < 4; s++) {
        g.beginPath();
        g.rect(x + dx - 14 + s * 7, gy - 26, 7, 4);
        fillInked(g, s % 2 ? "#f1e9d2" : c, 0.5);
      }
      flag(g, x + dx, gy - 40, c);
    }
  },
  pit: (g, x, gy) => {
    g.beginPath();
    g.ellipse(x, gy - 4, 40, 9, 0, 0, Math.PI * 2);
    fillInked(g, "#5a4028");
    g.beginPath();
    g.ellipse(x, gy - 4, 30, 5, 0, 0, Math.PI * 2);
    fillInked(g, "#2a1c10", 0.7);
    palisade(g, x, gy - 6, 84, 14, "#7a5230");
    for (const sx of [-44, 44]) {
      stick(g, x + sx, gy, x + sx, gy - 40, "#5a3a22", 2.2);
      ball(g, x + sx, gy - 43, 4, "#e8e0cc");
    }
  },
  warren: (g, x, gy) => {
    g.beginPath();
    g.moveTo(x - 44, gy);
    g.quadraticCurveTo(x, gy - 50, x + 44, gy);
    g.closePath();
    fillInked(g, "#6a7a3a");
    hatch(g, x - 30, gy - 30, x + 30, gy, 10, "rgba(30,40,10,.35)", 0.8);
    for (const [dx, r] of [
      [-22, 7],
      [6, 9],
      [26, 6],
    ] as const) {
      g.beginPath();
      g.ellipse(x + dx, gy, r, r * 1.2, 0, Math.PI, 0);
      fillInked(g, "#140c06");
      g.fillStyle = "#f5e7a0";
      disc(g, x + dx - 2, gy - r * 0.6, 1);
      disc(g, x + dx + 2, gy - r * 0.6, 1);
    }
  },
  falconry: (g, x, gy) => {
    tower(g, x, gy, 24, 70, "#c2b8a0", "#3f6b2a");
    for (let i = 0; i < 3; i++)
      stick(g, x - 30 + i * 30, gy, x - 30 + i * 30, gy - 30 - i * 4, "#6b4a2a", 1.6);
    for (const [bx, by] of [
      [x - 22, gy - 110],
      [x + 18, gy - 124],
      [x + 40, gy - 100],
    ] as const) {
      g.beginPath();
      g.moveTo(bx - 7, by);
      g.quadraticCurveTo(bx - 3, by - 4, bx, by);
      g.quadraticCurveTo(bx + 3, by - 4, bx + 7, by);
      g.strokeStyle = INK;
      g.lineWidth = 1.6;
      g.stroke();
    }
  },
  butts: (g, x, gy) => {
    for (const dx of [-30, 0, 30]) {
      stick(g, x + dx - 6, gy, x + dx, gy - 26, "#6b4a2a", 1.6);
      stick(g, x + dx + 6, gy, x + dx, gy - 26, "#6b4a2a", 1.6);
      for (const [r, c] of [
        [11, "#f1e9d2"],
        [8, "#3f6b2a"],
        [5, "#f1e9d2"],
        [2.5, "#b8262b"],
      ] as const)
        ball(g, x + dx, gy - 28, r, c, 0.6);
      line(g, x + dx + 1, gy - 29, x + dx + 9, gy - 33, "#a07a50", 0.9);
    }
  },
  charnel: (g, x, gy) => {
    g.beginPath();
    g.ellipse(x, gy - 3, 42, 9, 0, 0, Math.PI * 2);
    fillInked(g, "#2a1c20");
    g.fillStyle = "#d9d2bc";
    for (let i = 0; i < 14; i++) disc(g, x - 34 + i * 5.2, gy - 5 - (i % 3) * 2, 2.2);
    for (const sx of [-46, 46]) {
      stick(g, x + sx, gy, x + sx, gy - 46, "#3a2a2a", 2.2);
      g.beginPath();
      g.moveTo(x + sx - 4, gy - 46);
      g.quadraticCurveTo(x + sx, gy - 58, x + sx + 4, gy - 46);
      fillInked(g, "#9fe07a", 0.6);
    }
    mist(g, x, gy - 10, 40, 0.4);
  },
  shrine: (g, x, gy) => {
    g.beginPath();
    g.rect(x - 30, gy - 10, 60, 10);
    fillInked(g, "#5e5a66");
    for (const dx of [-24, 24]) {
      g.beginPath();
      g.rect(x + dx - 4, gy - 50, 8, 40);
      fillInked(g, "#6a6670");
    }
    triangle(g, x - 32, gy - 50, x, gy - 66, x + 32, gy - 50, "#2a2433");
    g.beginPath();
    g.rect(x - 8, gy - 26, 16, 16);
    fillInked(g, "#3a2a3a");
    ball(g, x, gy - 34, 6, "#b28cff");
    mist(g, x, gy - 34, 22, 0.45);
  },
};

const DEFAULT_SLOTS: Record<string, TownSlot> = {
  guild: [150, 200, 0.8],
  guild2: [150, 200, 0.8],
  keep: [360, 200, 0.85],
  hall: [575, 200, 0.8],
  d0: [55, 278, 1],
  d1: [145, 278, 1],
  d2: [245, 278, 1],
  market: [360, 278, 1],
  d3: [470, 278, 1],
  d4: [565, 278, 1],
  d5: [662, 278, 1],
};

const PAINTERS: Record<TownStyle, Style> = {
  stone: STONE,
  rough: ROUGH,
  grave: GRAVE,
  frost: FROST,
  ember: EMBER,
};

const SKIES: Record<TownStyle, { sky: [string, string]; hills: string; ground: [string, string] }> =
  {
    stone: { sky: ["#8fb6d4", "#f1e2bc"], hills: "#7d9a6a", ground: ["#6f9a4a", "#4b7a35"] },
    rough: { sky: ["#6d4a5a", "#e0a070"], hills: "#6a5a4a", ground: ["#7a6a48", "#5a4a30"] },
    grave: { sky: ["#2a2438", "#8a9a8a"], hills: "#3e4446", ground: ["#4a5048", "#2e3430"] },
    frost: { sky: ["#2e4258", "#a9bccb"], hills: "#93a6b4", ground: ["#e6edf1", "#b6c5cf"] },
    ember: { sky: ["#2a1418", "#d8683a"], hills: "#3a2e30", ground: ["#4a3a34", "#2a201e"] },
  };

export interface TownScene {
  built: Record<string, true>;
  style: TownStyle;
  look: TownLook;
  uniques: BuildingDef[];
  backdrop: HTMLImageElement | null;
  images: Record<string, HTMLImageElement | null>;
}

/** Paints a town panorama at width × height (the scene is 720 × 300, scaled to fit). */
export function paintTown(scene: TownScene, width = 1440, height = 600): HTMLCanvasElement {
  const { built, style, look, uniques, backdrop, images } = scene;
  const c = makeCanvas(width, height);
  const g = context2d(c);
  g.scale(width / 720, height / 300);
  const palette = SKIES[style];
  const painters = PAINTERS[style];
  const rng = mulberry32(5);
  const slots: Record<string, TownSlot> = { ...DEFAULT_SLOTS, ...look.slots };
  for (const u of uniques) if (!slots[u.id] && u.slot) slots[u.id] = u.slot;

  const sky = g.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, palette.sky[0]);
  sky.addColorStop(1, palette.sky[1]);
  g.fillStyle = sky;
  g.fillRect(0, 0, 720, 300);
  g.fillStyle = "rgba(255,255,255,.5)";
  for (let i = 0; i < 5; i++) {
    const cx = rng() * 720;
    const cy = 20 + rng() * 60;
    for (let j = 0; j < 4; j++) disc(g, cx + j * 14, cy + (j % 2) * 4, 10 + rng() * 6);
  }
  if (style === "grave") {
    g.fillStyle = "#f1edd8";
    disc(g, 590, 62, 26);
    g.fillStyle = "rgba(42,36,56,.25)";
    disc(g, 600, 56, 22);
  }
  g.fillStyle = palette.hills;
  g.beginPath();
  g.moveTo(0, 190);
  for (let x = 0; x <= 720; x += 60) g.quadraticCurveTo(x + 30, 140 + rng() * 30, x + 60, 180);
  g.lineTo(720, 300);
  g.lineTo(0, 300);
  g.closePath();
  g.fill();
  const ground = g.createLinearGradient(0, 200, 0, 300);
  ground.addColorStop(0, palette.ground[0]);
  ground.addColorStop(1, palette.ground[1]);
  g.fillStyle = ground;
  g.fillRect(0, 200, 720, 100);
  if (backdrop) {
    const k = Math.max(720 / backdrop.width, 300 / backdrop.height);
    g.drawImage(
      backdrop,
      (720 - backdrop.width * k) / 2,
      (300 - backdrop.height * k) / 2,
      backdrop.width * k,
      backdrop.height * k,
    );
    g.fillStyle = "rgba(80,60,30,.18)";
    g.fillRect(0, 0, 720, 300);
    g.fillStyle = "rgba(70,100,50,.85)";
    g.fillRect(0, 262, 720, 38);
  }

  // Buildings go on their own layer, which is then inked as a whole.
  const layer = makeCanvas(c.width, c.height);
  const lg = context2d(layer);
  lg.scale(width / 720, height / 300);
  const draw = (id: string) => {
    const slot = slots[id];
    if (!slot) return;
    lg.save();
    lg.translate(slot[0], slot[1]);
    lg.scale(slot[2], slot[2]);
    const image = images[id];
    if (image) {
      const h = 110;
      const w = (image.width * h) / image.height;
      lg.drawImage(image, -w / 2, -h, w, h);
    } else {
      const painter =
        painters[id] ??
        UNIQUE[id] ??
        ((p: Ctx) => house(p, 0, 0, 50, 28, "#c9c2b2", "#6a4a3a", { stone: true }));
      painter(lg, 0, 0);
    }
    lg.restore();
  };
  if (built.guild2) draw("guild2");
  if (built.guild) draw("guild");
  if (look.showKeep) draw("keep");
  if (built.hall) draw("hall");
  for (const u of uniques) if (built[u.id]) draw(u.id);
  if (look.showWall) painters.wall(lg, 236, 720);
  for (const id of ["d0", "d1", "d2", "market", "d3", "d4", "d5"]) {
    const slot = slots[id];
    if (built[id]) {
      draw(id);
      // An upgraded dwelling flies a gold pennant beside it.
      if (built[`u${id.slice(1)}`] && slot) {
        lg.save();
        lg.translate(slot[0] + 36 * slot[2], slot[1]);
        lg.scale(slot[2], slot[2]);
        stick(lg, 0, 0, 0, -38, "#3a2a1a", 1.4);
        flag(lg, 0, -38, "#e2bd57", "star");
        lg.restore();
      }
    } else if (id !== "market" && slot) {
      lg.fillStyle = "rgba(60,40,20,.25)";
      lg.beginPath();
      lg.ellipse(slot[0], slot[1], 26, 5, 0, 0, Math.PI * 2);
      lg.fill();
    }
  }
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(inkOutline(layer, 2.4), 0, 0);
  g.restore();
  if (style === "frost") {
    const snow = mulberry32(17);
    g.fillStyle = "rgba(255,255,255,.85)";
    for (let i = 0; i < 140; i++) disc(g, snow() * 720, snow() * 300, 0.6 + snow() * 1.4);
  }
  if (style === "ember") {
    const sparks = mulberry32(23);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(255,${120 + Math.floor(sparks() * 100)},40,${0.4 + sparks() * 0.5})`;
      disc(g, sparks() * 720, sparks() * 260, 0.5 + sparks() * 1.2);
    }
  }
  if (style === "grave") {
    const fog = mulberry32(11);
    for (let i = 0; i < 9; i++) mist(g, fog() * 720, 230 + fog() * 60, 60 + fog() * 50, 0.22);
  }
  const vignette = g.createRadialGradient(360, 150, 200, 360, 150, 460);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(20,12,6,.45)");
  g.fillStyle = vignette;
  g.fillRect(0, 0, 720, 300);
  return c;
}
