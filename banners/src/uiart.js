// Placeholder 9-patch / 3-patch UI frames for the asset forge.
// Each PNG is drawn at 2x and listed in data/ui.json with its slice lines, so the art can be repainted
// in any editor (keep the corners inside the slice lines) and the slices adjusted in the editor's UI tab.
import { INK, shade, rr, circ, line, canvas, parchment, drawCharge } from './art.js';

const grd = (g, x0, y0, x1, y1, stops) => { const G = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([t, c]) => G.addColorStop(t, c)); return G; };
function rivet(g, x, y, r = 4) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = grd(g, x - r, y - r, x + r, y + r, [[0, '#fff0b0'], [1, '#8a6a1e']]); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); }

function panel() {
  const S = 192, c = canvas(S, S), g = c.getContext('2d');
  rr(g, 2, 2, S - 4, S - 4, 14); g.fillStyle = grd(g, 0, 0, S, S, [[0, '#6b4424'], [.5, '#4a2c16'], [1, '#2e1a0c']]); g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
  g.save(); rr(g, 2, 2, S - 4, S - 4, 14); g.clip(); g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1.2; for (let y = 6; y < S; y += 5) { g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(S * .3, y + 3, S * .6, y - 3, S, y + 1); g.stroke(); } g.restore();
  const p = parchment(S - 44, S - 44, 7); g.drawImage(p, 22, 22); g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(22, 22, S - 44, S - 44);
  g.strokeStyle = '#d9b24a'; g.lineWidth = 2.5; g.strokeRect(13, 13, S - 26, S - 26); g.strokeStyle = '#8a6a1e'; g.lineWidth = 1; g.strokeRect(17, 17, S - 34, S - 34);
  for (const [x, y, a] of [[14, 14, 0], [S - 14, 14, 1], [S - 14, S - 14, 2], [14, S - 14, 3]]) {
    g.save(); g.translate(x, y); g.rotate(a * Math.PI / 2); g.beginPath(); g.moveTo(-6, -6); g.lineTo(26, -6); g.quadraticCurveTo(14, 2, 8, 8); g.quadraticCurveTo(2, 14, -6, 26); g.closePath();
    g.fillStyle = grd(g, -6, -6, 20, 20, [[0, '#ffe48a'], [1, '#a07a24']]); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); rivet(g, 2, 2, 4.5); g.restore();
  }
  return { canvas: c, slice: [44, 44, 44, 44], width: [22, 22, 22, 22] };
}
function button(kind) {
  const W = 120, H = 84, c = canvas(W, H), g = c.getContext('2d');
  const fills = { plain: [[0, '#f6e9c6'], [.55, '#dcc290'], [1, '#b8975a']], primary: [[0, '#d0503a'], [.55, '#9a2a1c'], [1, '#62140c']], gold: [[0, '#fbe08a'], [.55, '#c9a03a'], [1, '#8a6418']] }[kind];
  rr(g, 3, 3, W - 6, H - 8, 18); g.fillStyle = 'rgba(30,18,8,.45)'; g.fill();
  rr(g, 3, 1, W - 6, H - 10, 18); g.fillStyle = grd(g, 0, 0, 0, H, fills); g.fill(); g.strokeStyle = INK; g.lineWidth = 3.5; g.stroke();
  rr(g, 9, 6, W - 18, H - 22, 13); g.strokeStyle = kind === 'primary' ? 'rgba(255,220,160,.55)' : 'rgba(255,255,255,.6)'; g.lineWidth = 2; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.22)'; rr(g, 12, 8, W - 24, 18, 9); g.fill();
  rivet(g, 14, (H - 10) / 2 + 1, 4); rivet(g, W - 14, (H - 10) / 2 + 1, 4);
  return { canvas: c, slice: [0, 26, 0, 26], width: [0, 13, 0, 13] };
}
function slot() {
  const S = 64, c = canvas(S, S), g = c.getContext('2d');
  rr(g, 2, 2, S - 4, S - 4, 6); const G = g.createRadialGradient(S / 2, S / 2, 4, S / 2, S / 2, S * .7); G.addColorStop(0, '#f3e5c2'); G.addColorStop(1, '#c4a46a'); g.fillStyle = G; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
  g.strokeStyle = 'rgba(90,60,20,.5)'; g.lineWidth = 1.2; rr(g, 7, 7, S - 14, S - 14, 4); g.stroke();
  for (const [x, y] of [[8, 8], [S - 8, 8], [8, S - 8], [S - 8, S - 8]]) rivet(g, x, y, 3.2);
  return { canvas: c, slice: [16, 16, 16, 16], width: [8, 8, 8, 8] };
}
function ribbon() {
  const W = 220, H = 76, c = canvas(W, H), g = c.getContext('2d'), red = '#9a2a1c';
  for (const s of [-1, 1]) { const x = s < 0 ? 4 : W - 4; g.beginPath(); g.moveTo(x, 18); g.lineTo(x + s * -40, 18); g.lineTo(x + s * -40, 66); g.lineTo(x, 66); g.lineTo(x + s * -14, 42); g.closePath(); g.fillStyle = shade(red, -40); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); }
  g.beginPath(); g.moveTo(30, 8); g.lineTo(W - 30, 8); g.lineTo(W - 30, 58); g.lineTo(30, 58); g.closePath(); g.fillStyle = grd(g, 0, 8, 0, 58, [[0, '#c8463a'], [1, '#7a1a10']]); g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
  line(g, 30, 16, W - 30, 16, '#e2bd57', 2); line(g, 30, 50, W - 30, 50, '#e2bd57', 2);
  return { canvas: c, slice: [0, 48, 0, 48], width: [0, 24, 0, 24] };
}
// id -> { canvas, slice (image px), width (css px) } plus where it applies in the game.
export function paintUI() {
  return {
    panel: { ...panel(), target: '.panel', repeat: 'stretch', css: 'padding:30px 34px;outline:none;box-shadow:0 20px 60px #000;border-radius:0' },
    button: { ...button('plain'), target: 'button:not(.node):not(.slot)', repeat: 'stretch', css: 'background:none;border-radius:0;box-shadow:none;padding:0 18px' },
    buttonPrimary: { ...button('primary'), target: 'button.primary:not(.node)', repeat: 'stretch', css: 'background:none' },
    buttonGold: { ...button('gold'), target: 'button.gold:not(.node)', repeat: 'stretch', css: 'background:none' },
    slot: { ...slot(), target: '.slot', repeat: 'stretch', css: 'background:none;border-radius:0;box-shadow:none' },
    ribbon: { ...ribbon(), target: '.panel h2', repeat: 'stretch', css: 'display:table;margin:0 auto 10px;padding:4px 34px 12px;color:#f6e7c0;text-shadow:0 2px 0 rgba(0,0,0,.45);font-size:28px' },
  };
}
// Build the CSS for data/ui.json. Used by the game and the editor preview.
export function uiCSS(ui, base = '') {
  if (!ui || ui.enabled === false) return '';
  return Object.values(ui.patches || {}).filter(p => p.image && p.target && p.enabled !== false).map(p => {
    const [t, r, b, l] = p.slice, [wt, wr, wb, wl] = p.width;
    return `${p.target}{border-style:solid;border-color:transparent;border-width:${wt}px ${wr}px ${wb}px ${wl}px;border-image-source:url("${base}${p.image}");border-image-slice:${t} ${r} ${b} ${l} fill;border-image-width:${wt}px ${wr}px ${wb}px ${wl}px;border-image-repeat:${p.repeat || 'stretch'};${p.css || ''}}`;
  }).join('\n');
}
