import { px, shade, sprite } from './Art.js';

const POOR_SHIRT = '#7a6f62';
const POOR_PANTS = '#574d42';

/**
 * Draws a person with feet centred at (x, y).
 * opts: { facing, walkT, state: normal|poor|dying, fall (0..1), hats: [], hatTaken, spriteKey, talk }
 */
export function drawPerson(ctx, look, x, y, opts = {}) {
  const facing = opts.facing || 1;
  const state = opts.state || 'normal';
  const key = opts.spriteKey ? opts.spriteKey + (state === 'poor' ? '.poor' : '') : null;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (state === 'dying') ctx.rotate(-facing * (opts.fall || 0) * (Math.PI / 2));
  const drawn = key ? sprite(ctx, key, 0, 0, facing, () => false) : false;
  if (!drawn) {
    ctx.scale(facing, 1);
    drawBody(ctx, look, opts, state);
  }
  ctx.restore();
}

function drawBody(ctx, look, opts, state) {
  const poor = state !== 'normal';
  const h = look.height || 0;
  const shirt = poor ? POOR_SHIRT : look.shirt;
  const pants = poor ? POOR_PANTS : look.pants;
  const skin = look.skin;
  const walking = (opts.walkT || 0) > 0;
  const frame = walking ? Math.floor(opts.walkT) % 2 : 0;
  const hunch = poor ? 1 : 0;
  const bob = opts.bob ? Math.round(opts.bob) : 0;

  // Legs + shoes
  const shoe = '#1d1a1f';
  if (frame === 0 && walking) {
    px(ctx, pants, -3, -7, 2, 6);
    px(ctx, pants, 1, -7, 2, 6);
    px(ctx, shoe, -4, -1, 3, 1);
    px(ctx, shoe, 1, -1, 3, 1);
  } else if (walking) {
    px(ctx, pants, -2, -7, 2, 5);
    px(ctx, pants, 0, -7, 2, 6);
    px(ctx, shoe, -2, -2, 3, 1);
    px(ctx, shoe, 0, -1, 3, 1);
  } else {
    px(ctx, pants, -3, -7, 2, 6);
    px(ctx, pants, 1, -7, 2, 6);
    px(ctx, shoe, -3, -1, 3, 1);
    px(ctx, shoe, 1, -1, 3, 1);
  }

  const top = -14 - h + hunch + bob;
  // Torso
  px(ctx, shirt, -4, top, 8, -7 - top);
  px(ctx, shade(shirt, -0.12), -4, -8, 8, 1);
  // Arms (swing while walking)
  const swing = walking ? (frame ? 1 : -1) : 0;
  px(ctx, shade(shirt, -0.08), -5, top + 1 + swing, 1, 5);
  px(ctx, shade(shirt, -0.08), 4, top + 1 - swing, 1, 5);
  px(ctx, skin, -5, top + 6 + swing, 1, 1);
  px(ctx, skin, 4, top + 6 - swing, 1, 1);

  drawAccessory(ctx, look.accessory, top, poor, look);

  // Head
  const headTop = top - 6;
  px(ctx, skin, -3, headTop, 6, 6);
  px(ctx, shade(skin, -0.1), -3, headTop + 5, 6, 1);
  // Eyes (face right; mirrored for left)
  const eye = poor ? '#3a3a3a' : '#1b1b22';
  if (opts.blink) {
    px(ctx, eye, 0, headTop + 3, 1, 1);
    px(ctx, eye, 2, headTop + 3, 1, 1);
  } else {
    px(ctx, eye, 0, headTop + 2, 1, 2);
    px(ctx, eye, 2, headTop + 2, 1, 2);
  }
  if (poor) px(ctx, '#7fb4e8', 2, headTop + 4, 1, 1); // a tear
  if (opts.talk) px(ctx, '#7a2c2c', 1, headTop + 5, 2, 1);
  drawHair(ctx, look, headTop);

  if (look.laptop) {
    px(ctx, '#9aa3b5', 2, top + 4, 5, 4);
    px(ctx, '#cfe8ff', 3, top + 5, 3, 2);
  }

  // Hats: own hat unless it was taken; plus any stacked trophy hats.
  let hy = headTop;
  if (look.hat && !opts.hatTaken && !poor) hy -= drawHat(ctx, look.hat, hy);
  for (const hat of opts.hats || []) hy -= drawHat(ctx, hat, hy);
  if (poor) {
    px(ctx, shade(POOR_SHIRT, -0.15), -2, top + 2, 2, 2); // patch
    px(ctx, shade(POOR_PANTS, 0.1), 1, -5, 2, 2);
  }
}

function drawHair(ctx, look, headTop) {
  const c = look.hair;
  switch (look.hairStyle) {
    case 'bald':
      px(ctx, shade(look.skin, 0.12), -2, headTop, 3, 1);
      px(ctx, c, -3, headTop + 1, 1, 2);
      break;
    case 'long':
      px(ctx, c, -3, headTop - 1, 6, 2);
      px(ctx, c, -4, headTop, 2, 8);
      break;
    case 'bun':
      px(ctx, c, -3, headTop - 1, 6, 2);
      px(ctx, c, -3, headTop, 1, 3);
      px(ctx, c, -2, headTop - 3, 3, 2);
      break;
    case 'curly':
      px(ctx, c, -4, headTop - 2, 8, 3);
      px(ctx, c, -4, headTop, 2, 4);
      px(ctx, shade(c, 0.1), -3, headTop - 2, 1, 1);
      px(ctx, shade(c, 0.1), 1, headTop - 2, 1, 1);
      break;
    case 'mohawk':
      px(ctx, c, -1, headTop - 3, 2, 3);
      px(ctx, c, -3, headTop, 1, 2);
      break;
    case 'slick':
      px(ctx, c, -3, headTop - 1, 6, 2);
      px(ctx, shade(c, 0.25), -1, headTop - 1, 3, 1);
      px(ctx, c, -3, headTop + 1, 1, 2);
      break;
    default:
      px(ctx, c, -3, headTop - 1, 6, 2);
      px(ctx, c, -3, headTop + 1, 1, 2);
  }
}

function drawAccessory(ctx, acc, top, poor, look) {
  switch (acc) {
    case 'apron':
      px(ctx, poor ? '#8d8473' : '#efe6d2', -3, top + 3, 6, 7);
      px(ctx, '#c9bda3', -3, top + 3, 6, 1);
      break;
    case 'tie':
      px(ctx, '#ffffff', -1, top, 2, 1);
      px(ctx, poor ? '#5a4848' : '#a3242f', 0, top + 1, 1, 5);
      break;
    case 'bowtie':
      px(ctx, '#ffffff', -1, top, 3, 6);
      px(ctx, '#b0182a', -2, top, 2, 1);
      px(ctx, '#b0182a', 1, top, 2, 1);
      break;
    case 'scarf':
      px(ctx, poor ? '#6d6458' : '#d98a2b', -4, top, 8, 2);
      px(ctx, poor ? '#6d6458' : '#d98a2b', -3, top + 2, 2, 4);
      break;
    case 'lanyard':
      px(ctx, '#e33', -2, top, 1, 3);
      px(ctx, '#e33', 1, top, 1, 3);
      px(ctx, '#fff', -1, top + 3, 3, 2);
      break;
    case 'chain':
      px(ctx, '#f2c744', -2, top + 1, 5, 1);
      px(ctx, '#f2c744', 0, top + 2, 1, 2);
      break;
    case 'vest':
      px(ctx, '#2d3346', -4, top, 2, 7);
      px(ctx, '#2d3346', 2, top, 2, 7);
      break;
    case 'hoodie':
      px(ctx, shade(look.shirt, -0.15), -4, top - 1, 3, 2);
      px(ctx, '#f0f0f0', 0, top + 1, 1, 3);
      px(ctx, '#f0f0f0', 2, top + 1, 1, 3);
      break;
    default:
  }
}

/** Draws a hat whose bottom sits at `bottom`. Returns its stacking height. */
export function drawHat(ctx, key, bottom) {
  let handled = false;
  sprite(ctx, `hat.${key}`, 0, bottom + 1, 1, () => false) && (handled = true);
  const H = { paperCap: 3, beret: 3, headset: 2, umbrellaHat: 7, visor: 2, turban: 4, bowler: 4, topHat: 7, headphones: 2 };
  if (handled) return H[key] || 4;
  const b = bottom;
  switch (key) {
    case 'paperCap':
      px(ctx, '#f4f4f4', -3, b - 3, 7, 3);
      px(ctx, '#3e7d5a', -3, b - 2, 7, 1);
      break;
    case 'beret':
      px(ctx, '#7a2638', -4, b - 2, 8, 2);
      px(ctx, '#7a2638', -1, b - 3, 3, 1);
      px(ctx, '#56182a', -4, b - 1, 8, 1);
      break;
    case 'headset':
      px(ctx, '#2b2b2b', -4, b - 1, 8, 1);
      px(ctx, '#2b2b2b', 3, b, 1, 4);
      px(ctx, '#2b2b2b', 3, b + 4, 2, 1);
      break;
    case 'umbrellaHat':
      px(ctx, '#e33f3f', -6, b - 5, 4, 2);
      px(ctx, '#f6d34a', -2, b - 6, 4, 3);
      px(ctx, '#3f86e3', 2, b - 5, 4, 2);
      px(ctx, '#e33f3f', -5, b - 6, 1, 1);
      px(ctx, '#555', 0, b - 3, 1, 2);
      px(ctx, '#555', -3, b - 1, 6, 1);
      break;
    case 'visor':
      px(ctx, '#2f9b5b', -3, b - 1, 6, 1);
      px(ctx, '#3fcf78', 1, b - 2, 5, 1);
      break;
    case 'turban':
      px(ctx, '#8f3cb5', -4, b - 4, 8, 4);
      px(ctx, '#b462d9', -3, b - 3, 6, 1);
      px(ctx, '#f2c744', 0, b - 3, 1, 2);
      break;
    case 'bowler':
      px(ctx, '#1b1b1f', -3, b - 4, 6, 3);
      px(ctx, '#1b1b1f', -4, b - 1, 8, 1);
      break;
    case 'topHat':
      px(ctx, '#121216', -3, b - 7, 6, 6);
      px(ctx, '#7a1f2b', -3, b - 3, 6, 1);
      px(ctx, '#121216', -4, b - 1, 8, 1);
      break;
    case 'headphones':
      px(ctx, '#333', -3, b - 2, 6, 1);
      px(ctx, '#e0457b', -4, b - 1, 2, 3);
      px(ctx, '#e0457b', 2, b - 1, 2, 3);
      break;
    default:
      return 0;
  }
  return H[key] || 4;
}

export function drawGrave(ctx, x, y, t = 1) {
  sprite(ctx, 'grave', x, y, 1, () => {
    const rise = Math.round((1 - Math.min(1, t)) * 12);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 8, y - 20, 16, 20);
    ctx.clip();
    const gx = Math.round(x) - 5;
    const gy = Math.round(y) - 13 + rise;
    px(ctx, '#8d93a0', gx, gy + 2, 10, 11);
    px(ctx, '#8d93a0', gx + 1, gy + 1, 8, 1);
    px(ctx, '#8d93a0', gx + 2, gy, 6, 1);
    px(ctx, '#6c717d', gx + 8, gy + 2, 2, 11);
    px(ctx, '#565b66', gx + 4, gy + 3, 2, 6);
    px(ctx, '#565b66', gx + 2, gy + 5, 6, 1);
    ctx.restore();
    px(ctx, '#4a3b2a', x - 7, y - 1, 14, 1);
  });
}
