import { VIEW_W, VIEW_H, GROUND_Y } from '../config.js';
import { px } from './art/Art.js';
import { drawBackground, themeOf } from './art/scenery.js';
import { drawStation, drawCrate, drawDoor, drawPlatform, drawGround } from './art/props.js';
import { drawPerson, drawGrave, drawHat } from './art/people.js';
import { PLAYER_LOOK } from '../model/characters.js';

/**
 * Canvas view. Reads the GameModel each frame and draws it; never mutates it.
 * Purely-visual effects (particles, shake) live here, triggered by model events.
 */
export class Renderer {
  constructor(canvas, model) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    this.ctx.imageSmoothingEnabled = false;
    this.model = model;
    this.particles = [];
    this.flyingHat = null;
    this.shake = 0;
    this.t = 0;
    model.on('beat', (b) => this.onBeat(b));
    model.on('screen', () => {
      this.particles = [];
      this.flyingHat = null;
    });
  }

  onBeat({ name, kind }) {
    const m = this.model;
    const w = m.worker;
    const target = kind === 'rival' ? { x: m.rival.x, y: m.rival.y - 22 } : { x: m.player.cx, y: m.player.y };
    if (name === 'poor' && m.job.outfit.hat) {
      this.flyingHat = { key: m.job.outfit.hat, x: w.x, y: w.y - 24, sx: w.x, sy: w.y - 24, tx: target.x, ty: target.y, t: 0 };
    }
    if (name === 'coins') {
      for (let i = 0; i < 14; i++) {
        this.particles.push({
          kind: 'coin', x: w.x, y: w.y - 14, vx: (Math.random() - 0.5) * 60, vy: -60 - Math.random() * 50,
          life: 1.6, tx: target.x, ty: target.y, delay: i * 0.04,
        });
      }
    }
    if (name === 'thud') {
      this.shake = 0.25;
      for (let i = 0; i < 10; i++)
        this.particles.push({ kind: 'dust', x: w.x + (Math.random() - 0.5) * 16, y: w.y - 1, vx: (Math.random() - 0.5) * 40, vy: -Math.random() * 20, life: 0.6 });
    }
  }

  /** Converts a client point to logical canvas coordinates. */
  toLogical(clientX, clientY) {
    const r = this.canvas.getBoundingClientRect();
    return { x: ((clientX - r.left) / r.width) * VIEW_W, y: ((clientY - r.top) / r.height) * VIEW_H };
  }

  draw(dt) {
    this.t += dt;
    const { ctx, model: m } = this;
    if (!m.world) {
      ctx.fillStyle = '#14121a';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
      return;
    }
    const th = themeOf(m.job.theme);
    ctx.save();
    if (this.shake > 0) {
      this.shake -= dt;
      ctx.translate(Math.round((Math.random() - 0.5) * 3), Math.round((Math.random() - 0.5) * 3));
    }
    drawBackground(ctx, m.job.theme, m.world.decoSeed, this.t);
    px(ctx, '#0b0a10', 0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y); // pit darkness
    for (const g of m.world.ground) drawGround(ctx, g, th);
    for (const p of m.world.platforms) drawPlatform(ctx, p, th);
    for (const c of m.world.crates) drawCrate(ctx, c);
    drawDoor(ctx, m.world.door, m.exitOpen, this.t);
    drawStation(ctx, m.job.station, m.world.station.x, m.world.station.y, this.t);

    this.drawWorker();
    if (m.rival.visible) this.drawRival();
    this.drawBeam();
    this.drawPlayer();
    this.drawParticles(dt);
    this.drawTalkHint();
    this.drawClockTint();
    ctx.restore();
  }

  drawWorker() {
    const { ctx, model: m } = this;
    const w = m.worker;
    if (w.state === 'grave') {
      drawGrave(ctx, w.x, w.y, Math.min(1, (m.seq ? m.seq.t - 3.3 : 1) / 0.4));
      return;
    }
    const talking = m.phase === 'dialog' && Math.floor(this.t * 8) % 2 === 0;
    drawPerson(ctx, w.look, w.x, w.y, {
      facing: m.player.cx < w.x ? -1 : 1,
      state: w.state,
      fall: w.fall,
      hatTaken: w.hatTaken,
      bob: w.state === 'normal' ? Math.sin(w.idleT * 2) * 0.6 : 0,
      blink: w.idleT % 4 < 0.12,
      talk: talking,
      spriteKey: `worker.${m.job.id}`,
    });
  }

  drawRival() {
    const { ctx, model: m } = this;
    const r = m.rival;
    drawPerson(ctx, r.look, r.x, r.y, { facing: 1, walkT: r.walkT, hats: r.hats, spriteKey: 'rival' });
  }

  drawPlayer() {
    const { ctx, model: m } = this;
    const p = m.player;
    if (m.phase === 'title') return;
    drawPerson(ctx, PLAYER_LOOK, p.cx, p.feet, {
      facing: p.facing,
      walkT: p.onGround && Math.abs(p.vx) > 5 ? p.walkT + 1 : 0,
      hats: p.hats,
      spriteKey: 'player',
      blink: this.t % 3.5 < 0.12,
    });
  }

  drawBeam() {
    const { ctx, model: m } = this;
    const s = m.seq;
    if (!s || (s.kind === 'rival' && s.arrivedAt === null)) return;
    if (s.t > 1.4) return;
    const from = s.kind === 'rival' ? { x: m.rival.x + 4, y: m.rival.y - 12 } : { x: m.player.cx + m.player.facing * 4, y: m.player.y + 10 };
    const to = { x: m.worker.x, y: m.worker.y - 12 };
    const n = 24;
    for (let i = 0; i <= n; i++) {
      if ((i + Math.floor(this.t * 20)) % 3 === 0) continue;
      const k = i / n;
      const x = from.x + (to.x - from.x) * k;
      const y = from.y + (to.y - from.y) * k + Math.sin(k * 12 + this.t * 30) * 1.5;
      px(ctx, i % 2 ? '#7ff6ff' : '#ffffff', x, y, 1, 1);
    }
    // little prompt glyphs travelling along the beam
    for (let j = 0; j < 3; j++) {
      const k = (this.t * 1.5 + j / 3) % 1;
      px(ctx, '#f2c744', from.x + (to.x - from.x) * k - 1, from.y + (to.y - from.y) * k - 1, 2, 2);
    }
  }

  drawParticles(dt) {
    const { ctx } = this;
    const fh = this.flyingHat;
    if (fh) {
      fh.t = Math.min(1, fh.t + dt / 0.9);
      const k = fh.t;
      fh.x = fh.sx + (fh.tx - fh.sx) * k;
      fh.y = fh.sy + (fh.ty - fh.sy) * k - Math.sin(k * Math.PI) * 30;
      ctx.save();
      ctx.translate(Math.round(fh.x), Math.round(fh.y));
      drawHat(ctx, fh.key, 0);
      ctx.restore();
      if (fh.t >= 1) this.flyingHat = null;
    }
    this.particles = this.particles.filter((p) => {
      if (p.delay > 0) {
        p.delay -= dt;
        return true;
      }
      p.life -= dt;
      if (p.kind === 'coin' && p.life < 1.0) {
        // home in on whoever got the job
        p.x += (p.tx - p.x) * Math.min(1, dt * 6);
        p.y += (p.ty - p.y) * Math.min(1, dt * 6);
      } else {
        p.vy += 200 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      if (p.kind === 'coin') {
        const f = Math.floor((this.t * 10 + p.x) % 3);
        px(ctx, '#f2c744', p.x - (f === 1 ? 0 : 1), p.y - 1, f === 1 ? 1 : 3, 3);
        px(ctx, '#fff2a8', p.x, p.y - 1, 1, 1);
      } else {
        px(ctx, 'rgba(200,190,170,0.8)', p.x, p.y, 1, 1);
      }
      return p.life > 0;
    });
  }

  drawTalkHint() {
    const { ctx, model: m } = this;
    if (!m.canTalk || m.phase !== 'explore') return;
    const w = m.worker;
    const y = w.y - 36 + Math.round(Math.sin(this.t * 5));
    px(ctx, '#ffffff', w.x - 6, y, 13, 8);
    px(ctx, '#ffffff', w.x - 2, y + 8, 3, 2);
    for (let i = 0; i < 3; i++) px(ctx, Math.floor(this.t * 3) % 3 === i ? '#e0457b' : '#333', w.x - 4 + i * 4, y + 3, 2, 2);
  }

  /** The day gets darker as the rival approaches. */
  drawClockTint() {
    const m = this.model;
    if (!m.deadline) return;
    const k = Math.max(0, Math.min(1, (m.clock - 9 * 60) / (m.deadline - 9 * 60)));
    if (k < 0.5) return;
    this.ctx.fillStyle = `rgba(255,90,40,${(k - 0.5) * 0.22})`;
    this.ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}
