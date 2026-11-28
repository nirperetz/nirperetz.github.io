import type { AnimationDef, ClipName, Content } from "../content/types";
import type { PlayerId } from "../model/state";
import { context2d, makeCanvas } from "./art/ink";
import type { AssetStore } from "./assets";
import { hexToRgb, type Renderer } from "./gl/renderer";
import { playerColor } from "./theme";

/** A figure to draw: a unit, or a hero carrying a player's banner. */
export type Figure = { kind: "unit"; id: string } | { kind: "hero"; id: string; owner: PlayerId };

export interface FigurePose {
  /** Feet position in world pixels. */
  x: number;
  footY: number;
  /** Nominal figure height in world pixels. */
  size: number;
  facing: 1 | -1;
  clip: ClipName;
  /** Seconds into the clip. */
  time: number;
  alpha?: number;
}

/** The height, in sheet pixels, that a figure of nominal size occupies (a standing man). */
const NOMINAL_HEIGHT = 124;

/**
 * Draws animated figures from their sprite sheets. Sheets are drawn straight from one texture
 * with a source rectangle per frame; hero banners are tinted with the owner's colour.
 */
export class SpriteDrawer {
  readonly #content: Content;
  readonly #assets: AssetStore;

  constructor(content: Content, assets: AssetStore) {
    this.#content = content;
    this.#assets = assets;
  }

  animation(figure: Figure): AnimationDef | null {
    return figure.kind === "unit"
      ? (this.#content.units[figure.id]?.animation ?? null)
      : (this.#content.heroes[figure.id]?.animation ?? null);
  }

  /** Clip length in seconds, for clips that play once. */
  duration(figure: Figure, clip: ClipName): number {
    const c = this.#clip(this.animation(figure), clip);
    return c ? c.frames / c.fps : 0;
  }

  #clip(a: AnimationDef | null, clip: ClipName) {
    if (!a) return null;
    return (
      a.clips[clip] ??
      (clip === "shoot" ? a.clips.cast : undefined) ??
      a.clips.idle ??
      Object.values(a.clips)[0] ??
      null
    );
  }

  draw(r: Renderer, figure: Figure, pose: FigurePose): void {
    const a = this.animation(figure);
    const sheet = this.#assets.image(a?.sheet);
    const clip = this.#clip(a, pose.clip);
    if (!a || !sheet || !clip) {
      this.#placeholder(r, figure, pose);
      return;
    }
    const i = Math.floor(pose.time * clip.fps);
    const frame = clip.loop ? i % clip.frames : Math.min(i, clip.frames - 1);
    const source: [number, number, number, number] = [
      (clip.col + frame) * a.frameWidth,
      clip.row * a.frameHeight,
      a.frameWidth,
      a.frameHeight,
    ];
    const k = (pose.size / NOMINAL_HEIGHT) * a.scale;
    const box = [
      pose.x - (a.frameWidth / 2) * k,
      pose.footY - a.footY * k,
      a.frameWidth * k,
      a.frameHeight * k,
    ] as const;
    const flip = pose.facing < 0;
    r.draw(r.texture(sheet), ...box, { flip, alpha: pose.alpha ?? 1, source });
    const mask = this.#assets.image(a.mask);
    if (mask && figure.kind === "hero")
      r.draw(r.texture(mask), ...box, {
        flip,
        alpha: pose.alpha ?? 1,
        source,
        tint: hexToRgb(playerColor(figure.owner)),
      });
  }

  /** Units without art yet: a marker in the owner's colour, so the game stays playable. */
  #placeholder(r: Renderer, figure: Figure, pose: FigurePose): void {
    const s = pose.size * 0.5;
    const color =
      figure.kind === "hero" ? hexToRgb(playerColor(figure.owner)) : ([0.8, 0.75, 0.65] as const);
    r.rect(pose.x - s / 2, pose.footY - s * 1.6, s, s * 1.6, [
      color[0],
      color[1],
      color[2],
      pose.alpha ?? 1,
    ]);
  }

  /** A still frame for the DOM (portraits in lists), as a data URL. */
  thumbnail(figure: Figure, size = 96): string {
    const a = this.animation(figure);
    const sheet = this.#assets.image(a?.sheet);
    const clip = this.#clip(a, "idle");
    const c = makeCanvas(size, size);
    if (!a || !sheet || !clip) return c.toDataURL();
    const g = context2d(c);
    const k = (size / a.frameWidth) * Math.min(1.25, a.scale * 1.1);
    g.drawImage(
      sheet,
      clip.col * a.frameWidth,
      clip.row * a.frameHeight,
      a.frameWidth,
      a.frameHeight,
      size / 2 - (a.frameWidth / 2) * k,
      size * 0.92 - a.footY * k,
      a.frameWidth * k,
      a.frameHeight * k,
    );
    return c.toDataURL();
  }
}
