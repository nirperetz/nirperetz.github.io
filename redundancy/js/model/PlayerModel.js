import { PHYS, GROUND_Y, VIEW_H } from '../config.js';

const overlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/**
 * The player's body. Pure simulation: knows nothing about drawing or input
 * devices. `input` is a plain {left,right,jumpHeld,jumpPressed} snapshot.
 */
export class PlayerModel {
  constructor() {
    this.w = 8;
    this.h = 22;
    this.hats = []; // hat keys taken from replaced workers, stacked on the head
    this.reset(14);
  }

  reset(x) {
    this.x = x;
    this.y = GROUND_Y - this.h;
    this.vx = 0;
    this.vy = 0;
    this.onGround = true;
    this.facing = 1;
    this.coyote = 0;
    this.jumpBuf = 0;
    this.walkT = 0;
  }

  get cx() {
    return this.x + this.w / 2;
  }
  get feet() {
    return this.y + this.h;
  }

  /** Advances one step. Returns a list of event names ('jump', 'land', 'fell'). */
  update(dt, input, world) {
    const events = [];
    const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    if (dir) {
      this.vx += dir * PHYS.accel * dt;
      this.facing = dir;
    } else {
      const f = PHYS.friction * dt;
      this.vx = Math.abs(this.vx) <= f ? 0 : this.vx - Math.sign(this.vx) * f;
    }
    this.vx = Math.max(-PHYS.maxSpeed, Math.min(PHYS.maxSpeed, this.vx));

    this.jumpBuf = input.jumpPressed ? PHYS.jumpBuffer : this.jumpBuf - dt;
    this.coyote = this.onGround ? PHYS.coyote : this.coyote - dt;
    if (this.jumpBuf > 0 && this.coyote > 0) {
      this.vy = -PHYS.jumpV;
      this.jumpBuf = 0;
      this.coyote = 0;
      this.onGround = false;
      events.push('jump');
    }
    // Short hop when jump is released early.
    if (!input.jumpHeld && this.vy < 0) this.vy += PHYS.gravity * dt * 1.4;
    this.vy = Math.min(PHYS.maxFall, this.vy + PHYS.gravity * dt);

    // Horizontal move + solid collisions.
    this.x += this.vx * dt;
    for (const s of world.solids) {
      if (!overlap(this, s)) continue;
      if (this.vx > 0) this.x = s.x - this.w;
      else if (this.vx < 0) this.x = s.x + s.w;
      this.vx = 0;
    }
    this.x = Math.max(0, Math.min(world.rightLimit - this.w, this.x));

    // Vertical move + solids + one-way platforms.
    const prevFeet = this.feet;
    const wasGround = this.onGround;
    this.y += this.vy * dt;
    this.onGround = false;
    for (const s of world.solids) {
      if (!overlap(this, s)) continue;
      if (this.vy > 0) {
        this.y = s.y - this.h;
        this.onGround = true;
      } else if (this.vy < 0) {
        this.y = s.y + s.h;
      }
      this.vy = 0;
    }
    if (this.vy >= 0) {
      for (const p of world.platforms) {
        const withinX = this.x + this.w > p.x + 1 && this.x < p.x + p.w - 1;
        if (withinX && prevFeet <= p.y + 0.5 && this.feet >= p.y) {
          this.y = p.y - this.h;
          this.vy = 0;
          this.onGround = true;
        }
      }
    }
    if (this.onGround && !wasGround) events.push('land');
    if (this.onGround && Math.abs(this.vx) > 5) this.walkT += dt * Math.abs(this.vx) * 0.12;
    else if (this.onGround) this.walkT = 0;

    if (this.y > VIEW_H + 30) events.push('fell');
    return events;
  }
}
