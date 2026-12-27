// Long work done a little at a time, so that no frame waits for all of it. The work is a generator that yields wherever it may
// be left for the next frame; `whole` does it at once.
export function whole(work) { for (;;) { const n = work.next(); if (n.done) return n.value; } }

// An asynchronous job yields the rest of this frame. finish()/whole() can
// still drain bounded waits synchronously via the caller's local fallback.
export const NEXT_FRAME = Symbol('next frame');

export class BitByBit {
  // now: a clock in ms
  constructor(now = () => performance.now()) { this.now = now; this.list = []; this.busy = false; }
  get idle() { return !this.list.length; }
  // one after another, in the order they came; then(what it returned)
  add(work, then = null) { this.list.push({ work, then }); }
  // for `ms`, and always one step at least
  go(ms) {
    if (this.busy || !this.list.length) return;
    const end = this.now() + ms;
    do { if (this.step() === NEXT_FRAME) break; } while (this.list.length && this.now() < end);
  }
  step() {
    const o = this.list[0]; let n;
    this.busy = true;
    try { n = o.work.next(); } catch (e) { this.list.shift(); throw e; } finally { this.busy = false; }
    if (n.done) { this.list.shift(); o.then?.(n.value); }
    else return n.value;
  }
  // all that is left, now: before anything else touches what it is about
  finish() { while (!this.busy && this.list.length) this.step(); }
  drop() { this.list = []; }
}
