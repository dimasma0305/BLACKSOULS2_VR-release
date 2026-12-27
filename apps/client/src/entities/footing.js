// Player-only support queries in metres. AI, map events and pathfinding
// still use the original grid. A roof is never a new route into a quest.
import { G } from '../core/globals.js';
import { Reach } from '../world/swim.js';
import { PLAYER_BLOCK_REGIONS, SWITCH_PASS } from '../world/mapanalysis.js';
import { STONE } from '../world/severing.js';

const T = 1.5, BODY = 1.6, RADIUS = 0.33, STEP = 0.08;

const SOLE = [[0, 0], [0.23, 0], [-0.23, 0], [0, 0.23], [0, -0.23]];

export class Footing {
  reset() { this.nextHit = 0; this.home = this.reach = null; this.active = false; this.works = null; }
  begin(player) {
    const m = G.map;
    if (!G.view?.mesh || !m.grid || G.terrain?.set || G.coop?.active || G.coop?.phantom ||
        player.air || player.carry || G.lift?.riding || m.transferring) {
      if (this.home && !m.transferring && !player.air && !player.carry) player.teleportTo(...this.home);
      this.active = false; this.works = null;
      return;
    }
    this.active = true;
    this.feet = (player.floorY ?? G.floorAt(m.playerChar.fx, m.playerChar.fy)) + (player.jumpY || 0);
    this.step = player.jumpY > 0 || player.fallV > 0 ? STEP : STONE + 0.01;
    this.works = G.sandbox?.active && G.sandbox.works?.field?.under ? G.sandbox.works : null;
    this.reach?.step(160);
  }
  // A real wall cap, counter or low prop. Never use the height of a
  // billboard, tree canopy, hidden blocker or already demolished tile.
  top(x, y) {
    const mesh = G.view.mesh;
    if (G.breach?.cell?.(x, y)) return -Infinity;
    let top = mesh.buildingAt?.(x, y) && mesh.isSolid(x, y) ? mesh.solidTopAt(x, y) * T : -Infinity;
    const props = G.cleared;
    for (const p of props?.byCell?.get(x + ',' + y) || []) {
      if (p.tree || p.tall || p.hung || props.state.get(props.key(p))?.broken) continue;
      if (p.kind === 'low' && p.h) top = Math.max(top, (p.base + p.h) * T);
      else if (p.kind === 'stand' && !props.open(p)) {
        const look = props.look(p);
        if (look.drawn && look.material !== 'plant') top = Math.max(top, p.base * T + look.high);
      }
    }
    return top;
  }
  protected(x, y) {
    const m = G.map, r = m.grid.region?.(x, y);
    return PLAYER_BLOCK_REGIONS.includes(r) || SWITCH_PASS[r] || G.arena?.blocksCell?.(x, y) || G.arena?.shuts?.(x, y) ||
      G.view.analysis?.exits?.some(e => e.x === x && e.y === y) ||
      m.eventList.some(e => !e.erased && e.page && e.x === x && e.y === y);
  }
  // null means use the ordinary edge rules.
  edge(x, y, nx, ny) {
    if (!this.active || G.swim?.swimming) return null;
    const m = G.map;
    x = m.wrapX(x); y = m.wrapY(y); nx = m.wrapX(nx); ny = m.wrapY(ny);
    const from = this.top(x, y), to = this.top(nx, ny);
    if (!Number.isFinite(to) && !Number.isFinite(from)) return null;
    if (this.home && nx === this.home[0] && ny === this.home[1]) return true;
    if (this.protected(x, y) || this.protected(nx, ny)) return this.home ? false : null;
    if (Number.isFinite(to)) {
      if (!this.home && !G.sandbox?.active && !G.breach?.env) return null;
      if (this.home) return this.feet + STEP >= to;
      return this.feet + STEP >= to && this.feet > G.floorAt(x, y) + STEP ? true : null;
    }
    if (!this.home) return null;
    if (G.sandbox?.active) return m.walkable(nx, ny) && !G.view.mesh.isSolid(nx, ny);
    return !!this.reach?.seen.has(nx + ',' + ny);
  }
  entered(x, y, fromX, fromY) {
    if (!this.active || !this.home && x === fromX && y === fromY) return;
    const top = this.top(x, y);
    if (!Number.isFinite(top)) { this.home = this.reach = null; return; }
    if (this.home || this.feet + STEP < top) return;
    if (this.feet <= G.floorAt(fromX, fromY) + STEP || this.protected(x, y) ||
        this.protected(fromX, fromY) || !G.sandbox?.active && !G.breach?.env) return;
    this.home = [fromX, fromY];
    if (G.sandbox?.active) return;
    const step = G.breach.env().step;
    this.reach = new Reach(this.home, (a, b, d) => {
      const dest = step(a, b, d);
      return dest && step(...dest, 10 - d) ? dest : null;
    });
    this.reach.step(160);
  }
  // Reuse the existing near-head test so a collapse needs no extra
  // scene scan. Count approaching impacts only, once per burst.
  impact = (piece, at, eye) => {
    const p = G.player;
    if (!this.active || G.settings.hitKnockback === false || G.time < this.nextHit ||
        G.time < p.knockedUntil || G.combat?.cheat?.still || G.combat?.fracture?.active || !p.canMove()) return;
    const dx = eye.x - at.x, dy = eye.y - at.y, dz = eye.z - at.z, v = piece.v;
    const speed = (v.x * dx + v.y * dy + v.z * dz) / Math.max(0.01, Math.hypot(dx, dy, dz));
    if (!(speed > 2.5)) return;
    this.nextHit = G.time + 0.55;
    p.knockback(dx, dz, Math.min(G.vr ? 0.35 : 0.9, speed * 0.09));
    G.input?.haptic?.('left', 0.35, 65);
    G.input?.haptic?.('right', 0.35, 65);
  };
  // The sandbox field is made of half-metre stones. Check just the
  // columns intersecting the body. A doorway can be open below a roof.
  collide(fx, fy) {
    const works = this.works;
    if (!works) return [fx, fy];
    let x = (fx + 0.5) * T, z = (fy + 0.5) * T;
    const a = Math.floor((x - RADIUS) / STONE), b = Math.floor((x + RADIUS) / STONE);
    const c = Math.floor((z - RADIUS) / STONE), d = Math.floor((z + RADIUS) / STONE);
    for (let i = a; i <= b; i++) for (let j = c; j <= d; j++) {
      const u = i * STONE, v = j * STONE;
      const dx = x - Math.max(u, Math.min(x, u + STONE)), dz = z - Math.max(v, Math.min(z, v + STONE));
      const dist = Math.hypot(dx, dz);
      if (!dist || dist >= RADIUS) continue;
      const pile = works.lying?.get(Math.floor(u / T) + Math.floor(v / T) * 512) ?? -Infinity;
      const top = Math.max(pile, works.field.under(u + STONE / 2, v + STONE / 2, this.feet + BODY - 0.01));
      if (top <= this.feet + this.step) continue;
      x += dx * (RADIUS / dist - 1); z += dz * (RADIUS / dist - 1);
    }
    return [x / T - 0.5, z / T - 0.5];
  }
  support(pc) {
    let top = this.home ? this.top(pc.x, pc.y) : -Infinity;
    const works = this.works;
    if (works) {
      const x = (pc.fx + 0.5) * T, z = (pc.fy + 0.5) * T;
      // Leave a little toe room at the edge of a parapet. Sampling only
      // the centre drops the body into the next course while still on it.
      const limit = this.feet + this.step;
      for (const [dx, dz] of SOLE) {
        const stone = works.field.under(x + dx, z + dz, limit);
        if (stone <= limit) top = Math.max(top, stone);
      }
      const pile = works.resting?.get(pc.x + pc.y * 512);
      if (pile <= limit) top = Math.max(top, pile);
    }
    return top;
  }
  ceiling(pc, next) {
    if (!this.works || next <= this.feet) return Infinity;
    const x = (pc.fx + 0.5) * T, z = (pc.fy + 0.5) * T;
    for (let y = next + BODY; y >= this.feet + BODY; y -= 0.1) {
      const s = this.works.field.at(x, y, z);
      if (s) return Math.max(this.feet, s.floor + s.k * STONE - BODY);
    }
    return Infinity;
  }
}
