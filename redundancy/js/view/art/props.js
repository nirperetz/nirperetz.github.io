import { px, shade, sprite } from './Art.js';

/** Job stations, drawn bottom-centre at (x, y). `t` = seconds, for small animations. */
const STATIONS = {
  espresso(ctx, x, y, t) {
    px(ctx, '#6b4329', x - 12, y - 12, 24, 12);
    px(ctx, '#8a5a3a', x - 13, y - 13, 26, 2);
    px(ctx, '#c9ccd3', x - 8, y - 23, 11, 10);
    px(ctx, '#9aa0aa', x - 8, y - 23, 11, 2);
    px(ctx, '#2b2b2b', x - 6, y - 17, 7, 1);
    px(ctx, '#f5f5f5', x + 5, y - 16, 3, 3);
    px(ctx, '#f5f5f5', x + 9, y - 16, 3, 3);
    const s = Math.floor(t * 3) % 3;
    px(ctx, 'rgba(255,255,255,0.6)', x - 4 + s, y - 27 - s, 1, 2);
    px(ctx, 'rgba(255,255,255,0.4)', x - 2 - s, y - 30 + s, 1, 2);
  },
  writingDesk(ctx, x, y) {
    px(ctx, '#7a5432', x - 12, y - 11, 24, 2);
    px(ctx, '#5c3e24', x - 11, y - 9, 2, 9);
    px(ctx, '#5c3e24', x + 9, y - 9, 2, 9);
    px(ctx, '#f7f1e1', x - 8, y - 13, 9, 2);
    px(ctx, '#f7f1e1', x + 2, y - 14, 5, 3);
    px(ctx, '#e6d8b8', x - 9, y - 15, 2, 2);
    px(ctx, '#ffffff', x + 6, y - 21, 1, 6);
    px(ctx, '#dcdcdc', x + 7, y - 21, 1, 3);
    px(ctx, '#e88fb0', x - 6, y - 14, 3, 1);
  },
  cubicle(ctx, x, y) {
    px(ctx, '#8b93a6', x - 14, y - 20, 3, 20);
    px(ctx, '#a3abbd', x - 14, y - 20, 3, 1);
    px(ctx, '#6b5a48', x - 11, y - 11, 22, 2);
    px(ctx, '#4b4038', x + 8, y - 9, 2, 9);
    px(ctx, '#2c2f38', x - 6, y - 21, 10, 8);
    px(ctx, '#55c3ff', x - 5, y - 20, 8, 6);
    px(ctx, '#2c2f38', x - 2, y - 13, 2, 2);
    px(ctx, '#e8e8e8', x + 5, y - 13, 4, 2);
    px(ctx, '#f6d34a', x - 13, y - 17, 3, 3);
  },
  greenScreen(ctx, x, y, t) {
    px(ctx, '#2fb84a', x - 26, y - 46, 40, 34);
    px(ctx, '#46d063', x - 24, y - 44, 18, 6);
    px(ctx, '#2fb84a', x - 12, y - 12, 2, 12);
    px(ctx, '#3d3d3d', x - 26, y - 47, 40, 1);
    // camera
    px(ctx, '#2a2a2a', x + 16, y - 20, 8, 6);
    px(ctx, '#555', x + 14, y - 18, 2, 2);
    px(ctx, '#2a2a2a', x + 19, y - 14, 2, 14);
    px(ctx, Math.floor(t * 2) % 2 ? '#ff3b3b' : '#7a1a1a', x + 22, y - 21, 1, 1);
  },
  paperDesk(ctx, x, y) {
    px(ctx, '#6c4b2e', x - 13, y - 11, 26, 2);
    px(ctx, '#4f3620', x - 12, y - 9, 2, 9);
    px(ctx, '#4f3620', x + 10, y - 9, 2, 9);
    for (let i = 0; i < 4; i++) {
      px(ctx, i % 2 ? '#ffffff' : '#ecebe4', x - 11, y - 13 - i * 2, 8, 2);
      px(ctx, i % 2 ? '#ecebe4' : '#ffffff', x + 3, y - 13 - i * 3, 8, 3);
    }
    px(ctx, '#ffffff', x - 11, y - 21, 8, 2);
    px(ctx, '#3c3c46', x - 2, y - 14, 5, 3);
    px(ctx, '#9ee39e', x - 1, y - 14, 3, 1);
  },
  crystalBall(ctx, x, y, t) {
    px(ctx, '#4a1d5e', x - 10, y - 11, 20, 11);
    px(ctx, '#f2c744', x - 10, y - 11, 20, 1);
    px(ctx, '#6a2c8a', x - 10, y - 6, 20, 1);
    const glow = 0.5 + 0.5 * Math.sin(t * 3);
    px(ctx, `rgba(190,140,255,${0.25 + glow * 0.3})`, x - 6, y - 21, 12, 10);
    px(ctx, '#a983e8', x - 4, y - 19, 8, 7);
    px(ctx, '#c9b0ff', x - 3, y - 20, 6, 1);
    px(ctx, '#e9ddff', x - 2, y - 18, 2, 2);
    px(ctx, '#8a6a2a', x - 3, y - 12, 6, 1);
  },
  whiteboard(ctx, x, y) {
    px(ctx, '#b8bcc6', x - 15, y - 34, 30, 20);
    px(ctx, '#ffffff', x - 14, y - 33, 28, 18);
    px(ctx, '#e23b3b', x - 11, y - 20, 4, 1);
    px(ctx, '#e23b3b', x - 7, y - 23, 4, 1);
    px(ctx, '#e23b3b', x - 3, y - 22, 4, 1);
    px(ctx, '#e23b3b', x + 1, y - 27, 4, 1);
    px(ctx, '#e23b3b', x + 5, y - 30, 4, 1);
    px(ctx, '#2a5bd7', x - 11, y - 31, 10, 1);
    px(ctx, '#2a5bd7', x - 11, y - 28, 6, 1);
    px(ctx, '#7b7f88', x - 12, y - 14, 2, 14);
    px(ctx, '#7b7f88', x + 10, y - 14, 2, 14);
  },
  wineRack(ctx, x, y) {
    px(ctx, '#4b2a17', x - 14, y - 36, 28, 36);
    px(ctx, '#5f3820', x - 14, y - 36, 28, 2);
    for (let r = 0; r < 5; r++)
      for (let c = 0; c < 5; c++) {
        const bx = x - 12 + c * 5;
        const by = y - 32 + r * 6;
        px(ctx, '#2a160b', bx, by, 4, 4);
        px(ctx, (r + c) % 3 ? '#5a1a2a' : '#2b4a1e', bx + 1, by + 1, 2, 2);
      }
  },
  djBooth(ctx, x, y, t) {
    px(ctx, '#2c2335', x - 14, y - 12, 28, 12);
    px(ctx, '#e0457b', x - 14, y - 12, 28, 1);
    px(ctx, '#111', x - 11, y - 15, 9, 3);
    const s = Math.floor(t * 8) % 4;
    px(ctx, '#555', x - 8 + (s % 2), y - 15, 1, 1);
    px(ctx, '#3a3a3a', x + 3, y - 15, 8, 3);
    for (let i = 0; i < 4; i++) px(ctx, i <= s ? '#6cf08e' : '#24502f', x + 4 + i * 2, y - 14, 1, 1);
    // mic stand
    px(ctx, '#777', x - 16, y - 26, 1, 26);
    px(ctx, '#777', x - 16, y - 26, 6, 1);
    px(ctx, '#bbb', x - 11, y - 28, 3, 4);
    // ON AIR sign
    px(ctx, Math.floor(t * 1.5) % 2 ? '#ff3b5c' : '#6a1a2a', x - 6, y - 40, 14, 5);
  },
  easel(ctx, x, y) {
    px(ctx, '#7a5a3a', x - 8, y - 34, 1, 34);
    px(ctx, '#7a5a3a', x + 8, y - 34, 1, 34);
    px(ctx, '#7a5a3a', x, y - 36, 1, 36);
    px(ctx, '#d9b86c', x - 11, y - 34, 22, 18);
    px(ctx, '#fafafa', x - 9, y - 32, 18, 14);
    px(ctx, '#111', x - 1, y - 26, 2, 2); // the dot
    px(ctx, '#5c4a38', x - 11, y - 16, 22, 1);
    // bench
    px(ctx, '#3a3a3a', x - 22, y - 5, 10, 2);
    px(ctx, '#3a3a3a', x - 21, y - 3, 1, 3);
    px(ctx, '#3a3a3a', x - 14, y - 3, 1, 3);
  },
  startupDesk(ctx, x, y, t) {
    px(ctx, '#e8e8ea', x - 14, y - 14, 28, 2);
    px(ctx, '#a0a4ad', x - 1, y - 12, 2, 12);
    px(ctx, '#a0a4ad', x - 6, y - 1, 12, 1);
    px(ctx, '#1d1f26', x - 12, y - 24, 11, 9);
    px(ctx, '#1d1f26', x + 1, y - 24, 11, 9);
    const c = Math.floor(t * 4);
    for (let i = 0; i < 3; i++) {
      px(ctx, '#6cf08e', x - 11, y - 22 + i * 2, ((c + i * 3) % 8) + 1, 1);
      px(ctx, '#55c3ff', x + 2, y - 22 + i * 2, ((c + i * 5) % 8) + 1, 1);
    }
    px(ctx, '#f5f5f5', x + 10, y - 17, 3, 3);
    // beanbag
    px(ctx, '#e0457b', x + 16, y - 7, 10, 7);
    px(ctx, '#f06a96', x + 17, y - 8, 8, 2);
  },
};

export function drawStation(ctx, name, x, y, t) {
  sprite(ctx, `station.${name}`, x, y, 1, () => (STATIONS[name] || STATIONS.writingDesk)(ctx, Math.round(x), Math.round(y), t));
}

export function drawCrate(ctx, c) {
  sprite(ctx, 'crate', c.x + c.w / 2, c.y + c.h, 1, () => {
    px(ctx, '#9c6b3a', c.x, c.y, c.w, c.h);
    px(ctx, '#7a4f28', c.x, c.y, c.w, 1);
    px(ctx, '#7a4f28', c.x, c.y + c.h - 1, c.w, 1);
    px(ctx, '#7a4f28', c.x, c.y, 1, c.h);
    px(ctx, '#7a4f28', c.x + c.w - 1, c.y, 1, c.h);
    for (let i = 1; i < c.w - 1; i++) {
      const yy = c.y + Math.round(((c.h - 2) * i) / (c.w - 2));
      px(ctx, '#7a4f28', c.x + i, yy, 1, 1);
    }
    px(ctx, '#f2e2c0', c.x + 3, c.y + 3, 4, 2);
  });
}

export function drawDoor(ctx, d, open, t) {
  sprite(ctx, open ? 'doorOpen' : 'door', d.x + d.w / 2, d.y + d.h, 1, () => {
    px(ctx, '#2a2a33', d.x - 2, d.y - 2, d.w + 4, d.h + 2);
    if (open) {
      px(ctx, '#fff3c2', d.x, d.y, d.w, d.h);
      px(ctx, '#ffe58a', d.x, d.y, 2, d.h);
      const a = Math.floor(t * 4) % 3;
      px(ctx, '#2a2a33', d.x - 14 + a, d.y + 12, 6, 2);
      px(ctx, '#2a2a33', d.x - 11 + a, d.y + 10, 1, 6);
      px(ctx, '#2a2a33', d.x - 10 + a, d.y + 11, 1, 4);
    } else {
      px(ctx, '#7a3b2e', d.x, d.y, d.w, d.h);
      px(ctx, '#8f4a3a', d.x + 2, d.y + 3, d.w - 4, 10);
      px(ctx, '#8f4a3a', d.x + 2, d.y + 16, d.w - 4, 12);
      px(ctx, '#f2c744', d.x + 2, d.y + 17, 1, 2);
      // "STAFF ONLY" plate
      px(ctx, '#e8e8e8', d.x + 1, d.y - 8, d.w - 2, 4);
      px(ctx, '#c03030', d.x + 2, d.y - 7, d.w - 4, 2);
    }
  });
}

export function drawPlatform(ctx, p, theme) {
  sprite(ctx, 'platform', p.x + p.w / 2, p.y + 4, 1, () => {
    const top = theme.plat;
    px(ctx, top, p.x, p.y, p.w, 3);
    px(ctx, shade(top, 0.15), p.x, p.y, p.w, 1);
    px(ctx, shade(top, -0.25), p.x, p.y + 3, p.w, 1);
    px(ctx, shade(top, -0.3), p.x + 3, p.y + 4, 2, 4);
    px(ctx, shade(top, -0.3), p.x + p.w - 5, p.y + 4, 2, 4);
  });
}

export function drawGround(ctx, g, theme) {
  px(ctx, theme.floor, g.x, g.y, g.w, g.h);
  px(ctx, shade(theme.floor, 0.12), g.x, g.y, g.w, 1);
  px(ctx, shade(theme.floor, -0.15), g.x, g.y + 3, g.w, 1);
  for (let x = Math.ceil(g.x / 16) * 16; x < g.x + g.w; x += 16) px(ctx, shade(theme.floor, -0.1), x, g.y + 4, 1, 20);
}
