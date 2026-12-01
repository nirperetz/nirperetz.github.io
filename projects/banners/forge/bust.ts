import { CHARGES, type Charge } from "../src/content/types";
import { drawCharge } from "../src/view/art/heraldry";
import { type Ctx, disc, fillInked, INK, line, shade } from "../src/view/art/ink";
import type { Look } from "./look";

/**
 * A hero seen from the front, head and shoulders, for animated portraits. Drawn in a 100 × 100
 * box: the face is centred at (50, 42), the shoulders fill the bottom. `t` runs 0..1 through one
 * loop of breathing; `blink` closes the eyes (0 open, 1 shut).
 */
export interface BustPose {
  t: number;
  blink: number;
}

const isCharge = (c: string | undefined): c is Charge =>
  c !== undefined && (CHARGES as readonly string[]).includes(c);

const FACE = { x: 50, y: 42, rx: 14.5, ry: 17.5 };

export function paintBust(g: Ctx, L: Look, pose: BustPose): void {
  const wave = Math.sin(pose.t * Math.PI * 2);
  const sway = Math.sin(pose.t * Math.PI * 2 + 0.9);
  const breath = wave * 0.7;
  const skin = L.skull ? (L.skin ?? "#e8e2cc") : (L.skin ?? "#e5b58c");
  const hooded = Boolean(L.hood);
  const helmType = hooded ? null : (L.helmType ?? (L.helm ? "nasal" : null));

  // Body first; the head bobs a little less than the chest heaves, and tilts very slightly.
  g.save();
  g.translate(0, breath);
  if (L.cape) cape(g, L.cape);
  if (L.collar) collar(g, L.collar);
  if (L.braids && L.hair) locks(g, L.hair, sway, "back");
  torso(g, L);
  if (L.pauldrons) pauldrons(g, L.pauldrons);
  if (L.amulet) amulet(g, L.amulet, wave);
  g.restore();

  g.save();
  g.translate(0, breath * 0.6);
  g.translate(50, 60);
  g.rotate(sway * 0.025);
  g.translate(-50, -60);
  neck(g, L, skin);
  if (hooded) hoodBack(g, L);
  const bareHead = Boolean(L.hair && !helmType && !hooded && !L.wizardHat);
  if (bareHead && L.hair) {
    if (L.hairStyle === "crop") cropBack(g, L.hair);
    else hairBack(g, L.hair, L.braids === true);
  }
  ears(g, L, skin);
  head(g, L, skin);
  face(g, L, skin, pose, wave);
  if (L.beard) {
    if (L.beardStyle === "short") shortBeard(g, L.beard, skin, L.beardFleck);
    else beard(g, L.beard);
  }
  if (bareHead && L.hair) {
    if (L.hairStyle === "crop") cropFront(g, L.hair);
    else fringe(g, L.hair);
  }
  if (L.glasses) glasses(g, L, pose.t);
  if (hooded) hoodFront(g, L);
  if (helmType) helmet(g, L, helmType, sway);
  if (L.cap) cap(g, L.cap);
  if (L.wizardHat) wizardHat(g, L.wizardHat, L.trim, sway);
  if (L.plume && !hooded) plume(g, L.plume, sway, helmType);
  g.restore();

  if (L.braids && L.hair) {
    g.save();
    g.translate(0, breath * 0.8);
    locks(g, L.hair, sway, "front");
    g.restore();
  }
  if (L.falcon) falcon(g, L.falcon, pose.t, breath);
}

// ------------------------------------------------------------------ body

function cape(g: Ctx, color: string): void {
  g.beginPath();
  g.moveTo(8, 104);
  g.quadraticCurveTo(10, 70, 30, 62);
  g.lineTo(70, 62);
  g.quadraticCurveTo(90, 70, 92, 104);
  g.closePath();
  fillInked(g, shade(color, -18), 0.9);
}

function collar(g: Ctx, color: string): void {
  g.beginPath();
  g.moveTo(28, 66);
  g.quadraticCurveTo(26, 46, 34, 34);
  g.lineTo(40, 58);
  g.lineTo(60, 58);
  g.lineTo(66, 34);
  g.quadraticCurveTo(74, 46, 72, 66);
  g.closePath();
  fillInked(g, color, 0.8);
}

function torso(g: Ctx, L: Look): void {
  const body = L.robe ?? L.body ?? "#777";
  const mail = L.mail === true && !L.robe;
  const shoulders = () => {
    g.beginPath();
    g.moveTo(12, 104);
    g.quadraticCurveTo(12, 74, 26, 68);
    g.quadraticCurveTo(38, 63, 50, 63);
    g.quadraticCurveTo(62, 63, 74, 68);
    g.quadraticCurveTo(88, 74, 88, 104);
    g.closePath();
  };
  shoulders();
  fillInked(g, mail ? "#8d949b" : body, 1);
  g.save();
  shoulders();
  g.clip();
  if (mail) {
    g.strokeStyle = "rgba(40,40,50,.5)";
    g.lineWidth = 0.45;
    for (let y = 64; y < 104; y += 1.7)
      for (let x = 10; x < 90; x += 2) {
        g.beginPath();
        g.arc(x + ((y * 1.3) % 2), y, 0.7, 0, Math.PI);
        g.stroke();
      }
  }
  // light from the left
  const light = g.createLinearGradient(12, 0, 88, 0);
  light.addColorStop(0, "rgba(255,245,220,.16)");
  light.addColorStop(0.5, "rgba(255,245,220,0)");
  light.addColorStop(1, "rgba(0,0,0,.18)");
  g.fillStyle = light;
  g.fillRect(0, 60, 100, 50);
  if (L.tabard && !L.robe) {
    g.beginPath();
    g.moveTo(33, 104);
    g.lineTo(35, 67);
    g.quadraticCurveTo(50, 64, 65, 67);
    g.lineTo(67, 104);
    g.closePath();
    fillInked(g, L.tabard, 0.8);
    if (L.trim) {
      line(g, 35.5, 70, 33.5, 104, L.trim, 0.9);
      line(g, 64.5, 70, 66.5, 104, L.trim, 0.9);
    }
    if (isCharge(L.charge)) drawCharge(g, L.charge, L.chargeColor ?? "#e2bd57", 50, 86, 18);
  } else if (L.robe) {
    // a robe crossing at a V neck over the body colour
    g.beginPath();
    g.moveTo(42, 64);
    g.lineTo(50, 80);
    g.lineTo(58, 64);
    g.closePath();
    fillInked(g, L.body ?? shade(body, 30), 0.7);
    if (L.trim) {
      line(g, 42, 64, 50, 80, L.trim, 1.1);
      line(g, 58, 64, 50, 80, L.trim, 1.1);
    }
    if (isCharge(L.charge)) drawCharge(g, L.charge, L.chargeColor ?? "#e2bd57", 50, 92, 13);
  } else if (isCharge(L.charge)) {
    drawCharge(g, L.charge, L.chargeColor ?? "#e2bd57", 50, 88, 15);
  }
  g.restore();
  if (L.fur) {
    g.beginPath();
    g.moveTo(16, 82);
    for (let i = 0; i <= 14; i++) {
      const x = 16 + (i * 68) / 14;
      const dip = Math.sin((i / 14) * Math.PI) * 4;
      g.lineTo(x, (i % 2 ? 79 : 84) + dip);
    }
    g.quadraticCurveTo(80, 68, 66, 64);
    g.quadraticCurveTo(50, 70, 34, 64);
    g.quadraticCurveTo(20, 68, 16, 82);
    g.closePath();
    fillInked(g, L.fur, 0.8);
    g.strokeStyle = "rgba(0,0,0,.18)";
    g.lineWidth = 0.6;
    for (let x = 22; x < 80; x += 4.5) line(g, x, 70, x + 1, 77, "rgba(0,0,0,.18)", 0.6);
  }
  if (L.ribs) {
    for (let y = 72; y < 100; y += 4) {
      g.strokeStyle = "#e8e2cc";
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(36, y + 2);
      g.quadraticCurveTo(50, y - 2, 64, y + 2);
      g.stroke();
    }
  }
}

function neck(g: Ctx, L: Look, skin: string): void {
  g.beginPath();
  g.moveTo(43, 54);
  g.lineTo(42.5, 66);
  g.quadraticCurveTo(50, 69, 57.5, 66);
  g.lineTo(57, 54);
  g.closePath();
  fillInked(g, L.skull ? "#cfc8b2" : shade(skin, -12), 0.8);
  g.fillStyle = "rgba(0,0,0,.18)";
  g.beginPath();
  g.ellipse(50, 56, 7, 3, 0, 0, Math.PI);
  g.fill();
}

// ------------------------------------------------------------------ head

function ears(g: Ctx, L: Look, skin: string): void {
  if (L.skull) return;
  for (const d of [-1, 1]) {
    g.beginPath();
    if (L.ears) {
      g.moveTo(50 + d * 13.5, 40);
      g.lineTo(50 + d * 30, 30);
      g.lineTo(50 + d * 14, 48);
    } else g.ellipse(50 + d * 14.6, 44, 2.6, 4.2, d * 0.2, 0, Math.PI * 2);
    g.closePath();
    fillInked(g, shade(skin, -8), 0.8);
  }
}

function head(g: Ctx, L: Look, skin: string): void {
  g.beginPath();
  g.ellipse(FACE.x, FACE.y, FACE.rx, FACE.ry, 0, 0, Math.PI * 2);
  fillInked(g, skin, 1);
  // shade the right cheek and under the brow
  g.save();
  g.beginPath();
  g.ellipse(FACE.x, FACE.y, FACE.rx, FACE.ry, 0, 0, Math.PI * 2);
  g.clip();
  const shadeGrad = g.createLinearGradient(36, 0, 64, 0);
  shadeGrad.addColorStop(0, "rgba(255,240,220,.18)");
  shadeGrad.addColorStop(0.55, "rgba(0,0,0,0)");
  shadeGrad.addColorStop(1, "rgba(0,0,0,.2)");
  g.fillStyle = shadeGrad;
  g.fillRect(30, 20, 40, 45);
  if (L.skull) {
    // a bare skull: dark sockets, a nose hole, teeth
    g.fillStyle = "#2a1e1a";
    for (const d of [-1, 1]) {
      g.beginPath();
      g.ellipse(50 + d * 5.6, 41, 3.8, 4.4, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.beginPath();
    g.moveTo(50, 46);
    g.lineTo(48, 50);
    g.lineTo(52, 50);
    g.closePath();
    g.fill();
    g.fillRect(43, 53, 14, 3.6);
    g.fillStyle = skin;
    for (let x = 44; x < 56; x += 2.4) g.fillRect(x, 53.2, 1.6, 3.2);
  } else if (!L.eyeGlow) {
    g.fillStyle = "rgba(220,80,70,.14)";
    disc(g, 41, 48, 3.4);
    disc(g, 59, 48, 3.4);
  }
  g.restore();
}

function face(g: Ctx, L: Look, skin: string, pose: BustPose, wave: number): void {
  if (L.skull) {
    if (L.eyeGlow) eyeGlow(g, L.eyeGlow, 41, wave);
    return;
  }
  // A slow glance to the side and back in the middle of the loop.
  const look = Math.max(0, Math.sin(pose.t * Math.PI * 2 - 0.6)) * 0.9;
  const open = 1 - pose.blink;
  if (L.oneEye) {
    eye(g, 50, 40, 4.2, open, look, L.eyeGlow);
  } else {
    eye(g, 44.2, 41, 2.7, open, look, L.eyeGlow);
    eye(g, 55.8, 41, 2.7, open, look, L.eyeGlow);
  }
  // brows
  const brow = shade(L.hair ?? L.beard ?? skin, -55);
  line(g, 40.5, 36.6, 47, 36, brow, 1.2);
  line(g, 53, 36, 59.5, 36.6, brow, 1.2);
  // nose and mouth
  g.strokeStyle = shade(skin, -45);
  g.lineWidth = 0.9;
  g.beginPath();
  g.moveTo(50.4, 40);
  g.quadraticCurveTo(52.6, 46, 50.6, 48);
  g.quadraticCurveTo(49.4, 48.6, 48.2, 47.8);
  g.stroke();
  if (!L.beard) {
    g.beginPath();
    g.moveTo(46, 52.6);
    g.quadraticCurveTo(50, 54.2, 54, 52.6);
    g.stroke();
  }
}

function eye(
  g: Ctx,
  x: number,
  y: number,
  r: number,
  open: number,
  look: number,
  glow: string | undefined,
): void {
  if (open < 0.2) {
    line(g, x - r, y + 0.4, x + r, y + 0.4, INK, 0.9);
    return;
  }
  if (glow) {
    eyeGlow(g, glow, y, 0, x, r * open);
    return;
  }
  g.save();
  g.beginPath();
  g.ellipse(x, y, r * 1.15, r * 0.8 * open, 0, 0, Math.PI * 2);
  fillInked(g, "#fbf6ea", 0.6);
  g.beginPath();
  g.ellipse(x, y, r * 1.15, r * 0.8 * open, 0, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = "#4a3624";
  disc(g, x + look, y, r * 0.62);
  g.fillStyle = INK;
  disc(g, x + look, y, r * 0.32);
  g.fillStyle = "rgba(255,255,255,.85)";
  disc(g, x + look - r * 0.25, y - r * 0.25, r * 0.14);
  g.restore();
  // upper lid line
  line(g, x - r * 1.2, y - r * 0.55 * open, x + r * 1.2, y - r * 0.55 * open, INK, 0.8);
}

/** Eyes that shine: undead and orc heroes. */
function eyeGlow(g: Ctx, color: string, y: number, wave: number, x?: number, r = 2.4): void {
  const xs = x === undefined ? [44.4, 55.6] : [x];
  for (const ex of xs) {
    const glow = g.createRadialGradient(ex, y, 0, ex, y, r * 3.2);
    glow.addColorStop(0, "rgba(255,255,255,.95)");
    glow.addColorStop(0.3, color);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    g.globalAlpha = 0.85 + wave * 0.15;
    g.fillStyle = glow;
    g.fillRect(ex - r * 3.2, y - r * 3.2, r * 6.4, r * 6.4);
    g.globalAlpha = 1;
  }
}

function beard(g: Ctx, color: string): void {
  g.beginPath();
  g.moveTo(37.5, 44);
  g.quadraticCurveTo(38, 58, 44, 63);
  g.quadraticCurveTo(50, 68, 56, 63);
  g.quadraticCurveTo(62, 58, 62.5, 44);
  g.quadraticCurveTo(60, 52, 55, 51);
  g.quadraticCurveTo(50, 49.6, 45, 51);
  g.quadraticCurveTo(40, 52, 37.5, 44);
  g.closePath();
  fillInked(g, color, 0.8);
  // moustache and a dark mouth line
  g.beginPath();
  g.moveTo(43, 51.4);
  g.quadraticCurveTo(50, 48.6, 57, 51.4);
  g.quadraticCurveTo(50, 50.6, 43, 51.4);
  fillInked(g, shade(color, -15), 0.6);
  line(g, 47, 53.2, 53, 53.2, "rgba(40,20,10,.7)", 0.8);
  g.strokeStyle = "rgba(0,0,0,.18)";
  g.lineWidth = 0.5;
  for (let x = 42; x <= 58; x += 3) line(g, x, 55, x + (50 - x) * 0.12, 62, "rgba(0,0,0,.18)", 0.5);
}

function hairBack(g: Ctx, color: string, long: boolean): void {
  g.beginPath();
  g.ellipse(50, 38, 17.5, 19, 0, Math.PI, 0);
  g.lineTo(67.5, long ? 58 : 46);
  g.quadraticCurveTo(64, long ? 62 : 48, 60, long ? 56 : 44);
  g.lineTo(40, long ? 56 : 44);
  g.quadraticCurveTo(36, long ? 62 : 48, 32.5, long ? 58 : 46);
  g.closePath();
  fillInked(g, color, 0.9);
}

function fringe(g: Ctx, color: string): void {
  g.beginPath();
  g.moveTo(35.6, 38);
  g.quadraticCurveTo(36, 23, 50, 23);
  g.quadraticCurveTo(64, 23, 64.4, 38);
  g.quadraticCurveTo(60, 30, 53, 31);
  g.quadraticCurveTo(46, 34, 40, 31);
  g.quadraticCurveTo(37, 33, 35.6, 38);
  g.closePath();
  fillInked(g, color, 0.8);
  g.strokeStyle = shade(color, -30);
  g.lineWidth = 0.5;
  for (const x of [42, 47, 53, 58]) line(g, x, 25, x - 2, 31, shade(color, -30), 0.5);
}

/** Braids: the back half hangs behind the shoulders, the front half over them. */
function locks(g: Ctx, color: string, sway: number, layer: "back" | "front"): void {
  for (const d of [-1, 1]) {
    const x0 = 50 + d * 13.5;
    const x1 = 50 + d * (layer === "back" ? 18 : 15) + sway * 0.6;
    if (layer === "back") {
      g.beginPath();
      g.moveTo(x0, 36);
      g.quadraticCurveTo(50 + d * 20, 52, x1, 72);
      g.lineTo(x1 - d * 5, 72);
      g.quadraticCurveTo(50 + d * 13, 52, 50 + d * 10, 40);
      g.closePath();
      fillInked(g, shade(color, -15), 0.8);
      continue;
    }
    // a plaited braid with bands
    for (let i = 0; i < 6; i++) {
      const y = 58 + i * 5.2;
      g.beginPath();
      g.ellipse(x1 + Math.sin(i) * 0.4, y, 2.9, 3, 0, 0, Math.PI * 2);
      fillInked(g, i % 2 ? shade(color, -12) : color, 0.6);
    }
    g.beginPath();
    g.rect(x1 - 2, 88, 4, 2.4);
    fillInked(g, "#c9a23a", 0.5);
  }
}

function hoodBack(g: Ctx, L: Look): void {
  const c = shade(L.hood === true ? (L.body ?? "#777") : (L.hood as string), -18);
  g.beginPath();
  g.moveTo(26, 70);
  g.quadraticCurveTo(28, 18, 50, 16);
  g.quadraticCurveTo(72, 18, 74, 70);
  g.closePath();
  fillInked(g, c, 1);
}

function hoodFront(g: Ctx, L: Look): void {
  const c = shade(L.hood === true ? (L.body ?? "#777") : (L.hood as string), -18);
  // the rim frames the face; inside the top is in shadow
  g.save();
  g.beginPath();
  g.ellipse(FACE.x, FACE.y, FACE.rx, FACE.ry, 0, 0, Math.PI * 2);
  g.clip();
  const dark = g.createLinearGradient(0, 24, 0, 46);
  dark.addColorStop(0, "rgba(10,6,12,.85)");
  dark.addColorStop(1, "rgba(10,6,12,0)");
  g.fillStyle = dark;
  g.fillRect(30, 20, 40, 30);
  g.restore();
  g.beginPath();
  g.moveTo(26, 70);
  g.quadraticCurveTo(28, 18, 50, 16);
  g.quadraticCurveTo(72, 18, 74, 70);
  g.lineTo(64, 66);
  g.quadraticCurveTo(66, 26, 50, 25);
  g.quadraticCurveTo(34, 26, 36, 66);
  g.closePath();
  fillInked(g, c, 1);
  g.fillStyle = "rgba(255,255,255,.08)";
  g.beginPath();
  g.ellipse(36, 40, 3, 16, 0.1, 0, Math.PI * 2);
  g.fill();
}

// ------------------------------------------------------------------ headgear

function helmet(g: Ctx, L: Look, type: string, sway: number): void {
  const c = L.helm ?? "#c9d0d8";
  switch (type) {
    case "great": {
      g.beginPath();
      g.moveTo(33, 60);
      g.lineTo(32.5, 30);
      g.quadraticCurveTo(50, 16, 67.5, 30);
      g.lineTo(67, 60);
      g.quadraticCurveTo(50, 64, 33, 60);
      g.closePath();
      fillInked(g, c, 1);
      g.fillStyle = "rgba(255,255,255,.14)";
      g.fillRect(36, 30, 5, 26);
      // the eye slit and the cross of the visor
      g.fillStyle = INK;
      g.fillRect(36, 38.5, 28, 3);
      g.fillStyle = L.trim ?? shade(c, 40);
      g.fillRect(48.8, 22, 2.4, 36);
      g.fillStyle = INK;
      for (let i = 0; i < 4; i++) for (const d of [-1, 1]) disc(g, 50 + d * (5 + i * 2.4), 50, 0.6);
      if (L.eyeGlow) eyeGlow(g, L.eyeGlow, 40, 0);
      if (L.crest) {
        g.beginPath();
        g.moveTo(44, 21);
        g.quadraticCurveTo(50, 6 + sway, 56, 21);
        g.closePath();
        fillInked(g, L.crest, 0.8);
      }
      return;
    }
    case "kettle":
      g.beginPath();
      g.ellipse(50, 33, 16, 12, 0, Math.PI, 0);
      g.closePath();
      fillInked(g, c, 1);
      g.beginPath();
      g.ellipse(50, 33.5, 27, 5.5, 0, 0, Math.PI * 2);
      fillInked(g, shade(c, -12), 0.9);
      g.fillStyle = "rgba(255,255,255,.3)";
      g.beginPath();
      g.ellipse(44, 26, 4, 2, -0.4, 0, Math.PI * 2);
      g.fill();
      return;
    case "crown": {
      g.beginPath();
      g.moveTo(36, 30);
      for (let i = 0; i <= 6; i++) g.lineTo(36 + (i * 28) / 6, i % 2 ? 26 : 18);
      g.lineTo(64, 30);
      g.quadraticCurveTo(50, 33, 36, 30);
      g.closePath();
      fillInked(g, c, 0.9);
      g.fillStyle = L.crest ?? "#c23a2e";
      disc(g, 50, 26.5, 1.8);
      g.fillStyle = "#7fb0ff";
      disc(g, 41, 27.5, 1.1);
      disc(g, 59, 27.5, 1.1);
      return;
    }
    default: {
      // nasal helm: a dome to the brow, a bar down the nose
      if (type === "horned") {
        const horn = L.trim ?? "#efe6cf";
        for (const d of [-1, 1]) {
          g.beginPath();
          g.moveTo(50 + d * 13, 30);
          g.quadraticCurveTo(50 + d * 30, 28, 50 + d * 27, 8);
          g.quadraticCurveTo(50 + d * 24, 22, 50 + d * 12, 25);
          g.closePath();
          fillInked(g, d < 0 ? shade(horn, -18) : horn, 0.9);
        }
      }
      g.beginPath();
      g.moveTo(34.6, 37);
      g.quadraticCurveTo(34, 20, 50, 19);
      g.quadraticCurveTo(66, 20, 65.4, 37);
      g.quadraticCurveTo(50, 33.5, 34.6, 37);
      g.closePath();
      fillInked(g, c, 1);
      g.beginPath();
      g.moveTo(34.6, 37);
      g.quadraticCurveTo(50, 33.5, 65.4, 37);
      g.lineTo(65.2, 34.6);
      g.quadraticCurveTo(50, 31, 34.8, 34.6);
      g.closePath();
      fillInked(g, shade(c, -18), 0.6);
      g.beginPath();
      g.rect(48.6, 34, 2.8, 13);
      fillInked(g, c, 0.7);
      g.fillStyle = "rgba(255,255,255,.4)";
      g.beginPath();
      g.ellipse(43, 25, 4, 2, -0.5, 0, Math.PI * 2);
      g.fill();
      if (L.crest) {
        g.beginPath();
        g.moveTo(46, 19.5);
        g.quadraticCurveTo(50, 9 + sway, 54, 19.5);
        g.closePath();
        fillInked(g, L.crest, 0.8);
      }
    }
  }
}

function cap(g: Ctx, color: string): void {
  g.beginPath();
  g.ellipse(48, 27, 19, 7, -0.12, 0, Math.PI * 2);
  fillInked(g, color, 0.9);
  g.beginPath();
  g.ellipse(48, 25, 13, 8, -0.12, Math.PI, 0);
  g.closePath();
  fillInked(g, shade(color, 12), 0.8);
}

function wizardHat(g: Ctx, color: string, trim: string | undefined, sway: number): void {
  g.beginPath();
  g.moveTo(36, 27);
  g.quadraticCurveTo(44, 12, 54 + sway * 2, -2);
  g.quadraticCurveTo(56, 12, 64, 27);
  g.closePath();
  fillInked(g, color, 0.9);
  g.beginPath();
  g.ellipse(50, 28, 22, 5, 0, 0, Math.PI * 2);
  fillInked(g, color, 0.9);
  if (trim) line(g, 37, 25, 63, 25, trim, 1.4);
}

/** A feather from the top of the helm, swaying. */
function plume(g: Ctx, color: string, sway: number, helm: string | null): void {
  const top = helm === "crown" ? 20 : helm ? 20 : 24;
  g.beginPath();
  g.moveTo(54, top);
  g.quadraticCurveTo(64 + sway * 1.5, top - 14, 78 + sway * 2.5, top - 4);
  g.quadraticCurveTo(68 + sway * 1.5, top - 5, 56, top + 2);
  g.closePath();
  fillInked(g, color, 0.8);
  g.strokeStyle = shade(color, -30);
  g.lineWidth = 0.5;
  for (let i = 1; i < 5; i++) {
    const x = 56 + i * 4.5 + sway * i * 0.4;
    line(g, x, top - 2 - i * 1.6, x + 2, top + 0.5 - i * 0.8, shade(color, -30), 0.5);
  }
}

/** A hunting bird perched on the left shoulder, turning its head. */
function falcon(g: Ctx, color: string, t: number, breath: number): void {
  const turn = Math.sin(t * Math.PI * 2 * 2) > 0.3 ? 1 : 0;
  g.save();
  g.translate(22, 66 + breath);
  g.beginPath();
  g.moveTo(-3, 4);
  g.lineTo(-7, 16);
  g.lineTo(1, 15);
  g.closePath();
  fillInked(g, shade(color, -25), 0.7);
  g.beginPath();
  g.ellipse(0, -1, 6.5, 9, 0.15, 0, Math.PI * 2);
  fillInked(g, color, 0.8);
  g.beginPath();
  g.ellipse(-1.4, 0, 3.6, 7.4, 0.3, 0, Math.PI * 2);
  fillInked(g, shade(color, -30), 0.6);
  g.fillStyle = "rgba(255,255,255,.55)";
  g.beginPath();
  g.ellipse(2, 1, 2.4, 4.4, 0.1, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(1, -11, 4.6, 0, Math.PI * 2);
  fillInked(g, shade(color, 25), 0.8);
  g.fillStyle = "#e8b440";
  g.beginPath();
  const bx = turn ? 4.4 : -2;
  g.moveTo(bx, -11.6);
  g.lineTo(bx + (turn ? 3.4 : -3.4), -10);
  g.lineTo(bx, -9);
  g.fill();
  g.fillStyle = INK;
  disc(g, turn ? 2.6 : -0.6, -12, 0.9);
  g.restore();
}

// ------------------------------------------------------------------ extra detail

/** Hair cut short: a close dome with no locks hanging down. */
function cropBack(g: Ctx, color: string): void {
  g.beginPath();
  g.ellipse(50, 37, 15.6, 16.4, 0, Math.PI * 1.02, Math.PI * 1.98);
  g.lineTo(65, 40);
  g.lineTo(35, 40);
  g.closePath();
  fillInked(g, color, 0.9);
}

/** The front of a crop: a hairline set back at the temples, with a little texture. */
function cropFront(g: Ctx, color: string): void {
  g.beginPath();
  g.moveTo(35.4, 39);
  g.quadraticCurveTo(34.6, 24, 50, 21.6);
  g.quadraticCurveTo(65.4, 24, 64.6, 39);
  g.quadraticCurveTo(63.6, 33, 61.4, 30.4);
  g.quadraticCurveTo(59, 28.4, 55, 28.6);
  g.quadraticCurveTo(50, 27.4, 45, 28.6);
  g.quadraticCurveTo(41, 28.4, 38.6, 30.4);
  g.quadraticCurveTo(36.4, 33, 35.4, 39);
  g.closePath();
  fillInked(g, color, 0.8);
  const tick = shade(color, 35);
  for (let i = 0; i < 18; i++) {
    const x = 38 + ((i * 7.3) % 24);
    const y = 23.6 + ((i * 3.7) % 4.6);
    line(g, x, y, x + 0.9, y + 1.6, tick, 0.45);
  }
  // sideburns into the beard
  for (const d of [-1, 1]) {
    g.beginPath();
    g.moveTo(50 + d * 14.8, 37);
    g.lineTo(50 + d * 14.4, 45);
    g.lineTo(50 + d * 12.8, 45);
    g.lineTo(50 + d * 13.4, 37);
    g.closePath();
    fillInked(g, color, 0.5);
  }
}

/** A trimmed beard along the jaw with a moustache, flecked with grey, and stubble on the cheeks. */
function shortBeard(g: Ctx, color: string, skin: string, fleck?: string): void {
  // stubble shadow over the cheeks
  g.save();
  g.beginPath();
  g.ellipse(FACE.x, FACE.y, FACE.rx, FACE.ry, 0, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = "rgba(40,30,30,.12)";
  g.beginPath();
  g.ellipse(50, 52, 13, 8, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();

  const outline = () => {
    g.beginPath();
    g.moveTo(35.6, 44);
    g.quadraticCurveTo(36, 56, 42, 60.5);
    g.quadraticCurveTo(50, 64.4, 58, 60.5);
    g.quadraticCurveTo(64, 56, 64.4, 44);
    g.quadraticCurveTo(62.6, 50, 59, 51.6);
    g.quadraticCurveTo(56, 49.4, 50, 49.6);
    g.quadraticCurveTo(44, 49.4, 41, 51.6);
    g.quadraticCurveTo(37.4, 50, 35.6, 44);
    g.closePath();
  };
  outline();
  fillInked(g, color, 0.7);
  g.save();
  outline();
  g.clip();
  // salt and pepper: short grey hairs, more of them on the chin
  const grey = fleck ?? "#b8b4ac";
  g.globalAlpha = 0.75;
  for (let i = 0; i < 46; i++) {
    const a = (i * 137.508 * Math.PI) / 180;
    const r = Math.sqrt(i / 46);
    const x = 50 + Math.cos(a) * r * 13;
    const y = 56.5 + Math.sin(a) * r * 6.5;
    line(g, x, y, x + 0.3, y + 0.9, i % 3 ? grey : shade(grey, 25), 0.45);
  }
  g.globalAlpha = 1;
  g.fillStyle = "rgba(255,255,255,.08)";
  g.beginPath();
  g.ellipse(44, 57, 4, 3, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
  // the lips show through
  g.beginPath();
  g.moveTo(45.6, 53);
  g.quadraticCurveTo(50, 55.4, 54.4, 53);
  g.quadraticCurveTo(50, 53.8, 45.6, 53);
  fillInked(g, shade(skin, -25), 0.5);
  line(g, 46, 53.1, 54, 53.1, "rgba(40,20,10,.7)", 0.7);
}

/** Round dark sunglasses; a glint slides across the lenses once a loop. */
function glasses(g: Ctx, L: Look, t: number): void {
  const lens = L.glasses ?? "#1a1a1e";
  const rim = L.glassesFrame ?? "#141210";
  const r = 5.6;
  const glint = ((t * 1.6) % 1) * 2 - 0.5;
  for (const x of [43.6, 56.4]) {
    g.beginPath();
    g.arc(x, 40.6, r, 0, Math.PI * 2);
    const grad = g.createRadialGradient(x - 1.6, 39, 0.5, x, 40.6, r);
    grad.addColorStop(0, shade(lens, 40));
    grad.addColorStop(1, lens);
    g.fillStyle = grad;
    g.fill();
    g.save();
    g.beginPath();
    g.arc(x, 40.6, r, 0, Math.PI * 2);
    g.clip();
    // a necromancer's eyes, just glimmering behind the shades
    if (L.eyeGlow) {
      g.globalAlpha = 0.35;
      g.fillStyle = L.eyeGlow;
      disc(g, x + 0.4, 41, 1.1);
      g.globalAlpha = 1;
    }
    const gx = x - r + glint * r * 2;
    g.fillStyle = "rgba(255,255,255,.35)";
    g.beginPath();
    g.moveTo(gx - 1.4, 34);
    g.lineTo(gx + 1.2, 34);
    g.lineTo(gx - 2.8, 47);
    g.lineTo(gx - 5.4, 47);
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(255,255,255,.22)";
    g.beginPath();
    g.ellipse(x - 2, 38.4, 1.6, 0.8, -0.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.strokeStyle = rim;
    g.lineWidth = 1.3;
    g.beginPath();
    g.arc(x, 40.6, r, 0, Math.PI * 2);
    g.stroke();
  }
  // bridge and arms back to the ears
  g.strokeStyle = rim;
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(49, 39.4);
  g.quadraticCurveTo(50, 38.2, 51, 39.4);
  g.stroke();
  line(g, 38, 39.6, 35.4, 40.4, rim, 1.1);
  line(g, 62, 39.6, 64.6, 40.4, rim, 1.1);
}

/** Bone shoulder guards, each with a grinning skull. */
function pauldrons(g: Ctx, color: string): void {
  for (const d of [-1, 1]) {
    const cx = 50 + d * 27;
    g.beginPath();
    g.moveTo(cx - 13, 82);
    g.quadraticCurveTo(cx - 12, 65, cx, 64);
    g.quadraticCurveTo(cx + 12, 65, cx + 13, 82);
    g.quadraticCurveTo(cx, 77, cx - 13, 82);
    g.closePath();
    fillInked(g, shade(color, -10), 0.9);
    // ridges of bone
    for (let i = 0; i < 3; i++)
      line(g, cx - 10 + i * 2, 79 - i * 4, cx + 10 - i * 2, 79 - i * 4, shade(color, -35), 0.6);
    // a small skull on top
    g.beginPath();
    g.arc(cx, 69, 4, 0, Math.PI * 2);
    fillInked(g, color, 0.7);
    g.beginPath();
    g.rect(cx - 2.4, 71.6, 4.8, 2.6);
    fillInked(g, color, 0.5);
    g.fillStyle = "#1e1612";
    disc(g, cx - 1.5, 68.8, 1.1);
    disc(g, cx + 1.5, 68.8, 1.1);
    for (const x of [-1.4, 0, 1.4]) line(g, cx + x, 72, cx + x, 74, "#1e1612", 0.4);
  }
}

/** A pendant on a chain; its stone pulses with the breath. */
function amulet(g: Ctx, color: string, wave: number): void {
  g.strokeStyle = "#c9a23a";
  g.lineWidth = 0.7;
  g.setLineDash([1.1, 0.7]);
  g.beginPath();
  g.moveTo(41, 64);
  g.quadraticCurveTo(43, 76, 50, 79);
  g.quadraticCurveTo(57, 76, 59, 64);
  g.stroke();
  g.setLineDash([]);
  const glow = g.createRadialGradient(50, 82, 0, 50, 82, 8);
  glow.addColorStop(0, color);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = 0.55 + wave * 0.25;
  g.fillStyle = glow;
  g.fillRect(40, 72, 20, 20);
  g.globalAlpha = 1;
  g.beginPath();
  g.moveTo(50, 78);
  g.lineTo(53, 82);
  g.lineTo(50, 86.4);
  g.lineTo(47, 82);
  g.closePath();
  fillInked(g, color, 0.7);
  g.fillStyle = "rgba(255,255,255,.7)";
  disc(g, 49.2, 81, 0.7);
}

/**
 * Painted behind a portrait (no ink outline): rising wisps and three small skulls circling the
 * head, a third of a turn each loop so the animation joins up.
 */
export function paintAura(g: Ctx, L: Look, t: number): void {
  const color = L.aura;
  if (!color) return;
  const glow = g.createRadialGradient(50, 44, 6, 50, 50, 52);
  glow.addColorStop(0, "rgba(0,0,0,0)");
  glow.addColorStop(0.55, color);
  glow.addColorStop(1, "rgba(0,0,0,0)");
  g.globalAlpha = 0.22;
  g.fillStyle = glow;
  g.fillRect(0, 0, 100, 100);
  for (let i = 0; i < 7; i++) {
    const phase = (t + i / 7) % 1;
    const x = 12 + i * 12.6 + Math.sin((phase + i) * Math.PI * 2) * 3;
    const y = 96 - phase * 80;
    g.globalAlpha = Math.sin(phase * Math.PI) * 0.45;
    g.strokeStyle = color;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y + 12);
    g.bezierCurveTo(x - 4, y + 8, x + 4, y + 4, x, y);
    g.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const a = (t / 3 + i / 3) * Math.PI * 2;
    const x = 50 + Math.cos(a) * 40;
    const y = 40 + Math.sin(a) * 14;
    const size = 3.2 + (Math.sin(a) + 1) * 0.8;
    g.globalAlpha = 0.55 + Math.sin(a) * 0.2;
    const halo = g.createRadialGradient(x, y, 0, x, y, size * 2.6);
    halo.addColorStop(0, color);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = halo;
    g.fillRect(x - size * 3, y - size * 3, size * 6, size * 6);
    g.globalAlpha = 0.9;
    g.fillStyle = "#e8f4dc";
    disc(g, x, y, size);
    g.fillRect(x - size * 0.6, y + size * 0.5, size * 1.2, size * 0.7);
    g.fillStyle = "#14201a";
    disc(g, x - size * 0.38, y - size * 0.05, size * 0.28);
    disc(g, x + size * 0.38, y - size * 0.05, size * 0.28);
  }
  g.globalAlpha = 1;
}
