/** Tiny pub/sub used by models to notify views and controllers. */
export class Emitter {
  constructor() {
    this._handlers = {};
  }
  on(evt, fn) {
    (this._handlers[evt] ||= []).push(fn);
    return () => this.off(evt, fn);
  }
  off(evt, fn) {
    const list = this._handlers[evt];
    if (list) this._handlers[evt] = list.filter((f) => f !== fn);
  }
  emit(evt, payload) {
    for (const fn of (this._handlers[evt] || []).slice()) fn(payload);
  }
}
