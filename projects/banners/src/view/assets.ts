import type { AnimationDef, Content } from "../content/types";

/**
 * Loads the images the canvases need (sprite sheets, terrain tiles, town art) and hands them
 * out synchronously once loaded. DOM views use icon paths directly in <img>.
 */
export class AssetStore {
  readonly #images = new Map<string, HTMLImageElement | null>();

  /** The loaded image for a path, or null if it is missing or still loading. */
  image(path: string | null | undefined): HTMLImageElement | null {
    return path ? (this.#images.get(path) ?? null) : null;
  }

  load(path: string): Promise<HTMLImageElement | null> {
    if (this.#images.has(path)) return Promise.resolve(this.#images.get(path) ?? null);
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        this.#images.set(path, image);
        resolve(image);
      };
      image.onerror = () => {
        console.warn("Image not found:", path);
        this.#images.set(path, null);
        resolve(null);
      };
      image.src = path;
    });
  }

  /** Preloads every image the game draws on canvas. */
  async preload(content: Content): Promise<void> {
    const paths = new Set<string>();
    const sheet = (a: AnimationDef | null) => {
      if (!a) return;
      paths.add(a.sheet);
      if (a.mask) paths.add(a.mask);
    };
    for (const u of Object.values(content.units)) sheet(u.animation);
    for (const h of Object.values(content.heroes)) sheet(h.animation);
    for (const t of content.terrain) if (t.tile) paths.add(t.tile);
    for (const f of Object.values(content.factions)) {
      if (f.town.background) paths.add(f.town.background);
      for (const src of Object.values(f.town.images)) paths.add(src);
    }
    await Promise.all([...paths].map((p) => this.load(p)));
  }
}
