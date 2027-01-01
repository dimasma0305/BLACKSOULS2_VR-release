// The eight wonders of the cheat book (combat/wonder-magic.js): what each does, and what none may do - move a boss or the player, work in
// co-op, or keep hold of a foe when it is over.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { HALL, world as base } from './helpers/spell-world.mjs';
import { cheatOf } from '../src/world/cheat-forms.js';

const { WONDERS } = await import('../src/combat/wonder-magic.js');
const { Breakables } = await import('../src/combat/breakables.js');
const { Breach } = await import('../src/combat/breach.js');
const { footprint } = await import('../src/combat/impact.js');
const { spellType } = await import('../src/game/skill-library.js');
const { CheatMagic } = await import('../src/combat/cheat-magic.js');
const { T } = await import('../src/world/mapmesh.js');

const STEP = 0.05;
function world(t, rows = HALL) {
  const w = base(t, rows), hand = { pressed: false, held: false };
  Object.assign(G.input, { xrPressed: () => false, xrHeld: () => false, attackPressed: () => hand.pressed, mouseHeld: () => hand.held, mouse: { dx: 0, dy: 0, wheel: 0 } });
  Object.assign(G.map, { mapId: 7, map: {} }); G.ui.setHint = () => {}; G.three = { camera: new THREE.PerspectiveCamera() };
  const { combat, player } = w;
  combat.allTargets = () => combat.enemies; combat.reflected = []; combat.reflectOntoEnemy = (e, s, o) => combat.reflected.push([e, s, o]); combat.staggered = () => false;
  combat.applyResourceDamage = (user, target, skill, v) => { target.hp = Math.max(0, target.hp - v); }; combat.checkEnemyDeath = e => { if (e.b.hp <= 0) e.alive = false; };
  combat.readyUsable = obj => { combat.ready = { obj, kind: 'cheat', fx: new THREE.Group(), marker: { setVisible() {}, setPose() {} } }; return true; };
  Object.assign(G.player, { canMove: () => true, knockback() {}, air: null, jumpY: 0 });
  Object.assign(player, { dead: 0, die() { this.dead++; this.hp = 0; }, removeState() { this.hp = Math.max(1, this.hp); } });
  const cheat = combat.cheat = new CheatMagic(combat, { view: () => ({ update() {}, dispose() {}, shed() {} }) });
  cheat.ray = () => { const o = G.player.headWorld(new THREE.Vector3()), at = w.at(w.look.x, w.look.y); at.y = w.look.up ?? 0; return { o, d: at.sub(o).normalize() }; };
  Object.assign(w.pc, { fx: 3, fy: 6 }); Object.assign(w.look, { x: 9, y: 6 });
  let was = false;
  const run = (s, held = false, each = null) => { for (let k = 0; k < Math.round(s / STEP); k++) { hand.held = held; hand.pressed = held && !was; was = held; each?.(k); if (combat.ready?.cheat) cheat.hold(combat.ready, STEP); cheat.update(STEP, false); w.great.update(STEP * cheat.flow, cheat.flow <= 0); } };
  const cast = (id, held = 0.1, then = 0.3) => { player.mp = 1000; assert.ok(cheat.take(id)); run(0.2); run(held, true); run(then); };
  return { ...w, cheat, run, cast };
}
const shot = (w, e, x, y) => { const p = { owner: 'enemy', enemy: e, skill: { id: 5 }, life: 9, homing: 0, steer: 1, accel: 0, gravity: 0, speed: 1, mesh: { position: w.at(x, y).setY(1.2) }, vel: new THREE.Vector3(-1, 0, 0) }; w.combat.projectiles.push(p); return p; };
const hits = (w, e) => w.struck.filter(s => s.e === e);
const ALL = ['beam', 'tide', 'grove', 'dragon', 'zero', 'heaven', 'petals', 'drift'];

test('none of the eight moves the player or a boss, none holds a boss, and none leaves anyone held', t => {
  for (const id of ALL) {
    const w = world(t), e = w.enemy(8, 6), boss = w.enemy(9, 7, { boss: true }); let held = false;
    w.cast(id, 2, 0); w.run(2.5, false, () => { held ||= !!boss.swept || boss.lift > 0; }); w.run(24);
    assert.ok(!held, `${id} held the boss`); assert.deepEqual([boss.fx, boss.fy], [9, 7], id); assert.deepEqual([w.pc.fx, w.pc.fy], [3, 6], id);
    assert.ok(!e.swept, `${id} left a foe held`); assert.equal(w.cheat.live.length, 0, id);
  }
});

test('boss immunity to restraint does not cancel exposure, squeeze or slam damage: it only loses a smaller part', t => {
  for (const id of ['grove', 'zero', 'drift']) {
    const w = world(t), x = id === 'grove' ? 9 : 5;
    const normal = w.enemy(x, 6), boss = w.enemy(x, 6, { boss: true });
    w.cast(id, 4, 6);
    const damage = e => hits(w, e).map(h => h.v);
    const c = cheatOf(id); assert.ok(damage(normal).length >= 1 && (id === 'grove' ? damage(boss).length >= 6 : damage(boss).length === 1), `${id} ${damage(boss).length}`);
    assert.ok(Math.abs(damage(boss)[0] / damage(normal)[0] - c.fate[1] / c.fate[0]) < 1e-3, id);
    assert.ok(!boss.swept && !boss.lift, id);
    assert.deepEqual([boss.fx, boss.fy], [x, 6]);
  }
});

test('none of the eight goes off in co-op, or costs anything there', t => {
  for (const id of ALL) { const w = world(t), e = w.enemy(8, 6), was = G.coop; G.coop = { active: true }; try { w.player.mp = 1000; w.cheat.take(id); w.run(0.2); w.run(1.5, true); w.run(2); assert.equal(w.player.mp, 1000, id); assert.equal(e.b.hp, e.b.mhp, id); } finally { G.coop = was; } }
});

test('Final Light: many small burns while it lasts, longer the longer it was gathered, and shots in it are gone', t => {
  const burns = held => { const w = world(t), e = w.enemy(9, 6, { boss: true }), off = w.enemy(9, 11), p = shot(w, e, 6, 6); w.cast('beam', held, 4); assert.equal(off.b.hp, off.b.mhp); assert.ok(p.life <= 0 || !w.combat.projectiles.includes(p)); return hits(w, e).length; };
  const few = burns(0.3), many = burns(2); assert.ok(few >= 3 && many > few * 2, `${few} ${many}`);
});

test('Final Light uses magic for props, trenches and pits, with one radius adjustment per impact', t => {
  const { combat, player, cheat, cast } = world(t);
  const c = cheatOf('beam'), type = spellType(c);
  assert.equal(type, 2);
  cast('beam', 2, 0.1);
  assert.equal(player.mp, 1000 - c.mp);
  const s = cheat.live.find(o => o.c === c);
  assert.equal(s.baseRadius, 1.6);
  G.view = { mesh: {} };
  const measure = (atk, mat) => {
    Object.assign(player, { atk, mat, level: 10 });
    const prop = {}, widths = [], rays = [], pit = [];
    combat.breakables = {
      on: true, ray: Breakables.prototype.ray, near: () => [prop], remains: () => [],
      cylinders: () => [{ x: 1, y: -1, z: 0, r: 0.5, h: 2 }],
      strike: (p, power, from, plane, kind) => rays.push(kind),
      blast: (at, r, power, user, kind) => assert.equal(kind, type),
    };
    combat.breach = {
      on: true, craters: [], groundEnv: () => ({}), wet: () => true,
      parts: (at, how) => widths.push(how.r),
      trenchesSoon(list) {
        // A second cut in the same batch represents a physical blade.
        Array.from(Breach.prototype.trenching.call(this, [...list, [s.end, { way: 0, half: 1, r: 1 }]]));
      },
      works: { idle: true }, digOn: Breach.prototype.digOn,
      craterSoon: (at, r, kind, opts) => pit.push([r, opts.type]),
      chaos: { on: true, blast: (at, r, power, kind) => assert.equal(kind, type) },
    };
    Object.assign(s, { from: new THREE.Vector3(), way: new THREE.Vector3(1, 0, 0), len: 3,
      end: new THREE.Vector3(3, 0, 0), mark: new THREE.Vector3(1, 0, 0), what: 'wall', blaze: Infinity, pit: 0 });
    WONDERS.beam.burn(cheat, s);
    WONDERS.beam.burn(cheat, s);
    assert.deepEqual(rays, [type, type]);
    assert.deepEqual(pit, [[2.5, type]]);
    assert.deepEqual(widths, [(0.55 + 0.45 * 1.6) * Math.sqrt(footprint(type)), Math.sqrt(footprint(1))]);
    return widths;
  };
  const [beam, blade] = measure(10, 120), [otherBeam, otherBlade] = measure(120, 10);
  assert.ok(beam > otherBeam && blade < otherBlade);
});

test('Great Tide carries foes along, hits each once, and breaks on a wall', t => {
  const w = world(t), e = w.enemy(7, 6); w.cast('tide', 1.6, 5); assert.equal(hits(w, e).length, 1); assert.ok(e.fx > 9, `carried to ${e.fx}`);
  const rows = HALL.map((r, y) => (y > 0 && y < 12 ? `${r.slice(0, 11)}#${r.slice(12)}` : r)), v = world(t, rows), a = v.enemy(7, 6), b = v.enemy(14, 6); v.cast('tide', 1.6, 5);
  assert.ok(a.fx < 11, `through the wall, to ${a.fx}`); assert.equal(b.b.hp, b.b.mhp, 'no one behind it is touched');
});

test('Sea of Trees holds foes for a time and squeezes them, then lets them go', t => {
  const w = world(t), e = w.enemy(9, 6), c = cheatOf('grove'); e.b.hp = 1e9; w.cast('grove', 1.6, 1.5); assert.ok(e.swept, 'held'); const first = hits(w, e).length;
  w.run(c.bind); assert.ok(!e.swept, 'and let go'); assert.ok(hits(w, e).length > first); assert.equal(w.cheat.live.length, 1, 'the forest stands on'); w.run(c.life + 2); assert.equal(w.cheat.live.length, 0);
});

test('Black Flame Dragon bites while it is led and its last blast grows with its flight', t => {
  const last = held => { const w = world(t), e = w.enemy(9, 6); w.cast('dragon', held, 0); const bites = hits(w, e).length; w.run(4); return [bites, Math.max(...hits(w, e).map(s => s.v))]; };
  const [none, small] = last(0.2), [bites, big] = last(3.5); assert.equal(none, 0); assert.ok(bites > 1, `${bites} bites`); assert.ok(big > small * 1.5, `${small} ${big}`);
});

test('Absolute Zero hurts no one until it is let go, and more whom it held longer', t => {
  const w = world(t), near = w.enemy(4.5, 6), far = w.enemy(9, 6); w.cheat.take('zero'); w.player.mp = 1000; w.run(0.2); w.run(3, true); assert.ok(near.swept && far.swept); assert.equal(w.struck.length, 0);
  w.run(2); assert.equal(hits(w, near).length, 1); assert.equal(hits(w, far).length, 1); assert.ok(hits(w, near)[0].v > hits(w, far)[0].v); assert.ok(!near.swept && !far.swept);
  const v = world(t), e = v.enemy(6, 6); v.player.mp = 1000; v.cheat.take('zero'); v.run(0.2); v.run(14, true); assert.equal(v.cheat.act, null, 'it lets go by itself'); assert.equal(hits(v, e).length, 1);
});

test("Heaven's Sword hits once along its line and no one beside it", t => {
  const w = world(t), on = w.enemy(10, 6), off = w.enemy(8, 10); w.cast('heaven', 1.6, 3); assert.equal(hits(w, on).length, 1); assert.equal(off.b.hp, off.b.mhp);
});

test('Thousand Petals cut again and again, and cut shots down', t => {
  const w = world(t), e = w.enemy(8, 6); w.look.up = 1; w.player.mp = 1000; w.cheat.take('petals'); w.run(0.2); w.run(1.5, true); const p = shot(w, e, 8, 6); w.run(1, true); assert.ok(hits(w, e).length > 5); assert.ok(p.life <= 0 || !w.combat.projectiles.includes(p)); assert.equal(w.combat.reflected.length, 0);
});

test('Weightless lifts foes without harm, and all the harm comes with the ground', t => {
  const w = world(t), e = w.enemy(9, 6); w.player.mp = 1000; w.cheat.take('drift'); w.run(0.2); w.run(3, true); assert.ok(e.lift > 1, `lifted ${e.lift}`); assert.equal(w.struck.length, 0); w.run(2); assert.equal(hits(w, e).length, 1); assert.ok(!(e.lift > 0.01) && !e.swept);
});
