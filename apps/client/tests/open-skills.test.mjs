// Skills that are no magic have a look of their own and leave their mark; the ground, the shore and the water take it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { HALL, world } from './helpers/spell-world.mjs';
import { BLADED, BY_WEAPON, FORMS, LAND, formOf, strikes, tears } from '../src/world/great-forms.js';
import { GASHES, MARKS, MOST, scar, setMarks } from '../src/world/scars.js';
import { along, dig, dip, edgeOf, isLoose, planCrater, planTrench, stuffOf, underOf } from '../src/world/craters.js';
import { BOLT, boltTree } from '../src/world/bolt-marks.js';
import { SPLASH, crownGeometry, shapeCrown } from '../src/world/splash.js';
import { Debris, POND } from '../src/world/debris.js';
import { borders } from '../src/world/borders.js';
import { TILE } from '../src/world/tiles.js';
import { GREAT_FORMS } from '../src/game/bs2ids.js';
const { LOOKS } = await import('../src/world/great-view.js');

const blow = (o = {}) => ({ id: 500, scope: 1, repeats: 1, hit_type: 1, mp_cost: 5, effects: [], ...o, damage: { type: 1, element_id: 0, ...o.damage } });

test('no blow with a weapon is without a look, whatever weapon it is', () => {
  for (const weapon of [0, ...Object.keys(BY_WEAPON).map(Number)]) for (const scope of [1, 2, 3, 4, 5, 6]) for (const repeats of [1, 3]) {
    const form = formOf(blow({ scope, repeats }), { weapon });
    assert.ok(FORMS[form] && LOOKS[form], `${weapon} ${scope} x${repeats}`);
  }
  for (const form of Object.values(GREAT_FORMS)) assert.ok(FORMS[form], form);
  assert.equal(formOf(blow({ id: 1 }), { weapon: 4 }), null, 'the plain blow stays plain');
  assert.equal(strikes(blow({ repeats: 3 })), 3); assert.equal(strikes(blow({ scope: 1, repeats: 40 })), 8);
});

for (const form of ['slash', 'combo', 'cleave', 'claw', 'bite', 'rush', 'bash', 'shot']) test(`${form}: struck into the open it is seen, breaks what is there and hurts nobody`, t => {
  const w = world(t, HALL), foe = w.enemy(12, 6), done = []; w.pc.fx = 4; w.pc.fy = 6; w.look.x = 6; w.look.y = 6;
  const obj = w.skill(501, { hit_type: 1, repeats: 2, animation_id: 0 }); w.great.form = () => form;
  w.combat.breach = { on: true, trench: () => { done.push(['trench']); return true; }, crater: () => done.push(['crater']), hit: () => done.push(['hit']) };
  w.combat.breakables = { on: true, blast: () => done.push(['blast']), blade: () => done.push(['blast']) };
  w.combat.strikeOpen(obj, w.combat.readyAim());
  assert.equal(w.great.live.length, 1); assert.equal(w.great.live[0].form, form); w.go(0.4); assert.ok(done.some(d => d[0] === 'blast'));
  assert.equal(done.filter(d => d[0] === 'trench').length, { slash: 1, combo: 2, cleave: 1, claw: 3, rush: 1 }[form] || 0); assert.equal(done.some(d => d[0] === 'crater'), ['bite', 'bash'].includes(form));
  w.go(4); assert.equal(w.great.live.length, 0); assert.equal(w.struck.length, 0); assert.equal(foe.b.hp, foe.b.mhp);
});
test('one struck is thrown back only by the hard ones, and a boss never', t => {
  for (const [form, boss, moved] of [['rush', false, true], ['rush', true, false], ['slash', false, false]]) {
    const w = world(t, HALL); w.pc.fx = 4; w.pc.fy = 6; w.look.x = 6; w.look.y = 6;
    const foe = w.enemy(5.4, 6, { boss }); w.great.form = () => form;
    w.great.lands(w.skill(502, { hit_type: 1 }), foe.worldPos(new THREE.Vector3()), 1.35, foe);
    assert.equal(foe.knock.x > 0, moved, `${form} ${boss}`); assert.equal(w.struck.length, 0);
  }
});
test('a plain attack of no cost marks no ground', t => {
  const w = world(t, HALL), foe = w.enemy(5.4, 6); let cuts = 0; w.great.form = () => 'slash'; w.combat.breach = { gash: () => cuts++, trench: () => ++cuts };
  w.great.lands(w.skill(503, { hit_type: 1, mp_cost: 0 }), foe.worldPos(new THREE.Vector3()), 1.35, foe); w.go(1); assert.equal(cuts, 0);
});

for (const form of BLADED) test(`${form}: it strikes and never flies, with as many blows as the skill has`, t => {
  for (const [scope, repeats, foes] of [[1, 1, 1], [1, 4, 1], [2, 2, 2], [5, 2, 2]]) {
    const w = world(t, HALL); w.pc.fx = 4; w.pc.fy = 6; w.look.x = 9; w.look.y = 6; w.great.form = () => form;
    const list = Array.from({ length: foes }, (_, i) => w.enemy(5.3, 5.8 + i * 0.5)), later = [];
    const obj = w.skill(510, { hit_type: 1, scope, repeats, animation_id: 4 }), shown = [];
    G.screen.playAnimationOn = (at, id, opts) => shown.push(opts); w.combat.spawnProjectile = () => assert.fail('nothing flies'); w.combat.breach = w.combat.breakables = null;
    w.combat.menuWeaponLater = (context, ms, fn) => later.push(fn);
    w.combat.letGo(obj, w.rig.headWorld(new THREE.Vector3()), w.combat.readyAim(), {});
    w.go(1.5); for (const fn of later) fn();
    assert.equal(w.struck.length, scope === 1 ? repeats : scope === 2 ? repeats * list.length : repeats * 3, `scope ${scope} x${repeats}`);
    assert.ok(shown.length && shown.every(o => o.bare), 'of the old drawing only the sounds');
  }
});
test('the old drawings stay where there is no new one: in co-op, with the setting off, for a thing', t => {
  const w = world(t, HALL), obj = w.skill(511, { hit_type: 1, animation_id: 4 }), seen = []; G.screen.playAnimationOn = (at, id, opts) => seen.push(!!opts.bare); w.great.form = () => 'slash';
  w.combat.oldAnim(obj, {}, 4); G.settings.greatSpells = false; w.combat.oldAnim(obj, {}, 4); G.settings.greatSpells = true; G.coop = { active: true }; w.combat.oldAnim(obj, {}, 4); G.coop = null;
  w.great.form = () => null; w.combat.oldAnim(obj, {}, 4); assert.deepEqual(seen, [true, false, false, false]);
  w.great.form = () => 'slash'; w.combat.foeAnim(obj, { x: 1, y: 1, z: 1 }, 4); assert.equal(w.great.live.length, 1, 'theirs are seen the new way too'); assert.equal(w.struck.length, 0);
});
test('a cut goes out over open water, which a walk does not, and stops at a wall', t => {
  const w = world(t, HALL), g = w.great, from = { x: 3, z: 9 }, s = { dx: 1, dz: 0 }; g.clearWay = (a, b) => b.x < 6;
  assert.ok(g.openOver(from, s, 12) <= 3); POND.at = x => (x >= 5.5 && x < 10 ? { level: 0, y: -1 } : null);
  t.after(() => { POND.at = null; }); G.solidTopAt = x => (x >= 7 ? 2 : -Infinity);
  const far = g.openOver(from, s, 12); assert.ok(far > 5 && far < 8, String(far));
});
test('the ground tears along the way of the blade', () => {
  const s = { x: 0, z: 0, dx: 0, dz: -1, turn: 1, k: 1, len: 9 }, ahead = o => Math.abs(Math.sin(o.way)) > 0.99;
  assert.ok(!ahead(tears('slash', s)[0])); for (const f of ['cleave', 'thrust', 'rush', 'cut']) assert.ok(ahead(tears(f, s)[0]), f);
  const [a, b] = tears('combo', s, 2); assert.ok(Math.cos(a.way) * Math.cos(b.way) < 0 && b.wait > a.wait, 'from one side, then from the other');
  const right = tears('slash', { ...s, turn: 1 })[0]; assert.ok(along({ ...right, x: 0, z: 0 }, 1)[0] > 0, 'from the left over to the right');
  assert.ok(tears('cut', s, 1, 40)[0].r > tears('cut', s, 1, 5)[0].r); assert.deepEqual(tears('shot', s), []);
});
test('a trench is long and narrow, stops before what is no open floor, and closes nothing off', () => {
  const env = { floor: () => 0 }, way = { way: 0, half: 3, r: 0.4 }, c = planTrench(10, 10, way, env);
  assert.ok(dip([c], 10, 10) < -0.25 && dip([c], 12, 10) < 0); assert.equal(dip([c], 10, 11.5), 0); assert.equal(dip([c], 14.2, 10), 0); assert.ok(edgeOf(c, 10, 10) < 0.2);
  const wall = { floor: x => (x > 12 ? null : 0), beside: () => null }, short = planTrench(10, 10, way, wall); assert.ok(short.half < 2.2);
  assert.equal(planTrench(10, 10, { ...way, whole: true }, wall), null); assert.equal(planTrench(13, 10, way, wall), null);
  let list = dig([], c); const once = dip(list, 10, 10); list = dig(list, planTrench(10.1, 10, way, env)); assert.ok(dip(list, 10, 10) < once - 0.1, 'the same cut again goes deeper');
  const twice = dip(list, 10, 10); list = dig(list, planCrater(10, 10, 1, env)); assert.ok(dip(list, 10, 10) < twice - 0.1); assert.equal(dip(list, 30, 10), 0);
});

test('cuts cross one another, the oldest close first, and the grass knows which way each goes', () => {
  let list = scar([], { x: 9, z: 9, floor: 0, r: 1, kind: 'fire', born: 0 });
  for (let i = 0; i < GASHES + 4; i++) list = scar(list, { x: 0, z: 0, floor: 0, r: 1, kind: 'gash', born: i, seed: 10 + Math.PI / 2 });
  assert.equal(list.filter(s => s.kind === 'gash').length, GASHES); assert.equal(list[0].kind, 'fire', 'a greater mark is not pushed out');
  assert.equal(list.find(s => s.kind === 'gash').born, 4); assert.ok(list.length <= MOST);
  setMarks(list); const line = MARKS.scarLine.value;
  assert.equal(line[0].z, 0); assert.equal(line[1].z, 1); assert.ok(Math.abs(line[1].y - 1) < 1e-6); setMarks([]);
});

test('what lies under the ground is of its kind: soil under turf, darker sand under sand', () => {
  assert.equal(stuffOf([80, 150, 50]), 'turf'); assert.equal(stuffOf([220, 180, 110]), 'sand'); assert.equal(stuffOf([225, 228, 235]), 'snow'); assert.equal(stuffOf([130, 130, 125]), 'stone');
  assert.ok(isLoose([220, 180, 110]) && isLoose([225, 228, 235]) && !isLoose([80, 150, 50]));
  const soil = underOf([80, 150, 50]), sand = underOf([220, 180, 110]);
  assert.ok(soil[0] > soil[1] && soil[1] > soil[2], 'no green under the grass'); assert.ok(sand[0] < 220 && sand[0] > sand[2]);
});
test('lightning burns a few long thin branching lines, all within their round', () => {
  let n = 11; const tree = boltTree(() => (n = (n * 48271) % 2147483647) / 2147483647);
  assert.ok(tree.length > 60); assert.ok(tree.every(s => Math.hypot(s.x1, s.z1) <= 0.97 && s.w <= BOLT.wide * 1.5)); assert.ok(tree.some(s => Math.hypot(s.x1, s.z1) > 0.6));
});
test('a splash rises, is torn at the top and falls again', () => {
  const g = crownGeometry(), high = [0.02, 0.25, 0.4, 3].map(t => shapeCrown(g, t, 1, 0.6)), last = SPLASH.round + 1;
  assert.ok(high[1] > high[0] && high[1] > high[3]);
  shapeCrown(g, 0.25, 1, 0.6); const p = g.attributes.position, c = g.attributes.color, top = Array.from({ length: SPLASH.round }, (_, k) => p.getY((SPLASH.rows - 1) * last + k));
  assert.ok(Math.max(...top) > Math.min(...top) * 1.2, 'no even rim'); assert.ok(p.array.every(Number.isFinite) && c.array.every(Number.isFinite));
  for (let k = 0; k < 3; k++) assert.ok(Math.abs(p.array[k] - p.array[SPLASH.round * 3 + k]) < 1e-5, 'closed round');
});
test('a stone splashes once and lies on the bed; wood stays up', t => {
  t.after(() => { POND.at = POND.splash = null; });
  let splashes = 0; POND.at = () => ({ level: 0, y: -2 }); POND.splash = () => splashes++;
  const drop = floats => { const d = new Debris(new THREE.Group(), 20), white = new THREE.Color(1, 1, 1); d.throwBlock(new THREE.Vector3(0, 1, 0), new THREE.Vector3(), 0.15, white); const b = d.blocks[0]; b.floats = floats; for (let i = 0; i < 400; i++) d.update(1 / 60, () => -2, () => -Infinity); return b.y; };
  assert.ok(drop(false) < -1.5); assert.equal(splashes, 1); assert.ok(drop(true) > -0.6);
});
test('grass runs into sand a little at a time; onto a built floor it does not', () => {
  const colour = { g: [80, 150, 50], s: [220, 180, 110], b: [150, 90, 60] }, id = { g: TILE.A2 + 48, s: TILE.A2 + 96, b: 1536 };
  const canvas = () => { let px = new Uint8ClampedArray(32 * 32 * 4); return { width: 0, height: 0, get px() { return px; }, getContext: () => ({ set fillStyle(c) { this.c = c; }, clearRect() { px.fill(0); }, fillRect() { for (let i = 0; i < px.length; i += 4) px.set([...this.c, 255], i); },
    getImageData: () => ({ data: px.slice() }), createImageData: () => ({ data: new Uint8ClampedArray(32 * 32 * 4) }), putImageData: im => { px = im.data; }, drawImage() {} }) }; };
  const rows = ['gggsss', 'gggsss', 'gggsss', 'bbbbbb'], grid = { w: 6, h: 4, valid: (x, y) => x >= 0 && y >= 0 && x < 6 && y < 4, tile: (x, y, z) => (z ? 0 : id[rows[y][x]]) };
  const draw = (g, tile) => { g.fillStyle = colour[Object.keys(id).find(k => id[k] === tile)]; g.fillRect(); };
  const edge = borders(grid, draw, { level: () => 0, make: canvas });
  assert.equal(edge.of(0, 1), null, 'far from the edge as drawn');
  const px = edge.of(2, 1).canvas.px, share = x => { let n = 0; for (let y = 0; y < 32; y++) if (px[(y * 32 + x) * 4 + 3] > 40) n++; return n; };
  const near = share(30) + share(31), off = share(0) + share(1);
  assert.ok(near > off, 'more sand towards the sand'); assert.ok(near < 64 || off > 0, 'and no straight line');
});
