// The ground where something stood that is gone altogether (combat/breakables.js): one can walk there now, but only if that
// joins nothing. A cell opens when every side one could come at it from can already be walked between, as things are at that
// moment (the same rule as for holes in walls - tunnels.js): the way round is shorter, never new. What stopped up a way
// leaves the way stopped up. Rules alone, no drawing.
import { DIRS } from './tunnels.js';

const MOST = 6000;                                    // cells looked at for a way round, at most
const name = (x, y) => `${x},${y}`;

// can one walk from a to every one of `others` (cells)? step(x, y, d) -> the next cell or null (Breach.env)
export function joinedAll(a, others, step, most = MOST) {
  const left = new Set(others.map(c => name(...c))), seen = new Set([name(...a)]), queue = [a];
  left.delete(name(...a));
  for (let i = 0; i < queue.length && i < most && left.size; i++) {
    const [x, y] = queue[i];
    for (const d of [2, 4, 6, 8]) {
      const to = step(x, y, d), k = to && name(...to);
      if (!to || seen.has(k)) continue;
      seen.add(k); left.delete(k); queue.push(to);
    }
  }
  return !left.size;
}

// (and back from each: down a ledge is no way up it)
export const allRound = ([a, ...others], step) => joinedAll(a, others, step) && others.every(b => joinedAll(b, [a], step));

export class Clearings {
  // env() -> { side(x, y, d): one can stand on the next cell that way and step off it to here, busy(x, y), step(x, y, d), wrap(x, y) }
  constructor(env, changed = () => {}) { this.env = env; this.changed = changed; this.cells = new Map(); this.shut = new Set(); this.waiting = []; }
  get size() { return this.cells.size; }
  cell(x, y) { return this.cells.get(name(x, y)) || null; }
  // from one cell to the next beside it: true, false, or null where it has no say
  edge(x, y, x2, y2) {
    if (!this.cells.size) return null;
    const a = this.cell(x, y), b = this.cell(x2, y2);
    if (!a && !b) return null;
    if (a && b) return true;
    const [c, n] = a ? [a, name(x2, y2)] : [b, name(x, y)];
    return c.sides.has(n);
  }
  add(cells) { for (const c of cells) if (!this.cell(...c) && !this.waiting.some(w => w[0] === c[0] && w[1] === c[1])) this.waiting.push(c); }
  // one of those that wait (they may cost a walk over the map): true when it opened
  update() {
    const c = this.waiting.shift();
    return !!c && this.open(...c);
  }
  open(x, y) {
    const env = this.env(), k = name(x, y);
    this.shut.delete(k);
    if (this.cells.has(k) || env.busy(x, y)) return false;
    const sides = new Map(), next = [];
    for (const d of [2, 4, 6, 8]) {
      const [nx, ny] = env.wrap(x + DIRS[d][0], y + DIRS[d][1]);
      if (this.cell(nx, ny)) next.push([nx, ny]);
      else if (env.side(x, y, d)) { sides.set(name(nx, ny), [nx, ny]); next.push([nx, ny]); }
    }
    if (!next.length || next.length > 1 && !allRound(next, env.step)) { this.shut.add(k); return false; }
    this.cells.set(k, { x, y, sides, near: next[0] });
    this.changed();
    // (those beside it that could not be come to: perhaps now)
    for (const d of [2, 4, 6, 8]) { const c = env.wrap(x + DIRS[d][0], y + DIRS[d][1]); if (this.shut.has(name(...c))) this.add([c]); }
    return true;
  }
  close(cells) {
    let n = 0;
    for (const [x, y] of cells) { const k = name(x, y); this.shut.delete(k); if (this.cells.delete(k)) n++; }
    this.waiting = this.waiting.filter(w => !cells.some(c => c[0] === w[0] && c[1] === w[1]));
    if (n) this.changed();
  }
  // the nearest cell that is floor of the map's own, for a save made here
  outside(x, y) {
    const seen = new Set([name(x, y)]), queue = [[x, y]];
    for (const [cx, cy] of queue) {
      const c = this.cell(cx, cy);
      if (!c) return [cx, cy];
      const beside = [...c.sides.values(), ...[2, 4, 6, 8].map(d => [cx + DIRS[d][0], cy + DIRS[d][1]]).filter(n => this.cell(...n))];
      for (const n of beside) if (!seen.has(name(...n))) { seen.add(name(...n)); queue.push(n); }
    }
    return [x, y];
  }
  clear() { const had = this.cells.size; this.cells.clear(); this.shut.clear(); this.waiting = []; if (had) this.changed(); }
}
