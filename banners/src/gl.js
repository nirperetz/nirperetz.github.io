// Minimal batched WebGL sprite renderer (WebGL2, falls back to WebGL1).
// Coordinates are CSS pixels; a view transform (translate + scale) is applied on the CPU.
const VS = `attribute vec2 a_pos;attribute vec2 a_uv;attribute vec4 a_col;
uniform vec2 u_res;varying vec2 v_uv;varying vec4 v_col;
void main(){vec2 p=a_pos/u_res*2.0-1.0;gl_Position=vec4(p.x,-p.y,0.0,1.0);v_uv=a_uv;v_col=a_col;}`;
const FS = `precision mediump float;uniform sampler2D u_tex;varying vec2 v_uv;varying vec4 v_col;
void main(){gl_FragColor=texture2D(u_tex,v_uv)*v_col;}`;
const FLOATS = 8, MAXQ = 6000;

export class Renderer {
  constructor(canvas) {
    this.c = canvas;
    const opts = { alpha: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false };
    const gl = canvas.getContext('webgl2', opts) || canvas.getContext('webgl', opts);
    if (!gl) throw new Error('WebGL is not available in this browser');
    this.gl = gl;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    this.uRes = gl.getUniformLocation(p, 'u_res');
    this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    this.data = new Float32Array(MAXQ * 6 * FLOATS);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    const attr = (name, size, off) => { const l = gl.getAttribLocation(p, name); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, FLOATS * 4, off * 4); };
    attr('a_pos', 2, 0); attr('a_uv', 2, 2); attr('a_col', 4, 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    this.texCache = new WeakMap();
    const w = document.createElement('canvas'); w.width = w.height = 2;
    const wg = w.getContext('2d'); wg.fillStyle = '#fff'; wg.fillRect(0, 0, 2, 2);
    this.white = this.texture(w);
    this.textCache = new Map();
    this.n = 0; this.cur = null; this.tx = 0; this.ty = 0; this.s = 1;
    this.isGL2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  }
  resize() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = this.c.clientWidth, h = this.c.clientHeight;
    this.w = w; this.h = h;
    if (this.c.width !== Math.round(w * dpr) || this.c.height !== Math.round(h * dpr)) { this.c.width = Math.round(w * dpr); this.c.height = Math.round(h * dpr); }
    this.gl.viewport(0, 0, this.c.width, this.c.height);
  }
  // Upload a canvas or image as a texture; cached per source object. Pass dirty=true to re-upload.
  texture(src, dirty) {
    let t = this.texCache.get(src);
    const gl = this.gl;
    if (t && !dirty) return t;
    if (!t) { t = { t: gl.createTexture(), w: src.width, h: src.height }; this.texCache.set(src, t); }
    t.w = src.width; t.h = src.height;
    gl.bindTexture(gl.TEXTURE_2D, t.t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (this.cur === t) this.cur = null;
    return t;
  }
  // Text rendered once to a canvas and kept as a texture.
  text(str, font, color, stroke) {
    const k = str + '|' + font + '|' + color + '|' + (stroke || '');
    let t = this.textCache.get(k);
    if (t) return t;
    if (this.textCache.size > 400) { for (const v of this.textCache.values()) this.gl.deleteTexture(v.t); this.textCache.clear(); }
    const c = document.createElement('canvas'), g = c.getContext('2d'), sc = 2;
    g.font = font; const w = Math.ceil(g.measureText(str).width) + 8, m = /(\d+)px/.exec(font), h = Math.ceil((m ? +m[1] : 16) * 1.4) + 6;
    c.width = w * sc; c.height = h * sc; g.scale(sc, sc); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (stroke) { g.lineWidth = 3; g.strokeStyle = stroke; g.strokeText(str, w / 2, h / 2); }
    g.fillStyle = color; g.fillText(str, w / 2, h / 2);
    const gl = this.gl, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    t = { t: tex, w, h }; this.textCache.set(k, t); this.cur = null; return t;
  }
  begin(rgb) { const gl = this.gl; this.resize(); gl.clearColor(rgb[0], rgb[1], rgb[2], 1); gl.clear(gl.COLOR_BUFFER_BIT); this.n = 0; this.cur = null; this.view(0, 0, 1); }
  view(tx, ty, s) { this.tx = tx; this.ty = ty; this.s = s; }
  flush() {
    if (!this.n || !this.cur) { this.n = 0; return; }
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, this.cur.t);
    gl.uniform2f(this.uRes, this.w, this.h);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buf);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data.subarray(0, this.n * 6 * FLOATS));
    gl.drawArrays(gl.TRIANGLES, 0, this.n * 6);
    this.n = 0;
  }
  // Core quad: 4 corners (already in world coords), uv rect, rgba (straight alpha).
  _quad(tex, pts, u0, v0, u1, v1, col) {
    if (this.cur !== tex) { this.flush(); this.cur = tex; }
    if (this.n >= MAXQ) this.flush();
    const a = col[3], r = col[0] * a, g = col[1] * a, b = col[2] * a, d = this.data, s = this.s, tx = this.tx, ty = this.ty;
    let o = this.n * 6 * FLOATS;
    const uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      d[o++] = (pts[i][0] + tx) * s; d[o++] = (pts[i][1] + ty) * s; d[o++] = uv[i][0]; d[o++] = uv[i][1];
      d[o++] = r; d[o++] = g; d[o++] = b; d[o++] = a;
    }
    this.n++;
  }
  // Draw a texture into the box x,y,w,h. opts: flip, alpha, tint [r,g,b], rot (radians, about box centre), src [sx,sy,sw,sh] in texels.
  draw(tex, x, y, w, h, o = {}) {
    let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
    if (o.src) { u0 = o.src[0] / tex.w; v0 = o.src[1] / tex.h; u1 = (o.src[0] + o.src[2]) / tex.w; v1 = (o.src[1] + o.src[3]) / tex.h; }
    if (o.flip) [u0, u1] = [u1, u0];
    let pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    if (o.rot) { const cx = x + w / 2, cy = y + h / 2, c = Math.cos(o.rot), s = Math.sin(o.rot); pts = pts.map(([px, py]) => [cx + (px - cx) * c - (py - cy) * s, cy + (px - cx) * s + (py - cy) * c]); }
    const t = o.tint || [1, 1, 1];
    this._quad(tex, pts, u0, v0, u1, v1, [t[0], t[1], t[2], o.alpha ?? 1]);
  }
  rect(x, y, w, h, col) { this._quad(this.white, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], .25, .25, .75, .75, col); }
  line(x0, y0, x1, y1, w, col) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l * w / 2, ny = dx / l * w / 2;
    this._quad(this.white, [[x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny]], .25, .25, .75, .75, col);
  }
  // Text centred on x,y.
  label(str, x, y, px, color, opts = {}) {
    const t = this.text(str, `${opts.weight || 700} ${Math.round(px)}px "Alegreya", serif`, color, opts.stroke);
    const k = 1 / this.s;
    this.draw(t, x - t.w / 2 * k, y - t.h / 2 * k, t.w * k, t.h * k, { alpha: opts.alpha ?? 1 });
    return t.w * k;
  }
  end() { this.flush(); }
}
