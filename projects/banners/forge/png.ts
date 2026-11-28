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
