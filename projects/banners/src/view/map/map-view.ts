import type { Content } from "../../content/types";
import { Signal } from "../../core/signal";
import { isSeen } from "../../model/rules/fog";
import { activeHero } from "../../model/rules/world";
import type { GameState, Hero, MapObject, PlayerId } from "../../model/state";
import { context2d, disc, makeCanvas } from "../art/ink";
import { bakeObject, OBJECT_CELL } from "../art/map-objects";
import { bakeTerrain, bakeUnknown, fogEdge } from "../art/terrain";
import type { AssetStore } from "../assets";
import { hexToRgb, Renderer, type Rgba, type Texture } from "../gl/renderer";
import type { SpriteDrawer } from "../sprites";
import { canvasTheme, playerColor } from "../theme";

export interface Tile {
  x: number;
  y: number;
}

export interface RouteStep extends Tile {
  /** Reachable with today's movement. */
  today: boolean;
}

/** What the map shows. The mediator builds it from the models. */
export interface MapScene {
  state: GameState;
  viewer: PlayerId;
  route: RouteStep[];
  walking: Hero | null;
}

interface TerrainTextures {
  key: string;
  ground: Texture;
  unknown: Texture;
}

const ZOOM_MIN = 0.6;
const ZOOM_MAX = 1.8;

/**
 * The adventure map: terrain, objects, heroes and the fog of war, drawn with WebGL.
 * Passive: it reports pointer input as tile events and draws whatever scene it is given.
 */
export class MapView {
  readonly hovered = new Signal<Tile | null>();
  readonly clicked = new Signal<Tile>();
  readonly cameraMoved = new Signal<void>();

  readonly canvas: HTMLCanvasElement;
  readonly #renderer: Renderer;
  readonly #content: Content;
  readonly #assets: AssetStore;
  readonly #sprites: SpriteDrawer;
  readonly #tileSize: number;
  readonly #objectTextures = new Map<string, HTMLCanvasElement>();
  #scene: MapScene | null = null;
  #terrain: TerrainTextures | null = null;
  #hover: Tile | null = null;
  #camera = { x: 0, y: 0, zoom: 1 };
  #drag: { x: number; y: number; cx: number; cy: number; moved: boolean } | null = null;
  #running = false;
  /** Where each hero was last drawn and which way it looks: heroes face the way they last walked. */
  readonly #heroFacing = new Map<string, { x: number; facing: 1 | -1 }>();

  constructor(
    canvas: HTMLCanvasElement,
    content: Content,
    assets: AssetStore,
    sprites: SpriteDrawer,
  ) {
    this.canvas = canvas;
    this.#renderer = new Renderer(canvas);
    this.#content = content;
    this.#assets = assets;
    this.#sprites = sprites;
    this.#tileSize = content.rules.tileSize;
    this.#bindInput();
  }

  setScene(scene: MapScene): void {
    this.#scene = scene;
  }

  get camera(): Readonly<{ x: number; y: number; zoom: number }> {
    return this.#camera;
  }

  /** Visible area in tiles, for the minimap frame. */
  get viewport(): { x: number; y: number; width: number; height: number } {
    const ts = this.#tileSize * this.#camera.zoom;
    return {
      x: this.#camera.x / this.#tileSize,
      y: this.#camera.y / this.#tileSize,
      width: this.canvas.clientWidth / ts,
      height: this.canvas.clientHeight / ts,
    };
  }

  start(): void {
    if (this.#running) return;
    this.#running = true;
    const loop = () => {
      if (!this.#running) return;
      this.#render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  stop(): void {
    this.#running = false;
  }

  centerOn(x: number, y: number): void {
    const ts = this.#tileSize;
    const z = this.#camera.zoom;
    this.#camera.x = x * ts + ts / 2 - this.canvas.clientWidth / z / 2;
    this.#camera.y = y * ts + ts / 2 - this.canvas.clientHeight / z / 2;
    this.#clamp();
  }

  /** Re-centres only when the tile nears the edge of the view. */
  follow(x: number, y: number): void {
    const ts = this.#tileSize;
    const z = this.#camera.zoom;
    const sx = (x * ts - this.#camera.x) * z;
    const sy = (y * ts - this.#camera.y) * z;
    const margin = 160;
    if (
      sx < margin ||
      sy < margin ||
      sx > this.canvas.clientWidth - margin ||
      sy > this.canvas.clientHeight - margin
    )
      this.centerOn(x, y);
  }

  panBy(dx: number, dy: number): void {
    this.#camera.x += dx;
    this.#camera.y += dy;
    this.#clamp();
  }

  zoomBy(
    factor: number,
    anchorX = this.canvas.clientWidth / 2,
    anchorY = this.canvas.clientHeight / 2,
  ): void {
    const old = this.#camera.zoom;
    const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, old * factor));
    if (zoom === old) return;
    const wx = this.#camera.x + anchorX / old;
    const wy = this.#camera.y + anchorY / old;
    this.#camera.zoom = zoom;
    this.#camera.x = wx - anchorX / zoom;
    this.#camera.y = wy - anchorY / zoom;
    this.#clamp();
  }

  #clamp(): void {
    const scene = this.#scene;
    if (!scene) return;
    const ts = this.#tileSize;
    const z = this.#camera.zoom;
    const vw = this.canvas.clientWidth / z;
    const vh = this.canvas.clientHeight / z;
    const ww = scene.state.width * ts;
    const wh = scene.state.height * ts;
    const pad = 120 / z; // a little room so HUD panels never hide the map's edge
    this.#camera.x =
      ww + pad * 2 < vw ? (ww - vw) / 2 : Math.max(-pad, Math.min(ww - vw + pad, this.#camera.x));
    this.#camera.y =
      wh + pad * 2 < vh ? (wh - vh) / 2 : Math.max(-pad, Math.min(wh - vh + pad, this.#camera.y));
    this.cameraMoved.dispatch();
  }

  #tileAt(event: PointerEvent | WheelEvent): Tile | null {
    const scene = this.#scene;
    if (!scene) return null;
    const box = this.canvas.getBoundingClientRect();
    const z = this.#camera.zoom;
    const x = Math.floor(((event.clientX - box.left) / z + this.#camera.x) / this.#tileSize);
    const y = Math.floor(((event.clientY - box.top) / z + this.#camera.y) / this.#tileSize);
    return x >= 0 && y >= 0 && x < scene.state.width && y < scene.state.height ? { x, y } : null;
  }

  #bindInput(): void {
    const c = this.canvas;
    c.addEventListener("pointerdown", (e) => {
      this.#drag = {
        x: e.clientX,
        y: e.clientY,
        cx: this.#camera.x,
        cy: this.#camera.y,
        moved: false,
      };
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener("pointermove", (e) => {
      const drag = this.#drag;
      if (drag) {
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (Math.hypot(dx, dy) > 7) drag.moved = true;
        if (drag.moved) {
          c.classList.add("is-dragging");
          this.#camera.x = drag.cx - dx / this.#camera.zoom;
          this.#camera.y = drag.cy - dy / this.#camera.zoom;
          this.#clamp();
          return;
        }
      }
      const tile = this.#tileAt(e);
      if (tile?.x !== this.#hover?.x || tile?.y !== this.#hover?.y) {
        this.#hover = tile;
        this.hovered.dispatch(tile);
      }
    });
    c.addEventListener("pointerup", (e) => {
      const drag = this.#drag;
      this.#drag = null;
      c.classList.remove("is-dragging");
      if (!drag || drag.moved) return;
      const tile = this.#tileAt(e);
      if (tile) this.clicked.dispatch(tile);
    });
    c.addEventListener("pointerleave", () => {
      this.#hover = null;
      this.hovered.dispatch(null);
    });
    c.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const box = c.getBoundingClientRect();
        this.zoomBy(Math.exp(-e.deltaY * 0.0015), e.clientX - box.left, e.clientY - box.top);
      },
      { passive: false },
    );
  }

  #objectTexture(object: MapObject): HTMLCanvasElement {
    const content = this.#content;
    const owner = object.kind === "castle" || object.kind === "mine" ? object.owner : null;
    const key =
      object.kind === "castle"
        ? `castle:${object.faction}:${owner}`
        : object.kind === "mine"
          ? `mine:${object.resource}:${owner}`
          : object.kind === "pile"
            ? `pile:${object.resource}`
            : object.kind;
    let texture = this.#objectTextures.get(key);
    if (!texture) {
      const faction = object.kind === "castle" ? content.factions[object.faction] : undefined;
      texture = bakeObject(object, {
        flag:
          owner === null
            ? object.kind === "castle"
              ? canvasTheme().neutral
              : null
            : playerColor(owner),
        ...(faction
          ? { stone: faction.castleStone, arms: faction.heraldry, townStyle: faction.townStyle }
          : {}),
      });
      this.#objectTextures.set(key, texture);
    }
    return texture;
  }

  #ensureTerrain(state: GameState): TerrainTextures {
    const key = `${state.seed}:${state.width}x${state.height}`;
    if (this.#terrain?.key === key) return this.#terrain;
    const r = this.#renderer;
    const ts = this.#tileSize;
    const ground = bakeTerrain({
      terrain: state.terrain,
      width: state.width,
      height: state.height,
      tileSize: ts,
      defs: this.#content.terrain,
      tiles: this.#content.terrain.map((t) => this.#assets.image(t.tile)),
      seed: state.seed,
    });
    this.#terrain = {
      key,
      ground: r.texture(ground, true),
      unknown: r.texture(bakeUnknown(state.width * ts, state.height * ts, state.seed), true),
    };
    return this.#terrain;
  }

  #marker = (() => {
    const make = (color: string) => {
      const c = makeCanvas(24, 24);
      const g = context2d(c);
      g.fillStyle = "rgba(10,8,6,.85)";
      disc(g, 12, 12, 9);
      g.fillStyle = color;
      disc(g, 12, 12, 6);
      return c;
    };
    return { today: make("#f0d48f"), later: make("#ec6352") };
  })();

  #fogEdge = fogEdge(40);

  #render(): void {
    const r = this.#renderer;
    const scene = this.#scene;
    r.begin(canvasTheme().mapBackground);
    if (!scene) {
      r.end();
      return;
    }
    const { state, viewer } = scene;
    const ts = this.#tileSize;
    const z = this.#camera.zoom;
    const terrain = this.#ensureTerrain(state);
    r.view(-this.#camera.x, -this.#camera.y, z);
    r.draw(terrain.ground, 0, 0, state.width * ts, state.height * ts);

    const vw = this.canvas.clientWidth / z;
    const vh = this.canvas.clientHeight / z;
    const x0 = Math.max(0, Math.floor(this.#camera.x / ts) - 2);
    const y0 = Math.max(0, Math.floor(this.#camera.y / ts) - 1);
    const x1 = Math.min(state.width - 1, Math.floor((this.#camera.x + vw) / ts) + 2);
    const y1 = Math.min(state.height - 1, Math.floor((this.#camera.y + vh) / ts) + 3);
    const now = performance.now() / 1000;

    // Objects and heroes, back to front.
    type Item = { y: number; z: number; draw: () => void };
    const items: Item[] = [];
    for (const o of state.objects) {
      if (o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1) continue;
      if (o.kind === "monster") {
        const phase = ((o.x * 7 + o.y * 3) % 10) / 10;
        items.push({
          y: o.y,
          z: 0,
          draw: () =>
            this.#sprites.draw(
              r,
              { kind: "unit", id: o.unit },
              {
                x: o.x * ts + ts / 2,
                footY: o.y * ts + ts * 0.92,
                size: 36,
                facing: -1,
                clip: "idle",
                time: now + phase,
              },
            ),
        });
      } else {
        const tex = r.texture(this.#objectTexture(o));
        items.push({
          y: o.y,
          z: 0,
          draw: () =>
            r.draw(
              tex,
              o.x * ts - OBJECT_CELL.originX,
              o.y * ts - OBJECT_CELL.originY,
              OBJECT_CELL.world,
              OBJECT_CELL.world,
            ),
        });
      }
    }
    for (const h of state.heroes) {
      if (!h || (h.owner !== viewer && !isSeen(state, viewer, h.x, h.y))) continue;
      const walking = scene.walking === h;
      items.push({
        y: h.y,
        z: 1,
        draw: () => {
          this.#heroRing(r, h);
          this.#sprites.draw(
            r,
            { kind: "hero", id: h.id, owner: h.owner },
            {
              x: h.x * ts + ts / 2,
              footY: h.y * ts + ts * 0.92,
              size: 40,
              facing: this.#facingOf(h),
              clip: walking ? "walk" : "idle",
              time: now + h.owner * 0.37,
            },
          );
        },
      });
    }
    items.sort((a, b) => a.y - b.y || a.z - b.z);
    for (const item of items) item.draw();

    this.#drawRoute(r, scene);

    // Fog of war with feathered edges.
    const edge = r.texture(this.#fogEdge);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        if (!isSeen(state, viewer, x, y)) {
          r.draw(terrain.unknown, x * ts, y * ts, ts, ts, { source: [x * ts, y * ts, ts, ts] });
          continue;
        }
        for (const [dx, dy, rotation] of [
          [-1, 0, 0],
          [1, 0, Math.PI],
          [0, -1, Math.PI / 2],
          [0, 1, -Math.PI / 2],
        ] as const) {
          const nx = x + dx;
          const ny = y + dy;
          if (
            nx >= 0 &&
            ny >= 0 &&
            nx < state.width &&
            ny < state.height &&
            !isSeen(state, viewer, nx, ny)
          )
            r.draw(edge, x * ts, y * ts, ts, ts, { rotation });
        }
      }

    if (this.#hover) this.#drawHover(r, this.#hover);
    r.end();
  }

  #facingOf(hero: Hero): 1 | -1 {
    const key = `${hero.owner}:${hero.id}`;
    const last = this.#heroFacing.get(key);
    const facing: 1 | -1 =
      last && hero.x !== last.x
        ? hero.x < last.x
          ? -1
          : 1
        : (last?.facing ?? (hero.owner ? -1 : 1));
    this.#heroFacing.set(key, { x: hero.x, facing });
    return facing;
  }

  #heroRing(r: Renderer, hero: Hero): void {
    const ts = this.#tileSize;
    const [cr, cg, cb] = hexToRgb(playerColor(hero.owner));
    r.rect(hero.x * ts + 6, hero.y * ts + ts * 0.86, ts - 12, 3, [cr, cg, cb, 0.85]);
    // The hero the viewer will move gets a gold marker that pulses.
    const state = this.#scene?.state;
    if (state && hero.owner === this.#scene?.viewer && activeHero(state, hero.owner) === hero) {
      const pulse = 0.55 + 0.35 * Math.sin(performance.now() / 260);
      r.rect(hero.x * ts + 3, hero.y * ts + ts * 0.86 + 3, ts - 6, 2, [0.95, 0.8, 0.45, pulse]);
    }
  }

  #drawRoute(r: Renderer, scene: MapScene): void {
    const ts = this.#tileSize;
    const last = scene.route.length - 1;
    scene.route.forEach((step, i) => {
      const cx = step.x * ts + ts / 2;
      const cy = step.y * ts + ts / 2;
      if (i < last) {
        r.draw(
          r.texture(step.today ? this.#marker.today : this.#marker.later),
          cx - 6,
          cy - 6,
          12,
          12,
        );
        return;
      }
      const color: Rgba = step.today ? [0.94, 0.83, 0.56, 1] : [0.93, 0.39, 0.32, 1];
      const s = ts * 0.24;
      r.line(cx - s, cy - s, cx + s, cy + s, 5, [0.04, 0.03, 0.02, 0.9]);
      r.line(cx + s, cy - s, cx - s, cy + s, 5, [0.04, 0.03, 0.02, 0.9]);
      r.line(cx - s, cy - s, cx + s, cy + s, 3, color);
      r.line(cx + s, cy - s, cx - s, cy + s, 3, color);
    });
  }

  #drawHover(r: Renderer, tile: Tile): void {
    const ts = this.#tileSize;
    const x = tile.x * ts;
    const y = tile.y * ts;
    const c: Rgba = [0.94, 0.83, 0.56, 0.85];
    const w = 2;
    const l = ts * 0.3;
    // Corner brackets read more cleanly than a full box over busy terrain.
    for (const [cx, cy, sx, sy] of [
      [x, y, 1, 1],
      [x + ts, y, -1, 1],
      [x, y + ts, 1, -1],
      [x + ts, y + ts, -1, -1],
    ] as const) {
      r.rect(sx > 0 ? cx : cx - l, sy > 0 ? cy : cy - w, l, w, c);
      r.rect(sx > 0 ? cx : cx - w, sy > 0 ? cy : cy - l, w, l, c);
    }
  }
}
