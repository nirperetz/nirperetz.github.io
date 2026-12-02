import { VIEW_W, GROUND_Y } from '../config.js';

/**
 * Builds the platforming layout of one screen. Output is plain data that the
 * renderer draws and the player model collides with.
 */
export function generateScreen(rng, level) {
  let pit = null;
  if (level >= 1 && rng.chance(0.65)) pit = { x: rng.int(80, 140), w: rng.int(18, 26) };

  const groundSegs = pit
    ? [
        { x: -40, w: pit.x + 40 },
        { x: pit.x + pit.w, w: VIEW_W + 40 - (pit.x + pit.w) },
      ]
    : [{ x: -40, w: VIEW_W + 80 }];

  const layouts = level === 0 ? ['ground', 'mid'] : ['ground', 'mid', 'high', 'high'];
  const layout = rng.pick(layouts);
  const platforms = [];
  let worker;
  let station;
  if (layout === 'high') {
    const hx = rng.int(170, 232);
    platforms.push({ x: hx - 46, y: GROUND_Y - 40, w: 40 });
    platforms.push({ x: hx, y: GROUND_Y - 76, w: 62 });
    worker = { x: hx + 42, y: GROUND_Y - 76 };
    station = { x: hx + 16, y: GROUND_Y - 76 };
  } else if (layout === 'mid') {
    const hx = rng.int(160, 236);
    platforms.push({ x: hx, y: GROUND_Y - 40, w: 64 });
    worker = { x: hx + 46, y: GROUND_Y - 40 };
    station = { x: hx + 20, y: GROUND_Y - 40 };
  } else {
    const wx = rng.int(220, 272);
    worker = { x: wx, y: GROUND_Y };
    station = { x: wx - 24, y: GROUND_Y };
  }
  if (rng.chance(0.55)) {
    platforms.push({ x: rng.int(26, 84), y: GROUND_Y - rng.int(36, 42), w: rng.int(30, 44) });
  }

  const crates = [];
  const want = rng.int(level > 0 ? 1 : 0, 2);
  for (let tries = 0; tries < 40 && crates.length < want; tries++) {
    const h = rng.pick([12, 16]);
    const c = { x: rng.int(40, 276), y: GROUND_Y - h, w: 14, h };
    const near = (a, b, pad) => c.x + c.w > a - pad && c.x < b + pad;
    if (pit && near(pit.x, pit.x + pit.w, 18)) continue;
    if (near(worker.x - 6, worker.x + 6, 26) && layout === 'ground') continue;
    if (near(station.x - 12, station.x + 12, 8) && layout === 'ground') continue;
    if (platforms.some((p) => near(p.x, p.x + p.w, 10))) continue;
    if (crates.some((o) => near(o.x, o.x + o.w, 16))) continue;
    if (c.x > 284 || c.x < 30) continue;
    crates.push(c);
  }

  const ground = groundSegs.map((g) => ({ x: g.x, y: GROUND_Y, w: g.w, h: 60 }));
  const door = { x: VIEW_W - 16, y: GROUND_Y - 32, w: 12, h: 32 };
  return {
    layout,
    pit,
    ground,
    platforms,
    crates,
    worker,
    station,
    door,
    spawnX: 10,
    decoSeed: rng.int(0, 1e9),
  };
}
