// Procedural medieval art: ink-outlined figures, heraldry, an old-map style terrain, town panoramas.
// Everything is drawn once with Canvas 2D, then uploaded to WebGL as a texture.
// Any unit, hero or tile can be replaced by a PNG listed in the data files.
export const INK = '#24160c';
export const PARCH = '#e6d4ab';
export function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shade(hex, amt) { const s = String(hex); if (!s.startsWith('#')) return s; const n = parseInt(s.slice(1), 16); const f = v => Math.max(0, Math.min(255, v + amt)); return 'rgb(' + f(n >> 16) + ',' + f(n >> 8 & 255) + ',' + f(n & 255) + ')'; }
export function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
export function circ(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
export function line(g, x0, y0, x1, y1, c, w) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
export const inked = (g, w = .9) => { g.strokeStyle = INK; g.lineWidth = w; g.lineJoin = 'round'; g.lineCap = 'round'; g.stroke(); };
export const fillInk = (g, col, w) => { g.fillStyle = col; g.fill(); inked(g, w); };
// A limb or pole: ink line underneath, colour on top.
export const stick = (g, x0, y0, x1, y1, col, w) => { line(g, x0, y0, x1, y1, INK, w + 1.6); line(g, x0, y0, x1, y1, col, w); };
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; };

// Surround everything drawn on a canvas with a hand-inked outline.
export function inkOutline(src, px = 3, col = INK) {
  const s = canvas(src.width, src.height), sg = s.getContext('2d');
  sg.drawImage(src, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = col; sg.fillRect(0, 0, s.width, s.height);
  const c = canvas(src.width, src.height), g = c.getContext('2d');
  for (let a = 0; a < 12; a++) { const t = a / 12 * Math.PI * 2; g.drawImage(s, Math.cos(t) * px, Math.sin(t) * px); }
  g.drawImage(src, 0, 0); return c;
}

// ---------- heraldry
function heaterPath(g, x, y, w, h) { g.beginPath(); g.moveTo(x - w / 2, y - h / 2); g.lineTo(x + w / 2, y - h / 2); g.lineTo(x + w / 2, y - h * .05); g.quadraticCurveTo(x + w / 2, y + h * .32, x, y + h / 2); g.quadraticCurveTo(x - w / 2, y + h * .32, x - w / 2, y - h * .05); g.closePath(); }
export function drawCharge(g, type, col, x, y, s) {
  g.save(); g.fillStyle = col; g.strokeStyle = col;
  if (type === 'cross') { g.fillRect(x - s * .12, y - s * .5, s * .24, s); g.fillRect(x - s * .42, y - s * .2, s * .84, s * .24); }
  else if (type === 'saltire') { g.translate(x, y); for (const r of [.785, -.785]) { g.save(); g.rotate(r); g.fillRect(-s * .1, -s * .55, s * .2, s * 1.1); g.restore(); } }
  else if (type === 'chevron') { g.beginPath(); g.moveTo(x - s * .5, y + s * .25); g.lineTo(x, y - s * .25); g.lineTo(x + s * .5, y + s * .25); g.lineTo(x + s * .5, y + s * .45); g.lineTo(x, y); g.lineTo(x - s * .5, y + s * .45); g.fill(); }
  else if (type === 'fleur') {
    g.beginPath(); g.ellipse(x, y - s * .18, s * .1, s * .3, 0, 0, 7); g.fill();
    for (const d of [-1, 1]) { g.beginPath(); g.moveTo(x, y + s * .05); g.quadraticCurveTo(x + d * s * .45, y - s * .05, x + d * s * .3, y - s * .35); g.quadraticCurveTo(x + d * s * .22, y - s * .05, x + d * s * .05, y + s * .12); g.fill(); }
    g.fillRect(x - s * .25, y + s * .05, s * .5, s * .1); g.beginPath(); g.moveTo(x - s * .08, y + s * .15); g.lineTo(x, y + s * .42); g.lineTo(x + s * .08, y + s * .15); g.fill();
  }
  else if (type === 'skull') { circ(g, x, y - s * .08, s * .3); g.fillRect(x - s * .17, y + s * .1, s * .34, s * .2); g.fillStyle = 'rgba(20,10,5,.85)'; circ(g, x - s * .11, y - s * .08, s * .08); circ(g, x + s * .11, y - s * .08, s * .08); g.fillRect(x - s * .1, y + s * .18, s * .04, s * .1); g.fillRect(x + s * .06, y + s * .18, s * .04, s * .1); }
  else if (type === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * .2 : s * .45, a = -Math.PI / 2 + i * Math.PI / 5; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r); } g.closePath(); g.fill(); }
  else if (type === 'tower') { g.fillRect(x - s * .25, y - s * .2, s * .5, s * .6); for (const dx of [-.25, -.05, .15]) g.fillRect(x + dx * s, y - s * .35, s * .1, s * .15); g.fillStyle = 'rgba(20,10,5,.8)'; g.fillRect(x - s * .07, y + s * .15, s * .14, s * .25); }
  else if (type === 'axes') { g.translate(x, y); for (const r of [.6, -.6]) { g.save(); g.rotate(r); g.fillRect(-s * .04, -s * .45, s * .08, s * .9); g.beginPath(); g.moveTo(0, -s * .45); g.quadraticCurveTo(s * .32, -s * .4, s * .3, -s * .12); g.lineTo(0, -s * .2); g.fill(); g.restore(); } }
  g.restore();
}
// H: { field, charge, tincture }
export function drawShield(g, H, x, y, w, h, lw = 1) {
  g.save(); heaterPath(g, x, y, w, h); g.fillStyle = H.field || '#777'; g.fill(); g.clip();
  if (H.charge) drawCharge(g, H.charge, H.tincture || '#e2bd57', x, y - h * .04, Math.min(w, h) * .78);
  const gr = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); gr.addColorStop(0, 'rgba(255,255,255,.28)'); gr.addColorStop(.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(x - w / 2, y - h / 2, w, h);
  g.restore(); heaterPath(g, x, y, w, h); inked(g, lw);
}
export function shieldCanvas(H, w = 48, h = 56) { const c = canvas(w * 2, h * 2), g = c.getContext('2d'); g.scale(2, 2); drawShield(g, H, w / 2, h / 2, w - 6, h - 6, 1.6); return c; }

// ---------- figures
function drawMount(g, L) {
  const wolf = L.mount === 'wolf', c = L.mountColor || (wolf ? '#7d7f86' : '#8a5a32'), dk = shade(c, -45);
  for (const lx of [-9, -5, 6, 10]) { const back = lx === -5 || lx === 10; stick(g, lx, -8, lx + (lx > 0 ? 1.5 : -1.5), -1, back ? dk : c, 2.6); g.fillStyle = INK; g.fillRect(lx + (lx > 0 ? 1.5 : -1.5) - 1.6, -1.6, 3.2, 1.8); }
  // tail
  g.beginPath(); g.moveTo(-12, -13); g.quadraticCurveTo(-19, -12, -18, -3); g.quadraticCurveTo(-15, -9, -11, -10); fillInk(g, wolf ? c : shade(c, -60), .8);
  // body + neck + head
  g.beginPath(); g.ellipse(0, -11.5, 13, 6, 0, 0, 7); fillInk(g, c);
  g.beginPath(); g.moveTo(7, -15); g.lineTo(12, -24); g.lineTo(18, -23); g.lineTo(21, -18); g.lineTo(15, -17); g.lineTo(11, -9); g.closePath(); fillInk(g, c);
  if (wolf) {
    g.beginPath(); g.moveTo(12, -23); g.lineTo(13, -29); g.lineTo(16, -23.5); fillInk(g, c, .7);
    g.beginPath(); for (let i = 0; i < 6; i++) { g.lineTo(-11 + i * 3.6, -16.5 - (i % 2) * 2.4); } g.lineTo(9, -15); g.lineTo(-11, -14); g.closePath(); fillInk(g, shade(c, -25), .6);
    g.fillStyle = '#f5e7a0'; circ(g, 16.2, -21.3, .9); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(19, -18); g.lineTo(19.6, -16.6); g.lineTo(20.2, -18); g.fill();
  } else {
    g.beginPath(); g.moveTo(8, -16); g.lineTo(12, -24.5); g.lineTo(13, -21); g.lineTo(10, -14); g.closePath(); fillInk(g, shade(c, -70), .6);
    line(g, 15, -23, 20, -18.5, '#3a2414', .8); g.fillStyle = INK; circ(g, 15.6, -21.3, .8);
  }
  if (L.caparison) {
    const cp = L.caparison; g.beginPath(); g.moveTo(-13, -14); g.quadraticCurveTo(0, -19, 10, -15); g.lineTo(12, -6);
    for (let i = 0; i <= 6; i++) { const x = 12 - i * 4.2; g.quadraticCurveTo(x - 1, -3, x - 2.1, -5.5); }
    g.closePath(); fillInk(g, cp);
    g.beginPath(); g.moveTo(-13.5, -8); for (let i = 0; i <= 6; i++) { const x = -13 + i * 4.2; g.lineTo(x, -6.5); } line(g, -13, -7, 12, -7, L.trim || '#d9b24a', 1);
    if (L.charge) drawCharge(g, L.charge, L.chargeColor || '#e2bd57', -1, -11, 7);
  } else { g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.ellipse(-1, -15, 9, 1.6, 0, 0, 7); g.fill(); }
}
function helmet(g, L) {
  const type = L.helmType || (L.helm ? 'nasal' : null); if (!type) return false; const c = L.helm || '#c9d0d8';
  if (type === 'great') {
    g.beginPath(); g.moveTo(-6, -24.5); g.lineTo(-6.3, -34); g.quadraticCurveTo(0, -39.5, 6.3, -34); g.lineTo(6.3, -24.5); g.closePath(); fillInk(g, c);
    g.fillStyle = INK; g.fillRect(.5, -31.5, 6, 1.4); for (let i = 0; i < 3; i++) circ(g, 4 + i * .9 - 1, -27.5 + i * .4, .35);
    g.fillStyle = L.trim || shade(c, 30); g.fillRect(-.4, -36, .9, 11);
    if (L.crest) { g.beginPath(); g.moveTo(-3, -37.5); g.quadraticCurveTo(0, -44, 3, -37.5); fillInk(g, L.crest, .7); }
    return true;
  }
  if (type === 'kettle') { g.beginPath(); g.arc(0, -31, 6, Math.PI, 0); fillInk(g, c); g.beginPath(); g.ellipse(0, -31, 9.5, 1.9, 0, 0, 7); fillInk(g, shade(c, -15), .8); return false; }
  g.beginPath(); g.arc(0, -31, 6.1, Math.PI, 0); g.lineTo(6.1, -31); fillInk(g, c); g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(-3, -36, 1.6, 3);
  g.beginPath(); g.rect(3.4, -31.5, 1.6, 5); fillInk(g, c, .6); return false;
}
function person(g, L) {
  const fat = L.bulky ? 4 : 0, bd = L.body || '#777', sk = L.skin || '#e5b58c', hose = L.hose || shade(bd, -45), sleeve = L.mail ? '#8d949b' : shade(bd, -18);
  if (L.cape) { g.beginPath(); g.moveTo(-3, -25); g.quadraticCurveTo(-11, -14, -13, -1); g.lineTo(2, -4); g.closePath(); fillInk(g, L.cape); }
  if (L.quiver) { g.save(); g.translate(-5, -24); g.rotate(-.35); rr(g, -2.5, -2, 5, 13, 1.5); fillInk(g, '#6b4423', .7); for (const fx of [-1.5, 0, 1.5]) line(g, fx, -2, fx, -5, '#e8e0cc', 1); g.restore(); }
  stick(g, -2, -22, -6 - fat, -14, sleeve, 3.2);
  if (!L.mount) {
    for (const lx of [-2.3 - fat / 2, 2.3 + fat / 2]) { stick(g, lx, -12, lx, -3, hose, 3.2); rr(g, lx - 2.2, -3.4, 5.2, 3.4, 1.4); fillInk(g, L.boots || '#3a2414', .7); }
  } else { stick(g, 1, -13, 2.5, -5, hose, 3.2); rr(g, .5, -5.5, 5, 3.2, 1.3); fillInk(g, L.boots || '#3a2414', .7); }
  rr(g, -6 - fat, -25, 12 + fat * 2, 15, 4); fillInk(g, L.mail ? '#8d949b' : bd);
  if (L.mail) { g.save(); rr(g, -6 - fat, -25, 12 + fat * 2, 15, 4); g.clip(); g.strokeStyle = 'rgba(40,40,50,.55)'; g.lineWidth = .5; for (let y = -24; y < -9; y += 1.6) for (let x = -7 - fat; x < 7 + fat; x += 1.8) { g.beginPath(); g.arc(x + (y * 1.3 % 1.8), y, .6, 0, Math.PI); g.stroke(); } g.restore(); }
  if (L.tabard) { g.beginPath(); g.moveTo(-4.5 - fat * .6, -24.5); g.lineTo(4.5 + fat * .6, -24.5); g.lineTo(4 + fat * .6, -7); g.lineTo(-4 - fat * .6, -7); g.closePath(); fillInk(g, L.tabard, .8); if (L.charge) drawCharge(g, L.charge, L.chargeColor || '#e2bd57', 0, -17, 7); }
  else { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(-5 - fat, -24, 3, 12); }
  if (L.cross && !L.tabard) drawCharge(g, 'cross', '#b8262b', 0, -18, 9);
  g.fillStyle = '#4a2c16'; g.fillRect(-6 - fat, -13.8, 12 + fat * 2, 2.2); g.fillStyle = '#d9b24a'; g.fillRect(-.8, -14, 1.8, 2.6);
  if (L.fur) { g.beginPath(); g.moveTo(-7 - fat, -21); for (let i = 0; i <= 8; i++) { const x = -7 - fat + i * (14 + fat * 2) / 8; g.lineTo(x, i % 2 ? -18.5 : -21.5); } g.lineTo(6 + fat, -25.5); g.quadraticCurveTo(0, -27.5, -6 - fat, -25.5); g.closePath(); fillInk(g, L.fur, .7); }
  // head
  g.beginPath(); g.arc(0, -30, 5.6 + fat * .25, 0, 7); fillInk(g, sk);
  g.fillStyle = 'rgba(0,0,0,.13)'; g.beginPath(); g.arc(0, -30, 5.6 + fat * .25, Math.PI * .6, Math.PI * 1.4); g.fill();
  if (L.ears) { for (const [a, b, c2] of [[[-3, -31], [-10, -35], [-4, -28]], [[3, -32], [8, -37], [5, -29]]]) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c2); fillInk(g, sk, .7); } }
  if (L.beard) { g.beginPath(); g.moveTo(-2, -27.5); g.quadraticCurveTo(2, -21.5, 6, -27); g.quadraticCurveTo(3, -26, -2, -27.5); fillInk(g, L.beard, .6); }
  const covered = helmet(g, L);
  if (!covered) { if (L.oneEye) { g.beginPath(); g.arc(2.2, -31, 2.5, 0, 7); fillInk(g, '#fff', .6); g.fillStyle = '#000'; circ(g, 3, -31, 1.1); } else { g.fillStyle = INK; circ(g, 3, -30.6, .95); g.fillRect(2.2, -33, 2.2, .6); } line(g, 5.2, -30, 6, -28.4, shade(sk, -50), .7); }
  if (L.hood) { g.beginPath(); g.arc(0, -30.5, 6.9, Math.PI * .82, Math.PI * 2.12); g.lineTo(-6.5, -25); fillInk(g, shade(L.hood === true ? bd : L.hood, -18)); }
  if (L.cap) { g.beginPath(); g.ellipse(0, -34.5, 8, 2.2, 0, 0, 7); fillInk(g, L.cap, .7); g.beginPath(); g.ellipse(0, -36, 4.5, 2.6, 0, Math.PI, 0); fillInk(g, L.cap, .7); }
  if (L.plume) { g.beginPath(); g.moveTo(0, -37); g.quadraticCurveTo(-8, -45, -12, -36); g.quadraticCurveTo(-5, -39, 0, -35); fillInk(g, L.plume, .7); }
  // weapon
  const w = L.weapon;
  if (w === 'fork') { stick(g, 7, -4, 9.5, -40, '#7a5230', 1.8); line(g, 6, -40, 13, -41, '#9aa0a6', 1.4); for (const fx of [6, 9.5, 13]) line(g, fx, -40.5, fx + .3, -46, '#9aa0a6', 1.3); }
  if (w === 'pike') { stick(g, 4, -4, 13, -50, '#7a5230', 1.8); g.beginPath(); g.moveTo(12, -49); g.lineTo(14.5, -57); g.lineTo(15.2, -48.5); fillInk(g, '#d5dbe0', .6); }
  if (w === 'spear') { stick(g, 5, -8, 11, -38, '#7a5230', 1.6); g.beginPath(); g.moveTo(10, -37); g.lineTo(12, -44); g.lineTo(12.6, -36.5); fillInk(g, '#c7ccd1', .6); }
  if (w === 'sword') { g.beginPath(); g.moveTo(7.5, -18); g.lineTo(16.5, -35); g.lineTo(18, -34.2); g.lineTo(9, -17); g.closePath(); fillInk(g, '#e4e8ec', .6); stick(g, 5.5, -20.5, 11, -15.5, '#c9a23a', 1.4); }
  if (w === 'lance') { stick(g, -8, -13, 32, -24, '#c9a46a', 2.4); g.beginPath(); g.moveTo(31, -26.2); g.lineTo(38, -25.4); g.lineTo(31.5, -21.8); fillInk(g, '#e4e8ec', .6); if (L.tabard || L.caparison) { g.beginPath(); g.moveTo(27, -23); g.lineTo(21, -30); g.lineTo(23, -24.6); g.lineTo(19, -26); g.lineTo(21, -21.5); g.closePath(); fillInk(g, L.tabard || L.caparison, .6); } }
  if (w === 'club') { stick(g, 7, -16, 13, -36, '#6b4626', 3.6); g.beginPath(); g.arc(13.5, -37, 4.2, 0, 7); fillInk(g, '#6b4626'); g.fillStyle = '#d9cfb8'; for (const [a, b] of [[10, -39], [16, -38], [13, -41.5]]) { g.beginPath(); g.moveTo(a, b); g.lineTo(a + 1, b - 2.5); g.lineTo(a + 2, b); g.fill(); } }
  if (w === 'bow') { g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.arc(5, -19, 11, -1.15, 1.15); g.stroke(); g.strokeStyle = '#7a5230'; g.lineWidth = 2; g.stroke(); line(g, 9.5, -29, 9.5, -9, '#eee', .7); }
  if (w === 'sling') { line(g, 7, -17, 13, -28, '#a07a50', 1.2); g.beginPath(); g.arc(13, -28, 2, 0, 7); fillInk(g, '#9a9a9a', .5); }
  if (w === 'rock') { g.beginPath(); g.arc(10, -24, 5.5, 0, 7); fillInk(g, '#8a8f8a'); g.fillStyle = 'rgba(255,255,255,.25)'; circ(g, 8.5, -26, 1.8); }
  if (w === 'banner') { stick(g, 7, -2, 7, -52, '#6b4a2a', 1.8); g.beginPath(); g.moveTo(7, -52); g.lineTo(23, -49); g.lineTo(19, -45); g.lineTo(23, -41); g.lineTo(7, -42); g.closePath(); fillInk(g, L.flag || '#888', .7); if (L.charge) drawCharge(g, L.charge, L.chargeColor || '#e2bd57', 13, -47, 6); g.beginPath(); g.arc(7, -53, 1.6, 0, 7); fillInk(g, '#e2bd57', .5); }
  stick(g, 2, -22, 7, -17, sleeve, 3.2); g.beginPath(); g.arc(7.2, -17, 1.7, 0, 7); fillInk(g, sk, .6);
  if (L.shield) drawShield(g, { field: L.shield, charge: L.shieldCharge || L.charge, tincture: L.chargeColor || '#e2bd57' }, 1.5, -17, 10, 12.5, .9);
}
// Draw a creature or hero. x,y = feet; s = nominal size; face 1 = right, -1 = left.
export function drawSprite(g, L, x, y, s, face, shadow = true) {
  g.save(); g.translate(x, y); const k = s / 40 * (L.scale || 1); g.scale(face * k, k);
  if (shadow) { g.fillStyle = 'rgba(30,20,10,.32)'; g.beginPath(); g.ellipse(0, 0, L.mount ? 18 : 10, 3.6, 0, 0, 7); g.fill(); }
  if (L.mount) { drawMount(g, L); g.translate(-1, -12); }
  person(g, L); g.restore();
}
// Sprite sheet cell: 192x192 canvas, feet at (96,172), drawn facing right. "nominal size" 62 == full cell.
export const SPR = { size: 192, footX: 96, footY: 172, nominal: 62 };
export function bakeSprite(look, img, pixelArt, scale = 1, footY) {
  const c = canvas(SPR.size, SPR.size), g = c.getContext('2d');
  if (img && footY) { g.imageSmoothingEnabled = !pixelArt; g.drawImage(img, SPR.footX - img.width * scale / 2, SPR.footY - footY * scale, img.width * scale, img.height * scale); return c; }
  if (img) { g.imageSmoothingEnabled = !pixelArt; const k = Math.min(SPR.size / img.width, SPR.footY / img.height) * scale; g.drawImage(img, SPR.footX - img.width * k / 2, SPR.footY - img.height * k, img.width * k, img.height * k); return c; }
  const f = canvas(SPR.size, SPR.size); drawSprite(f.getContext('2d'), look, SPR.footX, SPR.footY, SPR.nominal * 2, 1, false);
  const k = 2 / 40 * (look.scale || 1) * SPR.nominal; g.fillStyle = 'rgba(30,20,10,.32)'; g.beginPath(); g.ellipse(SPR.footX, SPR.footY, (look.mount ? 18 : 10) * k, 3.6 * k, 0, 0, 7); g.fill();
  g.drawImage(inkOutline(f, 2.6), 0, 0); return c;
}

// One frame of a sheet as its own canvas; with a mask sheet and a colour, the banner is tinted.
export function sheetFrame(spec, clip, i, tint) {
  const c = spec.clips[clip] || spec.clips.idle || Object.values(spec.clips)[0], f = canvas(spec.frameWidth, spec.frameHeight), g = f.getContext('2d');
  const sx = ((c.col || 0) + i) * spec.frameWidth, sy = (c.row || 0) * spec.frameHeight;
  g.drawImage(spec.img, sx, sy, spec.frameWidth, spec.frameHeight, 0, 0, spec.frameWidth, spec.frameHeight);
  if (spec.maskImg && tint) {
    const m = canvas(spec.frameWidth, spec.frameHeight), mg = m.getContext('2d'); mg.drawImage(spec.maskImg, sx, sy, spec.frameWidth, spec.frameHeight, 0, 0, spec.frameWidth, spec.frameHeight);
    mg.globalCompositeOperation = 'multiply'; mg.fillStyle = tint; mg.fillRect(0, 0, m.width, m.height); mg.globalCompositeOperation = 'destination-in'; mg.drawImage(spec.maskImg, sx, sy, spec.frameWidth, spec.frameHeight, 0, 0, spec.frameWidth, spec.frameHeight);
    g.drawImage(m, 0, 0);
  }
  return f;
}
// Frame animation. A sheet holds one clip per row; every frame has the same size, feet at the bottom centre
// (or at footY when given: then the frame is placed 1:1 times spec.scale, which is how forged sheets are stored).
// spec: { img, frameWidth, frameHeight, scale, pixelArt, clips: { idle: { row, frames, fps, col }, walk, attack, hurt } }
// Returns { clipName: { fps, frames: [192px sprite cells] } }.
export function bakeAnim(spec, look) {
  const out = {};
  for (const [name, c] of Object.entries(spec.clips || {})) {
    const frames = [];
    for (let i = 0; i < (c.frames || 1); i++) frames.push(bakeSprite(look, sheetFrame(spec, name, i, look && look.flag), spec.pixelArt !== false, spec.scale || 1, spec.footY));
    out[name] = { fps: c.fps || 8, loop: c.loop !== false, frames };
  }
  return out;
}
// Pick the frame of a clip at time t (seconds). Falls back to idle, then to the first clip.
export function animFrame(anim, clip, t) {
  const c = anim[clip] || anim.idle || Object.values(anim)[0]; if (!c) return null;
  const i = Math.floor(t * c.fps); return c.frames[c.loop ? i % c.frames.length : Math.min(i, c.frames.length - 1)];
}

// ---------- map objects (tile space: tile top-left (0,0), tile size 40)
export function flag(g, x, y, col, charge) { stick(g, x, y, x, y - 20, '#3a2a1a', 1.3); g.beginPath(); g.moveTo(x, y - 20); g.quadraticCurveTo(x + 7, y - 21, x + 13, y - 17); g.quadraticCurveTo(x + 7, y - 15, x, y - 12); fillInk(g, col, .7); if (charge) drawCharge(g, charge, '#f1e3b8', x + 5, y - 16.5, 5); }
export function resIcon(g, res, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  if (res === 'gold') { g.beginPath(); g.moveTo(-9, 5); g.quadraticCurveTo(0, -10, 9, 5); g.closePath(); fillInk(g, '#e8b83a', .8); for (const [ox, oy] of [[-4, 0], [3, -1], [0, -5], [5, 3], [-5, 4]]) { g.beginPath(); g.arc(ox, oy, 2.6, 0, 7); fillInk(g, '#f7d460', .5); } }
  if (res === 'wood') for (const [oy, ox] of [[3, 0], [-2, -2], [-1, 3]]) { rr(g, -9 + ox, oy - 2.6, 17, 5.2, 2.6); fillInk(g, '#7a4b22', .8); g.beginPath(); g.arc(8 + ox, oy, 2.4, 0, 7); fillInk(g, '#d9b07a', .6); }
  if (res === 'ore') { g.beginPath(); g.moveTo(-10, 5); g.lineTo(-6, -5); g.lineTo(2, -7); g.lineTo(8, -2); g.lineTo(10, 5); g.closePath(); fillInk(g, '#6b7075', .8); g.beginPath(); g.moveTo(-6, -5); g.lineTo(2, -7); g.lineTo(0, 1); g.closePath(); g.fillStyle = '#a2a9af'; g.fill(); g.fillStyle = '#c46a3a'; circ(g, 4, 1, 1.8); circ(g, -3, 2, 1.2); }
  g.restore();
}
function bricks(g, x, y, w, h, col) { g.strokeStyle = 'rgba(40,25,10,.28)'; g.lineWidth = .5; for (let r = 0, yy = y + 3; yy < y + h; yy += 3.4, r++) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); for (let xx = x + (r % 2) * 2.5; xx < x + w; xx += 5) { g.beginPath(); g.moveTo(xx, yy - 3.4); g.lineTo(xx, yy); g.stroke(); } } }
function crenels(g, x, y, w, col, n) { const step = w / (n * 2 - 1); for (let i = 0; i < n; i++) { g.beginPath(); g.rect(x + i * step * 2, y - 3, step, 3); fillInk(g, col, .6); } }
function towerShape(g, x, by, w, h, stone, roof, opt = {}) {
  g.beginPath(); g.rect(x - w / 2, by - h, w, h); fillInk(g, stone); bricks(g, x - w / 2, by - h, w, h);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + w / 4, by - h, w / 4, h);
  if (roof) { g.beginPath(); g.moveTo(x - w / 2 - 2, by - h); g.lineTo(x, by - h - w * 1.25); g.lineTo(x + w / 2 + 2, by - h); g.closePath(); fillInk(g, roof); g.fillStyle = 'rgba(0,0,0,.2)'; g.beginPath(); g.moveTo(x, by - h - w * 1.25); g.lineTo(x + w / 2 + 2, by - h); g.lineTo(x + 2, by - h); g.fill(); }
  else crenels(g, x - w / 2, by - h, w, stone, Math.max(2, Math.round(w / 5)));
  if (opt.window !== false) { g.beginPath(); g.moveTo(x - 1.2, by - h * .55); g.lineTo(x - 1.2, by - h * .65); g.arc(x, by - h * .65, 1.2, Math.PI, 0); g.lineTo(x + 1.2, by - h * .55); g.closePath(); g.fillStyle = '#1b120a'; g.fill(); }
}
export function objShadow(g, o) { g.fillStyle = 'rgba(30,20,10,.3)'; g.beginPath(); const r = o.k === 'castle' ? 34 : o.k === 'mine' ? 20 : 13; g.ellipse(20, o.k === 'castle' ? 38 : 37, r, r * .22, 0, 0, 7); g.fill(); }
export function drawObj(g, o, ownerColor, stone, heraldry) {
  const cx = 20, by = 36;
  if (o.k === 'castle') {
    const col = ownerColor, st = stone || '#b9b3a6', clan = heraldry && heraldry.style === 'rough';
    if (clan) {
      for (let i = 0; i < 13; i++) { const x = cx - 30 + i * 5; g.beginPath(); g.moveTo(x, by); g.lineTo(x, by - 16 - (i % 3) * 2); g.lineTo(x + 2.4, by - 20 - (i % 3) * 2); g.lineTo(x + 4.8, by - 16 - (i % 3) * 2); g.lineTo(x + 4.8, by); g.closePath(); fillInk(g, i % 2 ? '#7a5230' : '#8a6038', .6); }
      towerShape(g, cx, by - 4, 22, 40, st, null); g.beginPath(); g.moveTo(cx - 13, by - 44); g.lineTo(cx, by - 58); g.lineTo(cx + 13, by - 44); g.closePath(); fillInk(g, '#5a3a22');
      g.fillStyle = '#e8e0cc'; for (const sx of [-24, 22]) { stick(g, cx + sx, by - 18, cx + sx, by - 30, '#5a3a22', 1); g.beginPath(); g.arc(cx + sx, by - 31, 2.4, 0, 7); fillInk(g, '#e8e0cc', .5); }
      rr(g, cx - 5, by - 14, 10, 14, 4); fillInk(g, '#1b120a', .6); flag(g, cx + 1, by - 56, col, heraldry && heraldry.charge); return;
    }
    g.beginPath(); g.rect(cx - 28, by - 22, 56, 22); fillInk(g, st); bricks(g, cx - 28, by - 22, 56, 22); crenels(g, cx - 28, by - 22, 56, st, 8);
    for (const tx of [-24, 24]) towerShape(g, cx + tx, by, 13, 38, st, col);
    towerShape(g, cx, by - 6, 20, 46, st, null); crenels(g, cx - 10, by - 52, 20, st, 3);
    g.beginPath(); g.moveTo(cx - 6, by); g.lineTo(cx - 6, by - 9); g.arc(cx, by - 9, 6, Math.PI, 0); g.lineTo(cx + 6, by); g.closePath(); fillInk(g, '#1b120a', .8);
    g.strokeStyle = '#6a6a6a'; g.lineWidth = .7; for (let x = cx - 4; x <= cx + 4; x += 2) { g.beginPath(); g.moveTo(x, by - 13); g.lineTo(x, by - 3); g.stroke(); } for (let y = by - 12; y < by - 2; y += 2.5) { g.beginPath(); g.moveTo(cx - 5, y); g.lineTo(cx + 5, y); g.stroke(); }
    if (heraldry) drawShield(g, heraldry, cx, by - 33, 8, 10, .6);
    flag(g, cx, by - 55, col, heraldry && heraldry.charge); return;
  }
  if (o.k === 'mine') {
    g.beginPath(); g.moveTo(cx - 20, by); g.quadraticCurveTo(cx - 12, by - 30, cx + 2, by - 28); g.quadraticCurveTo(cx + 16, by - 26, cx + 20, by); g.closePath(); fillInk(g, '#7a6a58');
    g.strokeStyle = 'rgba(40,25,10,.4)'; g.lineWidth = .7; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(cx + 6 + i * 2.4, by - 22 + i * 3); g.lineTo(cx + 12 + i * 2, by - 18 + i * 3); g.stroke(); }
    g.beginPath(); g.moveTo(cx - 8, by); g.lineTo(cx - 8, by - 10); g.quadraticCurveTo(cx, by - 18, cx + 8, by - 10); g.lineTo(cx + 8, by); g.closePath(); fillInk(g, '#1b1411');
    stick(g, cx - 9, by, cx - 9, by - 13, '#7a5230', 2); stick(g, cx + 9, by, cx + 9, by - 13, '#7a5230', 2); stick(g, cx - 11, by - 13.5, cx + 11, by - 13.5, '#7a5230', 2);
    resIcon(g, o.res, cx + 13, by - 3, .85); if (ownerColor) flag(g, cx - 2, by - 26, ownerColor); return;
  }
  if (o.k === 'pile') { resIcon(g, o.res, cx, by - 6, 1.3); return; }
  if (o.k === 'chest') { rr(g, cx - 12, by - 14, 24, 14, 1.5); fillInk(g, '#7a4b22'); g.beginPath(); g.moveTo(cx - 12, by - 13); g.lineTo(cx - 12, by - 17); g.quadraticCurveTo(cx, by - 25, cx + 12, by - 17); g.lineTo(cx + 12, by - 13); g.closePath(); fillInk(g, '#9a6330'); for (const x of [cx - 8, cx + 6]) { g.fillStyle = '#d9b24a'; g.fillRect(x, by - 22, 2, 22); } g.beginPath(); g.rect(cx - 2.5, by - 14, 5, 6); fillInk(g, '#d9b24a', .6); return; }
  if (o.k === 'art') { const gr = g.createRadialGradient(cx, by - 18, 0, cx, by - 18, 16); gr.addColorStop(0, 'rgba(255,225,130,.6)'); gr.addColorStop(1, 'rgba(255,225,130,0)'); g.fillStyle = gr; g.fillRect(cx - 16, by - 34, 32, 32); g.beginPath(); g.rect(cx - 7, by - 8, 14, 8); fillInk(g, '#a39a8a'); g.beginPath(); g.rect(cx - 9, by - 10, 18, 3); fillInk(g, '#b9b0a0', .7); g.beginPath(); g.moveTo(cx, by - 28); g.lineTo(cx + 6, by - 19); g.lineTo(cx, by - 11); g.lineTo(cx - 6, by - 19); g.closePath(); fillInk(g, '#e8c04a'); g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(cx, by - 28); g.lineTo(cx - 6, by - 19); g.lineTo(cx, by - 19); g.fill(); return; }
  if (o.k === 'well') { g.beginPath(); g.ellipse(cx, by - 4, 12, 5, 0, 0, 7); fillInk(g, '#9a9384'); bricks(g, cx - 12, by - 9, 24, 7); g.beginPath(); g.ellipse(cx, by - 8, 9, 3, 0, 0, 7); fillInk(g, '#3f8fc4', .7); stick(g, cx - 11, by - 4, cx - 11, by - 24, '#6b4a2a', 1.8); stick(g, cx + 11, by - 4, cx + 11, by - 24, '#6b4a2a', 1.8); g.beginPath(); g.moveTo(cx - 15, by - 22); g.lineTo(cx, by - 32); g.lineTo(cx + 15, by - 22); g.closePath(); fillInk(g, '#8a3a2a'); return; }
  if (o.k === 'shrine') { const gr = g.createRadialGradient(cx, by - 18, 0, cx, by - 18, 18); gr.addColorStop(0, 'rgba(170,130,240,.5)'); gr.addColorStop(1, 'rgba(170,130,240,0)'); g.fillStyle = gr; g.fillRect(cx - 18, by - 36, 36, 36); g.beginPath(); g.rect(cx - 10, by - 20, 20, 20); fillInk(g, '#d6cfc0'); bricks(g, cx - 10, by - 20, 20, 20); g.beginPath(); g.moveTo(cx - 13, by - 20); g.lineTo(cx, by - 31); g.lineTo(cx + 13, by - 20); g.closePath(); fillInk(g, '#5b4a8a'); g.beginPath(); g.moveTo(cx - 3, by); g.lineTo(cx - 3, by - 7); g.arc(cx, by - 7, 3, Math.PI, 0); g.lineTo(cx + 3, by); g.closePath(); fillInk(g, '#2a1d3a', .6); drawCharge(g, 'star', '#e8c04a', cx, by - 25, 6); }
}
// Object sheet cell: 256x256 canvas at 2x, tile origin at (88,128) in canvas pixels = (44,64) in world pixels.
export const OBJ = { size: 256, ox: 44, oy: 64, world: 128 };
export function bakeObj(o, ownerColor, stone, heraldry) {
  const f = canvas(OBJ.size, OBJ.size), fg = f.getContext('2d'); fg.scale(2, 2); fg.translate(OBJ.ox, OBJ.oy); drawObj(fg, o, ownerColor, stone, heraldry);
  const c = canvas(OBJ.size, OBJ.size), g = c.getContext('2d'); g.save(); g.scale(2, 2); g.translate(OBJ.ox, OBJ.oy); objShadow(g, o); g.restore();
  g.drawImage(inkOutline(f, 2.4), 0, 0); return c;
}

// ---------- old-map terrain
export function parchment(w, h, seed = 3, base = PARCH) {
  const c = canvas(w, h), g = c.getContext('2d'), r = mulberry32(seed);
  g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 900; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 90, gr = g.createRadialGradient(x, y, 0, x, y, rad); const dark = r() < .55; gr.addColorStop(0, dark ? 'rgba(120,85,40,.07)' : 'rgba(255,250,230,.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  const id = g.getImageData(0, 0, w, h), d = id.data; for (let i = 0; i < d.length; i += 4) { const n = (r() - .5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n * .8; } g.putImageData(id, 0, 0);
  return c;
}
function hatch(g, x0, y0, x1, y1, n, col, w) { g.strokeStyle = col; g.lineWidth = w; for (let i = 0; i < n; i++) { const t = (i + .5) / n; g.beginPath(); g.moveTo(x0 + (x1 - x0) * t, y0); g.lineTo(x0 + (x1 - x0) * t - 4, y1); g.stroke(); } }
function oak(g, x, y, s, r) { stick(g, x, y, x, y - 7 * s, '#5a3a20', 2.2 * s); const cols = ['#3e7a35', '#4f8c3c', '#356b2e']; const blobs = [[0, -14, 7], [-5, -11, 5.5], [5, -11, 5.5], [0, -18, 5]]; g.beginPath(); for (const [bx, by, br] of blobs) { g.moveTo(x + bx * s + br * s, y + by * s); g.arc(x + bx * s, y + by * s, br * s, 0, 7); } g.fillStyle = cols[r() * 3 | 0]; g.fill(); inked(g, .9); g.fillStyle = 'rgba(255,255,220,.22)'; circ(g, x - 2 * s, y - 17 * s, 3 * s); g.fillStyle = 'rgba(0,0,0,.16)'; circ(g, x + 3 * s, y - 10 * s, 4 * s); }
function pine(g, x, y, s) { stick(g, x, y, x, y - 5 * s, '#5a3a20', 2 * s); for (let i = 0; i < 3; i++) { const ty = y - 4 * s - i * 6 * s, w = (9 - i * 2) * s; g.beginPath(); g.moveTo(x - w, ty); g.lineTo(x, ty - 10 * s); g.lineTo(x + w, ty); g.closePath(); g.fillStyle = i % 2 ? '#2f6234' : '#285a2e'; g.fill(); inked(g, .8); } }
function peak(g, x, base, w, h, col, r) {
  g.beginPath(); g.moveTo(x - w / 2, base); g.lineTo(x - w * .08, base - h); g.lineTo(x + w * .06, base - h + 3); g.lineTo(x + w / 2, base); g.closePath(); g.fillStyle = shade(col, 18); g.fill();
  g.save(); g.clip(); g.beginPath(); g.moveTo(x - w * .08, base - h); g.lineTo(x + w * .06, base - h + 3); g.lineTo(x + w / 2, base); g.lineTo(x + w * .02, base); g.closePath(); g.fillStyle = shade(col, -18); g.fill();
  hatch(g, x, base - h, x + w / 2 + 6, base, 7, 'rgba(36,22,12,.45)', .7);
  g.beginPath(); g.moveTo(x - w * .08, base - h); g.lineTo(x - w * .2, base - h * .62); g.lineTo(x - w * .05, base - h * .72); g.lineTo(x + w * .08, base - h * .6); g.lineTo(x + w * .06, base - h + 3); g.closePath(); g.fillStyle = '#f4f1e6'; g.fill(); g.restore();
  g.beginPath(); g.moveTo(x - w / 2, base); g.lineTo(x - w * .08, base - h); g.lineTo(x + w * .06, base - h + 3); g.lineTo(x + w / 2, base); inked(g, 1.1);
}
// Bake the whole adventure-map terrain into one canvas (uploaded as a single WebGL texture).
export function bakeTerrain(t, W, H, TS, terrain, tileImgs, seed) {
  const c = canvas(W * TS, H * TS), g = c.getContext('2d'), r = mulberry32(seed + 7), k = TS / 40;
  const role = i => terrain[i].id, grass = terrain.findIndex(x => x.id === 'grass'), at = (x, y) => t[y * W + x];
  const isR = (x, y, id) => x >= 0 && y >= 0 && x < W && y < H && role(at(x, y)) === id;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = at(x, y), id = role(v), px = x * TS, py = y * TS;
    if (tileImgs[v]) { g.drawImage(tileImgs[v], px, py, TS, TS); continue; }
    g.fillStyle = id === 'mountain' || id === 'road' || id === 'forest' ? terrain[grass].color : terrain[v].color; g.fillRect(px, py, TS, TS);
  }
  // painterly mottling
  for (let i = 0; i < W * H / 3; i++) { const x = r() * W * TS, y = r() * H * TS, rad = (10 + r() * 34) * k, gr = g.createRadialGradient(x, y, 0, x, y, rad); const dark = r() < .5; gr.addColorStop(0, dark ? 'rgba(30,50,10,.10)' : 'rgba(255,245,200,.09)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  // water: deeper centre, wave glyphs, inked coast
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isR(x, y, 'water') && !tileImgs[at(x, y)]) {
    const px = x * TS, py = y * TS, deep = [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => isR(x + dx, y + dy, 'water') || x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H);
    if (deep) { g.fillStyle = 'rgba(10,30,60,.16)'; g.fillRect(px, py, TS, TS); }
    g.strokeStyle = 'rgba(235,245,250,.55)'; g.lineWidth = 1.1 * k; for (let i = 0; i < 2; i++) { const wx = px + (6 + r() * 20) * k, wy = py + (10 + i * 16 + r() * 6) * k; g.beginPath(); g.arc(wx, wy, 3.5 * k, Math.PI * 1.05, Math.PI * 1.95); g.arc(wx + 7 * k, wy, 3.5 * k, Math.PI * 1.05, Math.PI * 1.95); g.stroke(); }
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isR(x, y, 'water')) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H || isR(nx, ny, 'water')) continue;
    const px = x * TS, py = y * TS, ex = dx > 0 ? px + TS : px, ey = dy > 0 ? py + TS : py;
    g.fillStyle = 'rgba(240,248,250,.35)'; g.fillRect(dx ? (dx > 0 ? ex - 6 * k : ex) : px, dy ? (dy > 0 ? ey - 6 * k : ey) : py, dx ? 6 * k : TS, dy ? 6 * k : TS);
    g.strokeStyle = INK; g.lineWidth = 1.3 * k; g.beginPath(); if (dx) { g.moveTo(ex, py); g.lineTo(ex, py + TS); } else { g.moveTo(px, ey); g.lineTo(px + TS, ey); } g.stroke();
  }
  // sand / dirt stipple
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const id = role(at(x, y)); if ((id === 'sand' || id === 'dirt') && !tileImgs[at(x, y)]) { g.fillStyle = id === 'sand' ? 'rgba(120,90,40,.35)' : 'rgba(60,40,20,.35)'; for (let i = 0; i < 9; i++) g.fillRect(x * TS + r() * TS, y * TS + r() * TS, 1.2 * k, 1.2 * k); } }
  // grass strokes
  g.strokeStyle = 'rgba(36,60,20,.45)'; g.lineWidth = .8 * k;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (role(at(x, y)) === 'grass' && !tileImgs[at(x, y)]) for (let i = 0; i < 3; i++) { const gx = x * TS + r() * TS, gy = y * TS + r() * TS; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - 1.5 * k, gy - 4 * k); g.moveTo(gx + 2 * k, gy); g.lineTo(gx + 2.5 * k, gy - 4.5 * k); g.stroke(); }
  // roads: inked edges, earth fill, cobbles
  const roadT = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (isR(x, y, 'road') && !tileImgs[at(x, y)]) roadT.push([x, y]);
  const roadPass = (col, w) => { g.strokeStyle = col; g.lineWidth = w * k; g.lineCap = 'round'; for (const [x, y] of roadT) { const cx = x * TS + TS / 2, cy = y * TS + TS / 2; let any = false; for (const [dx, dy] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) if (isR(x + dx, y + dy, 'road')) { if (dx && dy && (isR(x + dx, y, 'road') || isR(x, y + dy, 'road'))) continue; any = true; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dx * TS, cy + dy * TS); g.stroke(); } if (!any) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + .1, cy); g.stroke(); } } };
  roadPass(INK, 17); roadPass(terrain[terrain.findIndex(x => x.id === 'road')]?.color || '#b9a27a', 14.5);
  g.fillStyle = 'rgba(90,65,35,.45)'; for (const [x, y] of roadT) for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(x * TS + (12 + r() * 16) * k, y * TS + (12 + r() * 16) * k, 1.6 * k, 1.1 * k, 0, 0, 7); g.fill(); }
  // forests and mountains, painted in row order so overlaps read correctly
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const v = at(x, y), id = role(v); if (tileImgs[v]) continue; const px = x * TS, py = y * TS;
      if (id === 'forest') for (const [ox, oy] of [[10, 16], [28, 13], [19, 27], [33, 33], [6, 35]]) { if (r() < .2) continue; row.push({ y: py + oy * k, f: () => (r() < .45 ? pine(g, px + (ox + r() * 4) * k, py + (oy + r() * 3) * k, (.8 + r() * .3) * k) : oak(g, px + (ox + r() * 4) * k, py + (oy + r() * 3) * k, (.75 + r() * .3) * k, r)) }); }
      if (id === 'mountain') { const h = (28 + r() * 16) * k; row.push({ y: py + TS, f: () => { peak(g, px + 20 * k, py + TS + 2 * k, 46 * k, h, terrain[v].color, r); if (r() < .5) peak(g, px + (8 + r() * 6) * k, py + TS + 3 * k, 24 * k, h * .55, terrain[v].color, r); } }); }
    }
    row.sort((a, b) => a.y - b.y).forEach(it => it.f());
  }
  // paper grain over everything
  g.globalCompositeOperation = 'multiply'; g.globalAlpha = .35; g.drawImage(parchment(512, 512, seed + 11, '#f3e6c4'), 0, 0, W * TS, H * TS); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  return c;
}
// Unexplored land: blank chart parchment with a compass rose and faint rhumb lines.
export function bakeUnknown(W, H, TS, seed) {
  const c = parchment(W * TS, H * TS, seed + 5), g = c.getContext('2d'), cx = W * TS * .62, cy = H * TS * .38;
  g.strokeStyle = 'rgba(90,60,30,.16)'; g.lineWidth = 1; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 3000, cy + Math.sin(a) * 3000); g.stroke(); }
  g.save(); g.translate(cx, cy); g.globalAlpha = .55;
  for (let i = 0; i < 8; i++) { const big = i % 2 === 0, L = big ? 90 : 52; g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.moveTo(0, -L); g.lineTo(9, 0); g.lineTo(0, 0); g.closePath(); g.fillStyle = big ? '#7a2a1e' : '#3a2a1a'; g.fill(); g.beginPath(); g.moveTo(0, -L); g.lineTo(-9, 0); g.lineTo(0, 0); g.closePath(); g.fillStyle = '#efe2c0'; g.fill(); inked(g, 1); g.restore(); }
  g.beginPath(); g.arc(0, 0, 30, 0, 7); g.lineWidth = 1.5; g.strokeStyle = INK; g.stroke(); g.font = '600 26px "IM Fell English SC", serif'; g.fillStyle = INK; g.textAlign = 'center'; g.fillText('N', 0, -98);
  g.restore(); return c;
}

// ---------- battlefield
export function bakeBattleField(w, h, seed = 9) {
  const c = canvas(w, h), g = c.getContext('2d'), r = mulberry32(seed);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6f9a4a'); gr.addColorStop(1, '#4b7a35'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 160; i++) { const x = r() * w, y = r() * h, rad = 20 + r() * 80, gg = g.createRadialGradient(x, y, 0, x, y, rad); const k = r(); gg.addColorStop(0, k < .4 ? 'rgba(30,50,10,.14)' : k < .8 ? 'rgba(255,245,200,.08)' : 'rgba(120,90,50,.18)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gg; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  g.strokeStyle = 'rgba(36,60,20,.4)'; g.lineWidth = 1; for (let i = 0; i < w * h / 900; i++) { const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2, y - 6); g.moveTo(x + 3, y); g.lineTo(x + 4, y - 6); g.stroke(); }
  for (let i = 0; i < w * h / 5000; i++) { g.fillStyle = ['#f2e9c8', '#e8c84a', '#c95a5a', '#b9a6e0'][r() * 4 | 0]; circ(g, r() * w, r() * h, 1.6); }
  // distant tree line and hills along the top edge
  const top = Math.max(26, h * .05);
  g.fillStyle = '#5c7a52'; g.beginPath(); g.moveTo(0, top + 6); for (let x = 0; x <= w; x += 40) g.quadraticCurveTo(x + 20, top - 16 - r() * 14, x + 40, top + 6); g.lineTo(w, 0); g.lineTo(0, 0); g.closePath(); g.fill();
  const sky = g.createLinearGradient(0, 0, 0, top); sky.addColorStop(0, '#c8d9e4'); sky.addColorStop(1, 'rgba(200,217,228,0)'); g.fillStyle = sky; g.fillRect(0, 0, w, top * .7);
  for (let x = 0; x < w; x += 14 + r() * 10) oak(g, x, top + 10 + r() * 6, .9 + r() * .4, r);
  // vignette
  const v = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .75); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,18,8,.45)'); g.fillStyle = v; g.fillRect(0, 0, w, h);
  return c;
}
export function bakeObstacle(kind) {
  const f = canvas(128, 128), g = f.getContext('2d'); g.scale(2, 2);
  if (kind === 'rock') { g.beginPath(); g.moveTo(8, 50); g.lineTo(16, 28); g.lineTo(30, 18); g.lineTo(46, 22); g.lineTo(57, 50); g.closePath(); fillInk(g, '#8a8378', 1.2); g.beginPath(); g.moveTo(16, 28); g.lineTo(30, 18); g.lineTo(46, 22); g.lineTo(33, 34); g.closePath(); g.fillStyle = '#aaa395'; g.fill(); hatch(g, 36, 28, 56, 50, 6, 'rgba(36,22,12,.4)', .8); g.beginPath(); g.moveTo(33, 34); g.lineTo(30, 50); inked(g, .8); }
  else if (kind === 'stump') { g.beginPath(); g.moveTo(20, 50); g.lineTo(22, 32); g.lineTo(42, 32); g.lineTo(44, 50); g.closePath(); fillInk(g, '#6b4626', 1.2); g.beginPath(); g.ellipse(32, 32, 10, 4, 0, 0, 7); fillInk(g, '#c9a46a', 1); g.beginPath(); g.ellipse(32, 32, 5, 2, 0, 0, 7); inked(g, .6); }
  else { oak(g, 32, 54, 2.1, mulberry32(4)); }
  const c = canvas(128, 128), cg = c.getContext('2d'); cg.fillStyle = 'rgba(30,20,10,.3)'; cg.beginPath(); cg.ellipse(64, 104, 46, 12, 0, 0, 7); cg.fill(); cg.drawImage(inkOutline(f, 2), 0, 0); return c;
}

// ---------- town panorama
// Positions are in a 720x300 scene. Buildings are drawn only once built.
const VALE = {
  keep: (g, x, gy) => { towerShape(g, x - 46, gy, 22, 80, '#b9b3a6', '#2f5fa8'); towerShape(g, x + 46, gy, 22, 80, '#b9b3a6', '#2f5fa8'); towerShape(g, x, gy, 56, 100, '#c4bdb0', null); towerShape(g, x, gy - 100, 22, 30, '#c4bdb0', '#2f5fa8'); },
  d0: (g, x, gy) => house(g, x, gy, 48, 26, '#e6d6b0', '#b8913f', { timber: true, thatch: true }),
  d1: (g, x, gy) => { house(g, x - 16, gy, 32, 20, '#d9c7a0', '#7a4b22', { timber: true }); stick(g, x + 22, gy, x + 18, gy - 26, '#6b4a2a', 2); stick(g, x + 22, gy, x + 28, gy - 26, '#6b4a2a', 2); for (const [r, c] of [[12, '#f1e9d2'], [9, '#b8262b'], [6, '#f1e9d2'], [3, '#b8262b']]) { g.beginPath(); g.arc(x + 23, gy - 26, r, 0, 7); fillInk(g, c, .8); } },
  d2: (g, x, gy) => { house(g, x, gy, 76, 32, '#aea796', '#2f5fa8', { stone: true }); for (const bx of [-26, 26]) flag(g, x + bx, gy - 34, '#2f5fa8', 'fleur'); },
  d3: (g, x, gy) => { house(g, x, gy, 54, 28, '#aea796', '#4a3a30', { stone: true }); g.beginPath(); g.rect(x + 12, gy - 50, 8, 18); fillInk(g, '#8a8378'); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + 16 + i * 5, gy - 56 - i * 8, 4 + i * 2, 0, 7); fillInk(g, 'rgba(220,220,220,.8)', .6); } g.beginPath(); g.rect(x - 30, gy - 8, 12, 5); fillInk(g, '#3a3a3a'); },
  d4: (g, x, gy) => { house(g, x, gy, 66, 32, '#8a5a32', '#6a3a22', { barn: true }); },
  d5: (g, x, gy) => { house(g, x + 10, gy, 66, 40, '#c9c2b2', '#5a6a7a', { stone: true, door: false }); towerShape(g, x - 30, gy, 22, 70, '#c9c2b2', '#5a6a7a'); g.beginPath(); g.arc(x + 10, gy - 22, 8, 0, 7); fillInk(g, '#3a5aa8'); drawCharge(g, 'star', '#e8c04a', x + 10, gy - 22, 10); g.beginPath(); g.moveTo(x + 4, gy); g.lineTo(x + 4, gy - 9); g.arc(x + 10, gy - 9, 6, Math.PI, 0); g.lineTo(x + 16, gy); g.closePath(); fillInk(g, '#3a2414'); drawCharge(g, 'cross', '#e8c04a', x - 30, gy - 102, 8); },
  hall: (g, x, gy) => { house(g, x, gy, 96, 38, '#c9c2b2', '#7a2a1e', { stone: true }); towerShape(g, x + 30, gy - 38, 18, 32, '#c9c2b2', '#7a2a1e'); g.beginPath(); g.arc(x + 30, gy - 58, 5, 0, 7); fillInk(g, '#f1e9d2', .7); line(g, x + 30, gy - 58, x + 30, gy - 61, INK, .8); line(g, x + 30, gy - 58, x + 32, gy - 58, INK, .8); },
  guild: (g, x, gy) => towerShape(g, x, gy, 20, 64, '#b9b3a6', '#5b3a8a'),
  guild2: (g, x, gy) => { towerShape(g, x + 26, gy, 22, 96, '#b9b3a6', '#5b3a8a'); const gr = g.createRadialGradient(x + 26, gy - 128, 0, x + 26, gy - 128, 14); gr.addColorStop(0, 'rgba(200,170,255,.9)'); gr.addColorStop(1, 'rgba(200,170,255,0)'); g.fillStyle = gr; g.fillRect(x + 10, gy - 144, 32, 32); },
  market: (g, x, gy) => stalls(g, x, gy, ['#b8262b', '#2f5fa8', '#d9a53a']),
  wall: (g, gy, w) => { g.beginPath(); g.rect(0, gy - 34, w, 34); fillInk(g, '#a9a294'); bricks(g, 0, gy - 34, w, 34); crenels(g, 0, gy - 34, w, '#a9a294', 40); }
};
const CLAN = {
  keep: (g, x, gy) => { towerShape(g, x, gy, 64, 76, '#7d6a58', null); g.beginPath(); g.moveTo(x - 38, gy - 76); g.lineTo(x, gy - 112); g.lineTo(x + 38, gy - 76); g.closePath(); fillInk(g, '#5a3a22'); for (const sx of [-40, 40]) { stick(g, x + sx, gy, x + sx, gy - 90, '#5a3a22', 2.4); g.beginPath(); g.arc(x + sx, gy - 94, 5, 0, 7); fillInk(g, '#e8e0cc'); } flag(g, x, gy - 110, '#d23b2f', 'skull'); },
  d0: (g, x, gy) => { g.beginPath(); g.ellipse(x, gy, 24, 22, 0, Math.PI, 0); fillInk(g, '#7a5a3a'); hatch(g, x - 20, gy - 18, x + 22, gy, 9, 'rgba(36,22,12,.35)', .8); g.beginPath(); g.ellipse(x, gy, 6, 10, 0, Math.PI, 0); fillInk(g, '#1b120a'); },
  d1: (g, x, gy) => palisade(g, x, gy, 64, 18, '#8a6038'),
  d2: (g, x, gy) => { g.beginPath(); g.moveTo(x - 40, gy); g.quadraticCurveTo(x - 30, gy - 46, x, gy - 44); g.quadraticCurveTo(x + 34, gy - 40, x + 40, gy); g.closePath(); fillInk(g, '#6e655c'); hatch(g, x + 6, gy - 40, x + 40, gy, 8, 'rgba(36,22,12,.4)', .8); g.beginPath(); g.ellipse(x - 4, gy, 12, 18, 0, Math.PI, 0); fillInk(g, '#1b120a'); g.fillStyle = '#f5e7a0'; circ(g, x - 8, gy - 8, 1.6); circ(g, x - 1, gy - 8, 1.6); },
  d3: (g, x, gy) => { palisade(g, x, gy, 76, 36, '#7a5230'); g.beginPath(); g.rect(x - 9, gy - 22, 18, 22); fillInk(g, '#3a2414'); },
  d4: (g, x, gy) => { g.beginPath(); g.rect(x - 50, gy - 6, 100, 6); fillInk(g, '#2c6a96'); g.beginPath(); g.moveTo(x - 50, gy - 6); g.lineTo(x - 50, gy - 30); g.lineTo(x + 50, gy - 30); g.lineTo(x + 50, gy - 6); g.lineTo(x + 26, gy - 6); g.arc(x, gy - 6, 26, 0, Math.PI, true); g.closePath(); fillInk(g, '#8a8378'); bricks(g, x - 50, gy - 30, 100, 10); },
  d5: (g, x, gy) => { g.beginPath(); g.moveTo(x - 48, gy); g.quadraticCurveTo(x - 46, gy - 70, x, gy - 72); g.quadraticCurveTo(x + 50, gy - 66, x + 48, gy); g.closePath(); fillInk(g, '#7b7268'); hatch(g, x + 8, gy - 66, x + 48, gy, 10, 'rgba(36,22,12,.4)', .8); g.beginPath(); g.arc(x - 4, gy - 22, 20, 0, 7); fillInk(g, '#1b120a'); g.beginPath(); g.arc(x - 4, gy - 26, 5, 0, 7); fillInk(g, '#f5e7a0'); g.fillStyle = '#000'; circ(g, x - 3, gy - 26, 2.2); },
  hall: (g, x, gy) => { house(g, x, gy, 96, 30, '#7a5230', '#5a3a22', { timber: true }); for (const s of [-1, 1]) { stick(g, x + s * 48, gy - 30, x + s * 40, gy - 72, '#5a3a22', 2.4); } },
  guild: (g, x, gy) => { stick(g, x, gy, x, gy - 64, '#7a5230', 6); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x, gy - 22 - i * 16, 6, 0, 7); fillInk(g, ['#b8262b', '#e2bd57', '#2f7a5a'][i]); } g.beginPath(); g.arc(x, gy - 70, 6, 0, 7); fillInk(g, '#e8e0cc'); },
  guild2: (g, x, gy) => { towerShape(g, x + 26, gy, 20, 90, '#6e655c', '#3a2a4a'); g.beginPath(); g.arc(x + 26, gy - 120, 6, 0, 7); fillInk(g, '#9fe07a'); },
  market: (g, x, gy) => { for (const [dx, c] of [[-34, '#9a7048'], [0, '#7a5a3a'], [34, '#a88458']]) { g.beginPath(); g.moveTo(x + dx - 16, gy); g.lineTo(x + dx, gy - 28); g.lineTo(x + dx + 16, gy); g.closePath(); fillInk(g, c); stick(g, x + dx, gy - 28, x + dx, gy - 34, '#5a3a22', 1.4); } },
  wall: (g, gy, w) => palisade(g, w / 2, gy, w, 40, '#7a5230')
};

const fog = (g, x, y, w, a = .35) => { const G = g.createRadialGradient(x, y, 0, x, y, w); G.addColorStop(0, `rgba(190,230,200,${a})`); G.addColorStop(1, 'rgba(190,230,200,0)'); g.fillStyle = G; g.fillRect(x - w, y - w, w * 2, w * 2); };
function spire(g, x, gy, w, h, col, roof) { g.beginPath(); g.rect(x - w / 2, gy - h, w, h); fillInk(g, col); bricks(g, x - w / 2, gy - h, w, h); g.beginPath(); g.moveTo(x - w / 2 - 3, gy - h); g.lineTo(x, gy - h - w * 1.8); g.lineTo(x + w / 2 + 3, gy - h); g.closePath(); fillInk(g, roof); g.beginPath(); g.moveTo(x - 2.5, gy - h * .55); g.lineTo(x - 2.5, gy - h * .7); g.arc(x, gy - h * .7, 2.5, Math.PI, 0); g.lineTo(x + 2.5, gy - h * .55); g.closePath(); fillInk(g, '#9fe07a', .6); }
function tomb(g, x, gy, s = 1, cross) { g.beginPath(); if (cross) { g.rect(x - 1.5 * s, gy - 14 * s, 3 * s, 14 * s); g.rect(x - 5 * s, gy - 11 * s, 10 * s, 3 * s); } else { g.moveTo(x - 5 * s, gy); g.lineTo(x - 5 * s, gy - 8 * s); g.arc(x, gy - 8 * s, 5 * s, Math.PI, 0); g.lineTo(x + 5 * s, gy); g.closePath(); } fillInk(g, '#8a8690', .7); }
const GRAVE = {
  keep: (g, x, gy) => { for (const sx of [-48, 48]) spire(g, x + sx, gy, 18, 86, '#4e4a56', '#2a2433'); g.beginPath(); g.rect(x - 32, gy - 108, 64, 108); fillInk(g, '#56525e'); bricks(g, x - 32, gy - 108, 64, 108); spire(g, x, gy - 108, 26, 30, '#56525e', '#2a2433'); g.beginPath(); g.moveTo(x - 10, gy); g.lineTo(x - 10, gy - 22); g.arc(x, gy - 22, 10, Math.PI, 0); g.lineTo(x + 10, gy); g.closePath(); fillInk(g, '#140c14'); for (const wx of [-18, 18]) { g.beginPath(); g.arc(x + wx, gy - 70, 4, 0, 7); fillInk(g, '#9fe07a', .6); } drawCharge(g, 'skull', '#d9d2bc', x, gy - 90, 14); },
  d0: (g, x, gy) => { for (let i = 0; i < 5; i++) tomb(g, x - 26 + i * 13, gy - (i % 2) * 2, .9, i % 2); g.beginPath(); g.ellipse(x, gy, 34, 4, 0, 0, 7); g.fillStyle = 'rgba(40,30,20,.35)'; g.fill(); },
  d1: (g, x, gy) => { house(g, x, gy, 52, 26, '#6a6670', '#2a2433', { stone: true, door: false }); g.beginPath(); g.rect(x - 7, gy - 16, 14, 16); fillInk(g, '#140c14'); for (let i = 0; i < 3; i++) { g.fillStyle = '#d9d2bc'; circ(g, x - 18 + i * 6, gy - 4, 2.4); } },
  d2: (g, x, gy) => { spire(g, x, gy, 22, 70, '#5e5a66', '#2a2433'); g.beginPath(); g.arc(x, gy - 50, 5, Math.PI, 0); fillInk(g, '#b08a3a', .7); for (const [gx, gy2] of [[x - 24, gy - 60], [x + 22, gy - 44]]) { g.beginPath(); g.arc(gx, gy2, 5, Math.PI, 0); g.lineTo(gx + 5, gy2 + 8); g.lineTo(gx + 2, gy2 + 5); g.lineTo(gx, gy2 + 8); g.lineTo(gx - 2, gy2 + 5); g.lineTo(gx - 5, gy2 + 8); g.closePath(); fillInk(g, 'rgba(220,240,240,.85)', .6); g.fillStyle = INK; circ(g, gx - 1.5, gy2 - 1, .9); circ(g, gx + 1.5, gy2 - 1, .9); } },
  d3: (g, x, gy) => { house(g, x, gy, 60, 34, '#4a3a44', '#5a1018', { stone: true }); for (const wx of [x - 20, x + 20]) { g.beginPath(); g.rect(wx - 3, gy - 28, 6, 8); fillInk(g, '#d02a2a', .7); } },
  d4: (g, x, gy) => { towerShape(g, x, gy, 26, 100, '#2e2a34', '#1a1420'); g.beginPath(); g.arc(x, gy - 112, 6, 0, 7); fillInk(g, '#9fe07a'); fog(g, x, gy - 112, 18, .5); },
  d5: (g, x, gy) => { g.beginPath(); g.rect(x - 34, gy - 34, 68, 34); fillInk(g, '#d9d2bc'); g.beginPath(); g.arc(x, gy - 34, 26, Math.PI, 0); fillInk(g, '#c9c2ac'); for (let i = 0; i < 9; i++) { g.fillStyle = '#5a5248'; circ(g, x - 30 + i * 7.5, gy - 30, 2); } drawCharge(g, 'skull', '#efe9d8', x, gy - 46, 12); g.beginPath(); g.rect(x - 7, gy - 16, 14, 16); fillInk(g, '#140c14'); },
  hall: (g, x, gy) => { house(g, x, gy, 92, 36, '#5e5a66', '#2a2433', { stone: true, door: false }); for (let i = 0; i < 5; i++) { g.beginPath(); g.rect(x - 40 + i * 19, gy - 36, 5, 36); fillInk(g, '#8a8690', .6); } g.beginPath(); g.rect(x - 8, gy - 18, 16, 18); fillInk(g, '#140c14'); },
  guild: (g, x, gy) => { g.beginPath(); g.moveTo(x - 9, gy); g.lineTo(x - 5, gy - 64); g.lineTo(x, gy - 72); g.lineTo(x + 5, gy - 64); g.lineTo(x + 9, gy); g.closePath(); fillInk(g, '#2a2433'); line(g, x - 3, gy - 20, x + 3, gy - 40, '#9fe07a', 1.2); fog(g, x, gy - 70, 16, .55); },
  guild2: (g, x, gy) => { towerShape(g, x + 26, gy, 22, 96, '#3e3a46', '#3a2a4a'); g.beginPath(); g.arc(x + 26, gy - 128, 7, 0, 7); fillInk(g, '#b28cff'); fog(g, x + 26, gy - 128, 22, .5); },
  market: (g, x, gy) => { stalls(g, x, gy, ['#3a2a4a', '#5a1018', '#2a2433']); g.fillStyle = '#9fe07a'; for (const dx of [-36, 0, 36]) circ(g, x + dx, gy - 6, 2); },
  wall: (g, gy, w) => { line(g, 0, gy - 20, w, gy - 20, INK, 2.4); line(g, 0, gy - 6, w, gy - 6, INK, 2.4); for (let x = 4; x < w; x += 9) { line(g, x, gy, x, gy - 30, INK, 2); g.beginPath(); g.moveTo(x - 2.5, gy - 30); g.lineTo(x, gy - 36); g.lineTo(x + 2.5, gy - 30); g.closePath(); g.fillStyle = INK; g.fill(); } }
};
// Faction-unique buildings: drawn at their own slot in any town style.
export const UNIQUE_ART = {
  cathedral: (g, x, gy) => { g.beginPath(); g.rect(x - 36, gy - 40, 72, 40); fillInk(g, '#d6cfbf'); bricks(g, x - 36, gy - 40, 72, 40); g.beginPath(); g.moveTo(x - 40, gy - 40); g.lineTo(x, gy - 64); g.lineTo(x + 40, gy - 40); g.closePath(); fillInk(g, '#2f5fa8'); towerShape(g, x - 30, gy, 16, 86, '#d6cfbf', '#2f5fa8'); towerShape(g, x + 30, gy, 16, 86, '#d6cfbf', '#2f5fa8'); g.beginPath(); g.arc(x, gy - 28, 9, 0, 7); fillInk(g, '#c23a2e'); for (let i = 0; i < 8; i++) line(g, x, gy - 28, x + Math.cos(i * .785) * 9, gy - 28 + Math.sin(i * .785) * 9, INK, .6); g.beginPath(); g.moveTo(x - 7, gy); g.lineTo(x - 7, gy - 12); g.arc(x, gy - 12, 7, Math.PI, 0); g.lineTo(x + 7, gy); g.closePath(); fillInk(g, '#4a2c16'); drawCharge(g, 'cross', '#e2bd57', x, gy - 72, 9); },
  lists: (g, x, gy) => { line(g, x - 46, gy - 10, x + 46, gy - 10, '#7a5230', 2.4); for (let xx = x - 46; xx <= x + 46; xx += 11.5) stick(g, xx, gy, xx, gy - 14, '#7a5230', 2); for (const [dx, c] of [[-30, '#2f5fa8'], [30, '#b8262b']]) { g.beginPath(); g.moveTo(x + dx - 14, gy - 26); g.lineTo(x + dx, gy - 40); g.lineTo(x + dx + 14, gy - 26); g.closePath(); fillInk(g, c); for (let s = 0; s < 4; s++) { g.beginPath(); g.rect(x + dx - 14 + s * 7, gy - 26, 7, 4); fillInk(g, s % 2 ? '#f1e9d2' : c, .5); } flag(g, x + dx, gy - 40, c, null); } },
  pit: (g, x, gy) => { g.beginPath(); g.ellipse(x, gy - 4, 40, 9, 0, 0, 7); fillInk(g, '#5a4028'); g.beginPath(); g.ellipse(x, gy - 4, 30, 5, 0, 0, 7); fillInk(g, '#2a1c10', .7); palisade(g, x, gy - 6, 84, 14, '#7a5230'); for (const sx of [-44, 44]) { stick(g, x + sx, gy, x + sx, gy - 40, '#5a3a22', 2.2); g.beginPath(); g.arc(x + sx, gy - 43, 4, 0, 7); fillInk(g, '#e8e0cc'); } },
  warren: (g, x, gy) => { g.beginPath(); g.moveTo(x - 44, gy); g.quadraticCurveTo(x, gy - 50, x + 44, gy); g.closePath(); fillInk(g, '#6a7a3a'); hatch(g, x - 30, gy - 30, x + 30, gy, 10, 'rgba(30,40,10,.35)', .8); for (const [dx, r2] of [[-22, 7], [6, 9], [26, 6]]) { g.beginPath(); g.ellipse(x + dx, gy, r2, r2 * 1.2, 0, Math.PI, 0); fillInk(g, '#140c06'); g.fillStyle = '#f5e7a0'; circ(g, x + dx - 2, gy - r2 * .6, 1); circ(g, x + dx + 2, gy - r2 * .6, 1); } },
  falconry: (g, x, gy) => { towerShape(g, x, gy, 24, 70, '#c2b8a0', '#3f6b2a'); for (let i = 0; i < 3; i++) { stick(g, x - 30 + i * 30, gy, x - 30 + i * 30, gy - 30 - i * 4, '#6b4a2a', 1.6); } for (const [bx, by] of [[x - 22, gy - 110], [x + 18, gy - 124], [x + 40, gy - 100]]) { g.beginPath(); g.moveTo(bx - 7, by); g.quadraticCurveTo(bx - 3, by - 4, bx, by); g.quadraticCurveTo(bx + 3, by - 4, bx + 7, by); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); } },
  butts: (g, x, gy) => { for (const dx of [-30, 0, 30]) { stick(g, x + dx - 6, gy, x + dx, gy - 26, '#6b4a2a', 1.6); stick(g, x + dx + 6, gy, x + dx, gy - 26, '#6b4a2a', 1.6); for (const [r2, c] of [[11, '#f1e9d2'], [8, '#3f6b2a'], [5, '#f1e9d2'], [2.5, '#b8262b']]) { g.beginPath(); g.arc(x + dx, gy - 28, r2, 0, 7); fillInk(g, c, .6); } line(g, x + dx + 1, gy - 29, x + dx + 9, gy - 33, '#a07a50', .9); } },
  charnel: (g, x, gy) => { g.beginPath(); g.ellipse(x, gy - 3, 42, 9, 0, 0, 7); fillInk(g, '#2a1c20'); for (let i = 0; i < 14; i++) { g.fillStyle = '#d9d2bc'; circ(g, x - 34 + i * 5.2, gy - 5 - (i % 3) * 2, 2.2); } for (const sx of [-46, 46]) { stick(g, x + sx, gy, x + sx, gy - 46, '#3a2a2a', 2.2); g.beginPath(); g.moveTo(x + sx - 4, gy - 46); g.quadraticCurveTo(x + sx, gy - 58, x + sx + 4, gy - 46); fillInk(g, '#9fe07a', .6); } fog(g, x, gy - 10, 40, .4); },
  shrine: (g, x, gy) => { g.beginPath(); g.rect(x - 30, gy - 10, 60, 10); fillInk(g, '#5e5a66'); for (const dx of [-24, 24]) { g.beginPath(); g.rect(x + dx - 4, gy - 50, 8, 40); fillInk(g, '#6a6670'); } g.beginPath(); g.moveTo(x - 32, gy - 50); g.lineTo(x, gy - 66); g.lineTo(x + 32, gy - 50); g.closePath(); fillInk(g, '#2a2433'); g.beginPath(); g.rect(x - 8, gy - 26, 16, 16); fillInk(g, '#3a2a3a'); g.beginPath(); g.arc(x, gy - 34, 6, 0, 7); fillInk(g, '#b28cff'); fog(g, x, gy - 34, 22, .45); },
};
function house(g, x, gy, w, h, wall, roof, o = {}) {
  g.beginPath(); g.rect(x - w / 2, gy - h, w, h); fillInk(g, wall);
  if (o.stone) bricks(g, x - w / 2, gy - h, w, h);
  if (o.timber) { g.strokeStyle = '#4a2c16'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - w / 2, gy - h / 2); g.lineTo(x + w / 2, gy - h / 2); for (let i = 1; i < 4; i++) { g.moveTo(x - w / 2 + i * w / 4, gy - h); g.lineTo(x - w / 2 + i * w / 4, gy); } g.moveTo(x - w / 2, gy - h); g.lineTo(x - w / 4, gy - h / 2); g.stroke(); }
  if (o.barn) { g.strokeStyle = 'rgba(40,20,5,.5)'; g.lineWidth = .8; for (let xx = x - w / 2 + 4; xx < x + w / 2; xx += 4) { g.beginPath(); g.moveTo(xx, gy - h); g.lineTo(xx, gy); g.stroke(); } g.beginPath(); g.moveTo(x - 10, gy); g.lineTo(x - 10, gy - 14); g.arc(x, gy - 14, 10, Math.PI, 0); g.lineTo(x + 10, gy); g.closePath(); fillInk(g, '#3a2414'); }
  const rh = Math.min(w * .45, h * 1.1); g.beginPath(); g.moveTo(x - w / 2 - 4, gy - h); g.lineTo(x - w / 2 + rh * .7, gy - h - rh); g.lineTo(x + w / 2 - rh * .7, gy - h - rh); g.lineTo(x + w / 2 + 4, gy - h); g.closePath(); fillInk(g, roof);
  if (o.thatch) hatch(g, x - w / 2, gy - h - rh, x + w / 2 + 4, gy - h, 12, 'rgba(90,60,20,.5)', 1); else { g.strokeStyle = 'rgba(0,0,0,.2)'; g.lineWidth = .7; for (let yy = gy - h - rh + 4; yy < gy - h; yy += 4) { g.beginPath(); g.moveTo(x - w / 2, yy); g.lineTo(x + w / 2, yy); g.stroke(); } }
  if (o.door !== false && !o.barn) { rr(g, x - 4, gy - 12, 8, 12, 3); fillInk(g, '#4a2c16', .8); }
  for (const wx of [x - w / 3, x + w / 3]) { g.beginPath(); g.rect(wx - 3, gy - h + 6, 6, 7); fillInk(g, '#f0d27a', .7); }
}
function palisade(g, x, gy, w, h, col) { for (let xx = x - w / 2; xx < x + w / 2; xx += 6) { const hh = h + ((xx * 7) % 5); g.beginPath(); g.moveTo(xx, gy); g.lineTo(xx, gy - hh); g.lineTo(xx + 3, gy - hh - 5); g.lineTo(xx + 6, gy - hh); g.lineTo(xx + 6, gy); g.closePath(); fillInk(g, (xx / 6 | 0) % 2 ? col : shade(col, -15), .7); } }
function stalls(g, x, gy, cols) { cols.forEach((c, i) => { const sx = x - 36 + i * 36; g.beginPath(); g.rect(sx - 14, gy - 12, 28, 12); fillInk(g, '#8a6038'); for (let s = 0; s < 4; s++) { g.beginPath(); g.moveTo(sx - 16 + s * 8, gy - 26); g.lineTo(sx - 8 + s * 8, gy - 26); g.lineTo(sx - 7 + s * 8, gy - 18); g.lineTo(sx - 17 + s * 8, gy - 18); g.closePath(); fillInk(g, s % 2 ? '#f1e9d2' : c, .6); } stick(g, sx - 14, gy, sx - 14, gy - 26, '#5a3a22', 1); stick(g, sx + 14, gy, sx + 14, gy - 26, '#5a3a22', 1); }); }
export const SLOTS = { guild: [150, 200, .8], guild2: [150, 200, .8], keep: [360, 200, .85], hall: [575, 200, .8], d0: [55, 278, 1], d1: [145, 278, 1], d2: [245, 278, 1], market: [360, 278, 1], d3: [470, 278, 1], d4: [565, 278, 1], d5: [662, 278, 1] };
// built: { id: 1 }, style: 'vale' (stone) or 'rough' (clan). ownerColor recolours nothing here: the town wears its faction's colours.
// cfg (factions.json "town"): { showWall, showKeep, slots: { id: [x, y, scale] } }; imgs: { bg, buildings: { id: Image } }
export function drawTown(built, style, w = 720, h = 300, cfg = {}, imgs = {}, uniques = []) {
  const c = canvas(w * 2, h * 2), g = c.getContext('2d'); g.scale(2 * w / 720, 2 * h / 300);
  const P = style === 'rough' ? CLAN : style === 'grave' ? GRAVE : VALE, r = mulberry32(5), slots = { ...SLOTS, ...(cfg.slots || {}) }, bimg = (imgs && imgs.buildings) || {};
  const sky = g.createLinearGradient(0, 0, 0, 220); if (style === 'rough') { sky.addColorStop(0, '#6d4a5a'); sky.addColorStop(1, '#e0a070'); } else if (style === 'grave') { sky.addColorStop(0, '#2a2438'); sky.addColorStop(1, '#8a9a8a'); } else { sky.addColorStop(0, '#8fb6d4'); sky.addColorStop(1, '#f1e2bc'); } g.fillStyle = sky; g.fillRect(0, 0, 720, 300);
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,255,255,.5)'; const cx = r() * 720, cy = 20 + r() * 60; for (let j = 0; j < 4; j++) circ(g, cx + j * 14, cy + (j % 2) * 4, 10 + r() * 6); }
  if (style === 'grave') { g.fillStyle = '#f1edd8'; circ(g, 590, 62, 26); g.fillStyle = 'rgba(42,36,56,.25)'; circ(g, 600, 56, 22); }
  g.fillStyle = style === 'rough' ? '#6a5a4a' : style === 'grave' ? '#3e4446' : '#7d9a6a'; g.beginPath(); g.moveTo(0, 190); for (let x = 0; x <= 720; x += 60) g.quadraticCurveTo(x + 30, 140 + r() * 30, x + 60, 180); g.lineTo(720, 300); g.lineTo(0, 300); g.closePath(); g.fill();
  const ground = g.createLinearGradient(0, 200, 0, 300); ground.addColorStop(0, style === 'rough' ? '#7a6a48' : style === 'grave' ? '#4a5048' : '#6f9a4a'); ground.addColorStop(1, style === 'rough' ? '#5a4a30' : style === 'grave' ? '#2e3430' : '#4b7a35'); g.fillStyle = ground; g.fillRect(0, 200, 720, 100);
  if (imgs && imgs.bg) { const im = imgs.bg, k = Math.max(720 / im.width, 300 / im.height); g.drawImage(im, (720 - im.width * k) / 2, (300 - im.height * k) / 2, im.width * k, im.height * k); g.fillStyle = 'rgba(80,60,30,.18)'; g.fillRect(0, 0, 720, 300); g.fillStyle = 'rgba(70,100,50,.85)'; g.fillRect(0, 262, 720, 38); }
  const layer = canvas(c.width, c.height), lg = layer.getContext('2d'); lg.scale(2 * w / 720, 2 * h / 300);
  const draw = (id) => { const s = slots[id]; if (!s) return; lg.save(); lg.translate(s[0], s[1]); lg.scale(s[2], s[2]);
    const im = bimg[id]; if (im) { const hh = 110, ww = im.width * hh / im.height; lg.drawImage(im, -ww / 2, -hh, ww, hh); } else (P[id] || UNIQUE_ART[id] || ((g2) => house(g2, 0, 0, 50, 28, '#c9c2b2', '#6a4a3a', { stone: true })))(lg, 0, 0); lg.restore(); };
  for (const u of uniques) if (!slots[u.id] && u.slot) slots[u.id] = u.slot;
  if (built.guild2) draw('guild2'); if (built.guild) draw('guild');
  if (cfg.showKeep !== false) draw('keep'); if (built.hall) draw('hall');
  for (const u of uniques) if (built[u.id]) draw(u.id);
  if (cfg.showWall !== false) P.wall(lg, 236, 720);
  for (const id of ['d0', 'd1', 'd2', 'market', 'd3', 'd4', 'd5']) if (built[id]) draw(id); else if (id !== 'market') { const s = slots[id]; lg.fillStyle = 'rgba(60,40,20,.25)'; lg.beginPath(); lg.ellipse(s[0], s[1], 26, 5, 0, 0, 7); lg.fill(); }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(inkOutline(layer, 2.4), 0, 0); g.restore();
  if (style === 'grave') { const fr = mulberry32(11); for (let i = 0; i < 9; i++) fog(g, fr() * 720, 230 + fr() * 60, 60 + fr() * 50, .22); }
  const v = g.createRadialGradient(360, 150, 200, 360, 150, 460); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(30,18,8,.4)'); g.fillStyle = v; g.fillRect(0, 0, 720, 300);
  return c;
}
