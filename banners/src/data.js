// Loads everything in /data and turns it into the compact tables the game uses.
export const FILES = ['game', 'units', 'factions', 'buildings', 'spells', 'artifacts', 'terrain'];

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
  const D = { raw: R, game: R.game, factions: R.factions, terrain: R.terrain };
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
  D.BUILD = R.buildings.map(b => ({ id: b.id, t: b.tier, n: b.name, desc: b.description || '', c: { g: b.cost.gold || 0, w: b.cost.wood || 0, o: b.cost.ore || 0 }, req: b.requires || null, income: b.income || 0, teaches: b.teaches || [], market: !!b.market, start: !!b.builtAtStart }));
  D.SP = {};
  for (const [id, s] of Object.entries(R.spells)) D.SP[id] = { n: s.name, c: s.manaCost, t: s.target === 'enemy' ? 'foe' : 'ally', eff: s.effect, base: s.base, pp: s.perPower };
  D.ART = {};
  const AK = { attack: 'a', defense: 'd', power: 'p', knowledge: 'k', movement: 'mp' };
  for (const [id, a] of Object.entries(R.artifacts)) { D.ART[id] = { n: a.name }; for (const [k, v] of Object.entries(a.bonus || {})) { if (!AK[k]) err(`artifacts.json: ${id} has unknown bonus "${k}"`); D.ART[id][AK[k]] = v; } }
  D.COST = R.terrain.map(t => t.cost ?? Infinity);
  D.TCOL = R.terrain.map(t => t.color);
  for (const p of R.game.players) { if (!R.factions[p.faction]) err(`game.json: unknown faction "${p.faction}"`); for (const [u] of p.army) if (!D.U[u]) err(`game.json: unknown unit "${u}" in a starting army`); }
  // images (optional PNG overrides)
  D.img = { units: {}, heroes: {}, tiles: [] };
  await Promise.all([
    ...Object.entries(R.units).map(async ([id, u]) => { D.img.units[id] = await loadImage(u.sprite); }),
    ...Object.entries(R.factions).map(async ([f, fa]) => { D.img.heroes[f] = await loadImage(fa.heroSprite); }),
    ...R.terrain.map(async (t, i) => { D.img.tiles[i] = await loadImage(t.tile); })
  ]);
  if (R.game.map.file && !raw) D.mapFile = await loadJSON(R.game.map.file);
  return D;
}
