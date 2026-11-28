/**
 * A typed, synchronous event channel (the "signal" of the MMVC / Robotlegs family).
 * Models own signals and dispatch them after they change; mediators and commands listen.
 */
export type Listener<T> = (payload: T) => void;

export class Signal<T = void> {
  readonly #listeners = new Set<Listener<T>>();

  /** Subscribes and returns the matching unsubscribe function. */
  add(listener: Listener<T>): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  /** Subscribes for a single dispatch. */
  once(listener: Listener<T>): () => void {
    const remove = this.add((payload) => {
      remove();
      listener(payload);
    });
    return remove;
  }

  dispatch(payload: T): void {
    for (const listener of [...this.#listeners]) listener(payload);
  }

  clear(): void {
    this.#listeners.clear();
  }
}
