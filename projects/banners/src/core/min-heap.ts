/** Binary min-heap of (priority, value) pairs, used by the path finders. */
export class MinHeap {
  readonly #priorities: number[] = [];
  readonly #values: number[] = [];

  get size(): number {
    return this.#values.length;
  }

  push(priority: number, value: number): void {
    this.#priorities.push(priority);
    this.#values.push(value);
    let i = this.#values.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (this.#at(parent) <= this.#at(i)) break;
      this.#swap(i, parent);
      i = parent;
    }
  }

  /** Removes and returns the value with the lowest priority, with that priority. */
  pop(): { priority: number; value: number } | undefined {
    const n = this.#values.length;
    if (n === 0) return undefined;
    const top = { priority: this.#at(0), value: this.#values[0] as number };
    this.#swap(0, n - 1);
    this.#priorities.pop();
    this.#values.pop();
    let i = 0;
    for (;;) {
      const left = 2 * i + 1;
      const right = left + 1;
      let min = i;
      if (left < this.size && this.#at(left) < this.#at(min)) min = left;
      if (right < this.size && this.#at(right) < this.#at(min)) min = right;
      if (min === i) break;
      this.#swap(i, min);
      i = min;
    }
    return top;
  }

  #at(i: number): number {
    return this.#priorities[i] as number;
  }

  #swap(a: number, b: number): void {
    const p = this.#priorities;
    const v = this.#values;
    [p[a], p[b]] = [p[b] as number, p[a] as number];
    [v[a], v[b]] = [v[b] as number, v[a] as number];
  }
}
