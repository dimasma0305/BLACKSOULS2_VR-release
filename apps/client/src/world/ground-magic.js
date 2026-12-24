// What magic leaves on the ground, cell by cell: fire that burns and spreads through grass, ice, wet ground, and what a
// bolt of lightning runs through. Rules only - no drawing, no damage, no map data of its own: `env` says what each cell is.
//   env.at(x, y)      null where nothing can lie (a wall, off the map), else { x, y, h, grass, water, snow }
//                     (x, y: the cell itself, wrapped on a looping map; h: its floor's height in tiles)
//   env.raining()     rain or a storm falls here
// Nothing here changes the map: passage, events and the original's own data stay as they are.

export const GROUND = {
  fire: { grass: 5, bare: 2.5, snow: 1.5, rain: 0.5 },   // s it burns on each; rain cuts it to that share
  spreadEvery: 1, spreadChance: 0.5, spreadSteps: 4,     // grass to grass, so many cells from where the magic struck
  ice: 10, iceOnWater: 14, wet: 14, melted: 9,           // s
  maxFire: 60, maxCells: 160, maxScorch: 400,
  arc: 4, arcInRain: 2, maxArc: 60,                      // lightning: how far (tiles) through water, through rain-wet ground
  step: 0.6,                                             // a step in the floor (tiles) nothing runs over
};
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const cellKey = (x, y) => `${x},${y}`;

export class GroundField {
  constructor(env, { random = Math.random } = {}) {
    this.env = env; this.random = random;
    this.cells = new Map();      // key -> { kind: 'fire' | 'ice' | 'wet', x, y, t, life, source, ... }
    this.scorched = new Map();   // key -> { x, y }: stays until the map is left
    this.revision = 0;
  }
  get empty() { return !this.cells.size && !this.scorched.size; }
  clear() { if (!this.empty) this.revision++; this.cells.clear(); this.scorched.clear(); }
  kindAt(x, y) { const c = this.env.at(Math.round(x), Math.round(y)); return c ? this.cells.get(cellKey(c.x, c.y))?.kind || null : null; }
  cellAt(x, y) { const c = this.env.at(Math.round(x), Math.round(y)); return c ? this.cells.get(cellKey(c.x, c.y)) || null : null; }

  // the cells an effect at (x, y) covers: out from the cell it struck, never through a wall or up a ledge
  reach(x, y, r, want = null, max = Infinity) {
    const sx = Math.round(x), sy = Math.round(y), first = this.env.at(sx, sy);
    if (!first) return [];
    const seen = new Set([cellKey(first.x, first.y)]), out = [], queue = [[sx, sy, first]];
    for (let i = 0; i < queue.length && out.length < max; i++) {
      const [cx, cy, cell] = queue[i];
      if (want && !want(cell)) continue;
      out.push(cell);
      for (const [dx, dy] of N4) {
        const nx = cx + dx, ny = cy + dy;
        if (Math.hypot(nx - x, ny - y) > r) continue;
        const next = this.env.at(nx, ny);
        if (!next || Math.abs(next.h - cell.h) > GROUND.step) continue;
        const k = cellKey(next.x, next.y);
        if (seen.has(k)) continue;
        seen.add(k); queue.push([nx, ny, next]);
      }
    }
    return out;
  }

  // magic of an element strikes the ground. Returns what came of it: { changed, steam, charged } (lists of cells)
  // (spare: cells it leaves alone)
  strike(element, x, y, r, source = null, spare = null) {
    const res = { changed: [], steam: [], charged: [] };
    if (element === 'thunder') { res.charged = this.conduct(x, y, r); return res; }
    for (const cell of this.reach(x, y, r)) {
      if (spare?.(cell)) continue;
      if (element === 'fire') this.burn(cell, source, 0, res);
      else if (element === 'ice') this.freeze(cell, source, res);
      else if (element === 'water') this.soak(cell, res);
    }
    if (res.changed.length || res.steam.length) this.revision++;
    return res;
  }
  put(cell, state) {
    const k = cellKey(cell.x, cell.y);
    this.cells.delete(k);
    if (this.cells.size >= GROUND.maxCells) this.cells.delete(this.cells.keys().next().value);
    this.cells.set(k, { x: cell.x, y: cell.y, t: 0, ...state });
  }
  fires() { let n = 0; for (const c of this.cells.values()) if (c.kind === 'fire') n++; return n; }
  burn(cell, source, steps, res) {
    const k = cellKey(cell.x, cell.y), now = this.cells.get(k);
    if (now?.kind === 'ice') { this.put(cell, { kind: 'wet', life: GROUND.melted }); res.steam.push(cell); return; }
    if (now?.kind === 'wet') { this.cells.delete(k); res.steam.push(cell); return; }
    if (cell.water) { res.steam.push(cell); return; }
    if (now?.kind !== 'fire' && this.fires() >= GROUND.maxFire) return;
    // (grass burns once: on what it leaves, a fire is a fire on bare ground)
    const grass = cell.grass && !this.scorched.has(k);
    const life = (grass ? GROUND.fire.grass : cell.snow ? GROUND.fire.snow : GROUND.fire.bare) * (this.env.raining() ? GROUND.fire.rain : 1);
    this.put(cell, { kind: 'fire', life, source, steps, grass, snow: !!cell.snow, spread: GROUND.spreadEvery });
    res.changed.push(cell);
  }
  freeze(cell, source, res) {
    const now = this.cells.get(cellKey(cell.x, cell.y));
    if (now?.kind === 'fire') res.steam.push(cell);
    this.put(cell, { kind: 'ice', life: cell.water || now?.kind === 'wet' ? GROUND.iceOnWater : GROUND.ice, source });
    res.changed.push(cell);
  }
  soak(cell, res) {
    const now = this.cells.get(cellKey(cell.x, cell.y));
    if (now?.kind === 'ice') return;
    if (now?.kind === 'fire') res.steam.push(cell);
    if (cell.water) return;
    this.put(cell, { kind: 'wet', life: GROUND.wet });
    res.changed.push(cell);
  }
  conducts(cell) {
    const kind = this.cells.get(cellKey(cell.x, cell.y))?.kind;
    return kind !== 'ice' && kind !== 'fire' && (cell.water || kind === 'wet');
  }
  // lightning: through all the water and wet ground that touches where it struck; in rain a little way over any ground
  conduct(x, y, r) {
    const start = this.reach(x, y, r).find(c => this.conducts(c));
    if (start) return this.reach(start.x, start.y, GROUND.arc, c => this.conducts(c), GROUND.maxArc);
    return this.env.raining() ? this.reach(x, y, GROUND.arcInRain, c => this.cells.get(cellKey(c.x, c.y))?.kind !== 'ice', GROUND.maxArc) : [];
  }

  update(dt) {
    if (!this.cells.size) return;
    const res = { changed: [], steam: [], charged: [] }, spread = [];
    let changed = false;
    for (const [k, c] of [...this.cells]) {
      c.t += dt;
      if (c.kind === 'fire' && c.grass && c.steps < GROUND.spreadSteps && !this.env.raining() && (c.spread -= dt) <= 0) {
        c.spread += GROUND.spreadEvery;
        spread.push(c);
      }
      if (c.t < c.life) continue;
      this.cells.delete(k); changed = true;
      if (c.kind !== 'fire') continue;
      if (c.snow) { this.put(c, { kind: 'wet', life: GROUND.melted }); continue; }
      this.scorched.set(k, { x: c.x, y: c.y });
      if (this.scorched.size > GROUND.maxScorch) this.scorched.delete(this.scorched.keys().next().value);
    }
    for (const c of spread) {
      const from = this.env.at(c.x, c.y);
      if (!from) continue;
      for (const [dx, dy] of N4) {
        const to = this.env.at(c.x + dx, c.y + dy);
        if (!to?.grass || to.water || Math.abs(to.h - from.h) > GROUND.step) continue;
        const k = cellKey(to.x, to.y);
        if (this.cells.has(k) || this.scorched.has(k) || this.random() >= GROUND.spreadChance) continue;
        this.burn(to, c.source, c.steps + 1, res);
      }
    }
    if (changed || res.changed.length) this.revision++;
  }
}
