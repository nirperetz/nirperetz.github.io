// Global tuning knobs. Everything in "logical pixels" (the canvas is 320x180
// and scaled up crisply), and in-game minutes for the clock.

export const VIEW_W = 320;
export const VIEW_H = 180;
export const GROUND_Y = 156;

export const PHYS = {
  accel: 820,
  friction: 1000,
  maxSpeed: 80,
  gravity: 940,
  jumpV: 300,
  maxFall: 520,
  coyote: 0.09,
  jumpBuffer: 0.12,
};

export const TIME = {
  dayStart: 9 * 60,
  walkRate: 3, // game minutes per real second while exploring
  talk: 10, // minutes per dialog choice
  smallTalk: 5,
  deploy: 30, // minutes per test run of a prompt
  fall: 30, // penalty for falling down a pit
};

export const RUN_LENGTH = 6; // random jobs before the final screen
export const TALK_RANGE = 26;

/** Minute-of-day at which the rival shows up on a given screen. */
export function deadlineFor(level) {
  return TIME.dayStart + Math.max(270, 390 - 25 * level);
}

/** How many of the 5 prompt slots must be right. */
export function requiredScore(level, isFinal) {
  if (isFinal) return 5;
  if (level < 2) return 3;
  if (level < 4) return 4;
  return 5;
}

export function fmtClock(min) {
  const h = Math.floor(min / 60);
  const m = Math.floor(min % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
