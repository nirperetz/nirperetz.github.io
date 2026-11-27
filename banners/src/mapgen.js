// Map generation and the map file format.
// A map file (data/maps/*.json) looks like:
// { "width": 36, "height": 28,
//   "layout": ["^^^^...", "..."],             one string per row, one character per tile (see terrain.json "char")
//   "objects": [ {"type":"castle","player":0,"x":3,"y":24}, {"type":"mine","res":"gold","x":9,"y":20},
//                {"type":"monster","unit":"ogre","count":12,"x":15,"y":12}, {"type":"pile","res":"wood","amount":6,"x":5,"y":20},
//                {"type":"chest","x":7,"y":21}, {"type":"artifact","id":"blade","x":..}, {"type":"shrine","spell":"bolt","x":..}, {"type":"well","x":..} ] }
import { mulberry32 } from './art.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
export function heap() { const a = []; return { a, push(d, i) { a.push([d, i]); let k = a.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (a[p][0] <= a[k][0]) break; [a[p], a[k]] = [a[k], a[p]]; k = p; } }, pop() { const t = a[0], l = a.pop(); if (a.length) { a[0] = l; let k = 0; for (;;) { let L = 2 * k + 1, R = L + 1, m = k; if (L < a.length && a[L][0] < a[m][0]) m = L; if (R < a.length && a[R][0] < a[m][0]) m = R; if (m === k) break; [a[m], a[k]] = [a[k], a[m]]; k = m; } } return t; } }; }

const KIND_IN = { castle: 'castle', mine: 'mine', pile: 'pile', chest: 'chest', artifact: 'art', well: 'well', shrine: 'shrine', monster: 'mon' };
const KIND_OUT = Object.fromEntries(Object.entries(KIND_IN).map(([a, b]) => [b, a]));

export function parseMapFile(m, D) {
  const W = m.width, H = m.height, byChar = {};
  D.terrain.forEach((t, i) => byChar[t.char] = i);
  if (!Array.isArray(m.layout) || m.layout.length !== H) throw new Error(`Map layout needs ${H} rows`);
  const t = [];
  m.layout.forEach((row, y) => { if ([...row].length !== W) throw new Error(`Map row ${y} must have ${W} characters`); [...row].forEach(ch => { if (!(ch in byChar)) throw new Error(`Unknown terrain character "${ch}" in row ${y}`); t.push(byChar[ch]); }); });
  const objs = [], starts = [];
  for (const o of m.objects || []) {
    const k = KIND_IN[o.type]; if (!k) throw new Error('Unknown object type ' + o.type);
    if (k === 'castle') { starts[o.player] = { x: o.x, y: o.y, name: o.name }; continue; }
    const q = { k, x: o.x, y: o.y };
    if (k === 'mine') { q.res = o.res; q.owner = o.owner ?? null; }
    if (k === 'pile') { q.res = o.res; q.amt = o.amount; }
    if (k === 'art') q.id = o.id;
    if (k === 'shrine') q.sp = o.spell;
    if (k === 'mon') { q.u = o.unit; q.n = o.count; }
    objs.push(q);
  }
  if (!starts[0] || !starts[1]) throw new Error('Map needs a castle for player 0 and player 1');
  return { W, H, t, objs, starts };
}

export function toMapFile(m, D) {
  const rows = [];
  for (let y = 0; y < m.H; y++) { let s = ''; for (let x = 0; x < m.W; x++) s += D.terrain[m.t[y * m.W + x]].char; rows.push(s); }
  const objects = m.starts.map((p, i) => ({ type: 'castle', player: i, x: p.x, y: p.y }));
  for (const o of m.objs) {
    const q = { type: KIND_OUT[o.k], x: o.x, y: o.y };
    if (o.k === 'mine') q.res = o.res; if (o.k === 'pile') { q.res = o.res; q.amount = o.amt; }
    if (o.k === 'art') q.id = o.id; if (o.k === 'shrine') q.spell = o.sp; if (o.k === 'mon') { q.unit = o.u; q.count = o.n; }
    objects.push(q);
  }
  return { width: m.W, height: m.H, layout: rows, objects };
}

export function genMap(D, seed) {
  const cfg = D.game.map, W = cfg.width, H = cfg.height, r = mulberry32(seed), C = D.counts = cfg.counts;
  const T = id => D.terrain.findIndex(t => t.id === id);
  const GRASS = T('grass'), DIRT = T('dirt'), FOREST = T('forest'), MOUNT = T('mountain'), WATER = T('water'), ROAD = T('road'), SAND = T('sand');
  const COST = D.terrain.map(t => t.cost ?? Infinity);
  const nf = sc => { const gw = Math.ceil(W / sc) + 2, gh = Math.ceil(H / sc) + 2, gr = []; for (let i = 0; i < gw * gh; i++) gr.push(r());
    return (x, y) => { const fx = x / sc, fy = y / sc, ix = fx | 0, iy = fy | 0, s = t => t * t * (3 - 2 * t), u = s(fx - ix), v = s(fy - iy), a = gr[iy * gw + ix], b = gr[iy * gw + ix + 1], c = gr[(iy + 1) * gw + ix], d = gr[(iy + 1) * gw + ix + 1]; return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }; };
  const e1 = nf(7), e2 = nf(3), m1 = nf(5), t = new Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const e = e1(x, y) * .7 + e2(x, y) * .3, m = m1(x, y);
    let v = e < .28 ? WATER : e < .32 ? SAND : e > .69 ? MOUNT : m > .6 ? FOREST : m < .33 ? DIRT : GRASS;
    if (x === 0 || y === 0 || x === W - 1 || y === H - 1) v = v === WATER ? WATER : MOUNT;
    t[y * W + x] = v;
  }
  const P0 = { x: 3, y: H - 4 }, P1 = { x: W - 4, y: 3 };
  for (const P of [P0, P1]) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) t[(P.y + dy) * W + P.x + dx] = GRASS;
  const carve = (a, b) => {
    const dist = new Float64Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), q = heap(), s = a.y * W + a.x, e = b.y * W + b.x; dist[s] = 0; q.push(0, s);
    while (q.a.length) { const [d, i] = q.pop(); if (i === e) break; if (d > dist[i]) continue; const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of DIRS.slice(0, 4)) { const nx = x + dx, ny = y + dy; if (nx < 1 || ny < 1 || nx > W - 2 || ny > H - 2) continue; const j = ny * W + nx, c = t[j] === ROAD ? 40 : COST[t[j]] === Infinity ? 700 : COST[t[j]] + r() * 60;
        if (d + c < dist[j]) { dist[j] = d + c; prev[j] = i; q.push(d + c, j); } } }
    for (let k = e; k !== s && k >= 0; k = prev[k]) t[k] = ROAD;
  };
  const mid = { x: 8 + (r() * (W - 16) | 0), y: 8 + (r() * (H - 16) | 0) };
  carve(P0, P1); carve(P0, mid); carve(mid, P1);
  const reach = new Uint8Array(W * H), st = [P0.y * W + P0.x]; reach[st[0]] = 1;
  while (st.length) { const i = st.pop(), x = i % W, y = (i / W) | 0; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (!reach[j] && COST[t[j]] < Infinity) { reach[j] = 1; st.push(j); } } }
  const objs = [], cd = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const free = (x, y, sp = 2, cmin = 4) => { if (x < 1 || y < 1 || x > W - 2 || y > H - 2) return false; const i = y * W + x; if (!reach[i] || t[i] === ROAD) return false; if (objs.some(o => cd(o, { x, y }) < sp)) return false; return cd(P0, { x, y }) >= cmin && cd(P1, { x, y }) >= cmin; };
  const spot = (f, sp, cmin) => { for (let k = 0; k < 4000; k++) { const x = 1 + (r() * (W - 2) | 0), y = 1 + (r() * (H - 2) | 0); if (free(x, y, sp, cmin) && (!f || f(x, y))) return { x, y }; } return null; };
  const facs = Object.keys(D.factions), mg = cfg.monsterGrowth;
  const mon = (x, y) => {
    const d = Math.min(cd(P0, { x, y }), cd(P1, { x, y }));
    const tier = Math.max(0, Math.min(5, Math.floor((d - 3) / 3.5) + (r() < .3 ? 1 : 0) - (r() < .25 ? 1 : 0)));
    const fac = facs[r() * facs.length | 0], list = D.factions[fac].units, u = list[Math.min(tier, list.length - 1)];
    objs.push({ k: 'mon', x, y, u, n: Math.max(2, Math.round(D.U[u].g * (mg.min + r() * (mg.max - mg.min)) * (1 + d * mg.perDistance))) });
  };
  const guard = o => { const opts = DIRS.map(([dx, dy]) => ({ x: o.x + dx, y: o.y + dy })).filter(p => p.x > 0 && p.y > 0 && p.x < W - 1 && p.y < H - 1 && reach[p.y * W + p.x] && !objs.some(q => q.x === p.x && q.y === p.y) && cd(P0, p) >= 3 && cd(P1, p) >= 3); if (opts.length) { const p = opts[r() * opts.length | 0]; mon(p.x, p.y); } };
  for (const P of [P0, P1]) for (const [res, lo, hi, g] of [['wood', 4, 7, 0], ['ore', 4, 7, 0], ['gold', 7, 12, 1], ['wood', 8, 13, 1], ['ore', 8, 13, 1]]) {
    const p = spot((x, y) => { const d = cd(P, { x, y }); return d >= lo && d <= hi; }, 3, 4); if (p) { const m = { k: 'mine', x: p.x, y: p.y, res, owner: null }; objs.push(m); if (g) guard(m); }
  }
  for (let i = 0; i < (C.middleGoldMines ?? 2); i++) { const p = spot((x, y) => Math.abs(cd(P0, { x, y }) - cd(P1, { x, y })) < 5, 3, 8); if (p) { const m = { k: 'mine', x: p.x, y: p.y, res: 'gold', owner: null }; objs.push(m); guard(m); } }
  for (const a of Object.keys(D.ART)) { const p = spot(null, 3, 9); if (p) { objs.push({ k: 'art', x: p.x, y: p.y, id: a }); guard(objs[objs.length - 1]); } }
  for (const s of cfg.shrineSpells || []) { const p = spot(null, 3, 8); if (p) { objs.push({ k: 'shrine', x: p.x, y: p.y, sp: s }); guard(objs[objs.length - 1]); } }
  for (let i = 0; i < (C.wells ?? 3); i++) { const p = spot(null, 3, 6); if (p) objs.push({ k: 'well', x: p.x, y: p.y }); }
  for (let i = 0; i < (C.chests ?? 9); i++) { const p = spot(null, 2, 3); if (p) objs.push({ k: 'chest', x: p.x, y: p.y }); }
  for (let i = 0; i < (C.piles ?? 22); i++) { const p = spot(null, 2, 3); if (p) { const res = ['gold', 'gold', 'wood', 'ore'][r() * 4 | 0]; objs.push({ k: 'pile', x: p.x, y: p.y, res, amt: res === 'gold' ? 500 + 100 * (r() * 6 | 0) : 4 + (r() * 6 | 0) }); } }
  for (let i = 0; i < (C.monsters ?? 18); i++) { const p = spot(null, 2, 5); if (p) mon(p.x, p.y); }
  const roadT = []; for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; if (t[i] === ROAD && cd(P0, { x, y }) > 7 && cd(P1, { x, y }) > 7 && !objs.some(o => cd(o, { x, y }) < 2)) roadT.push({ x, y }); }
  for (let i = 0; i < (C.roadGuards ?? 3) && roadT.length; i++) { const p = roadT.splice(r() * roadT.length | 0, 1)[0]; if (!objs.some(o => cd(o, p) < 3)) mon(p.x, p.y); }
  return { W, H, t, objs, starts: [P0, P1] };
}
