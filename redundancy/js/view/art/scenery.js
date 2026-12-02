import { px, shade, sprite } from './Art.js';
import { Rng } from '../../core/rng.js';
import { VIEW_W, GROUND_Y } from '../../config.js';

/** Palette + decoration per theme. */
export const THEMES = {
  cafe: { wall: '#d9b48f', trim: '#8a5a3a', floor: '#6b4329', plat: '#a8784c', deco: ['window', 'menu', 'plant', 'lamp'] },
  cardshop: { wall: '#f1c9d6', trim: '#b5647f', floor: '#8a5a6a', plat: '#c98aa1', deco: ['cards', 'window', 'heart', 'lamp'] },
  cubicles: { wall: '#b9c2cf', trim: '#7d8796', floor: '#59606d', plat: '#8b93a6', deco: ['poster', 'clock', 'vent', 'plant'] },
  studio: { wall: '#2a2f45', trim: '#151829', floor: '#3b3b4a', plat: '#5a5f7a', deco: ['spot', 'spot', 'cable', 'onair'] },
  office: { wall: '#cfd6c4', trim: '#8c9781', floor: '#5d5a52', plat: '#9a9483', deco: ['window', 'clock', 'cabinet', 'plant'] },
  tent: { wall: '#5a2a6e', trim: '#f2c744', floor: '#3b2a1e', plat: '#8a5a3a', deco: ['stars', 'stripe', 'lantern', 'stars'] },
  cellar: { wall: '#4a3a33', trim: '#2c211c', floor: '#2e2420', plat: '#6b4a37', deco: ['brick', 'barrel', 'candle', 'brick'] },
  radio: { wall: '#2b2040', trim: '#151024', floor: '#231b30', plat: '#4a3a66', deco: ['foam', 'onair', 'record', 'foam'] },
  gallery: { wall: '#f4f2ee', trim: '#cfcac0', floor: '#b8aa94', plat: '#d8d0c2', deco: ['frame', 'frame', 'sculpture', 'spot'] },
  startup: { wall: '#eceff3', trim: '#c8ced8', floor: '#9aa3b0', plat: '#c0c7d2', deco: ['neon', 'window', 'plant', 'poster'] },
};

export function themeOf(name) {
  return THEMES[name] || THEMES.office;
}

export function drawBackground(ctx, themeName, seed, t) {
  if (sprite(ctx, `bg.${themeName}`, VIEW_W / 2, GROUND_Y + 24, 1, () => false)) return;
  const th = themeOf(themeName);
  px(ctx, th.wall, 0, 0, VIEW_W, GROUND_Y);
  // Subtle wallpaper stripes
  for (let x = 0; x < VIEW_W; x += 12) px(ctx, shade(th.wall, -0.03), x, 0, 6, GROUND_Y);
  px(ctx, th.trim, 0, GROUND_Y - 22, VIEW_W, 2);
  px(ctx, shade(th.wall, -0.08), 0, GROUND_Y - 20, VIEW_W, 20);
  px(ctx, th.trim, 0, 0, VIEW_W, 3);

  const rng = new Rng(seed);
  let x = rng.int(8, 30);
  while (x < VIEW_W - 40) {
    const kind = rng.pick(th.deco);
    const w = DECO[kind](ctx, x, rng, th, t);
    x += w + rng.int(18, 46);
  }
}

const DECO = {
  window(ctx, x, rng, th) {
    const w = 36;
    px(ctx, th.trim, x - 1, 29, w + 2, 42);
    px(ctx, '#9fd3f2', x, 30, w, 40);
    px(ctx, '#c7e7fa', x, 30, w, 8);
    px(ctx, '#ffffff', x + 4 + rng.int(0, 10), 40, 10, 3);
    px(ctx, th.trim, x + w / 2, 30, 1, 40);
    px(ctx, th.trim, x, 50, w, 1);
    return w;
  },
  menu(ctx, x) {
    px(ctx, '#2b2b2b', x, 26, 40, 26);
    for (let i = 0; i < 5; i++) px(ctx, '#e8e8e8', x + 3, 30 + i * 4, 16 + ((i * 7) % 14), 1);
    return 40;
  },
  plant(ctx, x) {
    const y = GROUND_Y;
    px(ctx, '#b4562f', x, y - 10, 10, 10);
    px(ctx, '#3f8f3f', x - 2, y - 22, 6, 12);
    px(ctx, '#55a855', x + 4, y - 26, 6, 16);
    px(ctx, '#2f7a32', x + 1, y - 18, 4, 8);
    return 12;
  },
  lamp(ctx, x, rng, th, t) {
    px(ctx, '#333', x + 5, 0, 1, 18);
    px(ctx, '#f2c744', x, 18, 11, 4);
    px(ctx, 'rgba(255,236,170,0.18)', x - 6, 22, 23, 40);
    return 12;
  },
  cards(ctx, x, rng) {
    px(ctx, '#8a5a6a', x, 28, 44, 40);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++) px(ctx, rng.pick(['#ffffff', '#ffe0ea', '#fff3c2', '#d9f0ff']), x + 2 + c * 11, 30 + r * 13, 8, 11);
    return 44;
  },
  heart(ctx, x) {
    px(ctx, '#e0457b', x, 40, 4, 4);
    px(ctx, '#e0457b', x + 5, 40, 4, 4);
    px(ctx, '#e0457b', x + 1, 44, 7, 3);
    px(ctx, '#e0457b', x + 3, 47, 3, 2);
    return 10;
  },
  poster(ctx, x, rng) {
    const c = rng.pick(['#e0457b', '#3d6fd8', '#f2c744', '#3fae6a']);
    px(ctx, '#ffffff', x, 30, 24, 32);
    px(ctx, c, x + 2, 32, 20, 16);
    px(ctx, '#333', x + 3, 52, 18, 2);
    px(ctx, '#777', x + 3, 56, 12, 1);
    return 24;
  },
  clock(ctx, x, rng, th, t) {
    px(ctx, '#333', x, 26, 14, 14);
    px(ctx, '#fafafa', x + 1, 27, 12, 12);
    px(ctx, '#333', x + 6, 29, 1, 5);
    const a = t * 0.8;
    px(ctx, '#c22', x + 6 + Math.round(Math.cos(a) * 4), 33 + Math.round(Math.sin(a) * 4), 1, 1);
    return 14;
  },
  vent(ctx, x) {
    px(ctx, '#8b93a6', x, 12, 30, 10);
    for (let i = 0; i < 4; i++) px(ctx, '#5e6678', x + 2, 14 + i * 2, 26, 1);
    return 30;
  },
  cabinet(ctx, x) {
    const y = GROUND_Y;
    px(ctx, '#7d8796', x, y - 40, 18, 40);
    for (let i = 0; i < 4; i++) {
      px(ctx, '#5e6678', x + 1, y - 39 + i * 10, 16, 1);
      px(ctx, '#d0d4dc', x + 7, y - 35 + i * 10, 4, 1);
    }
    return 18;
  },
  spot(ctx, x, rng, th, t) {
    px(ctx, '#222', x, 4, 10, 6);
    const a = 0.12 + 0.05 * Math.sin(t * 2 + x);
    ctx.fillStyle = `rgba(255,250,220,${a})`;
    ctx.beginPath();
    ctx.moveTo(x + 2, 10);
    ctx.lineTo(x + 8, 10);
    ctx.lineTo(x + 30, GROUND_Y);
    ctx.lineTo(x - 20, GROUND_Y);
    ctx.fill();
    return 10;
  },
  cable(ctx, x) {
    for (let i = 0; i < 30; i++) px(ctx, '#111', x + i, GROUND_Y - 2 - Math.round(Math.sin(i / 4) * 1.5), 1, 1);
    return 30;
  },
  onair(ctx, x, rng, th, t) {
    px(ctx, '#111', x, 20, 30, 12);
    px(ctx, Math.floor(t) % 2 ? '#ff3b5c' : '#6a1a2a', x + 2, 22, 26, 8);
    return 30;
  },
  stars(ctx, x, rng, th, t) {
    for (let i = 0; i < 6; i++) {
      const sx = x + rng.int(0, 40);
      const sy = rng.int(10, 90);
      const tw = Math.sin(t * 3 + i + x) > 0.3;
      px(ctx, tw ? '#fff3a8' : '#f2c744', sx, sy, 1, 1);
      if (tw) {
        px(ctx, '#f2c744', sx - 1, sy, 1, 1);
        px(ctx, '#f2c744', sx + 1, sy, 1, 1);
      }
    }
    return 40;
  },
  stripe(ctx, x, rng, th) {
    for (let i = 0; i < 3; i++) px(ctx, shade(th.wall, 0.08), x + i * 10, 0, 5, GROUND_Y - 22);
    return 30;
  },
  lantern(ctx, x, rng, th, t) {
    const sw = Math.round(Math.sin(t * 1.5) * 1);
    px(ctx, '#555', x + 3, 0, 1, 20);
    px(ctx, '#f2c744', x + sw, 20, 7, 9);
    px(ctx, '#ffe58a', x + 1 + sw, 22, 5, 5);
    px(ctx, 'rgba(255,220,120,0.12)', x - 10, 14, 27, 24);
    return 10;
  },
  brick(ctx, x, rng, th) {
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 3; c++) px(ctx, shade(th.wall, -0.1), x + c * 12 + (r % 2) * 6, 20 + r * 7, 10, 5);
    return 40;
  },
  barrel(ctx, x) {
    const y = GROUND_Y;
    px(ctx, '#6b4a2a', x, y - 18, 16, 18);
    px(ctx, '#3a2a1a', x, y - 15, 16, 1);
    px(ctx, '#3a2a1a', x, y - 4, 16, 1);
    px(ctx, '#7f5a36', x + 2, y - 18, 3, 18);
    return 16;
  },
  candle(ctx, x, rng, th, t) {
    px(ctx, '#e8dcc0', x, 50, 3, 8);
    px(ctx, Math.floor(t * 6) % 2 ? '#ffd257' : '#ff9d2e', x + 1, 47, 1, 3);
    px(ctx, 'rgba(255,200,100,0.15)', x - 8, 40, 19, 20);
    return 6;
  },
  foam(ctx, x, rng, th) {
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 4; c++) px(ctx, (r + c) % 2 ? shade(th.wall, -0.1) : shade(th.wall, 0.06), x + c * 8, 24 + r * 8, 8, 8);
    return 32;
  },
  record(ctx, x) {
    px(ctx, '#111', x, 30, 20, 20);
    px(ctx, '#e0457b', x + 8, 38, 4, 4);
    px(ctx, '#333', x + 3, 33, 14, 1);
    return 20;
  },
  frame(ctx, x, rng) {
    const w = rng.int(20, 34);
    const h = rng.int(18, 30);
    px(ctx, '#c9a75a', x, 30, w, h);
    px(ctx, '#ffffff', x + 2, 32, w - 4, h - 4);
    const k = rng.int(0, 2);
    if (k === 0) px(ctx, rng.pick(['#e23b3b', '#2a5bd7', '#f2c744']), x + 5, 36, w - 10, h - 12);
    if (k === 1) px(ctx, '#111', x + w / 2 - 1, 30 + h / 2 - 1, 2, 2);
    if (k === 2) for (let i = 0; i < 4; i++) px(ctx, rng.pick(['#e23b3b', '#2a5bd7', '#111']), x + 3 + rng.int(0, w - 8), 33 + rng.int(0, h - 8), 3, 3);
    return w;
  },
  sculpture(ctx, x) {
    const y = GROUND_Y;
    px(ctx, '#e8e4dc', x, y - 14, 12, 14);
    px(ctx, '#b8aa94', x + 2, y - 30, 3, 16);
    px(ctx, '#b8aa94', x + 3, y - 34, 6, 4);
    px(ctx, '#b8aa94', x + 7, y - 30, 2, 6);
    return 12;
  },
  neon(ctx, x, rng, th, t) {
    const on = Math.sin(t * 7) > -0.8;
    const c = on ? '#ff4fa0' : '#7a2a50';
    px(ctx, c, x, 30, 30, 1);
    px(ctx, c, x, 30, 1, 10);
    px(ctx, c, x + 29, 30, 1, 10);
    px(ctx, c, x, 40, 30, 1);
    px(ctx, on ? '#5ff' : '#256', x + 6, 34, 18, 2);
    return 30;
  },
};
