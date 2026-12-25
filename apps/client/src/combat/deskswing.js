// The weapon's blows on the flat screen (PC), moved as Western swordsmanship moves a sword: the hand travels and the
// blade turns about it, its edge first through each cut - not the hand tipping the weapon where it is.
// At rest it is carried in the relaxed hand at the right hip, the point down.
// A click: a cut, the next one taking up where the last left off while the clicks come quickly - from above right down
// across to the left (Oberhau), back up from below left (Unterhau), across from the right (Zwerchhau), back from the
// left (Mittelhau), and round again. Pressed, the blade is already drawn back to where its cut starts. Held long enough
// for a charged blow, it is raised beside the head instead, the point to the front (Ochs), and let go it thrusts out
// (Stich). Only how it looks: what a blow hits, when and how far, is combat.js's as before (the blow's 0.32 s; its hits
// from a quarter of it on). Fists keep their own swing, guns and bows their hold (combat.js).
// Poses are in the camera's space (rest in the body's - DESK_REST): the hand where the weapon's group is, the blade
// along the group's -Z, the flats of the blade along its ±Y (combat.js wrapDesktop turns the model so) - turned toward
// the eyes through the blows, so the blade (a flat cut-out of its icon) is seen as a blade and not a line.
import * as THREE from 'three';

const V = a => new THREE.Vector3(...a);
const _m = new THREE.Matrix4(), ZERO = new THREE.Vector3(), _up = new THREE.Vector3(), _back = new THREE.Vector3();
// the blade pointing along d, its flat toward up
function orient(d, up, q = new THREE.Quaternion()) {
  _m.lookAt(ZERO, d, up);              // (lookAt puts -Z toward the target: the blade)
  return q.setFromRotationMatrix(_m);
}
// a pose held still: the hand at p, the blade pointing along d, its flat toward up (when not given: to the eyes)
const pose = (p, d, up) => {
  const pp = V(p), dd = V(d).normalize();
  if (!up) _up.copy(pp).addScaledVector(dd, 0.25).negate();
  return { p: pp, q: orient(dd, up ? V(up) : _up) };
};

// held still: in the relaxed hand at the right hip, the point down and a little forward, the flat out (a little
// forward). This one is in the body's own space - where the eyes are, turned as the body is but not tipped as they look
// up or down (update()'s body): it stays at the hip as one looks about, out of view ahead and seen looking down, where
// the others see it
export const DESK_REST = pose([0.23, -0.8, -0.04], [0.05, -0.78, -0.62], [0.87, 0, -0.5]);
// a fist, a gun or a bow: held out low right (their own swing / shot)
export const DESK_HOLD = { p: V([0.28, -0.3, -0.45]), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0.15, 0)) };
const WIND = 0.25, FINISH = 0.62;      // of a blow's time: drawn back to the cut's start until WIND, cut until FINISH, then through
const CHAIN = 0.6;                     // s after a blow ends within which a click takes up the chain
const RECOVER = 12;                    // 1/s: how fast the blade comes back to rest
const DRAW = 16;                       // 1/s: how fast a press draws it back to its cut's start (or the charge, into Ochs)
const TILT = 0.6;                      // the flat turned this much toward the eyes through a cut (seen as a blade, not a line)
const CHARGED = 0.35;                  // a blow charged this much (combat.js's 'strong' charge) is the thrust

const smooth = t => t * t * (3 - 2 * t);
const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = t => 1 - Math.pow(1 - t, 3);
// a point along a curve from a through b (passed half way) to c
function through(a, b, c, t, out = new THREE.Vector3()) {
  const ctrl = b.clone().multiplyScalar(2).addScaledVector(a, -0.5).addScaledVector(c, -0.5);
  const u = 1 - t;
  return out.copy(a).multiplyScalar(u * u).addScaledVector(ctrl, 2 * u * t).addScaledVector(c, t * t);
}
// where a cut's blade points a radians on from the front (f) toward the way its tip goes (s)
const bladeAt = (c, a) => c.f.clone().multiplyScalar(Math.cos(a)).addScaledVector(c.s, Math.sin(a));

// a cut: the blade turning in one plane - f where it points as it passes the front, s the way its tip goes then -
// from a0 to a1 (radians from f toward s, a0 behind the side it starts from), the hand from `from` through `mid` to `to`
const CUTS = [
  { name: 'Oberhau', f: [-0.14, -0.2, -1], s: [-1, -1, 0], a0: -1.6, a1: 1.3, from: [0.3, -0.02, -0.4], mid: [0.06, -0.18, -0.6], to: [-0.18, -0.36, -0.46] },
  { name: 'Unterhau', f: [0.14, 0.02, -1], s: [1, 1, 0], a0: -1.45, a1: 1.35, from: [-0.2, -0.36, -0.44], mid: [0.04, -0.18, -0.6], to: [0.28, -0.04, -0.44] },
  { name: 'Zwerchhau', f: [0, -0.06, -1], s: [-1, 0, 0], a0: -1.6, a1: 1.4, from: [0.32, -0.16, -0.38], mid: [0.04, -0.16, -0.62], to: [-0.28, -0.18, -0.44] },
  { name: 'Mittelhau', f: [0, -0.04, -1], s: [1, 0, 0], a0: -1.55, a1: 1.4, from: [-0.28, -0.18, -0.44], mid: [0.02, -0.16, -0.62], to: [0.32, -0.15, -0.4] },
].map(whole);
// (its sides found once)
function whole(c) {
  const f = V(c.f).normalize(), s0 = V(c.s);
  const s = s0.addScaledVector(f, -s0.dot(f)).normalize();
  const up = new THREE.Vector3().crossVectors(f, s).addScaledVector(new THREE.Vector3(0, 0, 1), TILT).normalize();
  const cut = { ...c, f, s, up, from: V(c.from), mid: V(c.mid), to: V(c.to) };
  cut.q0 = orient(bladeAt(cut, c.a0), up);          // (drawn back: where the cut starts)
  return cut;
}
// ... one that goes any way at all: roll (0: level, over 0: rising, -PI / 2: straight down) and side as the strokes of an art
// have them (world/great-forms.js strokesOf)
export function cutAlong(roll, side = 1) {
  const x = Math.cos(roll) * side, y = Math.sin(roll);
  return whole({ f: [-0.12 * x, -0.1 - 0.06 * y, -1], s: [x, y, 0], a0: -1.75, a1: 1.45, from: [0.04 - 0.32 * x, -0.16 - 0.27 * y, -0.4], mid: [0.04, -0.16, -0.64], to: [0.04 + 0.3 * x, -0.18 + 0.28 * y, -0.46] });
}
// the charge's guard (Ochs: raised beside the head, the point to the front - at what is before the eyes) and the
// thrust's end (Stich: the arm out, the point on into it)
const OCHS = pose([0.2, -0.08, -0.26], [-0.24, -0.02, -0.97]);
const STICH = pose([0.08, -0.22, -0.58], [-0.1, 0.14, -0.985], [-0.7, 0.7, 0.1]);

// a cut's pose at k (0-1 of the blow), drawn back from `start` (where the blade was as it began)
function cutPose(c, k, start, out) {
  if (k < WIND) {
    const t = easeOut(k / WIND);
    out.p.lerpVectors(start.p, c.from, t);
    out.q.slerpQuaternions(start.q, c.q0, t);
    return out;
  }
  // the cut itself, then through: the blade runs on a little past its end and settles there
  const t = k < FINISH ? easeInOut((k - WIND) / (FINISH - WIND)) : 1 + 0.06 * Math.sin(Math.PI * (k - FINISH) / (1 - FINISH));
  through(c.from, c.mid, c.to, Math.min(t, 1), out.p);
  orient(bladeAt(c, c.a0 + (c.a1 - c.a0) * t), c.up, out.q);
  return out;
}
// the thrust's pose at k, from `start` (the guard the charge drew it back to) - drawn half way back to `rest` at the end
function thrustPose(k, start, out, rest = DESK_REST) {
  if (k < 0.1) {                        // a little further back first
    const t = smooth(k / 0.1);
    out.p.copy(start.p).add(_back.set(0.01, 0.01, 0.04).multiplyScalar(t));
    out.q.copy(start.q);
  } else if (k < 0.38) {                // out, fast
    const t = easeOut((k - 0.1) / 0.28);
    out.p.copy(start.p).add(_back.set(0.01, 0.01, 0.04)).lerp(STICH.p, t);
    out.q.slerpQuaternions(start.q, STICH.q, t);
  } else if (k < 0.65) {                // held there
    out.p.copy(STICH.p); out.q.copy(STICH.q);
  } else {                              // drawn half way back (the rest of the way after the blow)
    const t = smooth((k - 0.65) / 0.35) * 0.5;
    out.p.lerpVectors(STICH.p, rest.p, t);
    out.q.slerpQuaternions(STICH.q, rest.q, t);
  }
  return out;
}
// (tests, pictures) a blow's pose: `cut` 0-3 or 'thrust', at k, begun from `start` (when not given: rest - the charge's
// guard for the thrust)
export function deskBlowPose(which, k, start = which === 'thrust' ? OCHS : DESK_REST) {
  const out = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
  return which === 'thrust' ? thrustPose(k, start, out) : cutPose(CUTS[which], k, start, out);
}
// how a cut goes, to the eyes: { f: where the blade points as it passes the front, s: the way its tip goes }; null: a thrust
export const deskWay = style => (CUTS[style] ? { f: CUTS[style].f, s: CUTS[style].s } : null);
export const DESK_CUTS = CUTS.map(c => c.name);
const _rest = { p: new THREE.Vector3(), q: new THREE.Quaternion() };

// the strokes of an art, one after another: list: [{ wait (s until it has passed the middle), roll, side } | { wait, stab, i }]
// each is drawn back for as long as there is before it (raised, and held there, where that is long), and then cuts
const ART_CUT = 0.13, ART_REST = 0.24;
export function artMoves(list) {
  let from = 0;
  return list.map((o, i) => {
    const next = list[i + 1], hit = Math.max(from + 0.06, o.wait + 0.05), end = next ? Math.min(hit + ART_CUT / 2, Math.max(hit, next.wait)) : hit + ART_CUT / 2, m = { from, hit: Math.max(from + 0.04, hit - ART_CUT / 2), end, stab: o.stab ? new THREE.Vector3(Math.sin((o.i || 0) * 2.5) * 0.09, Math.cos((o.i || 0) * 2.5) * 0.07, 0) : null, cut: o.stab ? null : cutAlong(o.roll, o.side) };
    from = end;
    return m;
  });
}
const STAB_BACK = pose([0.2, -0.2, -0.2], [-0.12, 0.05, -0.99]);
// where the blade is t s into them; start: where it was before
function artPose(moves, t, start, out) {
  const i = Math.max(0, moves.findIndex(m => t < m.end)), last = moves[moves.length - 1], m = t >= last.end ? last : moves[i], before = m === moves[0] ? start : ends(moves[moves.indexOf(m) - 1]), first = m.cut ? { p: m.cut.from, q: m.cut.q0 } : { p: STAB_BACK.p.clone().add(m.stab), q: STAB_BACK.q };
  if (t < m.hit) {
    const long = m.hit - m.from, k = easeOut(Math.min(1, (t - m.from) / Math.min(long, 0.16)));
    out.p.lerpVectors(before.p, first.p, k); out.q.slerpQuaternions(before.q, first.q, k);
    // (held back, it trembles, and goes back a little further)
    if (long > 0.25) { const h = Math.max(0, t - m.from - 0.12); out.p.z += 0.09 * smooth(Math.min(1, h / long)); out.p.x += Math.sin(t * 61) * 0.004 * Math.min(1, h * 6); }
    return out;
  }
  const k = Math.min(1, (t - m.hit) / Math.max(0.03, m.end - m.hit));
  if (m.cut) { through(m.cut.from, m.cut.mid, m.cut.to, easeInOut(k), out.p); orient(bladeAt(m.cut, m.cut.a0 + (m.cut.a1 - m.cut.a0) * easeInOut(k)), m.cut.up, out.q); }
  else { const e = ends(m); out.p.lerpVectors(first.p, e.p, easeOut(k)); out.q.slerpQuaternions(first.q, e.q, easeOut(k)); }
  return out;
}
const ends = m => (m.cut ? { p: m.cut.to, q: orient(bladeAt(m.cut, m.cut.a1), m.cut.up) } : { p: STICH.p.clone().add(m.stab), q: STICH.q });

// one player's blade on the flat screen: begin() as a blow starts, update() every frame (the blow's own time, the press
// or charge held, or rest), reset() when the weapon changes (blade: false - a fist, gun or bow - held as DESK_HOLD)
export class DeskSwing {
  constructor() { this.reset(); }
  reset(weapon = null, blade = true) {
    this.blade = blade;
    this.next = 0; this.endedAt = -99; this.blow = null; this.coming = null;
    const rest = blade ? DESK_REST : DESK_HOLD;
    this.art = null;
    this.pose = { p: rest.p.clone(), q: rest.q.clone() };
    if (weapon) { weapon.position.copy(rest.p); weapon.quaternion.copy(rest.q); }
  }
  // the cut a click now makes: the chain's next one - its first again when the last blow ended a while ago
  cutNow(now) { return now - this.endedAt > CHAIN ? 0 : this.next; }
  // an art's own strokes, only to be seen: over whatever blow is under way, until they are done or a new blow begins
  play(list, now) {
    if (!this.blade || !list?.length) return false;
    const moves = artMoves(list);
    this.art = { moves, from: now, till: now + moves[moves.length - 1].end + ART_REST, start: { p: this.pose.p.clone(), q: this.pose.q.clone() } };
    return true;
  }
  playing(now) { return !!this.art && now < this.art.till; }
  // a blow begins (combat.js's swing, its charge): a thrust if charged, else the cut the press drew back for
  begin(swing, now) {
    const thrust = (swing.charge || 0) >= CHARGED;
    const cut = this.coming ?? this.cutNow(now);
    swing.style = thrust ? 'thrust' : cut;
    if (!thrust) this.next = (cut + 1) % CUTS.length;
    this.blow = swing; this.coming = null; this.art = null;
    this.start = { p: this.pose.p.clone(), q: this.pose.q.clone() };
  }
  // is the blade cutting now (k: 0-1 of the blow): through the cut itself - not while it is drawn back to the cut's start
  // nor once it has run out - or on a thrust's way out (thrustPose). What leaves an afterimage (bladefx.js)
  cutting(swing, k, now = 0) {
    if (this.art) { const t = now - this.art.from; return this.art.moves.some(m => t >= m.hit && t < m.end); }
    if (!this.blade || !swing || swing !== this.blow) return false;
    return swing.style === 'thrust' ? k >= 0.1 && k < 0.38 : k >= WIND && k < FINISH;
  }
  // the blade where it is now: the blow's pose (k: 0-1 of it); else, pressed (charge: 0-1 held, or null), drawn back to
  // where its cut starts - or raised into Ochs once it is charged enough for the thrust; else back to rest. body: the
  // turn from the body's own space to the camera's (DESK_REST)
  update(weapon, dt, now, swing, k, charge, body) {
    if (!this.blade) return;
    const pose = this.pose, rest = _rest;
    if (this.art && now >= this.art.till) this.art = null;
    rest.p.copy(DESK_REST.p).applyQuaternion(body); rest.q.copy(body).multiply(DESK_REST.q);
    if (this.art) {
      artPose(this.art.moves, now - this.art.from, this.art.start, pose);
    } else if (swing && swing === this.blow) {
      const out = { p: pose.p, q: pose.q };
      if (swing.style === 'thrust') thrustPose(k, this.start, out, rest); else cutPose(CUTS[swing.style], k, this.start, out);
    } else {
      if (this.blow) { this.blow = null; this.endedAt = now; }
      if (charge != null) {
        this.coming ??= this.cutNow(now);
        const a = 1 - Math.exp(-dt * DRAW);
        if (charge < CHARGED) {
          const c = CUTS[this.coming];
          pose.p.lerp(c.from, a); pose.q.slerp(c.q0, a);
        } else {
          // a tremble as the charge fills
          const p = OCHS.p.clone();
          p.x += Math.sin(now * 53) * 0.003 * charge; p.y += Math.sin(now * 41 + 1) * 0.003 * charge;
          pose.p.lerp(p, a); pose.q.slerp(OCHS.q, a);
        }
      } else {
        this.coming = null;
        const a = 1 - Math.exp(-dt * RECOVER);
        pose.p.lerp(rest.p, a); pose.q.slerp(rest.q, a);
      }
    }
    weapon.position.copy(pose.p);
    weapon.quaternion.copy(pose.q);
  }
}
