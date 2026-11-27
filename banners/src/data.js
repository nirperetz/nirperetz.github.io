// Loads everything in /data and turns it into the compact tables the game uses.
export const FILES = ['game', 'units', 'factions', 'heroes', 'skills', 'buildings', 'spells', 'artifacts', 'terrain'];

export async function loadJSON(path) {
  const r = await fetch(path, { cache: 'no-store' });
  if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
  try { return await r.json(); } catch (e) { throw new Error(`${path} is not valid JSON: ${e.message}`); }
}
function loadImage(src) {
  return new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => { console.warn('Image not found:', src); res(null); }; i.src = src; });
}

// raw: optional object of already-parsed files (used by the editor's live preview)
export async function loadData(raw) {
  const R = raw || Object.fromEntries(await Promise.all(FILES.map(async f => [f, await loadJSON(`data/${f}.json`)])));
  if (!raw) { try { R.ui = await loadJSON('data/ui.json'); } catch (e) { R.ui = { enabled: false, patches: {} }; } }
  const D = { raw: R, game: R.game, factions: R.factions, terrain: R.terrain };
  D.ui = R.ui || { enabled: false, patches: {} };
  const err = m => { throw new Error(m); };
  D.U = {}; D.LOOK = {};
  for (const [id, u] of Object.entries(R.units)) {
    D.U[id] = { n: u.name, a: u.attack, d: u.defense, mn: u.minDamage, mx: u.maxDamage, hp: u.hp, sp: u.speed, sh: u.shots || 0, c: u.cost, g: u.growth, regen: !!u.regenerates };
    if (!(u.minDamage <= u.maxDamage)) err(`units.json: ${id} has minDamage above maxDamage`);
    D.LOOK[id] = u.look || {};
  }
  D.FAC = {}; D.DWN = {};
  for (const [f, fa] of Object.entries(R.factions)) {
    for (const u of fa.units) if (!D.U[u]) err(`factions.json: ${f} lists unknown unit "${u}"`);
    if (fa.units.length !== 6) err(`factions.json: ${f} needs exactly 6 units (one per dwelling tier)`);
    D.FAC[f] = fa.units; D.DWN[f] = fa.dwellings;
  }
  D.BUILD = R.buildings.map(b => ({ id: b.id, t: b.tier, n: b.name, desc: b.description || '', c: { g: b.cost.gold || 0, w: b.cost.wood || 0, o: b.cost.ore || 0 }, req: b.requires || null, income: b.income || 0, teaches: b.teaches || [], market: !!b.market, start: !!b.builtAtStart, fac: b.faction || null, growth: b.growth || null, visit: b.visitBonus || null, mana: !!b.restoreMana, reveal: b.reveal || 0, raise: b.raiseDead || 0, slot: b.slot || null, icon: b.icon || null }));
  for (const b of D.BUILD) if (b.fac && !R.factions[b.fac]) err(`buildings.json: ${b.id} belongs to unknown faction "${b.fac}"`);
  D.SP = {};
  for (const [id, s] of Object.entries(R.spells)) D.SP[id] = { n: s.name, c: s.manaCost, t: s.target === 'enemy' ? 'foe' : 'ally', eff: s.effect, base: s.base, pp: s.perPower };
  D.ART = {};
  const AK = { attack: 'a', defense: 'd', power: 'p', knowledge: 'k', movement: 'mp' };
  for (const [id, a] of Object.entries(R.artifacts)) { D.ART[id] = { n: a.name }; for (const [k, v] of Object.entries(a.bonus || {})) { if (!AK[k]) err(`artifacts.json: ${id} has unknown bonus "${k}"`); D.ART[id][AK[k]] = v; } }
  D.COST = R.terrain.map(t => t.cost ?? Infinity);
  D.TCOL = R.terrain.map(t => t.color);
  // heroes and skill trees
  D.HEROES = R.heroes || {};
  for (const [id, h] of Object.entries(D.HEROES)) {
    if (!R.factions[h.faction]) err(`heroes.json: ${id} has unknown faction "${h.faction}"`);
    for (const [u] of h.army || []) if (!D.U[u]) err(`heroes.json: ${id} starts with unknown unit "${u}"`);
  }
  for (const [f, fa] of Object.entries(R.factions)) for (const h of fa.heroes || []) if (!D.HEROES[h]) err(`factions.json: ${f} lists unknown hero "${h}"`);
  D.SKILLS = R.skills || { trees: {} }; D.TREES = {};
  for (const [id, t] of Object.entries(D.SKILLS.trees || {})) {
    D.TREES[id] = { name: t.name, nodes: Object.fromEntries(t.nodes.map(n => [n.id, n])) };
    for (const n of t.nodes) for (const q of n.requires || []) if (!D.TREES[id].nodes[q] && !t.nodes.some(m => m.id === q)) err(`skills.json: ${n.id} requires unknown skill "${q}"`);
  }
  for (const p of R.game.players) { if (!R.factions[p.faction]) err(`game.json: unknown faction "${p.faction}"`); if (p.hero && !D.HEROES[p.hero]) err(`game.json: unknown hero "${p.hero}"`); }
  // images (optional PNG overrides)
  D.img = { units: {}, heroes: {}, tiles: [], anims: {}, portraits: {}, town: {} };
  const animOf = async (key, a) => { if (a && a.sheet) { const [im, mk] = await Promise.all([loadImage(a.sheet), loadImage(a.mask)]); if (im) D.img.anims[key] = { ...a, img: im, maskImg: mk }; } };
  await Promise.all([
    ...Object.entries(R.units).map(async ([id, u]) => { D.img.units[id] = await loadImage(u.sprite); await animOf(id, u.animation); }),
    ...Object.entries(D.HEROES).map(async ([id, h]) => { await animOf('hero:' + id, h.animation); D.img.portraits[id] = await loadImage(h.portrait); }),
    ...Object.entries(R.factions).map(async ([f, fa]) => { const t = fa.town || {}; D.img.town[f] = { bg: await loadImage(t.background), buildings: {} }; for (const [b, src] of Object.entries(t.images || {})) D.img.town[f].buildings[b] = await loadImage(src); }),
    ...Object.entries(R.factions).map(async ([f, fa]) => { D.img.heroes[f] = await loadImage(fa.heroSprite); }),
    ...R.terrain.map(async (t, i) => { D.img.tiles[i] = await loadImage(t.tile); })
  ]);
  if (R.game.map.file && !raw) D.mapFile = await loadJSON(R.game.map.file);
  return D;
}
