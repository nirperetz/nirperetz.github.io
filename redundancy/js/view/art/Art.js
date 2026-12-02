import { IMAGE_OVERRIDES } from './manifest.js';

const images = new Map();

/** Starts loading every override image. Missing files simply fall back to code art. */
export function loadArtOverrides(base = '') {
  const jobs = Object.entries(IMAGE_OVERRIDES).map(
    ([key, src]) =>
      new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          images.set(key, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = base + src;
      }),
  );
  return Promise.all(jobs);
}

/**
 * Draws sprite `key` if an override image exists, anchored bottom-centre at
 * (x, y) and mirrored when facing left. Otherwise runs `fallback()`.
 */
export function sprite(ctx, key, x, y, facing, fallback) {
  const img = images.get(key);
  if (!img) return fallback();
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (facing < 0) ctx.scale(-1, 1);
  ctx.drawImage(img, -Math.round(img.width / 2), -img.height);
  ctx.restore();
  return true;
}

export function hasImage(key) {
  return images.has(key);
}

export function image(key) {
  return images.get(key);
}

/** Pixel rect helper: always integer coordinates for crisp pixels. */
export function px(ctx, color, x, y, w = 1, h = 1) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  const r = c((n >> 16) & 255);
  const g = c((n >> 8) & 255);
  const b = c(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
