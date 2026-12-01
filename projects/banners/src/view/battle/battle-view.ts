import type { ClipName, Content } from "../../content/types";
import type { BattlePresenter } from "../../controller/ports";
import { sleep, tween } from "../../core/async";
import { mulberry32 } from "../../core/random";
import { Signal } from "../../core/signal";
import { type Hex, hexDistance, hexFromKey, hexKey } from "../../model/battle/hex";
import type { BattleStack, BattleState, SpellResult, StrikeResult } from "../../model/battle/state";
import { bakeBattlefield, bakeObstacle, OBSTACLES } from "../art/battlefield";
import { context2d, makeCanvas } from "../art/ink";
import { hexToRgb, Renderer, type Rgba, type Texture } from "../gl/renderer";
import type { SpriteDrawer } from "../sprites";
import { canvasTheme, playerColor } from "../theme";

export interface FieldScene {
  state: BattleState;
  /** Hexes the current stack can move to, when the player here commands it. */
  reach: Set<number> | null;
  /** Hex the pointer would strike from, for melee previews. */
  strikeFrom: number | null;
  /** Hex under the pointer. */
  hover: Hex | null;
}

export interface HexPointer extends Hex {
  /** Pointer position in canvas pixels. */
  x: number;
  y: number;
}

interface StackOverride {
  x: number;
  y: number;
  clip: ClipName;
  since: number;
  /** Which way the stack looks while overridden; its side's home facing otherwise. */
  facing?: Facing;
  /** Kept until the model shows the stack at this hex (mirrors get the position later). */
  until?: number;
}

interface Floater {
  hex: Hex;
  text: string;
  color: string;
  since: number;
}

type Facing = 1 | -1;

/** Faces right unless the target lies to the left; keeps `fallback` when straight up or down. */
const faceToward = (fromX: number, toX: number, fallback: Facing): Facing =>
  toX < fromX - 0.5 ? -1 : toX > fromX + 0.5 ? 1 : fallback;

const homeFacing = (stack: BattleStack): Facing => (stack.side ? -1 : 1);

const HEX_KINDS = ["grid", "reach", "hover", "current", "strike"] as const;
type HexKind = (typeof HEX_KINDS)[number];

/**
 * The battlefield canvas: hexes, stacks, effects. Implements the battle presenter port, so the
 * controller can await each animation.
 */
export class BattleFieldView implements BattlePresenter {
  readonly pointerMoved = new Signal<HexPointer | null>();
  readonly pointerClicked = new Signal<HexPointer>();

  readonly canvas: HTMLCanvasElement;
  readonly #renderer: Renderer;
  readonly #sprites: SpriteDrawer;
  readonly #content: Content;
  #scene: FieldScene | null = null;
  #geometry = { radius: 30, hexWidth: 52, offsetX: 0, offsetY: 0 };
  #background: { key: string; texture: Texture } | null = null;
  #hexTextures = new Map<string, Texture>();
  #obstacles: Texture[] | null = null;
  #overrides = new Map<number, StackOverride>();
  #deaths = new Map<number, number>();
  #hurt = new Map<number, number>();
  #floaters: Floater[] = [];
  #projectile: { from: Hex; to: Hex; since: number } | null = null;
  #zap: { target: Hex; color: string; since: number; seed: number } | null = null;
  #running = false;

  constructor(canvas: HTMLCanvasElement, content: Content, sprites: SpriteDrawer) {
    this.canvas = canvas;
    this.#renderer = new Renderer(canvas);
    this.#content = content;
    this.#sprites = sprites;
    canvas.addEventListener("pointermove", (e) => this.pointerMoved.dispatch(this.#pick(e)));
    canvas.addEventListener("pointerleave", () => this.pointerMoved.dispatch(null));
    canvas.addEventListener("pointerup", (e) => {
      const hex = this.#pick(e);
      if (hex) this.pointerClicked.dispatch(hex);
    });
  }

  setScene(scene: FieldScene | null): void {
    if (scene?.state !== this.#scene?.state && scene?.state.seed !== this.#scene?.state.seed) {
      this.#overrides.clear();
      this.#deaths.clear();
      this.#hurt.clear();
      this.#floaters = [];
    }
    this.#scene = scene;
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

  /** Centre of a hex in canvas pixels. */
  hexCenter = (col: number, row: number): { x: number; y: number } => {
    const { radius, hexWidth, offsetX, offsetY } = this.#geometry;
    return {
      x: offsetX + hexWidth * (col + 0.5 * (row & 1)) + hexWidth / 2,
      y: offsetY + radius + row * radius * 1.5,
    };
  };

  #layout(state: BattleState): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const s3 = Math.sqrt(3);
    const radius =
      Math.min(w / ((state.columns + 0.5) * s3), h / ((state.rows - 1) * 1.5 + 2.6)) * 0.94;
    const hexWidth = s3 * radius;
    this.#geometry = {
      radius,
      hexWidth,
      offsetX: (w - (state.columns + 0.5) * hexWidth) / 2,
      offsetY: (h - ((state.rows - 1) * 1.5 * radius + 2 * radius)) / 2 + radius * 0.2,
    };
  }

  #pick(e: PointerEvent): HexPointer | null {
    const state = this.#scene?.state;
    if (!state) return null;
    const box = this.canvas.getBoundingClientRect();
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    let best: HexPointer | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (let row = 0; row < state.rows; row++)
      for (let col = 0; col < state.columns; col++) {
        const c = this.hexCenter(col, row);
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < bestDistance) {
          bestDistance = d;
          best = { col, row, x, y };
        }
      }
    return bestDistance < this.#geometry.radius ? best : null;
  }

  // ---------- BattlePresenter: each animation resolves when it is done

  async move(stack: BattleStack, path: Hex[]): Promise<void> {
    let from = this.hexCenter(stack.col, stack.row);
    let facing = homeFacing(stack);
    let at: Hex = stack;
    for (const hex of path) {
      const to = this.hexCenter(hex.col, hex.row);
      const start = from;
      facing = faceToward(start.x, to.x, facing);
      const stepFacing = facing;
      // A flyer's one long hop rises in an arc and takes longer the farther it goes.
      const hops = hexDistance(at, hex);
      const rise = hops > 1 ? this.#geometry.radius * (0.6 + hops * 0.25) : 0;
      at = hex;
      await tween(110 * Math.max(1, hops * 0.7), (t) =>
        this.#overrides.set(stack.id, {
          x: start.x + (to.x - start.x) * t,
          y: start.y + (to.y - start.y) * t - Math.sin(t * Math.PI) * rise,
          clip: "walk",
          since: 0,
          facing: stepFacing,
        }),
      );
      from = to;
    }
    const end = path[path.length - 1];
    if (end)
      this.#overrides.set(stack.id, {
        ...from,
        clip: "idle",
        since: 0,
        until: hexKey(this.#scene?.state.columns ?? 1, end.col, end.row),
      });
  }

  async attack(attacker: BattleStack, target: BattleStack, ranged: boolean): Promise<void> {
    const at = this.hexCenter(attacker.col, attacker.row);
    const facing = faceToward(at.x, this.hexCenter(target.col, target.row).x, homeFacing(attacker));
    const now = performance.now();
    if (ranged) {
      this.#overrides.set(attacker.id, { ...at, clip: "shoot", since: now, facing });
      await sleep(380);
      this.#projectile = { from: attacker, to: target, since: performance.now() };
      await sleep(260);
      this.#projectile = null;
      this.#overrides.delete(attacker.id);
      return;
    }
    const lunge = this.#geometry.radius * 0.25 * facing;
    this.#overrides.set(attacker.id, {
      x: at.x + lunge,
      y: at.y,
      clip: "attack",
      since: now,
      facing,
    });
    await sleep(240);
  }

  async impact(result: StrikeResult): Promise<void> {
    const target = this.#scene?.state.stacks[result.target];
    if (target) {
      if (!result.evaded) this.#hurt.set(target.id, performance.now());
      this.#floaters.push({
        hex: { col: target.col, row: target.row },
        text: result.evaded ? "Miss" : `${result.deathblow ? "Deathblow −" : "−"}${result.damage}`,
        color: result.evaded ? "#cfd8e0" : result.deathblow ? "#ff7a5a" : "#ffd27a",
        since: performance.now(),
      });
    }
    const attacker = this.#scene?.state.stacks[result.attacker];
    if (attacker && result.drained)
      this.#floaters.push({
        hex: { col: attacker.col, row: attacker.row },
        text: `+${result.drained}`,
        color: "#9ff07a",
        since: performance.now(),
      });
    await sleep(320);
    this.#overrides.delete(result.attacker);
  }

  async spell(result: SpellResult): Promise<void> {
    const spell = this.#content.spells[result.spell];
    if (!spell) return;
    const harm = spell.effect === "damage";
    const curse = spell.effect === "slow" || spell.effect === "weakness";
    const heal = spell.effect === "heal" || spell.effect === "resurrect";
    const color = harm ? "#bfe4ff" : curse ? "#c9a0ff" : heal ? "#9ff07a" : "#ffd98a";
    // The first target gets the full bolt; leaps and mass casts follow quickly.
    for (const [i, hit] of result.hits.entries()) {
      const target = this.#scene?.state.stacks[hit.target];
      if (!target) continue;
      this.#zap = {
        target,
        color,
        since: performance.now(),
        seed: Math.floor(Math.random() * 1e6),
      };
      await sleep(i === 0 ? 380 : 170);
      if (harm) this.#hurt.set(target.id, performance.now());
      this.#floaters.push({
        hex: { col: target.col, row: target.row },
        text: harm
          ? `−${hit.amount}`
          : spell.effect === "heal"
            ? `+${hit.amount}`
            : spell.effect === "resurrect"
              ? `+${hit.amount} risen`
              : spell.name,
        color,
        since: performance.now(),
      });
    }
    this.#zap = null;
    await sleep(200);
  }

  pause(ms: number): Promise<void> {
    return sleep(ms);
  }

  // ---------- drawing

  #hexTexture(kind: HexKind): Texture {
    const radius = Math.round(this.#geometry.radius);
    const key = `${kind}:${radius}`;
    let texture = this.#hexTextures.get(key);
    if (texture) return texture;
    const size = radius * 2 + 6;
    const c = makeCanvas(size * 2, size * 2);
    const g = context2d(c);
    g.scale(2, 2);
    const r = kind === "strike" ? radius * 0.8 : radius * 0.96;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 180) * (60 * i - 30);
      const px = size / 2 + r * Math.cos(a);
      const py = size / 2 + r * Math.sin(a);
      if (i) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.closePath();
    if (kind === "grid") {
      g.strokeStyle = "rgba(20,14,8,.28)";
      g.lineWidth = 1;
      g.stroke();
    } else if (kind === "reach") {
      g.fillStyle = "rgba(255,240,200,.20)";
      g.fill();
      g.strokeStyle = "rgba(255,240,200,.35)";
      g.lineWidth = 1;
      g.stroke();
    } else if (kind === "hover") {
      g.strokeStyle = "rgba(255,246,214,.95)";
      g.lineWidth = 2.2;
      g.stroke();
    } else if (kind === "current") {
      g.fillStyle = "rgba(240,212,143,.18)";
      g.fill();
      g.strokeStyle = "#f0d48f";
      g.lineWidth = 2.5;
      g.stroke();
    } else {
      g.fillStyle = "rgba(236,99,82,.45)";
      g.fill();
    }
    texture = this.#renderer.texture(c);
    this.#hexTextures.set(key, texture);
    return texture;
  }

  #drawHex(kind: HexKind, col: number, row: number): void {
    const t = this.#hexTexture(kind);
    const { x, y } = this.hexCenter(col, row);
    const s = t.width / 2;
    this.#renderer.draw(t, x - s / 2, y - s / 2, s, s);
  }

  #render(): void {
    const r = this.#renderer;
    const scene = this.#scene;
    r.begin(canvasTheme().battleBackground);
    if (!scene) {
      r.end();
      return;
    }
    const { state } = scene;
    this.#layout(state);
    const now = performance.now();

    const bgKey = `${Math.round(r.width)}x${Math.round(r.height)}:${state.seed}`;
    if (this.#background?.key !== bgKey)
      this.#background = {
        key: bgKey,
        texture: r.texture(
          bakeBattlefield(
            Math.max(1, Math.round(r.width)),
            Math.max(1, Math.round(r.height)),
            state.seed,
          ),
          true,
        ),
      };
    r.draw(this.#background.texture, 0, 0, r.width, r.height);

    for (let row = 0; row < state.rows; row++)
      for (let col = 0; col < state.columns; col++)
        this.#drawHex(
          scene.reach?.has(hexKey(state.columns, col, row)) ? "reach" : "grid",
          col,
          row,
        );
    if (scene.hover) this.#drawHex("hover", scene.hover.col, scene.hover.row);
    if (scene.strikeFrom !== null) {
      const h = hexFromKey(state.columns, scene.strikeFrom);
      this.#drawHex("strike", h.col, h.row);
    }

    this.#obstacles ??= OBSTACLES.map((k) => r.texture(bakeObstacle(k)));
    const R = this.#geometry.radius;
    for (const key of state.obstacles) {
      const h = hexFromKey(state.columns, key);
      const p = this.hexCenter(h.col, h.row);
      const size = R * (key % 3 === 2 ? 2.2 : 1.7);
      const tex = this.#obstacles[key % 3];
      if (tex) r.draw(tex, p.x - size / 2, p.y - size * 0.8, size, size);
    }

    // Fallen stacks lie under the living.
    for (const s of state.stacks) {
      if (s.count > 0) continue;
      if (!this.#deaths.has(s.id)) this.#deaths.set(s.id, now);
      const p = this.hexCenter(s.col, s.row);
      this.#sprites.draw(
        r,
        { kind: "unit", id: s.unit },
        {
          x: p.x,
          footY: p.y + R * 0.55,
          size: R * 1.85,
          facing: homeFacing(s),
          clip: "death",
          time: (now - (this.#deaths.get(s.id) ?? now)) / 1000,
          alpha: 0.9,
        },
      );
    }

    const current = state.current;
    const living = state.stacks.filter((s) => s.count > 0);
    const positionOf = (s: BattleStack) => {
      const o = this.#overrides.get(s.id);
      if (o?.until !== undefined && o.until === hexKey(state.columns, s.col, s.row))
        this.#overrides.delete(s.id);
      return (
        this.#overrides.get(s.id) ?? {
          ...this.hexCenter(s.col, s.row),
          clip: null,
          since: 0,
          facing: undefined,
        }
      );
    };
    const placed = living.map((s) => ({ s, p: positionOf(s) })).sort((a, b) => a.p.y - b.p.y);
    for (const { s, p } of placed) {
      if (s.id === current) this.#drawHex("current", s.col, s.row);
      const facing = p.facing ?? homeFacing(s);
      const hurtAt = this.#hurt.get(s.id);
      const clip: ClipName =
        p.clip ?? (hurtAt && now - hurtAt < 420 ? "hurt" : s.defending ? "defend" : "idle");
      const since = p.clip ? p.since : clip === "hurt" ? (hurtAt ?? now) : 0;
      const time = since ? (now - since) / 1000 : now / 1000 + s.slot * 0.21 + s.side * 0.5;
      this.#sprites.draw(
        r,
        { kind: "unit", id: s.unit },
        { x: p.x, footY: p.y + R * 0.55, size: R * 1.85, facing, clip, time },
      );
      this.#badge(r, s, p.x + facing * R * 0.38, p.y + R * 0.52);
    }

    this.#drawEffects(r, now);
    r.end();
  }

  #badge(r: Renderer, stack: BattleStack, x: number, y: number): void {
    const R = this.#geometry.radius;
    const px = Math.max(11, R * 0.34);
    const label = r.text(
      String(stack.count),
      `700 ${Math.round(px)}px ${canvasTheme().fontUi}`,
      "#fff",
    );
    const w = Math.max(label.width + 2, R * 0.6);
    const h = R * 0.42;
    const bx = x - w / 2;
    const owner = this.#scene?.state.sides[stack.side].owner ?? null;
    const [cr, cg, cb] = hexToRgb(playerColor(owner));
    r.rect(bx - 1.5, y - 1.5, w + 3, h + 3, [0.05, 0.04, 0.03, 0.9]);
    r.rect(bx, y, w, h, [cr * 0.7, cg * 0.7, cb * 0.7, 1]);
    r.rect(bx, y, w, 2, [cr, cg, cb, 1]);
    if (stack.defending) r.rect(bx, y + h - 2, w, 2, [0.94, 0.83, 0.56, 1]);
    r.draw(label, x - label.width / 2, y + h / 2 - label.height / 2, label.width, label.height);
  }

  #drawEffects(r: Renderer, now: number): void {
    const R = this.#geometry.radius;
    const projectile = this.#projectile;
    if (projectile) {
      const a = this.hexCenter(projectile.from.col, projectile.from.row);
      const b = this.hexCenter(projectile.to.col, projectile.to.row);
      const t = Math.min(1, (now - projectile.since) / 250);
      const x = a.x + (b.x - a.x) * t;
      const y = a.y - R * 0.5 + (b.y - a.y) * t - Math.sin(t * Math.PI) * R;
      r.line(x - 10 * Math.sign(b.x - a.x || 1), y, x, y, 2.5, [0.2, 0.14, 0.08, 1]);
      r.rect(x - 2, y - 2, 4, 4, [0.92, 0.92, 0.9, 1]);
    }
    const zap = this.#zap;
    if (zap) {
      const p = this.hexCenter(zap.target.col, zap.target.row);
      const k = (now - zap.since) / 380;
      const [cr, cg, cb] = hexToRgb(zap.color);
      const color: Rgba = [cr, cg, cb, 1 - k * 0.6];
      const rng = mulberry32(zap.seed + Math.floor(k * 6));
      let zx = p.x;
      let zy = 0;
      while (zy < p.y) {
        const ny = Math.min(p.y, zy + R * 0.6);
        const nx = p.x + (rng() - 0.5) * R * 0.8;
        r.line(zx, zy, nx, ny, 3, color);
        zx = nx;
        zy = ny;
      }
    }
    this.#floaters = this.#floaters.filter((f) => now - f.since < 1100);
    for (const f of this.#floaters) {
      const p = this.hexCenter(f.hex.col, f.hex.row);
      const k = (now - f.since) / 1100;
      r.label(f.text, p.x, p.y - R * 0.9 - k * 30, Math.max(15, R * 0.5), f.color, {
        weight: 800,
        stroke: "rgba(0,0,0,.85)",
        alpha: 1 - k,
      });
    }
  }
}
