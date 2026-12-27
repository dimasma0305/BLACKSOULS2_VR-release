import { playSurface } from './surface-cpu.js';
// Keep the solver's last eight seconds locally. Water moves backwards by
// sampling past states, never by running an unstable negative physics step.
const FIELDS = ['h', 'qx', 'qz', 'foam', 'ice'];
const CLOCKS = ['x0', 'z0', 'time', 'struck', 'left'];
const copy = list => (list || []).map(item => ({ ...item }));
const SAMPLES = 64;

// The exact solver arrays are also read by swimming and ice collision.
// Interpolate directly into them with no intermediate arrays.
function blend(out, from, to, f) {
  if (!f || from === to) { out.set(from); return; }
  for (let j=0; j<out.length; j++) out[j] = from[j] + (to[j]-from[j])*f;
}

export class WaterHistory {
  rows = [];
  capture(water, time, force) {
    const w = water?.waves;
    if (!w || !water.uniforms?.richTime) {
      this.source = null;
      this.rows.length = 0;
      return;
    }
    if (this.source !== w) {
      this.source = w; this.stop = null;
      this.rows.length = 0;
    }
    if (force) { water.playingHistory = false; this.stop = water.uniforms.richTime.value; this.playedGrid = this.heldRow = null; }
    const rows = this.rows, last = rows.at(-1);
    if (!w.on && !last?.on) return;
    if (!force && w.on && last?.on && time - last.time < 0.125 - 1e-6) return;
    const row = last?.time === time ? rows.pop() : rows.length === SAMPLES ? rows.shift() : {};
    row.time = time;
    row.on = w.on;
    rows.push(row);
    if (!w.on) return;
    row.grid = last?.grid && last.grid.revision === w.revision ? last.grid :
      { revision: w.revision, bed: w.bed.slice(), block: w.block.slice(), rest: w.rest.slice() };
    for (const k of FIELDS) (row[k] ||= new Float32Array(w[k].length)).set(w[k]);
    row.solver = {};
    for (const k of CLOCKS) row.solver[k] = w[k];
    row.cold = copy(water.cold);
    row.pulls = copy(w.pulls);
    row.stand = water.liveOwn.stand.value;
    row.murk = water.liveOwn.murk.value;
    row.tone = water.liveMat.color.getHex();
  }
  play(water, at, back) {
    const w = water?.waves;
    if (!w || w !== this.source || this.stop == null) return;
    w.gpu?.invalidate();
    water.playingHistory = true;
    water.uniforms.richTime.value = this.stop - back;
    const rows = this.rows;
    let i = rows.length - 1;
    while (i >= 0 && rows[i].time > at) i--;
    const a = rows[i], b = rows[i + 1];
    water.burst = 0;
    if (!a?.on) {
      this.heldRow = null;
      if (w.on) { w.stop(); water.shown(); }
      water.cold = [];
      return;
    }
    // Do not blend across a recentered patch or a different lakebed.
    const f = b?.on && a.grid === b.grid ? (at - a.time) / (b.time - a.time) : 0;
    // A discontinuity (shore repair, recenter) holds the previous grid
    // exactly. Keep its uploaded image until the next distinct sample.
    const same = !f && w.on && this.heldRow === a && this.playedGrid === a.grid &&
      this.playedRevision === w.revision && w.time === a.solver.time && !water.grown &&
      this.imageVersion === water.uniforms.live?.value?.version;
    this.heldRow = f ? null : a;
    Object.assign(w, a.solver);
    w.on = true;
    if (this.playedGrid !== a.grid || this.playedRevision !== w.revision) {
      for (const k of ['bed', 'block', 'rest']) w[k].set(a.grid[k]);
      this.playedGrid = a.grid; this.playedRevision = w.revision;
    }
    if (same) {
      // Restore even if a local action changed ice or current at a frozen clock.
      for (const k of FIELDS) w[k].set(a[k]);
    } else if (!playSurface(w,a,b,f,FIELDS)) {
      for (const k of FIELDS) blend(w[k], a[k], b?.[k], f);
      w.paint();
    }
    w.pulls = copy(a.pulls);
    water.cold = copy(a.cold);
    water.liveOwn.stand.value = a.stand;
    water.liveOwn.murk.value = a.murk;
    water.liveMat.color.setHex(a.tone);
    if (!same) {
      water.shown();
      this.imageVersion = water.uniforms.live?.value?.version;
    }
  }
  resume(water, time) {
    if (!water?.waves || this.source !== water.waves) return;
    while (this.rows.length && this.rows.at(-1).time > time) this.rows.pop();
    water.playingHistory = false;
    if (water.scooped) water.scoop();
    const u = water.uniforms;
    // A discarded ripple must not fire again as the clock runs forward.
    for (const ring of u.ring.value) if (ring.z > u.richTime.value) ring.w = 0;
    if (water.waves.on && water.grown) {
      // The snapshot already includes the bed. Only rescan if a terrain
      // repair dirtied it since the last probe.
      water.reread(water.probe());
      water.waves.paint();
      water.shown();
    }
    // Future captures must never associate a rewound bed with a later revision.
    if (this.playedGrid) { water.waves.revision++; this.playedGrid = null; }
    this.stop = this.heldRow = null;
  }
}
