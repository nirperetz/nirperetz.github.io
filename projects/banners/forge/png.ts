import { context2d } from "../src/view/art/ink";

/**
 * Encodes a canvas as a palette PNG (colour type 3, up to 256 colours with alpha). The flat inked
 * art loses nothing visible and the files come out several times smaller than the browser's
 * RGBA PNGs. Compression uses the browser's built-in zlib (CompressionStream "deflate").
 */
export async function indexedPng(canvas: HTMLCanvasElement, maxColors = 256): Promise<Blob> {
  const { width, height } = canvas;
  const rgba = context2d(canvas).getImageData(0, 0, width, height).data;
  const { palette, indexOf } = quantize(rgba, maxColors);

  // One filter byte (0, none) per row, then one palette index per pixel.
  const raw = new Uint8Array(height * (width + 1));
  for (let y = 0; y < height; y++) {
    const row = y * (width + 1);
    for (let x = 0; x < width; x++) {
      const p = (y * width + x) * 4;
      raw[row + 1 + x] = indexOf(
        rgba[p] ?? 0,
        rgba[p + 1] ?? 0,
        rgba[p + 2] ?? 0,
        rgba[p + 3] ?? 0,
      );
    }
  }
  const idat = await deflate(raw);

  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr.set([8, 3, 0, 0, 0], 8);
  const plte = new Uint8Array(palette.length * 3);
  const trns = new Uint8Array(palette.length);
  palette.forEach(([r, g, b, a], i) => {
    plte.set([r, g, b], i * 3);
    trns[i] = a;
  });
  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  return new Blob(
    [
      signature,
      chunk("IHDR", ihdr),
      chunk("PLTE", plte),
      chunk("tRNS", trns),
      chunk("IDAT", idat),
      chunk("IEND", new Uint8Array()),
    ],
    { type: "image/png" },
  );
}

type Rgba = [number, number, number, number];

/** Median cut over the image's colours (weighted by use), alpha included. */
function quantize(data: Uint8ClampedArray, maxColors: number) {
  const counts = new Map<number, number>();
  for (let p = 0; p < data.length; p += 4) {
    const a = data[p + 3] ?? 0;
    if (a === 0) continue;
    const key =
      (((data[p] ?? 0) << 24) | ((data[p + 1] ?? 0) << 16) | ((data[p + 2] ?? 0) << 8) | a) >>> 0;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const colors = [...counts].map(([key, n]) => ({
    c: [key >>> 24, (key >>> 16) & 255, (key >>> 8) & 255, key & 255] as Rgba,
    n,
  }));

  // Index 0 is fully transparent.
  const palette: Rgba[] = [[0, 0, 0, 0]];
  if (colors.length <= maxColors - 1) palette.push(...colors.map((x) => x.c));
  else {
    let boxes = [colors];
    while (boxes.length < maxColors - 1) {
      // Split the box with the widest weighted channel range.
      let best = -1;
      let bestScore = 0;
      let bestChannel = 0;
      boxes.forEach((box, i) => {
        if (box.length < 2) return;
        for (let ch = 0; ch < 4; ch++) {
          let lo = 255;
          let hi = 0;
          let weight = 0;
          for (const { c, n } of box) {
            lo = Math.min(lo, c[ch] ?? 0);
            hi = Math.max(hi, c[ch] ?? 0);
            weight += n;
          }
          const score = (hi - lo) * Math.sqrt(weight);
          if (score > bestScore) {
            bestScore = score;
            best = i;
            bestChannel = ch;
          }
        }
      });
      const box = boxes[best];
      if (best < 0 || !box) break;
      box.sort((a, b) => (a.c[bestChannel] ?? 0) - (b.c[bestChannel] ?? 0));
      const total = box.reduce((s, x) => s + x.n, 0);
      let acc = 0;
      let cut = 1;
      for (; cut < box.length - 1; cut++) {
        acc += box[cut - 1]?.n ?? 0;
        if (acc >= total / 2) break;
      }
      boxes = [
        ...boxes.slice(0, best),
        box.slice(0, cut),
        box.slice(cut),
        ...boxes.slice(best + 1),
      ];
    }
    for (const box of boxes) {
      const sum = [0, 0, 0, 0];
      let n = 0;
      for (const x of box) {
        for (let ch = 0; ch < 4; ch++) sum[ch] = (sum[ch] ?? 0) + (x.c[ch] ?? 0) * x.n;
        n += x.n;
      }
      palette.push(sum.map((v) => Math.round(v / n)) as Rgba);
    }
  }

  const cache = new Map<number, number>();
  const indexOf = (r: number, g: number, b: number, a: number): number => {
    if (a === 0) return 0;
    const key = ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;
    const hit = cache.get(key);
    if (hit !== undefined) return hit;
    let best = 1;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let i = 1; i < palette.length; i++) {
      const [pr, pg, pb, pa] = palette[i] as Rgba;
      const d = (pr - r) ** 2 + (pg - g) ** 2 + (pb - b) ** 2 + 2 * (pa - a) ** 2;
      if (d < bestDistance) {
        bestDistance = d;
        best = i;
      }
    }
    cache.set(key, best);
    return best;
  };
  return { palette, indexOf };
}

type Bytes = Uint8Array<ArrayBuffer>;

async function deflate(bytes: Bytes): Promise<Bytes> {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Bytes): number {
  let c = 0xffffffff;
  for (const b of bytes) c = (CRC_TABLE[(c ^ b) & 255] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Bytes): Bytes {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/**
 * An animated palette PNG (APNG) that loops forever: one shared palette, the first frame whole,
 * then only the rectangle that changed, with unchanged pixels left transparent and blended over
 * the frame before. Browsers show it in a plain <img>; ones without APNG show the first frame.
 */
export async function animatedPng(
  frames: HTMLCanvasElement[],
  delayMs: number,
  maxColors = 256,
): Promise<Blob> {
  const first = frames[0];
  if (!first) throw new Error("animatedPng needs at least one frame");
  const { width, height } = first;
  const pixels = frames.map((f) => context2d(f).getImageData(0, 0, width, height).data);
  const all = new Uint8ClampedArray(pixels.length * width * height * 4);
  pixels.forEach((p, i) => {
    all.set(p, i * width * height * 4);
  });
  const { palette, indexOf } = quantize(all, maxColors);
  const indexed = pixels.map((p) => {
    const out = new Uint8Array(width * height);
    for (let i = 0; i < out.length; i++)
      out[i] = indexOf(p[i * 4] ?? 0, p[i * 4 + 1] ?? 0, p[i * 4 + 2] ?? 0, p[i * 4 + 3] ?? 0);
    return out;
  });

  const signature = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = new Uint8Array(13);
  const hv = new DataView(ihdr.buffer);
  hv.setUint32(0, width);
  hv.setUint32(4, height);
  ihdr.set([8, 3, 0, 0, 0], 8);
  const plte = new Uint8Array(palette.length * 3);
  const trns = new Uint8Array(palette.length);
  palette.forEach(([r, g, b, a], i) => {
    plte.set([r, g, b], i * 3);
    trns[i] = a;
  });
  const actl = new Uint8Array(8);
  new DataView(actl.buffer).setUint32(0, frames.length); // plays: 0, forever

  const parts: Bytes[] = [signature, chunk("IHDR", ihdr), chunk("PLTE", plte), chunk("tRNS", trns)];
  parts.push(chunk("acTL", actl));
  let sequence = 0;
  for (let f = 0; f < indexed.length; f++) {
    const cur = indexed[f] as Uint8Array;
    const prev = f > 0 ? (indexed[f - 1] as Uint8Array) : null;
    // The rectangle that changed since the previous frame.
    let x0 = 0;
    let y0 = 0;
    let x1 = width - 1;
    let y1 = height - 1;
    let blendOver = false;
    if (prev) {
      x0 = width;
      y0 = height;
      x1 = -1;
      y1 = -1;
      let clears = false;
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const i = y * width + x;
          if (cur[i] === prev[i]) continue;
          if (cur[i] === 0) clears = true;
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
      if (x1 < 0) {
        // nothing changed: a one-pixel frame keeps the timing
        x0 = 0;
        y0 = 0;
        x1 = 0;
        y1 = 0;
      }
      // Unchanged pixels can go transparent and blend over, unless something turned transparent.
      blendOver = !clears;
    }
    const w = x1 - x0 + 1;
    const h = y1 - y0 + 1;
    const raw = new Uint8Array(h * (w + 1));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y0 + y) * width + x0 + x;
        const v = cur[i] ?? 0;
        raw[y * (w + 1) + 1 + x] = blendOver && prev && prev[i] === v ? 0 : v;
      }
    const fctl = new Uint8Array(26);
    const fv = new DataView(fctl.buffer);
    fv.setUint32(0, sequence++);
    fv.setUint32(4, w);
    fv.setUint32(8, h);
    fv.setUint32(12, x0);
    fv.setUint32(16, y0);
    fv.setUint16(20, Math.round(delayMs));
    fv.setUint16(22, 1000);
    fctl[24] = 0; // dispose: none
    fctl[25] = blendOver ? 1 : 0; // blend: over, or source
    parts.push(chunk("fcTL", fctl));
    const data = await deflate(raw);
    if (f === 0) parts.push(chunk("IDAT", data));
    else {
      const fdat = new Uint8Array(4 + data.length);
      new DataView(fdat.buffer).setUint32(0, sequence++);
      fdat.set(data, 4);
      parts.push(chunk("fdAT", fdat));
    }
  }
  parts.push(chunk("IEND", new Uint8Array()));
  return new Blob(parts, { type: "image/png" });
}
