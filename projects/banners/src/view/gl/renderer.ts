/**
 * A minimal batched WebGL sprite renderer (WebGL2 with a WebGL1 fallback).
 * Coordinates are CSS pixels; `view()` applies a camera translate and zoom on the CPU.
 * Textures are baked from canvases or images and cached per source object.
 */

const VERTEX = `attribute vec2 a_pos;attribute vec2 a_uv;attribute vec4 a_col;
uniform vec2 u_res;varying vec2 v_uv;varying vec4 v_col;
void main(){vec2 p=a_pos/u_res*2.0-1.0;gl_Position=vec4(p.x,-p.y,0.0,1.0);v_uv=a_uv;v_col=a_col;}`;
const FRAGMENT = `precision mediump float;uniform sampler2D u_tex;varying vec2 v_uv;varying vec4 v_col;
void main(){gl_FragColor=texture2D(u_tex,v_uv)*v_col;}`;
const FLOATS_PER_VERTEX = 8;
const MAX_QUADS = 6000;

export type Rgb = [number, number, number];
export type Rgba = [number, number, number, number];
type Source = HTMLCanvasElement | HTMLImageElement | ImageBitmap;

export interface Texture {
  handle: WebGLTexture;
  width: number;
  height: number;
}

export interface DrawOptions {
  flip?: boolean;
  alpha?: number;
  tint?: Rgb;
  /** Rotation in radians about the box centre. */
  rotation?: number;
  /** Source rectangle in texels: [x, y, w, h]. */
  source?: [number, number, number, number];
}

export function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export class Renderer {
  readonly canvas: HTMLCanvasElement;
  /** Drawing size in CSS pixels, updated by `begin()`. */
  width = 0;
  height = 0;

  readonly #gl: WebGLRenderingContext;
  readonly #resolution: WebGLUniformLocation | null;
  readonly #buffer: WebGLBuffer;
  readonly #data = new Float32Array(MAX_QUADS * 6 * FLOATS_PER_VERTEX);
  readonly #textures = new WeakMap<Source, Texture>();
  readonly #labels = new Map<string, Texture>();
  readonly #white: Texture;
  #quads = 0;
  #bound: Texture | null = null;
  #tx = 0;
  #ty = 0;
  #scale = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const options = { alpha: false, antialias: true, premultipliedAlpha: true };
    const gl = (canvas.getContext("webgl2", options) ??
      canvas.getContext("webgl", options)) as WebGLRenderingContext | null;
    if (!gl) throw new Error("WebGL is not available in this browser");
    this.#gl = gl;

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("Could not create a shader");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error");
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw new Error(gl.getProgramInfoLog(program) ?? "Link error");
    gl.useProgram(program);

    this.#resolution = gl.getUniformLocation(program, "u_res");
    this.#buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.#data.byteLength, gl.DYNAMIC_DRAW);
    const attribute = (name: string, size: number, offset: number) => {
      const location = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(location);
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, FLOATS_PER_VERTEX * 4, offset * 4);
    };
    attribute("a_pos", 2, 0);
    attribute("a_uv", 2, 2);
    attribute("a_col", 4, 4);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    const white = document.createElement("canvas");
    white.width = white.height = 2;
    const wg = white.getContext("2d");
    if (wg) {
      wg.fillStyle = "#fff";
      wg.fillRect(0, 0, 2, 2);
    }
    this.#white = this.texture(white);
  }

  /** Uploads a canvas or image (cached per source). Pass `dirty` to re-upload it. */
  texture(source: Source, dirty = false): Texture {
    const gl = this.#gl;
    let texture = this.#textures.get(source);
    if (texture && !dirty) return texture;
    if (!texture) {
      texture = { handle: gl.createTexture(), width: source.width, height: source.height };
      this.#textures.set(source, texture);
    }
    texture.width = source.width;
    texture.height = source.height;
    this.#upload(texture.handle, source);
    if (this.#bound === texture) this.#bound = null;
    return texture;
  }

  #upload(handle: WebGLTexture, source: TexImageSource): void {
    const gl = this.#gl;
    gl.bindTexture(gl.TEXTURE_2D, handle);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  /** Text rendered once into a texture and cached. */
  text(value: string, font: string, color: string, stroke?: string): Texture {
    const key = `${value}|${font}|${color}|${stroke ?? ""}`;
    const cached = this.#labels.get(key);
    if (cached) return cached;
    if (this.#labels.size > 400) {
      for (const t of this.#labels.values()) this.#gl.deleteTexture(t.handle);
      this.#labels.clear();
    }
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    if (!g) throw new Error("2D canvas unavailable");
    const scale = 2;
    g.font = font;
    const width = Math.ceil(g.measureText(value).width) + 8;
    const size = Number(/(\d+)px/.exec(font)?.[1] ?? 16);
    const height = Math.ceil(size * 1.4) + 6;
    c.width = width * scale;
    c.height = height * scale;
    g.scale(scale, scale);
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (stroke) {
      g.lineWidth = 3;
      g.lineJoin = "round";
      g.strokeStyle = stroke;
      g.strokeText(value, width / 2, height / 2);
    }
    g.fillStyle = color;
    g.fillText(value, width / 2, height / 2);
    const texture: Texture = { handle: this.#gl.createTexture(), width, height };
    this.#upload(texture.handle, c);
    this.#labels.set(key, texture);
    this.#bound = null;
    return texture;
  }

  /** Starts a frame: matches the canvas to its CSS size and clears it. */
  begin(clear: Rgb): void {
    const gl = this.#gl;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    const w = Math.max(1, Math.round(this.width * dpr));
    const h = Math.max(1, Math.round(this.height * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(clear[0], clear[1], clear[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.#quads = 0;
    this.#bound = null;
    this.view(0, 0, 1);
  }

  /** Camera: world point p is drawn at (p + translate) * scale. */
  view(tx: number, ty: number, scale: number): void {
    this.flush();
    this.#tx = tx;
    this.#ty = ty;
    this.#scale = scale;
  }

  get scale(): number {
    return this.#scale;
  }

  end(): void {
    this.flush();
  }

  flush(): void {
    if (!this.#quads || !this.#bound) {
      this.#quads = 0;
      return;
    }
    const gl = this.#gl;
    gl.bindTexture(gl.TEXTURE_2D, this.#bound.handle);
    gl.uniform2f(this.#resolution, this.width, this.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.#buffer);
    gl.bufferSubData(
      gl.ARRAY_BUFFER,
      0,
      this.#data.subarray(0, this.#quads * 6 * FLOATS_PER_VERTEX),
    );
    gl.drawArrays(gl.TRIANGLES, 0, this.#quads * 6);
    this.#quads = 0;
  }

  #quad(
    texture: Texture,
    corners: [number, number][],
    u0: number,
    v0: number,
    u1: number,
    v1: number,
    color: Rgba,
  ): void {
    if (this.#bound !== texture) {
      this.flush();
      this.#bound = texture;
    }
    if (this.#quads >= MAX_QUADS) this.flush();
    const [r, g, b, a] = color;
    const d = this.#data;
    const uv: [number, number][] = [
      [u0, v0],
      [u1, v0],
      [u1, v1],
      [u0, v1],
    ];
    let o = this.#quads * 6 * FLOATS_PER_VERTEX;
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [px, py] = corners[i] as [number, number];
      const [u, v] = uv[i] as [number, number];
      d[o++] = (px + this.#tx) * this.#scale;
      d[o++] = (py + this.#ty) * this.#scale;
      d[o++] = u;
      d[o++] = v;
      d[o++] = r * a;
      d[o++] = g * a;
      d[o++] = b * a;
      d[o++] = a;
    }
    this.#quads++;
  }

  /** Draws a texture into the box (x, y, w, h). */
  draw(texture: Texture, x: number, y: number, w: number, h: number, o: DrawOptions = {}): void {
    let [u0, v0, u1, v1] = [0, 0, 1, 1];
    if (o.source) {
      const [sx, sy, sw, sh] = o.source;
      [u0, v0, u1, v1] = [
        sx / texture.width,
        sy / texture.height,
        (sx + sw) / texture.width,
        (sy + sh) / texture.height,
      ];
    }
    if (o.flip) [u0, u1] = [u1, u0];
    let corners: [number, number][] = [
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ];
    if (o.rotation) {
      const cx = x + w / 2;
      const cy = y + h / 2;
      const cos = Math.cos(o.rotation);
      const sin = Math.sin(o.rotation);
      corners = corners.map(([px, py]) => [
        cx + (px - cx) * cos - (py - cy) * sin,
        cy + (px - cx) * sin + (py - cy) * cos,
      ]);
    }
    const t = o.tint ?? [1, 1, 1];
    this.#quad(texture, corners, u0, v0, u1, v1, [t[0], t[1], t[2], o.alpha ?? 1]);
  }

  rect(x: number, y: number, w: number, h: number, color: Rgba): void {
    this.#quad(
      this.#white,
      [
        [x, y],
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ],
      0.25,
      0.25,
      0.75,
      0.75,
      color,
    );
  }

  line(x0: number, y0: number, x1: number, y1: number, width: number, color: Rgba): void {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const length = Math.hypot(dx, dy) || 1;
    const nx = ((-dy / length) * width) / 2;
    const ny = ((dx / length) * width) / 2;
    this.#quad(
      this.#white,
      [
        [x0 + nx, y0 + ny],
        [x1 + nx, y1 + ny],
        [x1 - nx, y1 - ny],
        [x0 - nx, y0 - ny],
      ],
      0.25,
      0.25,
      0.75,
      0.75,
      color,
    );
  }

  /** Text centred on (x, y), at `px` screen pixels whatever the zoom. Returns its world width. */
  label(
    value: string,
    x: number,
    y: number,
    px: number,
    color: string,
    o: { weight?: number; stroke?: string; alpha?: number; family?: string } = {},
  ): number {
    const font = `${o.weight ?? 700} ${Math.round(px)}px ${o.family ?? "Inter, system-ui, sans-serif"}`;
    const t = this.text(value, font, color, o.stroke);
    const k = 1 / this.#scale;
    this.draw(t, x - (t.width / 2) * k, y - (t.height / 2) * k, t.width * k, t.height * k, {
      alpha: o.alpha ?? 1,
    });
    return t.width * k;
  }
}
