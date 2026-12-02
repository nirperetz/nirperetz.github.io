import { drawPerson } from './art/people.js';

/** Small canvas showing a character's bust, reusing the same art as the world. */
export function renderPortrait(canvas, look, opts = {}) {
  canvas.width = 20;
  canvas.height = 22;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = opts.bg || '#2b2540';
  ctx.fillRect(0, 0, 20, 22);
  drawPerson(ctx, look, 10, 30 + (look.height || 0), { facing: -1, ...opts });
}
