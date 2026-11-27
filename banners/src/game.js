// Banners of the Vale: adventure map, towns, AI and hex battles. Rendering is WebGL (src/gl.js).
import { Renderer } from './gl.js';
import { uiCSS } from './uiart.js';
import { mulberry32, circ, bakeSprite, bakeAnim, animFrame, sheetFrame, bakeObj, bakeTerrain, bakeUnknown, bakeBattleField, bakeObstacle, drawTown, shieldCanvas, parchment, INK, SPR, OBJ } from './art.js';
import { genMap, parseMapFile, heap } from './mapgen.js';
import { loadData } from './data.js';
import { NET } from './net.js';

const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const frame = () => new Promise(r => requestAnimationFrame(r));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const OWNC = ['#3b78c9', '#d23b2f', '#888888'];
const RES = { gold: 'g', wood: 'w', ore: 'o' };

let D, G, U, LOOK, FAC, DWN, BUILD, SP, ART, COST, W, H, TS, MP, BW, BH, HEROES, TREES;
let S = null;

// ---------- players: 'ai' (you vs computer), 'hotseat' (two people, one device), 'online' (two devices)
const mode = () => (S && S.mode) || 'ai';
const isHuman = o => o === 0 || (o === 1 && mode() !== 'ai');
const isLocal = o => mode() === 'online' ? o === NET.me : isHuman(o);
const me = () => mode() === 'online' ? NET.me : mode() === 'hotseat' ? S.turn : 0;
const myTurn = () => !!S && !S.over && S.turn === me();
// The two sides: faction and hero, picked in the lobby (S.setup) or taken from game.json.
const setupOf = o => (S && S.setup && S.setup[o]) || G.players[o];
const pname = o => { const P = setupOf(o); return P ? (D.factions[P.faction].castleName || 'Castle') : 'Neutral'; };
const fname = o => D.factions[setupOf(o).faction].name;

// ---------- helpers on state
// ---------- skills (data/skills.json): each learned node adds its effects to the hero
const treeOf = h => TREES[(h && (HEROES[h.id] || {}).skillTree) || D.factions[h.fac].skillTree || 'default'] || { nodes: {} };
const skillEff = (h, k) => { if (!h || !h.skills) return 0; const T = treeOf(h); let v = 0; for (const id of h.skills) { const n = T.nodes[id]; if (n && n.effects && n.effects[k]) v += n.effects[k]; } return v; };
const PRIM = { a: 'attack', d: 'defense', p: 'power', k: 'knowledge' };
const hs = (h, k) => (h[k] || 0) + h.arts.reduce((s, a) => s + (ART[a] && k !== 'mp' ? ART[a][k] || 0 : 0), 0) + (PRIM[k] ? skillEff(h, PRIM[k]) : 0);
const maxMana = h => hs(h, 'k') * 10;
const maxMP = h => MP + h.arts.reduce((s, a) => s + ((ART[a] && ART[a].mp) || 0), 0) + skillEff(h, 'movement');
const canLearn = (h, n) => { if (!n || h.skills.includes(n.id)) return false; const req = n.requires || []; if (!req.length) return true; return n.requireAny ? req.some(q => h.skills.includes(q)) : req.every(q => h.skills.includes(q)); };
const xpNext = l => G.xpPerLevel * l * (l + 1);
const objAt = (x, y) => S.objs.find(o => o.x === x && o.y === y);
const heroAt = (x, y, ex) => S.heroes.find(h => h && h !== ex && h.x === x && h.y === y);
const castles = o => S.objs.filter(c => c.k === 'castle' && (o === undefined || c.owner === o));
const ter = (x, y) => S.t[y * W + x];
const qty = n => n < 5 ? 'A few' : n < 10 ? 'Several' : n < 20 ? 'A pack of' : n < 50 ? 'Lots of' : n < 100 ? 'A horde of' : 'A throng of';
const spellVal = (id, p) => SP[id].base + SP[id].pp * p;
function mkHero(owner, x, y, spare) {
  const P = setupOf(owner), pool = D.factions[P.faction].heroes || [];
  let id = spare ? (P.spareHero && P.spareHero !== P.hero ? P.spareHero : pool.find(q => q !== P.hero) || P.hero) : P.hero;
  if (!HEROES[id]) id = pool[0];
  const h = HEROES[id], o = { id, owner, name: h.name, fac: P.faction, x, y, a: h.attack, d: h.defense, p: h.power, k: h.knowledge, mana: h.knowledge * 10, lvl: 1, xp: 0, mp: MP, army: [null, null, null, null, null], spells: [...(h.spells || [])], arts: [], skills: [...(h.skills || [])], sp: D.SKILLS.pointsAtStart || 0 };
  for (const [u, n] of h.army || []) if (U[u]) addArmy(o.army, u, n);
  o.mana = maxMana(o); o.mp = maxMP(o); return o;
}
function armyStr(arm, h) { let s = 0; for (const x of arm) if (x) s += x.n * U[x.u].c; return s * (h ? 1 + 0.06 * (hs(h, 'a') + hs(h, 'd')) : 1); }
function addArmy(arm, u, n) { let i = arm.findIndex(s => s && s.u === u); if (i < 0) i = arm.findIndex(s => !s); if (i < 0) return false; if (arm[i]) arm[i].n += n; else arm[i] = { u, n }; return true; }

// ---------- pathing
const stepCost = (x0, y0, x1, y1) => { const c = COST[S.t[y1 * W + x1]]; return x0 !== x1 && y0 !== y1 ? Math.round(c * 1.41) : c; };
function dijkstra(h) {
  const N = W * H, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), occ = new Uint8Array(N);
  for (const o of S.objs) occ[o.y * W + o.x] = 1; for (const o of S.heroes) if (o && o !== h) occ[o.y * W + o.x] = 1;
  const s = h.y * W + h.x; dist[s] = 0; const q = heap(); q.push(0, s);
  while (q.a.length) {
    const [d, i] = q.pop(); if (d > dist[i]) continue; if (i !== s && occ[i]) continue; const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const j = ny * W + nx; if (COST[S.t[j]] === Infinity) continue;
      const nd = d + stepCost(x, y, nx, ny); if (nd < dist[j]) { dist[j] = nd; prev[j] = i; q.push(nd, j); } }
  }
  return { dist, prev, s };
}
function pathTo(P, i) { const p = []; if (P.dist[i] === Infinity) return p; for (let k = i; k !== P.s && k >= 0; k = P.prev[k]) p.unshift(k); return p; }

// ---------- new game
function newGame(gameMode = 'ai', setup) {
  setup = setup || G.players.map(P => ({ faction: P.faction, hero: P.hero, spare: P.spareHero }));
  const seed = G.map.seed ?? ((Math.random() * 1e9) | 0); S = { mode: gameMode, turn: 0, setup };
  const m = D.mapFile ? parseMapFile(D.mapFile, D) : genMap(D, seed);
  W = m.W; H = m.H;
  const objs = m.objs.map(o => ({ ...o }));
  m.starts.forEach((p, owner) => {
    const fac = setup[owner].faction, c = { k: 'castle', x: p.x, y: p.y, owner, fac, name: p.name || D.factions[fac].castleName || 'Castle', built: {}, avail: [0, 0, 0, 0, 0, 0], gar: [null, null, null, null, null], bt: 0 };
    for (const b of BUILD) if (b.start) { c.built[b.id] = 1; if (b.t !== undefined) c.avail[b.t] = U[FAC[fac][b.t]].g; }
    objs.push(c);
  });
  S = { v: 4, mode: gameMode, setup, turn: 0, rev: 0, seed, W, H, t: m.t, objs, day: 1, res: G.players.map(P => ({ g: P.resources.gold, w: P.resources.wood, o: P.resources.ore })), fog: [new Array(W * H).fill(0), new Array(W * H).fill(0)], log: [], heroes: m.starts.map((p, o) => mkHero(o, p.x, p.y)), aiRespawn: 0, over: null };
  terrainTex = null; reveal(0); reveal(1);
  note(gameMode === 'ai' ? `Day 1. ${S.heroes[0].name} rides out from ${castles(0)[0].name}. Take ${castles(1)[0].name} to win.` : `Day 1. ${pname(0)} and ${pname(1)} march to war. Capture the other’s castle to win.`);
  centerOn(S.heroes[me()]); save();
}

// ---------- fog
function revealAt(x, y, r) { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || dx * dx + dy * dy > r * r + r) continue; S.fog[fogOf][ny * W + nx] = 1; } }
let fogOf = 0;
function reveal(o = me()) { fogOf = o; const h = S.heroes[o]; if (h) revealAt(h.x, h.y, 6 + skillEff(h, 'scouting')); for (const c of S.objs) { if (c.k === 'castle' && c.owner === o) revealAt(c.x, c.y, Math.max(6, ...BUILD.filter(b => b.reveal && c.built[b.id]).map(b => b.reveal))); if (c.k === 'mine' && c.owner === o) revealAt(c.x, c.y, 2); } }
const seen = (x, y) => S.fog[me()][y * W + x];

// ---------- textures (Canvas 2D bakes -> WebGL)
const canv = new Map();
function cached(key, make) { let c = canv.get(key); if (!c) { c = make(); canv.set(key, c); } return c; }
const heroLook = (fac, owner, id) => ({ ...((HEROES[id] && HEROES[id].look) || D.factions[fac].heroLook), flag: OWNC[owner] });
// Frame animations, baked once per sprite key ("unit id" or "hero:<id>:<owner>").
// Forged sheets (spec.footY set) are drawn straight from the sheet texture; older sheets are baked per frame.
const sheetOf = key => { const sp = D.img.anims[key.startsWith('hero:') ? 'hero:' + key.split(':')[1] : key]; return sp && sp.footY ? sp : null; };
function clipAt(sp, clip, t) { const c = sp.clips[clip] || (clip === 'shoot' && sp.clips.cast) || sp.clips.idle || Object.values(sp.clips)[0]; const i = Math.floor(t * (c.fps || 8)); const f = c.loop === false ? Math.min(i, c.frames - 1) : i % c.frames; return [((c.col || 0) + f) * sp.frameWidth, (c.row || 0) * sp.frameHeight]; }
function animOf(key) {
  if (sheetOf(key)) return null;
  return cached('anim:' + key, () => {
    if (key.startsWith('hero:')) { const [, id, o] = key.split(':'), sp = D.img.anims['hero:' + id]; return sp ? bakeAnim(sp, heroLook(HEROES[id].faction, +o, id)) : null; }
    const sp = D.img.anims[key]; return sp ? bakeAnim(sp, LOOK[key]) : null;
  });
}
function portraitURL(h) { const im = D.img.portraits[h.id]; if (!im) return shieldURL(h.fac); return cached('portrait:' + h.id, () => { const c = document.createElement('canvas'); c.width = 96; c.height = 128; c.getContext('2d').drawImage(im, 0, 0, 96, 128); return c.toDataURL(); }); }
const heraldry = fac => ({ field: '#777777', charge: null, tincture: '#e2bd57', ...(D.factions[fac].heraldry || {}), style: D.factions[fac].townStyle === 'rough' ? 'rough' : D.factions[fac].townStyle === 'grave' ? 'grave' : '' });
function shieldURL(fac) { return cached('shield:' + fac, () => shieldCanvas(heraldry(fac)).toDataURL()); }
function sprCanvas(key) { // key: unit id or "hero:<hero id>:<owner>"
  return cached('spr:' + key, () => {
    const sp = sheetOf(key); if (sp) { const o = key.startsWith('hero:') ? +key.split(':')[2] : null; return bakeSprite({}, sheetFrame(sp, 'idle', 0, o === null ? null : OWNC[o]), false, sp.scale || 1, sp.footY); }
    const an = animOf(key); if (an) return animFrame(an, 'idle', 0);
    if (key.startsWith('hero:')) { const [, id, o] = key.split(':'), fac = HEROES[id] ? HEROES[id].faction : 'vale'; return bakeSprite(heroLook(fac, +o, id), D.img.heroes[fac]); }
    return bakeSprite(LOOK[key], D.img.units[key]);
  });
}
function objCanvas(o) {
  const own = o.owner === null || o.owner === undefined ? null : OWNC[o.owner];
  const key = o.k === 'castle' ? `castle:${o.fac}:${o.owner}` : o.k === 'mine' ? `mine:${o.res}:${o.owner}` : o.k === 'pile' ? 'pile:' + o.res : o.k;
  return cached('obj:' + key, () => bakeObj(o, own || (o.k === 'castle' ? OWNC[2] : null), o.k === 'castle' ? D.factions[o.fac].castleStone : null, o.k === 'castle' ? heraldry(o.fac) : null));
}
function spriteURL(key, face = 1) {
  return cached(`url:${key}:${face}`, () => {
    const s = sprCanvas(key), c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d');
    if (face < 0) { g.translate(96, 0); g.scale(-1, 1); } g.drawImage(s, 0, 0, 96, 96); return c.toDataURL();
  });
}
function drawSpr(R, key, x, footY, s, face, alpha, clip, phase = 0, t0) { // s = nominal size like the 2D version; t0 = when the clip started
  const sp = sheetOf(key), now = performance.now();
  if (sp) {
    const t = t0 ? (now - t0) / 1000 : now / 1000 + phase, src = [...clipAt(sp, clip || 'idle', t), sp.frameWidth, sp.frameHeight], k = s / SPR.nominal / 2 * (sp.scale || 1);
    const box = [x - sp.frameWidth / 2 * k, footY - sp.footY * k, sp.frameWidth * k, sp.frameHeight * k];
    R.draw(R.texture(sp.img), ...box, { flip: face < 0, alpha, src });
    if (sp.maskImg && key.startsWith('hero:')) R.draw(R.texture(sp.maskImg), ...box, { flip: face < 0, alpha, src, tint: rgb(OWNC[+key.split(':')[2]]) });
    return;
  }
  const an = animOf(key), img = an ? animFrame(an, clip || 'idle', performance.now() / 1000 + phase) : sprCanvas(key);
  const t = R.texture(img), k = s / SPR.nominal, w = SPR.size / 2 * k;
  R.draw(t, x - SPR.footX / 2 * k, footY - SPR.footY / 2 * k, w, w, { flip: face < 0, alpha });
}
function smallTex(key, w, h, fn) { return cached(key, () => { const c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2; const g = c.getContext('2d'); g.scale(2, 2); fn(g); return c; }); }

// ---------- adventure map (WebGL)
const mc = $('#map'), mini = $('#mini'), ng = mini.getContext('2d'), cam = { x: 0, y: 0 };
const walking = new Set();
let MR = null, terrainTex = null, unknownTex = null, hover = null, dest = null, busy = false, Pth = null;
function clampCam() { const vw = mc.clientWidth, vh = mc.clientHeight; cam.x = W * TS < vw ? (W * TS - vw) / 2 : Math.max(0, Math.min(W * TS - vw, cam.x)); cam.y = H * TS < vh ? (H * TS - vh) / 2 : Math.max(0, Math.min(H * TS - vh, cam.y)); }
function centerOn(o) { cam.x = o.x * TS + 20 - mc.clientWidth / 2; cam.y = o.y * TS + 20 - mc.clientHeight / 2; clampCam(); }
function follow(h) { const sx = h.x * TS - cam.x, sy = h.y * TS - cam.y; if (sx < 100 || sy < 100 || sx > mc.clientWidth - 140 || sy > mc.clientHeight - 140) centerOn(h); }
let drawQueued = false;
function draw() { if (!drawQueued) { drawQueued = true; requestAnimationFrame(() => { drawQueued = false; drawNow(); }); } }
function drawNow() {
  if (!S || !MR) return;
  if (!terrainTex) { terrainTex = MR.texture(bakeTerrain(S.t, W, H, TS, D.terrain, D.img.tiles, S.seed), true); unknownTex = MR.texture(bakeUnknown(W, H, TS, S.seed), true); }
  const R = MR; R.begin([.16, .1, .06]); clampCam(); R.view(-Math.round(cam.x), -Math.round(cam.y), 1);
  R.draw(terrainTex, 0, 0, W * TS, H * TS);
  const x0 = Math.max(0, (cam.x / TS | 0) - 2), y0 = Math.max(0, (cam.y / TS | 0) - 1), x1 = Math.min(W - 1, ((cam.x + mc.clientWidth) / TS | 0) + 2), y1 = Math.min(H - 1, ((cam.y + mc.clientHeight) / TS | 0) + 3);
  const items = S.objs.filter(o => o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1).map(o => ({ y: o.y, z: 0, o }));
  for (const h of S.heroes) if (h && (h.owner === me() || seen(h.x, h.y))) items.push({ y: h.y, z: 1, h });
  items.sort((a, b) => a.y - b.y || a.z - b.z);
  for (const it of items) {
    if (it.h) { drawSpr(R, `hero:${it.h.id}:${it.h.owner}`, it.h.x * TS + 20, it.h.y * TS + 37, 40, it.h.owner ? -1 : 1, 1, walking.has(it.h) ? 'walk' : 'idle', it.h.owner * .37); continue; }
    const o = it.o;
    if (o.k === 'mon') drawSpr(R, o.u, o.x * TS + 20, o.y * TS + 37, 36, -1, 1, 'idle', (o.x * 7 + o.y * 3) % 10 / 10);
    else R.draw(R.texture(objCanvas(o)), o.x * TS - OBJ.ox, o.y * TS - OBJ.oy, OBJ.world, OBJ.world);
  }
  const h = S.heroes[me()];
  if (dest !== null && h && Pth) {
    const path = pathTo(Pth, dest); let mp = h.mp, px = h.x, py = h.y;
    const dot = (ok) => R.texture(smallTex('dot' + ok, 12, 12, g => { g.fillStyle = INK; circ(g, 6, 6, 5); g.fillStyle = ok ? '#e8d48a' : '#c0392b'; circ(g, 6, 6, 3.4); }));
    path.forEach((i, k) => {
      const x = i % W, y = (i / W) | 0; mp -= stepCost(px, py, x, y); px = x; py = y; const ok = mp >= 0;
      if (k === path.length - 1) { const c = ok ? [.14, .09, .05, 1] : [.75, .22, .17, 1]; R.line(x * TS + 11, y * TS + 11, x * TS + 29, y * TS + 29, 4, c); R.line(x * TS + 29, y * TS + 11, x * TS + 11, y * TS + 29, 4, c); }
      else R.draw(dot(ok ? 1 : 0), x * TS + 14, y * TS + 14, 12, 12);
    });
  }
  const fogE = smallTex('fog', 40, 40, g => { const gr = g.createLinearGradient(0, 0, 40, 0); gr.addColorStop(0, 'rgba(226,207,165,.95)'); gr.addColorStop(1, 'rgba(226,207,165,0)'); g.fillStyle = gr; g.fillRect(0, 0, 40, 40); });
  const ft = R.texture(fogE);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!seen(x, y)) { R.draw(unknownTex, x * TS, y * TS, TS, TS, { src: [x * TS, y * TS, TS, TS] }); continue; }
    for (const [dx, dy, rot] of [[-1, 0, 0], [1, 0, Math.PI], [0, -1, Math.PI / 2], [0, 1, -Math.PI / 2]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && !seen(nx, ny)) R.draw(ft, x * TS, y * TS, TS, TS, { rot }); }
  }
  if (hover) { const c = [.14, .09, .05, .8], x = hover.x * TS, y = hover.y * TS; R.rect(x, y, TS, 2, c); R.rect(x, y + TS - 2, TS, 2, c); R.rect(x, y, 2, TS, c); R.rect(x + TS - 2, y, 2, TS, c); }
  R.end(); drawMini();
}
function drawMini() {
  if (mini.width !== W * 5) { mini.width = W * 5; mini.height = H * 5; }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { ng.fillStyle = seen(x, y) ? D.TCOL[ter(x, y)] : '#dcc597'; ng.fillRect(x * 5, y * 5, 5, 5); }
  for (const o of S.objs) if (seen(o.x, o.y) && (o.k === 'castle' || o.k === 'mine')) { const big = o.k === 'castle'; ng.fillStyle = o.owner === null ? '#ddd' : OWNC[o.owner]; ng.fillRect(o.x * 5 - (big ? 2 : 0), o.y * 5 - (big ? 2 : 0), big ? 9 : 5, big ? 9 : 5); }
  for (const h of S.heroes) if (h && (h.owner === me() || seen(h.x, h.y))) { ng.fillStyle = OWNC[h.owner]; ng.fillRect(h.x * 5, h.y * 5, 5, 5); }
  ng.strokeStyle = INK; ng.lineWidth = 1.5; ng.strokeRect(cam.x / TS * 5 + .5, cam.y / TS * 5 + .5, mc.clientWidth / TS * 5, mc.clientHeight / TS * 5);
}
function describe(x, y) {
  if (!seen(x, y)) return 'Unexplored land';
  const eh = heroAt(x, y); if (eh) return eh.owner !== me() ? `${eh.name} of ${pname(eh.owner)}, enemy hero (level ${eh.lvl}) — ${threat(armyStr(eh.army, eh))}` : `${eh.name}, your hero`;
  const o = objAt(x, y), tt = D.terrain[ter(x, y)];
  if (!o) return tt.name + (tt.cost != null ? ` · move cost ${tt.cost}` : ' · impassable');
  if (o.k === 'mon') return `${qty(o.n)} ${U[o.u].n.toLowerCase()} — ${threat(o.n * U[o.u].c)}`;
  if (o.k === 'castle') return `${o.name} (${o.owner === me() ? 'yours' : 'enemy castle'})`;
  if (o.k === 'mine') return `${o.res === 'gold' ? `Gold mine (+${G.income.goldMine}/day)` : o.res === 'wood' ? `Sawmill (+${G.income.woodMine} wood/day)` : `Ore pit (+${G.income.oreMine} ore/day)`} · ${o.owner === null ? 'unclaimed' : o.owner === me() ? 'yours' : 'enemy'}`;
  if (o.k === 'pile') return `${o.amt} ${o.res}`;
  if (o.k === 'chest') return 'Treasure chest'; if (o.k === 'art') return 'Artifact: ' + ART[o.id].n;
  if (o.k === 'well') return 'Moonwell · restores spell points'; if (o.k === 'shrine') return 'Shrine of ' + SP[o.sp].n + ' · teaches the spell'; return '';
}
function threat(s) { const h = S.heroes[me()]; if (!h) return ''; const r = armyStr(h.army, h) / Math.max(1, s); return r > 3 ? 'trivial' : r > 1.6 ? 'easy' : r > 1.05 ? 'fair fight' : r > .7 ? 'risky' : 'deadly'; }

let drag = null;
const tileAt = e => { const b = mc.getBoundingClientRect(); const x = Math.floor((e.clientX - b.left + cam.x) / TS), y = Math.floor((e.clientY - b.top + cam.y) / TS); return x >= 0 && y >= 0 && x < W && y < H ? { x, y } : null; };
mc.addEventListener('pointerdown', e => { drag = { sx: e.clientX, sy: e.clientY, cx: cam.x, cy: cam.y, m: false }; mc.setPointerCapture(e.pointerId); });
mc.addEventListener('pointermove', e => {
  if (drag) { const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy; if (Math.hypot(dx, dy) > 7) drag.m = true; if (drag.m) { cam.x = drag.cx - dx; cam.y = drag.cy - dy; clampCam(); draw(); return; } }
  const t = tileAt(e); if (!S || !t) return; if (!hover || hover.x !== t.x || hover.y !== t.y) { hover = t; $('#stat').textContent = describe(t.x, t.y); draw(); }
});
mc.addEventListener('pointerup', e => { const d = drag; drag = null; if (!d || d.m) return; const t = tileAt(e); if (t) tap(t); });
mc.addEventListener('pointerleave', () => { hover = null; $('#stat').textContent = ''; draw(); });
async function tap(t) {
  if (busy || !S || S.over) return; if (!myTurn()) { toast(waitText()); return; } const h = S.heroes[me()], o = objAt(t.x, t.y);
  if (h && t.x === h.x && t.y === h.y) { if (o && o.k === 'castle' && o.owner === me()) openTown(o); return; }
  if (!h) { if (o && o.k === 'castle' && o.owner === me()) openTown(o); return; }
  Pth = dijkstra(h); const i = t.y * W + t.x;
  if (Pth.dist[i] === Infinity) { toast(seen(t.x, t.y) ? 'No path there' : 'Unexplored'); dest = null; draw(); return; }
  if (dest === i) { await walk(h, pathTo(Pth, i)); return; }
  dest = i; const c = Pth.dist[i];
  $('#stat').textContent = describe(t.x, t.y) + ` · ${c <= h.mp ? 'reachable today' : 'about ' + Math.ceil((c - h.mp) / maxMP(h) + 1) + ' days'} — tap again to go`; draw();
}
async function walk(h, path) {
  const was = busy; busy = true; dest = null; walking.add(h);
  for (const i of path) {
    const x = i % W, y = (i / W) | 0, c = stepCost(h.x, h.y, x, y); if (h.mp < c) { if (isLocal(h.owner)) toast('Out of movement for today'); break; }
    const stuff = objAt(x, y) || heroAt(x, y, h); h.mp -= c;
    if (stuff) { await enter(h, x, y); break; }
    h.x = x; h.y = y;
    if (isLocal(h.owner)) { reveal(h.owner); follow(h); drawNow(); ui(); sendState(); await sleep(75); } else if (seen(x, y)) { drawNow(); await sleep(60); }
  }
  walking.delete(h); busy = was; Pth = null; ui(); draw(); checkEnd(); if (isLocal(h.owner)) { save(); sendState(true); }
}

// ---------- interactions
async function enter(h, x, y) {
  const other = heroAt(x, y, h);
  if (other) {
    const r = await fight({ hero: h, army: h.army, owner: h.owner }, { hero: other, army: other.army, owner: other.owner });
    if (!r.aWon) { other.army = r.bArmy; if (r.retreat) retreatHero(h); else killHero(h); gainXP(other, r.xpB + G.heroBattleXpBonus); return false; }
    h.army = r.aArmy; if (r.retreat) retreatHero(other); else killHero(other); await gainXP(h, r.xpA + G.heroBattleXpBonus);
  }
  const o = objAt(x, y);
  if (o && o.k === 'mon') {
    const r = await fight({ hero: h, army: h.army, owner: h.owner }, { hero: null, army: splitMon(o), owner: 2 });
    if (!r.aWon) { o.n = r.bArmy.reduce((s, x) => s + (x ? x.n : 0), 0) || o.n; if (r.retreat) retreatHero(h); else killHero(h); return false; }
    h.army = r.aArmy; S.objs.splice(S.objs.indexOf(o), 1); msg(h, `${h.name} defeats the ${U[o.u].n.toLowerCase()}.`); await gainXP(h, r.xpA);
  }
  if (o && o.k === 'castle' && o.owner !== h.owner) {
    if (o.gar.some(Boolean)) {
      const r = await fight({ hero: h, army: h.army, owner: h.owner }, { hero: null, army: o.gar, owner: o.owner });
      if (!r.aWon) { o.gar = r.bArmy; if (r.retreat) retreatHero(h); else killHero(h); return false; }
      h.army = r.aArmy; await gainXP(h, r.xpA);
    }
    o.gar = [null, null, null, null, null]; o.owner = h.owner; msg(h, `${o.name} falls to ${h.name}!`); checkEnd();
  }
  h.x = x; h.y = y;
  if (o && S.objs.includes(o)) await visit(h, o);
  reveal(h.owner); return true;
}
function splitMon(o) { const k = Math.min(o.n, o.n >= 12 ? 3 : o.n >= 4 ? 2 : 1), arm = [null, null, null, null, null], base = Math.floor(o.n / k); for (let i = 0; i < k; i++) arm[[2, 0, 4][i]] = { u: o.u, n: base + (i < o.n % k ? 1 : 0) }; return arm; }
function killHero(h) { S.heroes[h.owner] = null; if (h.owner === 1 && mode() === 'ai') S.aiRespawn = S.day + G.ai.respawnDays; note(mode() === 'ai' ? (h.owner === 0 ? `${h.name} has fallen.` : `The enemy hero ${h.name} is slain!`) : `${h.name} of ${pname(h.owner)} has fallen.`); }
function retreatHero(h) { const c = castles(h.owner)[0]; h.army = [null, null, null, null, null]; h.mp = 0; if (c && !heroAt(c.x, c.y, h)) { h.x = c.x; h.y = c.y; note(`${h.name} retreats to ${c.name} without an army.`); } else killHero(h); }
const bonusText = a => Object.entries(a).filter(([k]) => k !== 'n').map(([k, v]) => `+${v} ${({ a: 'attack', d: 'defense', p: 'spell power', k: 'knowledge', mp: 'movement' })[k]}`).join(', ');
async function visit(h, o) {
  const me = isLocal(h.owner), R = S.res[h.owner];
  if (o.k === 'pile') { R[RES[o.res]] += o.amt; S.objs.splice(S.objs.indexOf(o), 1); if (me) toast(`+${o.amt} ${o.res}`); }
  else if (o.k === 'chest') {
    S.objs.splice(S.objs.indexOf(o), 1); const gold = rand(5, 15) * 100;
    if (me) { const c = await ask('Treasure chest', `You pry open an old chest of ${gold} gold. Keep the gold, or give it to the villagers for ${gold - 500} experience?`, [`Take ${gold} gold`, `Gain ${gold - 500} experience`]); if (c === 0) R.g += gold; else await gainXP(h, gold - 500); } else R.g += gold;
  }
  else if (o.k === 'art') { h.arts.push(o.id); S.objs.splice(S.objs.indexOf(o), 1); const a = ART[o.id]; msg(h, `${h.name} finds the ${a.n} (${bonusText(a)}).`); if (me) await ask(a.n, `An artifact of old. It grants ${bonusText(a)}.`, ['Take it']); }
  else if (o.k === 'mine') { if (o.owner !== h.owner) { o.owner = h.owner; msg(h, `${h.name} claims a ${o.res === 'gold' ? 'gold mine' : o.res === 'wood' ? 'sawmill' : 'ore pit'}.`); } }
  else if (o.k === 'well') { if (h.mana < maxMana(h)) { h.mana = maxMana(h); if (me) toast('Spell points restored'); } }
  else if (o.k === 'shrine') { if (!h.spells.includes(o.sp)) { h.spells.push(o.sp); msg(h, `${h.name} learns ${SP[o.sp].n}.`); } else if (me) toast('You already know ' + SP[o.sp].n); }
  else if (o.k === 'castle' && o.owner === h.owner) { mergeGar(h, o); learnGuild(h, o); if (me) openTown(o); }
}
function mergeGar(h, c) { c.gar = c.gar.map(s => s && addArmy(h.army, s.u, s.n) ? null : s); }
function learnGuild(h, c) { // a hero visiting its own town: spells from guilds, plus the town's unique buildings
  for (const b of BUILD) if (c.built[b.id]) {
    for (const s of b.teaches) if (SP[s] && !h.spells.includes(s)) h.spells.push(s);
    if (b.mana && h.mana < maxMana(h)) h.mana = maxMana(h);
    if (b.visit) { h.visited = h.visited || {}; const k = `${c.x},${c.y}:${b.id}`; if (!h.visited[k]) { h.visited[k] = 1; for (const [st, v] of Object.entries(b.visit)) { const pk = Object.keys(PRIM).find(q => PRIM[q] === st); if (pk) h[pk] = (h[pk] || 0) + v; } if (isLocal(h.owner)) toast(`${h.name}: ${b.desc}`); } }
  }
}
const townBuilds = c => BUILD.filter(b => !b.fac || b.fac === c.fac);
const raisePct = o => Math.max(0, ...castles(o).flatMap(c => BUILD.filter(b => b.raise && c.built[b.id]).map(b => b.raise)));
async function gainXP(h, xp) {
  if (!h || S.heroes[h.owner] !== h) return; h.xp += Math.round(xp);
  while (h.xp >= xpNext(h.lvl)) {
    h.lvl++; const opts = [['a', 'Attack'], ['d', 'Defense'], ['p', 'Spell power'], ['k', 'Knowledge']]; const a = opts.splice(rand(0, 3), 1)[0], b = opts[rand(0, 2)];
    h.sp = (h.sp || 0) + (D.SKILLS.pointsPerLevel ?? 1);
    if (isLocal(h.owner)) { const c = await ask(`${h.name} reaches level ${h.lvl}`, `Battle has taught your hero something. Raise a primary skill, then spend your skill point${h.sp > 1 ? 's' : ''} in the skill tree.`, [`+1 ${a[1]}`, `+1 ${b[1]}`]); h[(c ? b : a)[0]]++; await openSkills(h); }
    else { h[(Math.random() < .5 ? a : b)[0]]++; aiLearn(h); }
    h.mana = Math.min(maxMana(h), h.mana + 5);
  }
  ui();
}

// ---------- skill tree dialog
function aiLearn(h) { const T = treeOf(h); while (h.sp > 0) { const opts = Object.values(T.nodes).filter(n => canLearn(h, n)); if (!opts.length) break; h.skills.push(opts[rand(0, opts.length - 1)].id); h.sp--; } }
const effText = e => Object.entries(e || {}).map(([k, v]) => { const n = (D.SKILLS.effectNames || {})[k] || k; return n.startsWith('%') ? `+${v}${n}` : `+${v} ${n.toLowerCase()}`; }).join(', ');
function skillTreeHTML(h, T) {
  const nodes = Object.values(T.nodes), cw = 118, rh = 116, mx = Math.max(0, ...nodes.map(n => n.x)), my = Math.max(0, ...nodes.map(n => n.y));
  const pos = n => [16 + n.x * cw, 40 + n.y * rh], branches = {};
  for (const n of nodes) if (!(n.branch in branches) || n.x < branches[n.branch]) branches[n.branch] = n.x;
  const lines = nodes.flatMap(n => (n.requires || []).map(q => T.nodes[q] ? [pos(T.nodes[q]), pos(n), h.skills.includes(q)] : null).filter(Boolean));
  return `<div class="tree" style="width:${32 + (mx + 1) * cw}px;height:${56 + (my + 1) * rh}px">
   <svg width="${32 + (mx + 1) * cw}" height="${56 + (my + 1) * rh}">${lines.map(([[x0, y0], [x1, y1], ok]) => `<line x1="${x0 + 58}" y1="${y0 + 84}" x2="${x1 + 58}" y2="${y1}" class="${ok ? 'on' : ''}"/>`).join('')}</svg>
   ${Object.entries(branches).map(([b, x]) => `<h4 style="left:${16 + x * cw}px">${esc(b || '')}</h4>`).join('')}
   ${nodes.map(n => { const [x, y] = pos(n), has = h.skills.includes(n.id), can = canLearn(h, n) && h.sp > 0; return `<button class="node ${has ? 'has' : can ? 'can' : 'locked'}" data-n="${esc(n.id)}" style="left:${x}px;top:${y}px" ${can ? '' : 'aria-disabled="true"'} title="${esc(n.description || '')}">${n.icon ? `<img src="${esc(n.icon)}" alt="">` : ''}<b>${esc(n.name)}</b><small>${esc(effText(n.effects))}</small></button>`; }).join('')}</div>`;
}
function openSkills(h) {
  return new Promise(done => {
    const T = treeOf(h), canAct = isLocal(h.owner) && (mode() !== 'online' || myTurn() || B);
    const render = () => {
      modal(`<h2>${esc(h.name)}’s skills</h2><p class="cost">${esc(T.name || 'Skill tree')} · ${h.sp || 0} skill point${h.sp === 1 ? '' : 's'} to spend. Gold skills are learned; bright ones can be learned now.</p><div class="treewrap">${skillTreeHTML(h, T)}</div><div class="choices"><button class="primary" data-close>Done</button></div>`);
      $('#panel').classList.add('wide');
      $('#panel').querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const n = T.nodes[b.dataset.n]; if (!canAct || !(h.sp > 0) || !canLearn(h, n)) return; h.skills.push(n.id); h.sp--; h.mana = Math.min(maxMana(h), h.mana); toast(`${h.name} learns ${n.name}`); render(); ui(); });
      $('#panel [data-close]').onclick = () => { closeModal(); ui(); save(); sendState(); done(); };
    };
    render();
  });
}

// ---------- economy
function income(o) {
  let g = 0, w = 0, r = 0;
  for (const c of S.objs) { if (c.owner !== o) continue;
    if (c.k === 'castle') { g += G.income.castle; for (const b of BUILD) if (c.built[b.id]) g += b.income; }
    if (c.k === 'mine') { if (c.res === 'gold') g += G.income.goldMine; else if (c.res === 'wood') w += G.income.woodMine; else r += G.income.oreMine; } }
  if (S.heroes[o]) g += skillEff(S.heroes[o], 'income');
  return { g, w, o: r };
}
const afford = (o, c) => { const R = S.res[o]; return R.g >= c.g && R.w >= c.w && R.o >= c.o; };
const pay = (o, c) => { const R = S.res[o]; R.g -= c.g; R.w -= c.w; R.o -= c.o; };
const bName = (c, b) => b.n || DWN[c.fac][b.t];
const canBuild = (c, b) => (!b.fac || b.fac === c.fac) && !c.built[b.id] && !c.bt && (!b.req || c.built[b.req]) && afford(c.owner, b.c);
function doBuild(c, b) { pay(c.owner, b.c); c.built[b.id] = 1; c.bt = 1; if (b.t !== undefined) c.avail[b.t] += U[FAC[c.fac][b.t]].g; const h = S.heroes[c.owner]; if (h && h.x === c.x && h.y === c.y) learnGuild(h, c); }
function newDay() {
  S.day++; for (const o of [0, 1]) { const inc = income(o), R = S.res[o]; R.g += inc.g; R.w += inc.w; R.o += inc.o; }
  for (const h of S.heroes) if (h) { h.mp = maxMP(h); h.mana = Math.min(maxMana(h), h.mana + G.manaRegenPerDay + skillEff(h, 'manaRegen')); }
  const week = (S.day - 1) % 7 === 0;
  for (const c of castles()) { c.bt = 0; if (week) { FAC[c.fac].forEach((u, i) => { if (c.built['d' + i]) c.avail[i] += U[u].g; }); for (const b of townBuilds(c)) if (b.growth && c.built[b.id] && c.built['d' + b.growth.tier]) c.avail[b.growth.tier] += b.growth.amount; } }
  if (week) { note(`Week ${Math.ceil(S.day / 7)} begins. Creatures in your dwellings multiply.`); toast(`Week ${Math.ceil(S.day / 7)} — new recruits available`); }
}

// ---------- AI
async function aiTurn() {
  for (const c of castles(1)) {
    const h = S.heroes[1], here = h && h.x === c.x && h.y === c.y; if (here) mergeGar(h, c);
    for (const id of [...G.ai.buildOrder, ...townBuilds(c).filter(b => b.fac).map(b => b.id)]) { const b = BUILD.find(b => b.id === id); if (b && canBuild(c, b)) { doBuild(c, b); break; } }
    const tgt = here ? h.army : c.gar;
    for (let t = 5; t >= 0; t--) { const u = FAC[c.fac][t], n = Math.min(c.avail[t], Math.floor(S.res[1].g / U[u].c)); if (n > 0 && addArmy(tgt, u, n)) { c.avail[t] -= n; S.res[1].g -= n * U[u].c; } }
    if (here) learnGuild(h, c);
  }
  if (!S.heroes[1] && S.aiRespawn && S.day >= S.aiRespawn) { const c = castles(1)[0]; if (c && !heroAt(c.x, c.y)) { const h = mkHero(1, c.x, c.y, true); S.heroes[1] = h; mergeGar(h, c); learnGuild(h, c); S.aiRespawn = 0; note(`A new enemy hero, ${h.name}, rides from ${c.name}.`); } }
  const h = S.heroes[1]; if (!h) return;
  const AR = G.ai.attackRatio, MR2 = G.ai.monsterRatio;
  for (let guard = 0; guard < 12 && S.heroes[1] === h && h.mp > 0 && !S.over; guard++) {
    const P = dijkstra(h), my = armyStr(h.army, h); let best = null, bs = 0;
    const consider = (x, y, v) => { const d = P.dist[y * W + x]; if (d === Infinity || v <= 0) return; const sc = v / (d + 300); if (sc > bs) { bs = sc; best = y * W + x; } };
    const ph = S.heroes[0];
    for (const o of S.objs) {
      let v = 0;
      if (o.k === 'pile') v = o.res === 'gold' ? o.amt : o.amt * 120; else if (o.k === 'chest') v = 1000; else if (o.k === 'art') v = 2200;
      else if (o.k === 'mine' && o.owner !== 1) v = o.res === 'gold' ? 3500 : 2000; else if (o.k === 'well') v = h.mana < maxMana(h) / 2 ? 400 : 0; else if (o.k === 'shrine') v = h.spells.includes(o.sp) ? 0 : 900;
      else if (o.k === 'mon') { const s = o.n * U[o.u].c; v = my > MR2 * s ? s * .5 + 200 : 0; }
      else if (o.k === 'castle' && o.owner === 1) { const gs = armyStr(o.gar); v = gs > my * .25 ? gs * 1.5 + 1500 : 0; }
      else if (o.k === 'castle') { if (S.day <= (G.ai.graceDays || 0)) continue; const p = heroAt(o.x, o.y); const ds = armyStr(o.gar) + (p ? armyStr(p.army, p) : 0); v = my > AR * ds ? 9000 : 0; }
      if (v > 0 && ph && ph.x === o.x && ph.y === o.y && o.k !== 'castle' && !(my > AR * armyStr(ph.army, ph))) v = 0;
      consider(o.x, o.y, v);
    }
    if (ph && S.day > (G.ai.graceDays || 0)) { const ps = armyStr(ph.army, ph); if (my > AR * ps && !objAt(ph.x, ph.y)) consider(ph.x, ph.y, 4000 + ps * .5); }
    if (best === null) break;
    const before = h.mp; await walk(h, pathTo(P, best)); if (h.mp === before) break;
  }
}

// ---------- battle
let B = null, BR = null;
const bc = $('#bcv');
const key = (c, r) => r * BW + c, unkey = k => [k % BW, Math.floor(k / BW)];
function nbr(c, r) { const d = r & 1 ? [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]] : [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]]; return d.map(([dc, dr]) => [c + dc, r + dr]).filter(([a, b]) => a >= 0 && b >= 0 && a < BW && b < BH); }
function hd(c1, r1, c2, r2) { const x1 = c1 - (r1 - (r1 & 1)) / 2, x2 = c2 - (r2 - (r2 & 1)) / 2, y1 = -x1 - r1, y2 = -x2 - r2; return Math.max(Math.abs(x1 - x2), Math.abs(r1 - r2), Math.abs(y1 - y2)); }
const alive = () => B.u.filter(x => x.n > 0);
const unitAt = (c, r) => B.u.find(x => x.n > 0 && x.c === c && x.r === r);
const spd = x => U[x.u].sp + x.hs + (B && B.hero[x.side] ? skillEff(B.hero[x.side], 'speed') : 0);
const uname = x => `${x.n} ${U[x.u].n.toLowerCase()}`;
const hst = (side, k) => B.hero[side] ? hs(B.hero[side], k) : 0;
const manual = x => B.mirror ? B.myTurn && x === B.cur : B.show && B.ctrl[x.side] === 'local' && !B.auto;
const rowsFor = n => Array.from({ length: n }, (_, i) => Math.round((i + .5) * BH / n - .5));
function reach(x) {
  const sp = spd(x), m = new Map(), s = key(x.c, x.r); m.set(s, { d: 0, p: null }); const q = [[x.c, x.r]];
  while (q.length) { const [c, r] = q.shift(), d = m.get(key(c, r)).d; if (d >= sp) continue; for (const [nc, nr] of nbr(c, r)) { const k = key(nc, nr); if (m.has(k) || B.ob.has(k) || unitAt(nc, nr)) continue; m.set(k, { d: d + 1, p: key(c, r) }); q.push([nc, nr]); } }
  return m;
}
const adjFoe = x => nbr(x.c, x.r).some(([c, r]) => { const o = unitAt(c, r); return o && o.side !== x.side; });
const canShoot = x => U[x.u].sh && x.sh > 0 && !adjFoe(x);
function note2(t) { if (B && B.show) $('#blog').textContent = t; }
function fx(x, t, col) { if (B.show) B.fx.push({ x: x.c, y: x.r, t, col: col || '#ffd27a', t0: performance.now() }); }
function hurt(t, dmg) { t.hurtT = performance.now(); setTimeout(() => { if (t.n <= 0 && !t.deadT) t.deadT = performance.now(); }, 0); const mx = U[t.u].hp, tot = (t.n - 1) * mx + t.hp - dmg, b = t.n; if (tot <= 0) t.n = 0; else { t.n = Math.ceil(tot / mx); t.hp = tot - (t.n - 1) * mx; } return b - t.n; }
function calc(a, t, ranged) {
  const ua = U[a.u], ut = U[t.u], A = ua.a + hst(a.side, 'a'), Dd = ut.d + hst(t.side, 'd') + (t.df ? Math.ceil(ut.d * G.battle.defendBonus) + 1 : 0);
  let mul = A >= Dd ? Math.min(3, 1 + .1 * (A - Dd)) : Math.max(.3, 1 - .05 * (Dd - A)); if (ua.sh && !ranged) mul *= .5;
  const ha = B.hero[a.side], ht = B.hero[t.side]; mul *= 1 + skillEff(ha, ranged ? 'archery' : 'offense') / 100; mul *= Math.max(.2, 1 - skillEff(ht, 'armor') / 100);
  return { mn: Math.max(1, Math.round(a.n * ua.mn * mul)), mx: Math.max(1, Math.round(a.n * ua.mx * mul)), mul };
}
function strike(a, t, ranged) {
  const ua = U[a.u], { mul } = calc(a, t, ranged), m = Math.min(a.n, 20); let base = 0; for (let i = 0; i < m; i++) base += rand(ua.mn, ua.mx); base *= a.n / m;
  const dmg = Math.max(1, Math.round(base * mul)), k = hurt(t, dmg);
  note2(`${U[a.u].n} ${ranged ? 'shoot' : 'strike'} for ${dmg} damage${k ? `, ${k} ${U[t.u].n.toLowerCase()} perish` : ''}.`); fx(t, '-' + dmg);
}
async function moveTo(x, c, r) {
  const R = reach(x), path = []; let k = key(c, r); if (!R.has(k)) return; while (k !== key(x.c, x.r)) { path.unshift(k); k = R.get(k).p; }
  for (const k of path) { const [nc, nr] = unkey(k); if (B.show) { const a = hexXY(x.c, x.r), b = hexXY(nc, nr), t0 = performance.now(); for (;;) { const t = Math.min(1, (performance.now() - t0) / 110); x.ax = a.x + (b.x - a.x) * t; x.ay = a.y + (b.y - a.y) * t; if (t >= 1) break; await frame(); } } x.c = nc; x.r = nr; }
  x.ax = null;
}
async function melee(x, t, k) {
  if (k !== key(x.c, x.r)) { const [c, r] = unkey(k); await moveTo(x, c, r); }
  x.lunge = 1; if (B.show) await sleep(230); strike(x, t, false); if (B.show) await sleep(280); x.lunge = 0;
  if (t.n > 0 && t.ret > 0 && x.n > 0) { t.ret--; t.lunge = 1; if (B.show) await sleep(230); strike(t, x, false); if (B.show) await sleep(280); t.lunge = 0; }
}
async function shoot(x, t) { x.sh--; if (B.show) { x.shooting = 1; await sleep(380); B.proj = { a: x, b: t, t0: performance.now() }; await sleep(260); B.proj = null; x.shooting = 0; } strike(x, t, true); if (B.show) await sleep(200); }
async function cast(side, id, t) {
  const h = B.hero[side], sp = SP[id], p = hs(h, 'p'), v = Math.round(spellVal(id, p) * (sp.eff === 'damage' ? 1 + skillEff(h, 'spellDamage') / 100 : 1)); h.mana -= sp.c; B.cast[side] = 1;
  if (B.show) { B.zap = { t, col: sp.eff === 'damage' ? (id === 'arrow' ? '#ffd27a' : '#bfe4ff') : '#9ff07a', t0: performance.now(), seed: Math.random() * 1e6 | 0 }; await sleep(380); B.zap = null; }
  if (sp.eff === 'damage') { const k = hurt(t, v); note2(`${h.name} casts ${sp.n}: ${v} damage${k ? `, ${k} perish` : ''}.`); fx(t, '-' + v, '#bfe4ff'); }
  else if (sp.eff === 'heal') { const m = U[t.u].hp, g = Math.min(m - t.hp, v); t.hp += g; note2(`${h.name} casts ${sp.n} on ${U[t.u].n.toLowerCase()} (+${g} health).`); fx(t, '+' + g, '#9ff07a'); }
  else { t.hs = Math.max(t.hs, v); note2(`${h.name} casts ${sp.n} on the ${U[t.u].n.toLowerCase()}.`); fx(t, sp.n, '#9ff07a'); }
  checkOver(); if (B.show) await sleep(200);
}
const val = o => o.n * (U[o.u].mn + U[o.u].mx) * (1 + .1 * U[o.u].a) * (U[o.u].sh && o.sh ? 1.5 : 1);
async function aiCast(side) {
  const h = B.hero[side]; if (!h) return; const foes = alive().filter(o => o.side !== side); if (!foes.length) return;
  const t = foes.sort((a, b) => val(b) - val(a))[0];
  const dmg = h.spells.filter(s => SP[s] && SP[s].eff === 'damage' && h.mana >= SP[s].c).sort((a, b) => spellVal(b, 1) - spellVal(a, 1));
  if (dmg.length) await cast(side, dmg[0], t);
}
async function aiAct(x) {
  if (B.hero[x.side] && !B.cast[x.side] && Math.random() < .8) await aiCast(x.side);
  if (B.over || x.n <= 0) return; const foes = alive().filter(o => o.side !== x.side); if (!foes.length) return;
  if (canShoot(x)) { await shoot(x, foes.sort((a, b) => val(b) - val(a))[0]); return; }
  const R = reach(x), me = key(x.c, x.r); let best = null, bv = -1;
  for (const f of foes) for (const [c, r] of nbr(f.c, f.r)) { const k = key(c, r); if (k === me || R.has(k)) { const v = val(f) * (U[f.u].sh ? 1.3 : 1) - (R.get(k) ? R.get(k).d : 0); if (v > bv) { bv = v; best = { f, k }; } } }
  if (best) { await melee(x, best.f, best.k); return; }
  if (U[x.u].sh && x.sh > 0) { x.df = 1; return; }
  let bk = me, bd = Math.min(...foes.map(f => hd(x.c, x.r, f.c, f.r)));
  for (const [k, v] of R) { const [c, r] = unkey(k), d = Math.min(...foes.map(f => hd(c, r, f.c, f.r))); if (d < bd || (d === bd && v.d < R.get(bk).d)) { bd = d; bk = k; } }
  if (bk !== me) { const [c, r] = unkey(bk); await moveTo(x, c, r); } else x.df = 1;
}
function checkOver() { if (!B || B.over) return; const a = alive().some(x => x.side === 0), b = alive().some(x => x.side === 1); if (!a) B.over = { win: 'R' }; else if (!b) B.over = { win: 'L' }; }
async function fight(A, Bd) {
  const viewer = isHuman(S.turn) ? S.turn : 0, show = isHuman(A.owner) || isHuman(Bd.owner), swap = Bd.owner === viewer, L = swap ? Bd : A, R = swap ? A : Bd;
  const r = await runBattle(L, R, show, swap); const aWon = swap ? r.win === 'R' : r.win === 'L';
  const res = { aWon, aArmy: swap ? r.R : r.L, bArmy: swap ? r.L : r.R, xpA: swap ? r.xpR : r.xpL, xpB: swap ? r.xpL : r.xpR, retreat: r.retreat };
  // Charnel pit: a winning hero raises skeletons from the fallen foes
  const winner = aWon ? A : Bd, wArmy = aWon ? res.aArmy : res.bArmy, slain = aWon ? (swap ? r.deadL : r.deadR) : (swap ? r.deadR : r.deadL);
  if (winner && winner.id && HEROES[winner.id] && winner.owner < 2 && !r.retreat) {
    const pct = raisePct(winner.owner), c = castles(winner.owner).find(c => BUILD.some(b => b.raise && c.built[b.id])), n = Math.floor(slain * pct / 100);
    if (pct && c && n > 0) { const u = FAC[c.fac][0]; if (addArmy(wArmy, u, n)) { note(`${winner.name} raises ${n} ${U[u].n.toLowerCase()} from the fallen.`); if (isLocal(winner.owner)) toast(`${n} ${U[u].n.toLowerCase()} rise to join you`); } }
  }
  return res;
}
async function runBattle(L, R, show, defending) {
  const ctrl = o => o === 2 || !isHuman(o) ? 'ai' : mode() === 'online' && o !== NET.me ? 'remote' : 'local';
  B = { seed: rand(1, 1e6), u: [], ob: new Set(), hero: [L.hero, R.hero], own: [L.owner, R.owner], ctrl: [ctrl(L.owner), ctrl(R.owner)], autoSide: [false, false], cast: [0, 0], show, auto: false, over: null, fx: [], round: 0, q: [], resolve: null, busy: false, tgt: null, hv: null, af: null };
  [L.army, R.army].forEach((arm, side) => {
    const st = arm.map((s, i) => s && s.n > 0 ? { ...s, slot: i } : null).filter(Boolean), rows = rowsFor(st.length);
    st.forEach((s, i) => B.u.push({ u: s.u, n: s.n, n0: s.n, hp: U[s.u].hp, side, slot: s.slot, c: side ? BW - 1 : 0, r: rows[i], sh: U[s.u].sh || 0, ret: 1, df: 0, hs: 0, wt: 0, ax: null }));
  });
  for (let i = 0, n = rand(G.battle.obstaclesMin, G.battle.obstaclesMax); i < n; i++) { const c = rand(2, BW - 3), r = rand(0, BH - 1); if (!unitAt(c, r)) B.ob.add(key(c, r)); }
  if (show) {
    $('#battle').classList.remove('hidden');
    if (!BR) BR = new Renderer(bc); bLayout(); requestAnimationFrame(bDraw);
    note2(defending ? 'You are attacked! Defend your army.' : 'Battle begins. Click a hex to move, an enemy to attack.');
  }
  checkOver(); if (B.ctrl.includes('remote')) NET.send({ t: 'bstart', snap: snap() });
  while (!B.over) {
    B.round++; B.cast = [0, 0];
    for (const x of alive()) { x.ret = G.battle.retaliationsPerRound; x.wt = 0; if (U[x.u].regen) x.hp = U[x.u].hp; }
    B.q = alive().sort((a, b) => spd(b) - spd(a) || a.side - b.side);
    while (B.q.length && !B.over) {
      const x = B.q.shift(); if (x.n <= 0) continue; B.cur = x; x.df = 0; let res; if (show) bUI();
      if (manual(x)) res = await new Promise(r => B.resolve = r);
      else if (B.ctrl[x.side] === 'remote' && !B.autoSide[x.side] && NET.open) res = await remoteTurn(x);
      else { if (show) await sleep(220); await aiAct(x); }
      if (res === 'wait') { x.wt = 1; B.q.push(x); } checkOver();
      if (B.ctrl.includes('remote')) NET.send({ t: 'bsnap', snap: snap() });
    }
    if (B.round > 80 && !B.over) B.over = { win: 'R' };
  }
  const out = { win: B.over.win, retreat: !!B.over.retreat, L: [null, null, null, null, null], R: [null, null, null, null, null], xpL: 0, xpR: 0, deadL: B.u.filter(x => !x.side).reduce((a, x) => a + x.n0 - x.n, 0), deadR: B.u.filter(x => x.side).reduce((a, x) => a + x.n0 - x.n, 0) };
  for (const x of B.u) { const arr = x.side ? out.R : out.L; if (x.n > 0 && !(out.retreat && x.side === B.over.side)) arr[x.slot] = { u: x.u, n: x.n }; const lost = (x.n0 - x.n) * U[x.u].hp; if (x.side) out.xpL += lost; else out.xpR += lost; }
  if (show) {
    B.cur = null; const rem = B.ctrl.indexOf('remote');
    if (rem >= 0) { const t = resultText(out, rem); NET.send({ t: 'bend', title: t.title, html: t.html, snap: snap() }); }
    const mine = B.ctrl[0] === 'local' ? 0 : B.ctrl[1] === 'local' ? 1 : 0, t = resultText(out, mine, mode() === 'hotseat' && B.ctrl[0] === 'local' && B.ctrl[1] === 'local');
    await ask(t.title, t.html, ['Continue']);
    $('#battle').classList.add('hidden');
  }
  B = null; return out;
}
function resultText(out, side, neutral) {
  const lost = sd => B.u.filter(x => x.side === sd && x.n0 > x.n).map(x => `${x.n0 - x.n} ${U[x.u].n.toLowerCase()}`).join(', ') || 'none';
  const won = (out.win === 'L') === (side === 0), who = sd => B.own[sd] === 2 ? 'The creatures' : pname(B.own[sd]);
  if (neutral) { const w = out.win === 'L' ? 0 : 1; return { title: `${who(w)} win${B.own[w] === 2 ? '' : 's'}`, html: `<p>${esc(who(0))} lose ${esc(lost(0))}.</p><p>${esc(who(1))} lose ${esc(lost(1))}.</p>` }; }
  const xp = side === 0 ? out.xpL : out.xpR;
  return { title: out.retreat && !won ? 'Retreat' : won ? 'Victory!' : 'Defeat', html: `<p>Your losses: ${esc(lost(side))}.</p><p>Enemy losses: ${esc(lost(1 - side))}.</p>${won ? `<p>Experience gained: ${xp + (B.hero[1 - side] ? G.heroBattleXpBonus : 0)}.</p>` : ''}` };
}
// --- remote battle control (online play): the acting player's browser runs the battle,
// the other player sees snapshots and sends back actions for their own stacks.
function snap() {
  const now = performance.now();
  return { u: B.u.map(({ ax, ay, lunge, hurtT, deadT, clip, clipT, shooting, ...rest }) => rest), ob: [...B.ob], hero: B.hero, own: B.own, ctrl: B.ctrl, cur: B.u.indexOf(B.cur), q: B.q.map(x => B.u.indexOf(x)), cast: B.cast, round: B.round, seed: B.seed, log: $('#blog').textContent, fx: B.fx.map(f => ({ ...f, age: now - f.t0 })) };
}
async function remoteTurn(x) {
  for (;;) {
    NET.send({ t: 'bsnap', snap: snap() }); NET.send({ t: 'bturn', i: B.u.indexOf(x) });
    note2(`Waiting for ${pname(B.own[x.side])} to command the ${U[x.u].n.toLowerCase()}…`);
    const act = await new Promise(r => { B.remoteResolve = r; }); if (!B) return; B.remoteResolve = null;
    if (B.over) return;
    if (!act) { B.autoSide[x.side] = true; await aiAct(x); return; }
    if (act.type === 'cast') { if (!B.cast[x.side] && B.hero[x.side] && SP[act.id] && B.u[act.t]) await cast(x.side, act.id, B.u[act.t]); if (B.over) return; continue; }
    if (act.type === 'auto') { B.autoSide[x.side] = true; await aiAct(x); return; }
    return execAct(x, act);
  }
}
async function execAct(x, a) {
  if (a.type === 'move') return moveTo(x, a.c, a.r);
  if (a.type === 'melee' && B.u[a.t]) return melee(x, B.u[a.t], a.k);
  if (a.type === 'shoot' && B.u[a.t] && canShoot(x)) return shoot(x, B.u[a.t]);
  if (a.type === 'wait') return x.wt ? undefined : 'wait';
  if (a.type === 'defend') { x.df = 1; note2(`${U[x.u].n} take a defensive stance.`); return; }
  if (a.type === 'retreat') { B.over = { win: x.side ? 'L' : 'R', retreat: true, side: x.side }; return; }
  if (a.type === 'auto') return aiAct(x);
}
// One entry point for every battle command from this screen.
function doAct(a) {
  if (!B || !B.cur) return;
  if (B.mirror) { if (!B.myTurn) return; if (a.type !== 'cast') B.myTurn = false; else B.cast[B.cur.side] = 1; B.tgt = null; NET.send({ t: 'bact', act: a }); bUI(); return; }
  if (a.type === 'cast') { const x = B.cur; B.busy = true; cast(x.side, a.id, B.u[a.t]).then(() => { if (!B) return; B.busy = false; if (B.over && B.resolve) { const r = B.resolve; B.resolve = null; r(); } bUI(); }); return; }
  pAct(() => execAct(B.cur, a));
}
function mirrorStart(sn) {
  B = { mirror: true, show: true, myTurn: false, auto: false, busy: false, tgt: null, hv: null, af: null, over: null, ob: new Set(), u: [], fx: [], q: [], cast: [0, 0] };
  mirrorSnap(sn); $('#battle').classList.remove('hidden'); if (!BR) BR = new Renderer(bc); bLayout(); requestAnimationFrame(bDraw);
  note2(`${pname(B.own[0])} attacks! The battle is fought on their screen; you command your own stacks here.`);
}
function mirrorSnap(sn) {
  const now = performance.now();
  Object.assign(B, { u: sn.u.map(x => ({ ...x, ax: null })), ob: new Set(sn.ob), hero: sn.hero, own: sn.own, ctrl: sn.ctrl, cast: sn.cast, round: sn.round, seed: sn.seed });
  B.cur = B.u[sn.cur] || null; B.q = sn.q.map(i => B.u[i]).filter(Boolean);
  for (const f of sn.fx) if (f.age < 1100 && !B.fx.some(g => g.t === f.t && g.x === f.x && g.y === f.y && Math.abs(g.t0 - (now - f.age)) < 300)) B.fx.push({ ...f, t0: now - f.age });
  if (sn.log && !B.myTurn) note2(sn.log); bUI();
}
// battle view (WebGL)
function bLayout() {
  if (!B) return; const w = bc.clientWidth, h = bc.clientHeight, s3 = Math.sqrt(3);
  const R = Math.min(w / ((BW + .5) * s3), h / ((BH - 1) * 1.5 + 2.4)) * .97; B.R = R; B.hw = s3 * R; B.ox = (w - (BW + .5) * B.hw) / 2; B.oy = (h - ((BH - 1) * 1.5 * R + 2 * R)) / 2 + R * .25;
}
function hexXY(c, r) { return { x: B.ox + B.hw * (c + .5 * (r & 1)) + B.hw / 2, y: B.oy + B.R + r * B.R * 1.5 }; }
function hexTex(kind) {
  const R = Math.round(B.R), s = R * 2 + 6;
  return BR.texture(smallTex(`hex:${kind}:${R}`, s, s, g => {
    const x = s / 2, y = s / 2, Rk = kind === 'atk' ? R * .78 : R * .96; g.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i - 30); g[i ? 'lineTo' : 'moveTo'](x + Rk * Math.cos(a), y + Rk * Math.sin(a)); } g.closePath();
    if (kind === 'grid') { g.strokeStyle = 'rgba(36,22,12,.28)'; g.lineWidth = 1; g.stroke(); }
    if (kind === 'reach') { g.fillStyle = 'rgba(250,235,190,.22)'; g.fill(); g.strokeStyle = 'rgba(36,22,12,.32)'; g.lineWidth = 1; g.stroke(); }
    if (kind === 'hover') { g.strokeStyle = '#fff3c4'; g.lineWidth = 2.2; g.stroke(); }
    if (kind === 'cur') { g.strokeStyle = '#f0c24a'; g.lineWidth = 3; g.stroke(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); }
    if (kind === 'atk') { g.fillStyle = 'rgba(255,90,70,.4)'; g.fill(); }
  }));
}
function drawHex(kind, c, r) { const t = hexTex(kind), { x, y } = hexXY(c, r), s = t.w / 2; BR.draw(t, x - s / 2, y - s / 2, s, s); }
function bDraw() {
  if (!B || !B.show) return; const R = BR; R.begin([.24, .42, .19]);
  const bk = `field:${Math.round(R.w)}x${Math.round(R.h)}:${B.seed}`; if (B.bgKey !== bk) { B.bgKey = bk; B.bg = R.texture(bakeBattleField(Math.max(1, Math.round(R.w)), Math.max(1, Math.round(R.h)), B.seed), true); }
  R.draw(B.bg, 0, 0, R.w, R.h);
  const x = B.cur, reachM = x && manual(x) && !B.busy ? reach(x) : null;
  for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) drawHex(reachM && reachM.has(key(c, r)) ? 'reach' : 'grid', c, r);
  if (B.hv) drawHex('hover', B.hv.c, B.hv.r);
  if (B.af !== null && B.af !== undefined) { const [c, r] = unkey(B.af); drawHex('atk', c, r); }
  const obs = ['rock', 'stump', 'tree'].map(k => R.texture(cached('ob:' + k, () => bakeObstacle(k))));
  for (const k of B.ob) { const [c, r] = unkey(k), p = hexXY(c, r), s = B.R * (k % 3 === 2 ? 2.2 : 1.7); R.draw(obs[k % 3], p.x - s / 2, p.y - s * .8, s, s); }
  const us = alive().slice().sort((a, b) => (a.ax !== null ? a.ay : hexXY(a.c, a.r).y) - (b.ax !== null ? b.ay : hexXY(b.c, b.r).y));
  for (const u of B.u) if (u.n <= 0 && u.deadT) { const p = hexXY(u.c, u.r); drawSpr(R, u.u, p.x, p.y + B.R * .55, B.R * 1.85, u.side ? -1 : 1, .9, 'death', 0, u.deadT); }
  for (const u of us) {
    let { x: px, y: py } = hexXY(u.c, u.r); if (u.ax !== null) { px = u.ax; py = u.ay; } const face = u.side ? -1 : 1; if (u.lunge) px += face * B.R * .25;
    if (u === x) drawHex('cur', u.c, u.r);
    const now = performance.now(), clip = u.ax !== null && u.ax !== undefined ? 'walk' : u.lunge ? 'attack' : u.shooting ? 'shoot' : u.hurtT && now - u.hurtT < 400 ? 'hurt' : u.df ? 'defend' : 'idle';
    if (clip !== u.clip) { u.clip = clip; u.clipT = now; }
    drawSpr(R, u.u, px, py + B.R * .55, B.R * 1.85, face, 1, clip, (u.slot || 0) * .21 + u.side * .5, clip === 'idle' || clip === 'walk' ? 0 : u.clipT);
    const fs = Math.max(11, B.R * .36), t = R.text(String(u.n), `700 ${Math.round(fs)}px "Alegreya", serif`, '#fff'), bw = t.w + 2, bh = B.R * .42, bx = px + face * B.R * .35 - bw / 2, by = py + B.R * .45;
    R.rect(bx - 1.5, by - 1.5, bw + 3, bh + 3, [.14, .09, .05, 1]); R.rect(bx, by, bw, bh, u.side ? [.55, .14, .09, 1] : [.18, .33, .6, 1]); R.rect(bx, by + bh - 2, bw, 2, [.88, .74, .32, 1]);
    R.draw(t, bx + bw / 2 - t.w / 2, by + bh / 2 - t.h / 2, t.w, t.h);
    if (u.df) { const sh = R.texture(smallTex('shield', 16, 16, g => { g.fillStyle = '#e2bd57'; circ(g, 8, 8, 6); })); R.draw(sh, px - face * B.R * .45 - 6, py - B.R * .4 - 6, 12, 12); }
  }
  if (B.proj) { const a = hexXY(B.proj.a.c, B.proj.a.r), b = hexXY(B.proj.b.c, B.proj.b.r), t = Math.min(1, (performance.now() - B.proj.t0) / 250); const px = a.x + (b.x - a.x) * t, py = a.y - B.R * .5 + (b.y - a.y) * t - Math.sin(t * Math.PI) * B.R; R.line(px - 9 * Math.sign(b.x - a.x || 1), py, px, py, 2.5, [.23, .16, .1, 1]); R.rect(px - 2, py - 2, 4, 4, [.87, .87, .87, 1]); }
  if (B.zap) {
    const t = B.zap.t, p = hexXY(t.c, t.r), k = (performance.now() - B.zap.t0) / 380, col = [...rgb(B.zap.col), 1 - k * .6], rnd = mulberry32(B.zap.seed + (k * 6 | 0));
    let zx = p.x, zy = 0; while (zy < p.y) { const ny = Math.min(p.y, zy + B.R * .6), nx = p.x + (rnd() - .5) * B.R * .8; R.line(zx, zy, nx, ny, 3, col); zx = nx; zy = ny; }
    const rad = B.R * .5 * k + 3; R.draw(R.texture(smallTex('glow', 32, 32, g => { const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); })), p.x - rad * 2, p.y - rad * 2, rad * 4, rad * 4, { tint: col.slice(0, 3), alpha: col[3] });
  }
  const now = performance.now(); B.fx = B.fx.filter(f => now - f.t0 < 1100);
  for (const f of B.fx) { const p = hexXY(f.x, f.y), k = (now - f.t0) / 1100; R.label(f.t, p.x, p.y - B.R * .9 - k * 30, Math.max(14, B.R * .5), f.col, { weight: 800, stroke: '#000', alpha: 1 - k }); }
  R.end(); requestAnimationFrame(bDraw);
}
function bUI() {
  if (!B || !B.show) return; const x = B.cur;
  const card = side => { const h = B.hero[side], own = B.own[side]; return h ? `<img src="${shieldURL(h.fac)}" alt="" class="crest"><b>${esc(h.name)}</b>Atk ${hs(h, 'a')} · Def ${hs(h, 'd')} · Pow ${hs(h, 'p')} · Mana ${h.mana}` : `<b>${own === 2 ? 'Wandering creatures' : 'Castle garrison'}</b>No hero`; };
  $('#bL').innerHTML = card(0); $('#bR').innerHTML = card(1);
  const list = [x, ...B.q].filter(u => u && u.n > 0).slice(0, 12);
  $('#bq').innerHTML = list.map((u, i) => `<img src="${spriteURL(u.u, u.side ? -1 : 1)}" class="${u.side ? 'r' : ''} ${i ? '' : 'cur'}" alt="${esc(U[u.u].n)}" title="${esc(uname(u))}">`).join('');
  const m = x && manual(x); for (const id of ['bWait', 'bDef', 'bCast']) $('#' + id).disabled = !m; if (m && x.wt) $('#bWait').disabled = true;
  if (m) { const h = B.hero[x.side]; if (!h || B.cast[x.side] || !h.spells.some(s => SP[s] && h.mana >= SP[s].c)) $('#bCast').disabled = true; }
  $('#bAuto').textContent = B.auto ? 'Auto: on' : 'Auto';
  $('#bRet').disabled = !(m && B.hero[x.side] && castles(B.own[x.side]).length);
  if (m) note2(`${mode() === 'hotseat' ? pname(B.own[x.side]) + '’s' : 'Your'} ${U[x.u].n.toLowerCase()} (${x.n}) act. Speed ${spd(x)}${U[x.u].sh ? ` · shots ${x.sh}` : ''}.`);
}
function bHex(e) { const b = bc.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let best = null, bd = 1e9; for (let r = 0; r < BH; r++) for (let c = 0; c < BW; c++) { const p = hexXY(c, r), d = Math.hypot(p.x - mx, p.y - my); if (d < bd) { bd = d; best = { c, r }; } } return bd < B.R ? { ...best, mx, my } : null; }
function bPlan(hv) {
  if (!B || !B.cur || !manual(B.cur) || B.busy || !hv) return null; const x = B.cur, t = unitAt(hv.c, hv.r);
  if (B.tgt) { if (t && ((SP[B.tgt].t === 'foe') === (t.side !== x.side))) return { type: 'cast', t }; return null; }
  if (t && t.side !== x.side) {
    if (canShoot(x)) return { type: 'shoot', t }; const R = reach(x), me = key(x.c, x.r); let bk = null, bd = 1e9;
    for (const [c, r] of nbr(t.c, t.r)) { const k = key(c, r); if (k === me || R.has(k)) { const p = hexXY(c, r), d = Math.hypot(p.x - hv.mx, p.y - hv.my); if (d < bd) { bd = d; bk = k; } } }
    return bk === null ? null : { type: 'melee', t, k: bk };
  }
  if (!t && !B.ob.has(key(hv.c, hv.r)) && reach(x).has(key(hv.c, hv.r))) return { type: 'move', c: hv.c, r: hv.r }; return null;
}
bc.addEventListener('pointermove', e => {
  if (!B) return; const hv = bHex(e); B.hv = hv; const p = bPlan(hv); B.af = p && p.type === 'melee' ? p.k : null; bc.style.cursor = p ? (p.type === 'move' ? 'pointer' : 'crosshair') : 'default';
  const t = hv && unitAt(hv.c, hv.r);
  if (t && B.cur) { const u = U[t.u]; let s = `${uname(t)} · Atk ${u.a} Def ${u.d} · Dmg ${u.mn}–${u.mx} · HP ${t.hp}/${u.hp} · Speed ${spd(t)}${u.sh ? ` · Shots ${t.sh}` : ''}`;
    if (p && (p.type === 'melee' || p.type === 'shoot')) { const d = calc(B.cur, t, p.type === 'shoot'); s += ` — ${p.type === 'shoot' ? 'Shoot' : 'Attack'}: ${d.mn}–${d.mx} damage`; } $('#blog').textContent = s; }
});
bc.addEventListener('pointerleave', () => { if (B) { B.hv = null; B.af = null; } });
bc.addEventListener('pointerup', e => {
  if (!B) return; const hv = bHex(e), p = bPlan(hv); if (!p) return; const x = B.cur;
  const ti = p.t ? B.u.indexOf(p.t) : -1;
  if (p.type === 'cast') { const id = B.tgt; B.tgt = null; doAct({ type: 'cast', id, t: ti }); return; }
  doAct(p.type === 'move' ? { type: 'move', c: p.c, r: p.r } : p.type === 'shoot' ? { type: 'shoot', t: ti } : { type: 'melee', t: ti, k: p.k });
});
async function pAct(fn) { if (!B || !B.resolve || B.busy) return; const res = B.resolve; B.resolve = null; B.busy = true; B.af = null; const out = await fn(); if (B) B.busy = false; res(out); }
$('#bWait').onclick = () => doAct({ type: 'wait' });
$('#bDef').onclick = () => doAct({ type: 'defend' });
$('#bAuto').onclick = () => { if (!B) return; if (B.mirror) { doAct({ type: 'auto' }); return; } B.auto = !B.auto; bUI(); if (B.auto && B.resolve && !B.busy) pAct(() => aiAct(B.cur)); };
$('#bRet').onclick = async () => { if (!B || !B.cur || !manual(B.cur)) return; const c = await ask('Retreat?', 'Your hero escapes to your castle, but the whole army is lost.', ['Retreat', 'Keep fighting']); if (c === 0 && B && B.cur && manual(B.cur)) doAct({ type: 'retreat' }); };
$('#bCast').onclick = () => {
  if (!B || !B.cur || !manual(B.cur)) return; const h = B.hero[B.cur.side], m = $('#spellmenu'), p = hs(h, 'p');
  const what = s => SP[s].eff === 'damage' ? spellVal(s, p) + ' damage' : SP[s].eff === 'heal' ? 'heal ' + spellVal(s, p) : '+' + spellVal(s, p) + ' speed';
  m.innerHTML = `<h3 style="margin:0">Spellbook · ${h.mana} mana</h3>` + h.spells.filter(s => SP[s]).map(s => `<button data-s="${esc(s)}" ${h.mana < SP[s].c ? 'disabled' : ''}>${iconImg(D.raw.spells[s])}${esc(SP[s].n)} · ${SP[s].c} mana · ${what(s)}</button>`).join('') + '<button data-s="">Close</button>';
  m.classList.remove('hidden');
  m.querySelectorAll('button').forEach(b => b.onclick = () => { m.classList.add('hidden'); if (b.dataset.s) { B.tgt = b.dataset.s; note2(`Choose ${SP[b.dataset.s].t === 'foe' ? 'an enemy' : 'a friendly'} stack for ${SP[b.dataset.s].n}.`); } });
};
addEventListener('resize', () => { draw(); if (B && B.show) bLayout(); });

// ---------- town
function openTown(c) {
  if (!myTurn() && c.owner === me()) { toast(waitText()); return; }
  const h = S.heroes[c.owner], here = h && h.x === c.x && h.y === c.y, R = S.res[c.owner];
  const cost = k => [k.g && `${k.g} gold`, k.w && `${k.w} wood`, k.o && `${k.o} ore`].filter(Boolean).join(' · ');
  const tgt = here ? h.army : c.gar, mk = G.market;
  let html = `<canvas id="tcv" class="panorama" width="1440" height="600" aria-label="${esc(c.name)} and its buildings"></canvas><div class="townhead"><img src="${shieldURL(c.fac)}" alt="" class="crest"><div><h2>${esc(c.name)}</h2><p>${here ? `${esc(h.name)} is in town. Recruits join the hero.` : 'No hero in town. Recruits stay in the garrison.'}</p><p class="cost">Income ${income(c.owner).g} gold a day · ${c.bt ? 'Already built today' : 'One building per day'}</p></div></div>`;
  html += '<h3>Recruit</h3>';
  FAC[c.fac].forEach((u, i) => {
    if (!c.built['d' + i]) return; const d = U[u], mx = Math.min(c.avail[i], Math.floor(R.g / d.c));
    html += `<div class="rec"><img src="${spriteURL(u)}" alt=""><div><b>${esc(d.n)}</b> <span class="cost">${d.c} gold each</span><small>Atk ${d.a} · Def ${d.d} · Dmg ${d.mn}–${d.mx} · HP ${d.hp} · Speed ${d.sp}${d.sh ? ' · Shoots' : ''}${d.regen ? ' · Regenerates' : ''}</small><small>${c.avail[i]} available</small></div>
    <div class="ctl"><input type="number" min="0" max="${mx}" value="${mx}" id="rn${i}" aria-label="How many ${esc(d.n)}"><button data-r="${i}" ${mx ? '' : 'disabled'}>Recruit</button></div></div>`;
  });
  html += '<h3>Build</h3><div class="grid2">' + townBuilds(c).map(b => { const done = c.built[b.id]; return `<div class="bld ${done ? 'done' : ''} ${b.fac ? 'unique' : ''}">${b.icon ? `<img class="bicon" src="${esc(b.icon)}" alt="">` : ''}<b>${esc(bName(c, b))}</b>${b.fac ? '<em class="utag">Unique</em>' : ''}<small>${b.t !== undefined ? `Houses ${esc(U[FAC[c.fac][b.t]].n.toLowerCase())} (+${U[FAC[c.fac][b.t]].g}/week)` : esc(b.desc)}</small>${done ? '<small>Built</small>' : `<span class="cost">${cost(b.c)}${b.req && !c.built[b.req] ? ' · needs ' + esc(bName(c, BUILD.find(x => x.id === b.req))) : ''}</span><button data-b="${esc(b.id)}" ${canBuild(c, b) ? '' : 'disabled'}>Build</button>`}</div>`; }).join('') + '</div>';
  if (BUILD.some(b => b.market && c.built[b.id])) html += `<h3>Marketplace</h3><div class="choices"><button data-m="sw" ${R.w >= 5 ? '' : 'disabled'}>Sell 5 wood → ${mk.sell5For} gold</button><button data-m="so" ${R.o >= 5 ? '' : 'disabled'}>Sell 5 ore → ${mk.sell5For} gold</button><button data-m="bw" ${R.g >= mk.buy5For ? '' : 'disabled'}>Buy 5 wood ← ${mk.buy5For} gold</button><button data-m="bo" ${R.g >= mk.buy5For ? '' : 'disabled'}>Buy 5 ore ← ${mk.buy5For} gold</button></div>`;
  html += `<h3>Garrison</h3><div class="army">${c.gar.map(s => s ? `<div class="slot"><img src="${spriteURL(s.u)}" alt="${esc(U[s.u].n)}"><b>${s.n}</b></div>` : '<div class="slot empty"></div>').join('')}</div>`;
  html += `<div class="choices">${!h ? `<button class="gold" data-hire ${R.g >= G.heroHireCost ? '' : 'disabled'}>Hire a hero · ${G.heroHireCost} gold</button>` : ''}${here && c.gar.some(Boolean) ? '<button data-take>Move garrison to hero</button>' : ''}${here && h.army.some(Boolean) ? '<button data-leave>Leave hero’s army in garrison</button>' : ''}<button class="primary" data-close>Leave town</button></div>`;
  modal(html);
  $('#tcv').getContext('2d').drawImage(cached(`town:${c.fac}:${Object.keys(c.built).sort().join(',')}`, () => drawTown(c.built, heraldry(c.fac).style, 720, 300, D.factions[c.fac].town || {}, D.img.town[c.fac] || {}, townBuilds(c).filter(b => b.fac))), 0, 0);
  const p = $('#panel'), q = s => p.querySelector(s);
  p.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { const i = +b.dataset.r, u = FAC[c.fac][i], n = Math.max(0, Math.min(+$('#rn' + i).value | 0, c.avail[i], Math.floor(R.g / U[u].c))); if (!n) return; if (!addArmy(tgt, u, n)) { toast('No free army slot'); return; } c.avail[i] -= n; R.g -= n * U[u].c; ui(); openTown(c); });
  p.querySelectorAll('[data-b]').forEach(b => b.onclick = () => { doBuild(c, BUILD.find(x => x.id === b.dataset.b)); ui(); openTown(c); });
  p.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { const m = b.dataset.m; if (m === 'sw') { R.w -= 5; R.g += mk.sell5For; } if (m === 'so') { R.o -= 5; R.g += mk.sell5For; } if (m === 'bw') { R.g -= mk.buy5For; R.w += 5; } if (m === 'bo') { R.g -= mk.buy5For; R.o += 5; } ui(); openTown(c); });
  if (q('[data-hire]')) q('[data-hire]').onclick = () => { if (heroAt(c.x, c.y)) return; R.g -= G.heroHireCost; const nh = mkHero(c.owner, c.x, c.y, true); nh.mp = 0; S.heroes[0] = nh; mergeGar(nh, c); learnGuild(nh, c); note(`${nh.name} takes up ${mode() === 'ai' ? 'your' : pname(c.owner) + '’s'} banner.`); reveal(c.owner); ui(); draw(); openTown(c); };
  if (q('[data-take]')) q('[data-take]').onclick = () => { mergeGar(h, c); ui(); openTown(c); };
  if (q('[data-leave]')) q('[data-leave]').onclick = () => { h.army = h.army.map(s => s && addArmy(c.gar, s.u, s.n) ? null : s); ui(); openTown(c); };
  q('[data-close]').onclick = () => { closeModal(); ui(); draw(); save(); sendState(true); };
  sendState();
}

// ---------- UI shell
function modal(html) { $('#panel').classList.remove('wide'); $('#panel').innerHTML = html; $('#modal').classList.remove('hidden'); }
function closeModal() { $('#modal').classList.add('hidden'); }
function ask(title, text, opts) {
  return new Promise(res => {
    modal(`<h2>${esc(title)}</h2>${text.startsWith('<') ? text : `<p>${esc(text)}</p>`}<div class="choices">${opts.map((o, i) => `<button class="${i ? '' : 'primary'}" data-i="${i}">${esc(o)}</button>`).join('')}</div>`);
    $('#panel').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { $('#modal').classList.add('hidden'); res(+b.dataset.i); });
    setTimeout(() => { const b = $('#panel [data-i]'); b && b.focus(); }, 30);
  });
}
let tt = null; function toast(t) { const e = $('#toast'); e.textContent = t; e.style.opacity = 1; clearTimeout(tt); tt = setTimeout(() => e.style.opacity = 0, 1800); }
function note(t) { S.log.unshift(`Day ${S.day}: ${t}`); S.log = S.log.slice(0, 40); $('#log').innerHTML = S.log.map(x => `<p>${esc(x)}</p>`).join(''); }
function msg(h, t) { if (h.owner === me() || seen(h.x, h.y)) note(t); }
const iconImg = o => o && o.icon ? `<img class="sicon" src="${esc(o.icon)}" alt="">` : '';
const RICON = {
  g: '<svg viewBox="0 0 20 20"><circle cx="7" cy="11" r="5" fill="#a07818"/><circle cx="7" cy="10" r="5" fill="#f2cc4a"/><circle cx="13" cy="9" r="5" fill="#a07818"/><circle cx="13" cy="8" r="5" fill="#f2cc4a"/></svg>',
  w: '<svg viewBox="0 0 20 20"><rect x="2" y="5" width="16" height="5" rx="2.5" fill="#8a5a2b"/><rect x="2" y="11" width="16" height="5" rx="2.5" fill="#7a4b22"/><circle cx="16" cy="7.5" r="2" fill="#d9b07a"/><circle cx="16" cy="13.5" r="2" fill="#d9b07a"/></svg>',
  o: '<svg viewBox="0 0 20 20"><path d="M2 16 6 5l7-1 5 12z" fill="#6b7075"/><path d="M6 5l7-1-2 7z" fill="#9aa1a7"/><circle cx="13" cy="12" r="1.8" fill="#c46a3a"/></svg>' };
function ui() {
  if (!S) return; const R = S.res[me()], inc = income(me());
  const RI = G.resourceIcons || {}, rk = { g: 'gold', w: 'wood', o: 'ore' };
  $('#res').innerHTML = ['g', 'w', 'o'].map(k => `<span title="${({ g: 'Gold', w: 'Wood', o: 'Ore' })[k]}">${RI[rk[k]] ? `<img class="ricon" src="${esc(RI[rk[k]])}" alt="">` : RICON[k]}${R[k].toLocaleString()} <small style="color:var(--mute);font-weight:400">+${inc[k]}</small></span>`).join('');
  $('#day').textContent = `Week ${Math.ceil(S.day / 7)} · Day ${(S.day - 1) % 7 + 1}`;
  turnBar(); const h = S.heroes[me()];
  if (!h) $('#heroCard').innerHTML = `<div class="hname"><h2>No hero</h2></div><p class="tags">Your hero has fallen. ${castles(me()).length ? 'Hire a new one in your town.' : ''}</p>`;
  else {
    const bar = (v, m, c) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v / m * 100))}%;background:${c}"></i></div>`;
    $('#heroCard').innerHTML = `<div class="hname"><img src="${portraitURL(h)}" alt="" class="${D.img.portraits[h.id] ? 'portrait' : 'crest'}"><div><h2>${esc(h.name)}</h2><small>Level ${h.lvl} ${esc((HEROES[h.id] && HEROES[h.id].class) || D.factions[h.fac].heroTitle || 'hero')}</small><button class="skillbtn ${h.sp > 0 ? 'gold' : ''}" id="btnSkills">Skills${h.sp > 0 ? ` · ${h.sp} to spend` : ''}</button></div></div>
    <div class="stats"><div><b>${hs(h, 'a')}</b>Attack</div><div><b>${hs(h, 'd')}</b>Defense</div><div><b>${hs(h, 'p')}</b>Power</div><div><b>${hs(h, 'k')}</b>Knowl.</div></div>
    <div class="lbl"><span>Movement</span><span>${h.mp} / ${maxMP(h)}</span></div>${bar(h.mp, maxMP(h), '#9ff07a')}
    <div class="lbl"><span>Spell points</span><span>${h.mana} / ${maxMana(h)}</span></div>${bar(h.mana, maxMana(h), '#7fb6ff')}
    <div class="lbl"><span>Experience</span><span>${h.xp} / ${xpNext(h.lvl)}</span></div>${bar(h.xp - xpNext(h.lvl - 1), xpNext(h.lvl) - xpNext(h.lvl - 1), '#e2bd57')}
    <div class="army">${h.army.map((s, i) => s ? `<button class="slot" data-a="${i}" title="${esc(s.n + ' ' + U[s.u].n)}"><img src="${spriteURL(s.u)}" alt="${esc(U[s.u].n)}"><b>${s.n}</b></button>` : '<div class="slot empty"></div>').join('')}</div>
    <div class="tags iconrow">Spells: ${h.spells.filter(s => SP[s]).map(s => `<span title="${esc(SP[s].n)}">${iconImg(D.raw.spells[s])}<b>${esc(SP[s].n)}</b></span>`).join('')}</div>${h.arts.length ? `<div class="tags iconrow">Artifacts: ${h.arts.filter(a => ART[a]).map(a => `<span title="${esc(ART[a].n)}">${iconImg(D.raw.artifacts[a])}<b>${esc(ART[a].n)}</b></span>`).join('')}</div>` : ''}`;
    $('#btnSkills').onclick = () => openSkills(h);
    $('#heroCard').querySelectorAll('[data-a]').forEach(b => b.onclick = async () => {
      const i = +b.dataset.a, s = h.army[i], u = U[s.u];
      const c = await ask(`${s.n} ${u.n}`, `Atk ${u.a} · Def ${u.d} · Damage ${u.mn}–${u.mx} · HP ${u.hp} · Speed ${u.sp}${u.sh ? ' · Ranged' : ''}`, ['Keep them', 'Dismiss this stack']);
      if (c === 1 && h.army.filter(Boolean).length > 1) { h.army[i] = null; ui(); } else if (c === 1) toast('Your hero needs at least one stack');
    });
  }
  $('#btnTown').disabled = !castles(me()).length; $('#btnEnd').disabled = !myTurn() || busy; $('#btnEnd').textContent = mode() === 'ai' ? 'End day' : 'End turn';
  $('#log').innerHTML = S.log.map(x => `<p>${esc(x)}</p>`).join('');
}
const SAVE = { ai: 'vale-save-v4', hotseat: 'vale-hotseat-v4' };
const saveKey = () => mode() === 'online' ? `vale-online-${NET.code}-${NET.role}` : SAVE[mode()];
function save() { if (!S || !S.v) return; try { localStorage.setItem(saveKey(), JSON.stringify(S)); if (mode() === 'online') localStorage.setItem('vale-online-last', JSON.stringify({ code: NET.code, role: NET.role })); } catch (e) { /* storage unavailable */ } }
function checkEnd() {
  if (!S || S.over) return; let loser = null;
  if (mode() === 'ai') { if (!castles(1).length) loser = 1; else if (!castles(0).length && !S.heroes[0]) loser = 0; }
  else for (const o of [0, 1]) if (!castles(o).length) loser = o;
  if (loser === null) return;
  S.over = { winner: 1 - loser, day: S.day }; save(); sendState(true); showEnd();
}
const lobbyURL = () => location.pathname + (new URLSearchParams(location.search).get('net') === 'local' ? '?net=local' : '');
function showEnd() {
  const w = S.over.winner, day = S.over.day;
  const [title, text] = mode() === 'ai' ? (w === 0 ? ['Victory!', `The enemy stronghold is yours on day ${day}. The Vale is free.`] : ['Defeat', `You have lost your castle and your hero on day ${day}.`])
    : mode() === 'hotseat' ? [`${pname(w)} wins!`, `${fname(w)} hold the Vale after ${day} days.`]
    : w === NET.me ? ['Victory!', `${pname(1 - w)} has fallen on day ${day}. The Vale is yours.`] : ['Defeat', `${pname(w)} has taken your last castle on day ${day}.`];
  ask(title, text, ['Back to the lobby']).then(() => { try { localStorage.removeItem(saveKey()); } catch (e) { /* ignore */ } location.href = lobbyURL(); });
}
const waitText = () => S && S.over ? 'The game is over' : mode() === 'online' ? `Waiting for ${pname(S.turn)} to finish their turn` : 'Not your turn';
function turnBar() {
  const el = $('#turn'); if (!el || !S) return;
  if (mode() === 'ai') { el.textContent = ''; el.className = 'turn'; return; }
  const mine = myTurn(); el.className = 'turn ' + (mine ? 'mine' : 'theirs');
  el.textContent = mode() === 'hotseat' ? `${pname(S.turn)}’s turn` : (mine ? 'Your turn' : `${pname(S.turn)} is moving…`) + (NET.open ? '' : ' · friend offline');
}
async function endDay() {
  if (busy || !S || S.over || !myTurn()) return; dest = null;
  if (mode() !== 'ai') return endTurn();
  busy = true; $('#btnEnd').disabled = true; toast('The enemy moves…');
  try { await aiTurn(); } catch (e) { console.error(e); }
  newDay(); busy = false; $('#btnEnd').disabled = false; reveal(); ui(); save(); checkEnd();
  const h = S.heroes[0]; if (h) centerOn(h); draw();
}
async function endTurn() {
  const next = 1 - S.turn; if (next === 0) newDay(); S.turn = next;
  reveal(next); save(); checkEnd(); if (S.over) return; ui(); draw();
  if (mode() === 'online') { sendState(true); toast(`${pname(next)}’s turn`); return; }
  $('#modal').classList.add('opaque');
  await ask(`${pname(next)}’s turn`, `Pass the device to the player of ${fname(next)}. Day ${S.day}, week ${Math.ceil(S.day / 7)}.`, ['Begin my turn']);
  $('#modal').classList.remove('opaque'); const h = S.heroes[next] || castles(next)[0]; if (h) centerOn(h); ui(); draw();
}
// ---------- online sync
let lastSend = 0, sendTimer = null;
function sendState(force) {
  if (mode() !== 'online' || !S) return;
  const go = () => { sendTimer = null; lastSend = performance.now(); S.rev = (S.rev || 0) + 1; save(); if (NET.open) NET.send({ t: 'state', S }); };
  if (force) { clearTimeout(sendTimer); go(); return; }
  if (!sendTimer) sendTimer = setTimeout(go, Math.max(0, 150 - (performance.now() - lastSend)));
}
function receiveState(ns) {
  if (B && !B.mirror) return;
  if (S && S.v && S.seed === ns.seed && (ns.rev || 0) < (S.rev || 0)) { sendState(true); return; }
  const wasMine = myTurn(), first = !S || !S.v || S.seed !== ns.seed;
  S = ns; W = S.W; H = S.H; if (first) { terrainTex = null; const h = S.heroes[me()] || castles(me())[0]; if (h) centerOn(h); }
  save(); ui(); draw();
  if (S.over) { showEnd(); return; }
  if (!wasMine && myTurn()) { toast('Your turn!'); const h = S.heroes[me()]; if (h) centerOn(h); draw(); }
}
let awaitingJoin = false;
NET.on('state', m => { receiveState(m.S); if (awaitingJoin && S && S.v) { awaitingJoin = false; closeModal(); } });
NET.on('hello', m => { if (!S) return; if ((m.rev || 0) > (S.rev || 0) && m.seed === S.seed) NET.send({ t: 'need' }); else sendState(true); closeModal(); toast('Your friend has joined'); ui(); });
NET.on('need', () => sendState(true));
NET.on('bstart', m => mirrorStart(m.snap));
NET.on('bsnap', m => { if (B && B.mirror) mirrorSnap(m.snap); });
NET.on('bturn', m => { if (!B || !B.mirror) return; B.myTurn = true; B.cur = B.u[m.i]; bUI(); });
NET.on('bact', m => { if (B && B.remoteResolve) B.remoteResolve(m.act); });
NET.on('bend', async m => { if (!B || !B.mirror) return; mirrorSnap(m.snap); B.myTurn = false; B.cur = null; bUI(); await ask(m.title, m.html, ['Continue']); $('#battle').classList.add('hidden'); B = null; });
NET.onStatus = (st, e) => {
  if (st === 'open') { toast('Connected to your friend'); if (NET.role === 'guest') NET.send({ t: 'hello', v: 3, rev: S && S.v ? S.rev || 0 : 0, seed: S && S.seed }); }
  if (st === 'closed') { toast('Your friend disconnected'); if (B && B.remoteResolve) B.remoteResolve(null); if (NET.role === 'guest') setTimeout(() => NET.rejoin(), 3000); }
  if (st === 'error') {
    const t = e && e.type;
    if (t === 'peer-unavailable' && NET.role === 'guest') { const ls = $('#lobbyStatus'); if (ls) ls.textContent = 'Your friend’s game isn’t open yet. Retrying…'; setTimeout(() => NET.rejoin(), 4000); }
    else if (t === 'unavailable-id' && NET.role === 'host') { try { NET.peer.destroy(); } catch (x) { /* ignore */ } setTimeout(() => NET.host(NET.code), 4000); }
    else if (t === 'network' || t === 'server-error' || t === 'socket-error') toast('Connection trouble — retrying');
  }
  if (st === 'ready') { const ls = $('#lobbyStatus'); if (ls) ls.textContent = 'Waiting for your friend to open the link…'; }
  if (S && S.v) ui();
};
$('#btnEnd').onclick = endDay;
$('#btnTown').onclick = () => { const c = castles(me())[0]; if (c) openTown(c); };
$('#btnNew').onclick = async () => { if (await ask('Leave this game?', 'Return to the lobby to start another game. This campaign stays saved in this browser.', ['Go to the lobby', 'Cancel']) === 0) location.href = lobbyURL(); };
const HELP = () => `<p>You lead <b>${esc(pname(0))}</b> (blue, bottom left). The enemy holds <b>${esc(pname(1))}</b> (red, top right). Capture it to win; lose your castle and your hero and the campaign is over.</p>
<h3>Adventure map</h3><p>Tap a tile to plan a route: green dots you can reach today, red ones later. Tap the same tile again to ride. Drag to pan; the minimap jumps the view. Roads are fast, forests and sand slow you.</p>
<p>Pick up gold, wood and ore; claim mines for daily income; open chests; drink from moonwells; learn spells at shrines and take artifacts. Wandering creatures guard the best prizes — hover them to judge the fight.</p>
<h3>Heroes and skills</h3><p>Heroes gain levels from battle. Each level raises a primary skill and gives a skill point to spend in the skill tree (the Skills button on the hero card): might, magic or lore.</p><h3>Town</h3><p>Build one structure a day. Dwellings let you recruit stronger troops and refill each week. A Town hall adds income, the Mage guild teaches spells.</p>
<h3>Battle</h3><p>Stacks act in order of speed. Click a highlighted hex to move, click an enemy to attack (the red hex shows where you strike from), or shoot with archers. Each stack strikes back once per round. Your hero can cast one spell per round. Auto lets the battle play itself.</p>
<h3>Playing together</h3><p>In a two-player game each side takes a full turn, then presses <b>End turn</b>. On one device a curtain hides the map between turns. Online, host a game from the lobby and send your friend the link; you can each watch the other ride, and when one attacks the other, both of you command your own troops in the battle.</p>
<p class="cost">Keys: E end day · T town · Space center on hero · arrows pan. In battle: W wait · D defend · A auto. Progress saves at the end of every day in this browser.</p>`;
$('#btnHelp').onclick = () => ask('How to play', HELP(), ['Back to the map']);
mini.addEventListener('click', e => { const b = mini.getBoundingClientRect(); cam.x = (e.clientX - b.left) / b.width * W * TS - mc.clientWidth / 2; cam.y = (e.clientY - b.top) / b.height * H * TS - mc.clientHeight / 2; clampCam(); draw(); });
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  if (B) { if (!B.cur || !manual(B.cur) || !$('#modal').classList.contains('hidden')) return; if (e.key === 'w') $('#bWait').click(); if (e.key === 'd') $('#bDef').click(); if (e.key === 'a') $('#bAuto').click(); return; }
  if (!S || !$('#modal').classList.contains('hidden')) return; const k = e.key;
  if (k === 'e' || k === 'E') endDay(); else if (k === 't' || k === 'T') $('#btnTown').click();
  else if (k === ' ') { const h = S.heroes[me()]; if (h) { centerOn(h); draw(); } e.preventDefault(); }
  else if (k.startsWith('Arrow')) { cam.x += k === 'ArrowLeft' ? -TS * 3 : k === 'ArrowRight' ? TS * 3 : 0; cam.y += k === 'ArrowUp' ? -TS * 3 : k === 'ArrowDown' ? TS * 3 : 0; clampCam(); draw(); e.preventDefault(); }
});

// ---------- boot
function validSave(s) { return s && s.v === 4 && s.t && !s.over && s.objs.every(o => o.k !== 'mon' || U[o.u]) && s.heroes.every(h => !h || h.army.every(a => !a || U[a.u])); }
async function boot() {
  try { D = await loadData(); { const st = document.createElement('style'); st.id = 'ui-patches'; st.textContent = uiCSS(D.ui); document.head.append(st); } }
  catch (e) { modal(`<h2>Could not load game data</h2><p>${esc(e.message)}</p><p class="cost">Serve the folder over HTTP (npm run dev) — browsers block data files opened straight from disk.</p>`); throw e; }
  G = D.game; U = D.U; LOOK = D.LOOK; FAC = D.FAC; DWN = D.DWN; BUILD = D.BUILD; SP = D.SP; ART = D.ART; COST = D.COST; HEROES = D.HEROES; TREES = D.TREES;
  if (Object.keys(D.img.anims).length) setInterval(() => { if (S && S.v && !B && document.visibilityState === 'visible') draw(); }, 110);
  TS = G.tileSize; MP = G.movementPerDay; BW = G.battle.columns; BH = G.battle.rows;
  document.title = G.title; $('#title').textContent = G.title;
  document.documentElement.style.setProperty('--parch-img', `url(${parchment(384, 384, 21).toDataURL()})`);
  try { MR = new Renderer(mc); } catch (e) { modal(`<h2>WebGL is unavailable</h2><p>${esc(e.message)}. Try another browser or turn on hardware acceleration.</p>`); throw e; }
  W = G.map.width; H = G.map.height;
  const join = new URLSearchParams(location.search).get('join');
  if (join) return joinGame(join.toLowerCase().replace(/[^a-z0-9]/g, ''));
  lobby();
}
const load = k => { try { const s = JSON.parse(localStorage.getItem(k) || 'null'); return validSave(s) ? s : null; } catch (e) { return null; } };
function start(s) { S = s; W = S.W; H = S.H; terrainTex = null; const h = S.heroes[me()] || castles(me())[0]; if (h) centerOn(h); ui(); drawNow(); }
function heroOptions(o) {
  let pick = null; try { pick = JSON.parse(localStorage.getItem('vale-pick') || 'null'); } catch (e) { /* ignore */ }
  const cur = pick && pick[o] ? pick[o] : G.players[o].hero;
  return Object.entries(D.factions).map(([f, fa]) => `<optgroup label="${esc(fa.name)}">${(fa.heroes || []).filter(id => HEROES[id]).map(id => `<option value="${esc(id)}" ${id === cur ? 'selected' : ''}>${esc(HEROES[id].name)} — ${esc(fa.castleName || '')}</option>`).join('')}</optgroup>`).join('');
}
function picked() {
  const ids = [0, 1].map(o => $('#pick' + o) ? $('#pick' + o).value : G.players[o].hero);
  try { localStorage.setItem('vale-pick', JSON.stringify(ids)); } catch (e) { /* ignore */ }
  return ids.map(id => { const f = HEROES[id].faction, pool = D.factions[f].heroes || []; return { faction: f, hero: id, spare: pool.find(q => q !== id) || id }; });
}
function lobby() {
  const ai = load(SAVE.ai), hs2 = load(SAVE.hotseat); let last = null; try { last = JSON.parse(localStorage.getItem('vale-online-last') || 'null'); } catch (e) { /* ignore */ }
  const on = last && last.role === 'host' && load(`vale-online-${last.code}-host`), can = NET.available();
  const when = s => `week ${Math.ceil(s.day / 7)}, day ${(s.day - 1) % 7 + 1}`;
  modal(`<h2>${esc(G.title)}</h2><p>Raise your banner, gather an army and take the enemy’s castle.</p>
  <div class="banners">${[0, 1].map(o => `<label>${o ? 'Red banner' : 'Blue banner (you, or player one)'}<select id="pick${o}">${heroOptions(o)}</select></label>`).join('')}</div>
  <div class="lobby">
   <section><h3>Against the computer</h3><p class="cost">You lead ${esc(fname(0))} against ${esc(fname(1))}.</p><div class="choices">${ai ? `<button class="primary" data-l="ai-c">Continue (${when(ai)})</button>` : ''}<button ${ai ? '' : 'class="primary"'} data-l="ai-n">New game</button></div></section>
   <section><h3>Two players, one device</h3><p class="cost">Take turns at the same screen. A curtain hides each side’s map between turns.</p><div class="choices">${hs2 ? `<button class="primary" data-l="hs-c">Continue (${when(hs2)})</button>` : ''}<button data-l="hs-n">New hot-seat game</button></div></section>
   <section><h3>Online with a friend</h3><p class="cost">${can ? 'Host a game and send your friend the link. You lead ' + esc(fname(0)) + ', they lead ' + esc(fname(1)) + '.' : 'Online play needs the PeerJS library, which could not load here.'}</p>
    <div class="choices">${on ? `<button class="primary" data-l="on-c" ${can ? '' : 'disabled'}>Resume game ${esc(last.code)} (${when(on)})</button>` : ''}<button data-l="on-n" ${can ? '' : 'disabled'}>Host a new online game</button></div>
    <form class="choices" id="joinForm"><input type="text" id="joinCode" placeholder="Friend’s code" maxlength="12" aria-label="Game code" autocomplete="off"><button ${can ? '' : 'disabled'}>Join</button></form></section>
  </div><div class="choices"><button data-l="help">How to play</button></div>`);
  const p = $('#panel');
  p.querySelectorAll('[data-l]').forEach(b => b.onclick = async () => {
    const k = b.dataset.l; closeModal();
    if (k === 'ai-c') start(ai); else if (k === 'ai-n') { newGame('ai', picked()); start(S); }
    else if (k === 'hs-c') start(hs2); else if (k === 'hs-n') { newGame('hotseat', picked()); start(S); await ask(`${pname(0)} begins`, `Player one leads ${fname(0)} (blue). Player two leads ${fname(1)} (red). Press End turn to pass the device.`, ['Begin']); }
    else if (k === 'on-c') hostGame(last.code, on); else if (k === 'on-n') hostGame(NET.newCode(), null, picked());
    else if (k === 'help') { await ask('How to play', HELP(), ['Back']); lobby(); }
  });
  $('#joinForm').onsubmit = e => { e.preventDefault(); const c = $('#joinCode').value.trim().toLowerCase().replace(/[^a-z0-9]/g, ''); if (c) location.search = '?join=' + c + (new URLSearchParams(location.search).get('net') === 'local' ? '&net=local' : ''); };
}
function inviteLink(code) { const u = new URL(location.href); u.search = '?join=' + code + (u.searchParams.get('net') === 'local' ? '&net=local' : ''); u.hash = ''; return u.toString(); }
function hostGame(code, saved, setup) {
  NET.host(code);
  if (saved) start(saved); else { newGame('online', setup); start(S); }
  const link = inviteLink(code);
  modal(`<h2>Invite your friend</h2><p>Send this link to your friend. When they open it, the game starts. You lead ${esc(fname(0))} and move first.</p>
   <div class="invite"><code id="inviteLink">${esc(link)}</code><button class="gold" id="copyLink">Copy link</button></div>
   <p class="cost">Game code: <b>${esc(code)}</b> · <span id="lobbyStatus">Opening the gates…</span></p>
   <div class="choices"><button class="primary" id="playNow">Look at the map while I wait</button></div>`);
  $('#copyLink').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Link copied'); } catch (e) { toast('Select the link and copy it'); } };
  $('#playNow').onclick = () => { closeModal(); ui(); draw(); };
  save();
}
function joinGame(code) {
  modal(`<h2>Joining game ${esc(code)}</h2><p id="lobbyStatus">Riding to your friend’s castle…</p><p class="cost">Keep this page open. If it takes long, make sure your friend’s game is open.</p>`);
  if (!NET.available()) { $('#lobbyStatus').textContent = 'Online play needs the PeerJS library, which could not load here.'; return; }
  NET.code = code; NET.role = 'guest'; NET.me = 1;
  const saved = load(`vale-online-${code}-guest`); if (saved) start(saved);
  awaitingJoin = true; NET.join(code);
}
window.__vale = { openSkills: h => openSkills(h), newGame: (m, s) => { newGame(m, s); start(S); }, get S() { return S; }, get NET() { return NET; }, endTurn: () => endDay(), get B() { return B; }, get busy() { return busy; }, get D() { return D; }, endDay, tap, fight, draw: drawNow };
boot();
