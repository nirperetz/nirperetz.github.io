export const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

export const nextFrame = (): Promise<number> =>
  new Promise((resolve) => requestAnimationFrame(resolve));

/** A promise with its resolver exposed, for "wait until the player decides" flows. */
export interface Deferred<T> {
  promise: Promise<T>;
  resolve(value: T): void;
}

export function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

/**
 * Animates t from 0 to 1 over `ms`, calling `step` every frame. Browsers pause animation frames
 * in hidden tabs, so there it jumps to the end instead of stalling the game.
 */
export async function tween(ms: number, step: (t: number) => void): Promise<void> {
  const start = performance.now();
  for (;;) {
    if (document.hidden) {
      step(1);
      return;
    }
    const t = Math.min(1, (performance.now() - start) / ms);
    step(t);
    if (t >= 1) return;
    // A frame can be withheld if the tab is hidden mid-tween; the timeout keeps it moving.
    await Promise.race([nextFrame(), sleep(100)]);
  }
}
