// The cheat magic: a book of its own, none of the game's skills; what each deals; what it may never do (co-op, one's own HP, the
// story's ways, bosses moved); time stopped, wound back and let go.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { HALL, world as base } from './helpers/spell-world.mjs';
import { CHEATS, blowOf, cheatOf, cheatSkill, doomAt, furrow, sheetOf, slash, winding } from '../src/world/cheat-forms.js';
import { FORMS, inPlane } from '../src/world/great-forms.js';

const { CheatMagic, DEEDS } = await import('../src/combat/cheat-magic.js');
const { CheatMenuPart } = await import('../src/ui/cheat-menu.js');
const { entryStatus } = await import('../src/ui/quickslots.js');
const { CHEAT_LOOKS } = await import('../src/world/cheat-view.js');
const { LOOKS } = await import('../src/world/great-view.js');
const { T } = await import('../src/world/mapmesh.js');

test('a crowded rewind capture is staggered but a time stop still captures everything immediately', () => {
  const blocks = Array.from({ length: 1200 }, (_, i) => ({ i, size: 0.12 }));
  const owner = { time: 0, debris: { blocks } };
  const magic = new CheatMagic({ breakables: owner });
  const seen = new Set();
  magic.motion.record = o => seen.add(o.i);
  for (let i = 1; i <= 4; i++) {
    magic.recordMotion(1 / 60);
    assert.equal(seen.size, 300 * i);
  }
  seen.clear();
  magic.recordMotion(1 / 60);
  assert.equal(seen.size, 300);
  seen.clear();
  magic.halt();
  assert.equal(seen.size, 1200);
  magic.rest();
  assert.equal(magic.sampleGroups, 0);
});

const STEP = 0.05;
function world(t, rows = HALL) {
  const w = base(t, rows), hand = { pressed: false, held: false, wheel: 0 }, drawn = [];
  Object.assign(G.input, { xrPressed: () => false, xrHeld: () => false, attackPressed: () => hand.pressed, mouseHeld: () => hand.held, mouse: { dx: 0, dy: 0, wheel: 0 } });
  Object.assign(G.map, { mapId: 7, map: {} });
  G.ui.setHint = s => { w.hint = s; };
  const { combat } = w;
  combat.allTargets = () => combat.enemies; combat.reflected = []; combat.reflectOntoEnemy = (e, s, o) => combat.reflected.push([e, o]); combat.staggered = () => false;
  combat.readyUsable = obj => { combat.ready = { obj, kind: 'cheat', fx: new THREE.Group(), marker: { setVisible() {}, setPose() {} } }; return true; };
  Object.assign(G.player, { canMove: () => true, knockback() { w.leapt = true; }, air: null, jumpY: 0 });
  const cheat = combat.cheat = new CheatMagic(combat, { view: () => ({ update: (dt, live) => drawn.push(live.map(s => s.form)), dispose() {}, shed() {} }) });
  // (the eye, looking at w.look)
  cheat.ray = () => { const o = G.player.headWorld(new THREE.Vector3()), at = w.at(w.look.x, w.look.y); at.y = w.look.up ?? 0; return { o, d: at.sub(o).normalize() }; };
  Object.assign(w.pc, { fx: 3, fy: 6 }); Object.assign(w.look, { x: 9, y: 6 });
  let was = false;
  const run = (s, held = false, each = null) => { for (let k = 0; k < Math.round(s / STEP); k++) {
    hand.held = held; hand.pressed = held && !was; was = held; each?.(k);
    if (combat.ready?.cheat) cheat.hold(combat.ready, STEP);
    cheat.update(STEP, false); w.great.update(STEP * cheat.flow, cheat.flow <= 0);
  } };
  return { ...w, cheat, run, drawn, hand };
}

test('every cheat spell has its look and its deed, and is none of the game\'s forms', () => {
  assert.equal(new Set(CHEATS.map(c => c.id)).size, CHEATS.length); assert.equal(CHEATS.length, 52);
  for (const c of CHEATS) {
    const D = DEEDS[c.id];
    assert.ok(D && (CHEAT_LOOKS[D.form] || LOOKS[D.form]), c.id);
    assert.ok(c.icon > 0 && c.wait > 0, c.id);
  }
  for (const k of ['ember', 'sigils', 'maw', 'doom', 'shrine']) assert.ok(!FORMS[k], `${k} stays out of the game's forms`);
});

test('each spell has a positive MP price and stays outside the skill database', () => {
  for (const c of CHEATS) {
    const s = cheatSkill(c.id);
    assert.ok(s.id < 0 && !$data.skills?.[s.id] && s.__class === undefined);
    assert.ok(Number.isInteger(c.mp) && c.mp > 0);
    assert.equal(s.mp_cost, c.mp);
    assert.equal(s.tp_cost + s.damage.critical, 0);
    assert.equal(blowOf(c, 0.1), blowOf(c, 0.1), 'one for each share');
  }
  assert.ok(!cheatSkill('nothing'));
  assert.ok(cheatOf('vermilion').mp < cheatOf('fire').mp && cheatOf('fire').mp < cheatOf('cleave').mp);
  assert.ok(cheatOf('cleave').mp < cheatOf('explosion').mp && cheatOf('explosion').mp < cheatOf('doom').mp);
});

test('all 52 spells check MP before any effect, and equipping never spends it', t => {
  for (const c of CHEATS) {
    const { cheat, run, player, said } = world(t);
    player.mp = c.mp - 1;
    assert.ok(cheat.take(c.id));
    run(0.2);
    assert.equal(player.mp, c.mp - 1, c.id);
    run(0.3, true);
    assert.equal(player.mp, c.mp - 1, c.id);
    assert.equal(cheat.live.length + cheat.soon.length, 0, c.id);
    assert.equal(cheat.act || cheat.still || cheat.brush, null, c.id);
    assert.equal(said.length, 1, c.id);
    run(0.3);
    G.three = { camera: new THREE.PerspectiveCamera() };
    player.mp = c.mp;
    run(c.id === 'explosion' ? 3 : 0.05, true);
    assert.equal(player.mp, 0, c.id);
    assert.ok(cheat.live.length, c.id);
  }
});

test('automatic fire pays per shot and stops on an empty bar without repeating the warning', t => {
  const { cheat, run, player, said } = world(t);
  const c = cheatOf('vermilion');
  player.mp = c.mp * 3 + 1;
  cheat.take(c.id); run(0.2); run(2, true);
  assert.equal(player.mp, 1);
  assert.equal(cheat.shots, 3);
  assert.equal(said.length, 1);
});

test('upkeep runs only during play and releases sustained powers when MP runs out', t => {
  for (const c of CHEATS.filter(c => c.upkeep && c.id !== 'time' && !['trance', 'echo', 'infinity'].includes(c.id))) {
    const { cheat, run, player } = world(t);
    player.mp = c.mp + c.upkeep;
    cheat.take(c.id); run(0.2); run(1, true);
    assert.equal(player.mp, c.upkeep, c.id);
    cheat.update(7, true);
    assert.equal(player.mp, c.upkeep, c.id);
    run(0.1, true);
    assert.equal(player.mp, 0, c.id);
    assert.ok(cheat.act, c.id);
    run(1.1, true);
    assert.equal(cheat.act, null, c.id);
    assert.equal(player.mp, 0, c.id);
    run(20); // Gather releases its meteor, and the black fire burns on where it lay until one leaves.
    if (c.id === 'pyre') cheat.clear();
    assert.equal(cheat.live.length, 0, c.id);
  }
});

test('stopped time keeps paying while put away, and can always be resumed at zero MP', t => {
  const { cheat, combat, player, run } = world(t), c = cheatOf('time');
  player.mp = c.mp;
  cheat.take(c.id); run(0.2); run(0.1, true); run(0.3);
  assert.ok(cheat.still);
  assert.equal(player.mp, 0);
  run(0.1, true); run(0.1);
  assert.equal(cheat.still, null);
  player.mp = c.mp + c.upkeep;
  run(0.4); run(0.1, true); run(0.4);
  combat.ready = null;
  run(0.7);
  assert.equal(player.mp, 0);
  assert.ok(cheat.still);
  run(1.5);
  assert.equal(cheat.still, null);
  assert.equal(cheat.flow, 1);
});

test('the book opens directly on spells and remembers the selected spell', t => {
  world(t);
  const book = new CheatMenuPart();
  let items, options;
  book.grid = { close() {} };
  book.list = { open: (_title, rows, opts) => { items = rows; options = opts; } };
  book.showCheats();
  assert.deepEqual(items.map(i => i.id), [...CHEATS.map(c => c.id), 'back']);
  assert.equal(options.index, 0);
  options.onSelect(0, items[0]);
  assert.equal(items[0].id, 'take');
  options.onCancel();
  assert.equal(options.index, 0);
  book.showCheats(CHEATS.at(-1).id);
  assert.equal(options.index, CHEATS.length - 1);
});

test('book, quick slot, held hint and payment agree on equipment discounts and sandbox Free Magic', t => {
  const { cheat, player, run } = world(t), c = cheatOf('frost'), slot = { kind: 'cheat', id: c.id };
  player.skillMpCost = s => Math.floor(s.mp_cost / 2);
  player.mp = 1;
  const book = new CheatMenuPart();
  let items;
  book.grid = { close() {} };
  book.list = { open: (_title, rows) => { items = rows; } };
  book.showCheats();
  const price = items.find(i => i.id === c.id).right;
  assert.equal(price, 'MP 2 + 2/s');
  assert.equal(entryStatus(slot).ok, false);
  assert.equal(entryStatus(slot).sub, 'MP 2');
  player.mp = 4;
  assert.equal(entryStatus(slot).ok, true);
  cheat.take(c.id); run(0.2);
  assert.ok(cheat.told.includes(price));
  run(1.2, true);
  assert.equal(player.mp, 0);
  run(0.3);
  G.sandbox = { active: true, free: () => true };
  assert.equal(entryStatus(slot).sub, 'MP 0');
  run(1.2, true);
  assert.ok(cheat.act);
  assert.equal(player.mp, 0);
});

test('every book hit takes its part of the greatest HP, less from a boss, while support stays harmless', t => {
  const { cheat, enemy, player } = world(t);
  const normal = enemy(9, 6), boss = enemy(9, 6, { boss: true });
  Object.assign(player, { level: 1, atk: 45, mat: 10 });
  for (const c of CHEATS) {
    for (const share of [c.share, c.last, c.pass, c.squeeze, c.knock].filter(n => n !== undefined)) {
      for (const e of [normal, boss]) {
        e.b.hp = e.b.mhp; e.alive = true;
        cheat.hurt({ c }, e, share, { x: 0, y: 0, z: 0 });
      }
      const lost = e => 1 - e.b.hp / e.b.mhp, part = i => (c.fate ? c.fate[i] * share / c.share : 0);
      assert.ok(lost(normal) >= part(0) - 1e-4 && lost(boss) >= part(1) - 1e-4, `${c.id}: ${lost(normal)} ${lost(boss)}`);
      assert.ok(share > 0 ? lost(normal) > lost(boss) && lost(boss) > 0 : lost(normal) === 0, c.id);
    }
  }
});

test('direct casts beat normal saw pressure across charge and recovery even where little HP is to be taken', t => {
  for (const [id, hold, expected, price] of [['lightning', 0.1, 186, 5], ['fire', 1.4, 775, 10], ['explosion', 3, 3720, 100]]) {
    const { player, enemy, cheat, run } = world(t);
    Object.assign(player, { level: 1, atk: 45, mat: 10, mp: 100, mmp: 100 });
    const foes = [enemy(9, 6), enemy(9, 6, { boss: true })];
    // (so little HP that its part of it is less than the blow itself)
    for (const e of foes) Object.assign(e.b, { def: 20, mdf: 20, mhp: 300, hp: 100000 });
    const was = 100000;
    cheat.take(id); run(0.2); run(hold, true); run(2);
    for (const e of foes) assert.equal(was - e.b.hp, expected, id);
    const c = cheatOf(id);
    assert.ok(expected / ((c.full || 0) + (c.every || c.wait)) > 140 / (0.32 / (1.025 * 0.9)), id);
    assert.equal(100 - player.mp, price, id);
  }
});

test('every damaging book spell scales with the caster, respects defence and ignores target HP', t => {
  const { combat, player, enemy } = world(t), target = enemy(7, 6).b;
  for (const c of CHEATS.filter(c => c.share)) {
    const skill = blowOf(c, c.share), damage = () => combat.computeDamage(player, target, skill);
    Object.assign(player, { atk: 10, mat: 10, level: 1 });
    Object.assign(target, { def: 0, mdf: 0, mhp: 500 });
    const small = damage();
    target.mhp = 90000;
    assert.equal(damage(), small, c.id);
    player.atk = 110;
    const physical = damage();
    Object.assign(player, { atk: 10, mat: 110 });
    const magical = damage();
    assert.ok(Math.min(physical, magical) > small, c.id);
    assert.equal(physical > magical, ['cleave', 'shrine', 'armory', 'flash', 'punch', 'heaven', 'petals', 'trance', 'chamber'].includes(c.id), c.id);
    target.def = target.mdf = 120;
    assert.ok(damage() < magical, c.id);
  }
});

test('switching spells cannot erase recovery and the book shows the live wave radius', t => {
  const { cheat, run, player } = world(t);
  const book = new CheatMenuPart();
  let info;
  book.list = { open: (_title, _rows, options) => { info = options.footer; } };
  Object.assign(player, { level: 1, atk: 10, mat: 10 });
  book.showCheat('explosion');
  assert.match(info, /MAT → MDF/);
  assert.match(info, /14\.1/);
  Object.assign(player, { level: 30, atk: 100, mat: 100 });
  book.showCheat('explosion');
  assert.match(info, /46\.0/);
  const previous = G.breach;
  G.breach = { chaos: { on: true } };
  book.showCheat('explosion');
  G.breach = previous;
  assert.match(info, /46\.3/);
  const slot = { kind: 'cheat', id: 'tornado' };
  player.mp = 100;
  cheat.take(slot.id); run(0.2); run(0.1, true); run(0.1);
  const after = player.mp;
  assert.equal(after, 58);
  cheat.take('fire'); cheat.take(slot.id);
  cheat.update(5, true);
  assert.equal(entryStatus(slot).ok, false);
  run(0.3); run(0.1, true);
  assert.equal(player.mp, after);
  run(2);
  assert.equal(entryStatus(slot).ok, true);
  run(0.1, true);
  assert.equal(player.mp, 16);
});

test('taken in the hand it stays there after a cast; the wheel turns to the next', t => {
  const { cheat, combat, run } = world(t);
  assert.ok(cheat.take('lightning'));
  run(0.3); run(0.1, true); run(0.5);
  assert.equal(combat.ready?.cheat.id, 'lightning');
  combat.quick = { isOpen: false };
  Object.assign(G.input, { quickPressed: () => false, digitPressed: () => 0 });
  G.input.mouse.wheel = 1; combat.updateQuick(false); run(0.05);
  assert.equal(combat.ready.cheat.id, 'ward');
  assert.equal(cheat.take('nothing'), false);
});

test('not in co-op, not on a stage, and gone when either begins', t => {
  const { cheat, run, combat } = world(t);
  G.coop = { active: true };
  assert.equal(cheat.take('fire'), false);
  G.coop = null; assert.ok(cheat.take('singularity'));
  run(0.2); run(0.5, true); assert.ok(cheat.live.length);
  G.terrain = { set: {} }; run(0.05, true);
  assert.equal(cheat.live.length, 0); assert.equal(combat.ready, null);
});

test('fire grows while held and strikes who it meets, never through a wall', t => {
  const rows = HALL.map((r, y) => (y > 0 && y < 12 ? `${r.slice(0, 12)}#${r.slice(13)}` : r)), { cheat, run, enemy } = world(t, rows), near = enemy(8, 6), behind = enemy(15, 6);
  cheat.take('fire'); run(0.2); run(1.3, true);
  assert.equal(near.b.hp, near.b.mhp, 'not yet let go'); assert.ok(cheat.live[0].k > 0.95);
  run(2);
  assert.ok(near.b.hp < near.b.mhp); assert.equal(behind.b.hp, behind.b.mhp); assert.ok(cheat.live.every(s => s.form === 'cloud'), 'only its smoke is left'); run(6); assert.equal(cheat.live.length, 0);
});

test('a boss takes a smaller part of its HP and is never moved', t => {
  const { cheat, run, enemy, struck } = world(t), big = enemy(9, 6, { boss: true }), small = enemy(9, 7);
  cheat.take('nadir'); cheat.take('singularity'); run(0.2); run(2, true); run(1);
  assert.equal(big.fx, 9); assert.equal(big.fy, 6); assert.ok(!big.lift);
  const of = e => struck.filter(s => s.e === e).reduce((n, s) => n + s.v, 0);
  assert.ok(of(big) > 0 && of(small) > 0);
  const least = struck.filter(s => s.e === small)[0].v; assert.ok(of(big) < least * struck.filter(s => s.e === big).length, `${of(big)} ${least}`); assert.ok(big.alive);
  assert.equal(small.swept || null, null, 'let go of after');
});

test('Constellation pays once for a volley and waits 0.4 seconds between drawings', t => {
  const { cheat, player, run } = world(t);
  player.mp = 100;
  cheat.take('constellation'); run(0.2); run(0.15, true); run(0.05);
  assert.equal(player.mp, 70);
  assert.ok(cheat.cooling(cheatOf('constellation')) > 0.3);
  run(0.15, true);
  assert.equal(player.mp, 70);
});

test('Punch and Explosion use their own favored stat for the wave, props, walls and crater', t => {
  const { cheat, player, combat } = world(t);
  for (const [id, type] of [['punch', 1], ['explosion', 2]]) {
    const c = cheatOf(id), radii = [];
    for (const [atk, mat] of [[100, 10], [10, 100]]) {
      Object.assign(player, { level: 30, atk, mat });
      let wave, pit, tree;
      G.breach = combat.breach = { on: true, chaos: { on: true, blast(at, r, power, hit, caster, front) { assert.equal(hit, type); wave = front; } },
        craterSoon(at, r, kind, opts) { pit = r * opts.scale; assert.equal(opts.type, type); } };
      combat.breakables = { on: true, sweep(at, r, burnt, hit) { assert.equal(hit, type); }, within(at, r) { tree = r; return []; } };
      cheat.havoc({ c }, new THREE.Vector3(9, 0, 9), { wave: [30, 1, 3] });
      wave.excavate();
      assert.ok(Math.abs(tree - wave.outer) < 1e-6);
      assert.ok(Math.abs(pit - wave.core) < 1e-6);
      radii.push(wave.outer);
    }
    assert.equal(radii[0] > radii[1], type === 1);
  }
});

test('Explosion sizes its ring, cloud, crater, masonry and falling props from one magic footprint', t => {
  for (const [level, mat, expected] of [[1, 10, 14.08343], [30, 100, 46.29180], [99, 1000, 56]]) {
    const { cheat, run, combat, player } = world(t);
    Object.assign(player, { level, mat, atk: mat });
    let wave, pit, tree;
    G.breach = combat.breach = { on: true, chaos: { on: true, blast(at, r, power, type, caster, front) { wave = front; } },
      craterSoon(at, r, kind, opts) { pit = { r, opts }; }, trenchesSoon() {} };
    combat.breakables = { on: true, sweep() {}, within(at, r) { tree = r; return []; }, near: () => [] };
    cheat.take('explosion'); run(0.2); run(3, true); run(0.5);
    const ring = cheat.live.find(s => s.form === 'shock');
    assert.ok(Math.abs(ring.r - expected) < 0.001);
    assert.equal(wave.outer, ring.r);
    assert.equal(wave.stone, ring.r * 0.75);
    assert.ok(Math.abs(tree - ring.r) < 1e-6);
    assert.ok(cheat.live.find(s => s.form === 'cloud').r < ring.r * 0.35);
    assert.equal(pit, undefined);
    wave.excavate();
    assert.equal(pit.opts.shock, true);
    assert.ok(Math.abs(pit.r * pit.opts.scale - ring.r * 0.5) < 1e-6);
  }
});

test('the whole overworld shock opens on impact and passes the same plan to the foundation edit', t => {
  const { cheat, combat, player } = world(t);
  Object.assign(player, { level: 99, atk: 100000, mat: 100000 });
  const order = [];
  let wave;
  G.breach = combat.breach = {
    on: true, chaos: { on: true, blast(at, r, power, type, caster, front) { wave = front; } },
    impactDirt() { order.push('impact'); return 32; },
    openGround(at, radius, cut, options) {
      assert.equal(cut, null);
      assert.ok(options.great && options.shock);
      return { radius, options };
    },
    craterSoon(at, r, kind, opts) {
      assert.equal(opts.contact.radius, wave.core);
      assert.equal(opts.contact.options.kind, kind);
      assert.equal(opts.contact.options.deep, opts.deep * opts.scale);
      order.push(['pit', opts.early]);
    },
    trenchesSoon(list) { assert.ok(list.length); order.push('split'); },
  };
  const c = cheatOf('explosion');
  cheat.havoc({ c }, new THREE.Vector3(9, 0, 9), { wave: c.wave, cracks: 5 });
  assert.deepEqual(order, ['impact']);
  cheat.update(0.6, false);
  assert.deepEqual(order, ['impact']);
  wave.excavate();
  assert.deepEqual(order, ['impact', ['pit', 32], 'split']);
  cheat.havoc({ c }, new THREE.Vector3(9, 0, 9), { wave: c.wave, quiet: true });
  wave.excavate();
  assert.deepEqual(order.at(-1), ['pit', 0]);
  assert.equal(order.length, 4);
});

test('a giant wave keeps up with dense props, respects arrival and cancels the remainder on repair', t => {
  const { cheat, combat, player } = world(t);
  Object.assign(player, { level: 99, atk: 100000, mat: 100000 });
  G.breach = { chaos: { on: true } };
  const hits = Array.from({ length: 225 }, (_, i) => ({ d: i < 200 ? 30 : 55, prop: { i, tree: true } }));
  const struck = [];
  combat.breakables = {
    on: true, within: () => hits, restore() {},
    strike: (prop, power, from, o, type, caster, splinters) => struck.push({ i: prop.i, splinters }),
  };
  t.mock.method(performance, 'now', () => 0);
  cheat.fell(new THREE.Vector3(), 28, true, 32, 1.4);
  cheat.time = 0.6;
  cheat.update(STEP, true);
  assert.equal(struck.length, 0);
  cheat.fallDue();
  assert.deepEqual(struck.map(o => o.i), Array.from({ length: 200 }, (_, i) => i));
  assert.ok(struck.filter(o => !o.splinters).length <= 12);
  assert.equal(cheat.falls.length, 25);
  cheat.whole();
  cheat.time = 2; cheat.fallDue();
  assert.equal(struck.length, 200);
});

test('explosion: let go early nothing happens, held to the end it goes off by itself', t => {
  const { cheat, run, enemy, player } = world(t), e = enemy(9, 6), mp = player.mp;
  cheat.take('explosion'); run(0.2); run(1.5, true); run(1);
  assert.equal(e.b.hp, e.b.mhp);
  assert.equal(player.mp, mp);
  run(1.2); run(3, true); run(2);
  assert.equal(player.mp, 0, 'all of it');
  assert.ok(e.b.hp < e.b.mhp);
});

test('time: a press stops the world, held it winds back, a press lets go', t => {
  const { cheat, run, combat } = world(t), wound = [];
  combat.breakables = { on: true, time: 50, near: () => [], blast() {}, state: new Map(), restore: v => wound.push(v) };
  cheat.take('time'); run(0.2); run(0.1, true); run(0.5);
  assert.equal(cheat.flow, 0); assert.ok(cheat.still); assert.equal(wound.length, 0);
  run(1.5, true);
  assert.ok(wound.length > 3); assert.ok(wound.every((v, i) => v < (wound[i - 1] ?? 50)), 'ever further back');
  run(0.2); assert.equal(cheat.flow, 0, 'it stays stopped after');
  run(0.1, true); run(1);
  assert.equal(cheat.still, null); assert.equal(cheat.flow, 1);
});

test('Time retraces a live shot, then cancels it before launch without triggering a burst', t => {
  const { cheat, run, combat } = world(t);
  run(1);
  const mesh = new THREE.Group();
  let disposed = 0;
  mesh.userData.dispose = () => disposed++;
  combat.spawnProjectile(new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 0, 0), { mesh, speed: 5, life: 3, aoe: 2 });
  const p = combat.projectiles[0];
  run(0.5, false, () => { mesh.position.x += 0.25; p.life -= 0.05; p.vel.y -= 0.05; });
  combat.groundMagic = { shotEnded() { assert.fail('rewind is not a hit'); } };
  cheat.halt();
  cheat.rewindFrame({ t: 0, down: 0.3 }, 0.2);
  assert.ok(mesh.position.x > 1 && mesh.position.x < 3.5);
  assert.ok(p.vel.y > -0.5 && p.life > 2.5);
  cheat.rewindFrame({ t: 0.5, down: 0.8 }, 0.4);
  assert.equal(combat.projectiles.length, 0);
  assert.equal(disposed, 1);
  assert.equal(mesh.parent, null);
  cheat.letGo();
});

test('Time retraces living enemies and falling logs without changing battle results', t => {
  const { cheat, run, combat, enemy } = world(t);
  const foe = enemy(4, 3), boss = enemy(4, 3, { boss: true }), dead = enemy(4, 3);
  const wanderer = enemy(3, 2, { battle: null });
  combat.enemies.pop();
  combat.symbols.set({}, { enemy: wanderer });
  const log = { a: 0, w: 0, x: 3, y: 1, z: 7, down: false };
  combat.breakables = { logs: [log], pose(o) { this.angle = o.a; }, time: 4 };
  run(0.5);
  foe.fx = boss.fx = dead.fx = wanderer.fx = 9;
  foe.b.hp = 23; foe.knock.x = 0.3; foe.lift = 2;
  dead.alive = false;
  log.a = 1.5; log.down = true;
  run(0.3);
  cheat.take('time'); run(0.2); run(0.95, true);
  assert.ok(cheat.still.back > 0.5);
  assert.ok(foe.fx < 9 && foe.lift < 2 && wanderer.fx < 9);
  assert.equal(foe.knock.x, 0);
  assert.equal(foe.b.hp, 23);
  assert.equal(boss.fx, 9);
  assert.equal(dead.fx, 9);
  assert.equal(dead.alive, false);
  assert.ok(!log.down && combat.breakables.angle < 1.5);
  run(0.2); const x = foe.fx;
  run(0.1, true); run(0.3);
  assert.equal(foe.fx, x);
  assert.equal(cheat.still, null);
});

test('time runs on when another spell is cast', t => {
  const { cheat, run } = world(t);
  cheat.take('time'); run(0.2); run(0.1, true); run(0.2); assert.ok(cheat.still);
  cheat.take('lightning'); run(0.3); run(0.1, true); run(0.8);
  assert.equal(cheat.still, null); assert.equal(cheat.flow, 1);
});

test('cleave: a drawn line cuts who it passes through and no one else, once', t => {
  const { cheat, run, enemy, look, struck } = world(t), on = enemy(9, 6), off = enemy(9, 10);
  cheat.take('cleave'); run(0.2);
  G.three = { camera: new THREE.PerspectiveCamera() };
  const cam = G.three.camera; cam.position.copy(G.player.headWorld(new THREE.Vector3())); cam.lookAt(9.5 * T, 1.2, 6.5 * T); cam.updateMatrixWorld();
  assert.ok(look);
  run(0.3, true, k => { G.input.mouse.dx = k ? 0 : -60; G.input.mouse.dy = 0; });
  run(0.3, true, () => { G.input.mouse.dx = 40; });
  G.input.mouse.dx = 0; run(0.1);
  assert.equal(cheat.act?.cuts.length, 1); assert.ok(cheat.stopped, 'the world waits');
  run(0.05, true); run(2);
  assert.equal(struck.filter(s => s.e === on).length, 1); assert.equal(struck.filter(s => s.e === off).length, 0);
  assert.equal(cheat.brush, null); assert.equal(cheat.flow, 1);
});

test('doom leaves no common foe, spares a boss half its HP, cannot be put away, and restores the scene', t => {
  const { cheat, run, enemy, combat } = world(t), small = enemy(9, 6), big = enemy(12, 6, { boss: true }), back = [];
  combat.breakables = { on: true, time: 0, near: () => [], blast() {}, state: new Map(), restore: v => back.push(v), pull() {}, settle() {} };
  cheat.take('doom'); run(0.2); run(0.1, true); combat.ready = null; run(8);
  assert.ok(!small.alive); assert.ok(big.alive); assert.equal(big.b.hp, big.b.mhp * (1 - cheatOf('doom').fate[1]));
  assert.equal(back.length, 0); run(6);
  assert.deepEqual(back, [-Infinity]); assert.equal(cheat.live.length, 0); assert.equal(G.screen.cheatTone, null); assert.ok(!G.player.air || G.player.air.phase === 'float', 'let down');
});

test('nadir in the story comes down only where one could have walked, and on no event', t => {
  const rows = HALL.map((r, y) => (y > 0 && y < 12 ? `${r.slice(0, 12)}#${r.slice(13)}` : r)), { cheat, run, pc, look } = world(t, rows);
  look.x = 16; look.y = 6; look.up = 6;
  assert.deepEqual(cheat.walk(new THREE.Vector3(16.5 * T, 0, 6.5 * T)), { x: 11, y: 6 });
  G.map.eventList = [{ x: 7, y: 6, page: {}, list: [{}, {}], through: false }];
  assert.equal(cheat.walk(new THREE.Vector3(16.5 * T, 0, 6.5 * T)).x, 6);
  cheat.take('nadir'); run(0.2); run(1.8, true); run(1.5);
  assert.ok(pc.fx <= 6.01, `at ${pc.fx}`);
});

test('ward stops what comes, and just opened sends it back', t => {
  const { cheat, run, enemy, combat } = world(t), e = enemy(9, 6), shot = () => ({ owner: 'enemy', life: 3, mesh: { position: G.player.headWorld(new THREE.Vector3()).add(new THREE.Vector3(0.6, -0.4, 0)) }, vel: new THREE.Vector3(-1, 0, 0), enemy: e, skill: {} });
  cheat.take('ward'); run(0.2); combat.projectiles.push(shot()); run(0.1, true);
  assert.equal(combat.reflected.length > 0, true);
  combat.projectiles.length = 0; run(0.6, true); const late = shot(); combat.projectiles.push(late); run(0.1, true);
  assert.equal(late.life, 0);
});

test('shock, travelling impacts and props stay together in slow motion, pause and repair', t => {
  const { cheat, combat, player } = world(t);
  Object.assign(player, { level: 99, mat: 100000, atk: 100000 });
  const hits = [], c = cheatOf('explosion'), at = new THREE.Vector3(9, 0, 9);
  let wave;
  combat.breakables = { on: true, restore() {}, sweep() {}, within: () => [{ d: 40, prop: {} }], strike() { hits.push('tree'); } };
  G.breach = combat.breach = { on: true, rewind() {}, chaos: { on: true, blast(p, r, power, type, actor, front) { wave = front; } } };
  cheat.slow = 1;
  cheat.havoc({ c }, at, { wave: c.wave });
  const ring = cheat.live.find(o => o.form === 'shock');
  const due = cheat.falls[0].at;
  cheat.after(due, () => hits.push('stone'));
  cheat.update(0.7, false);
  assert.ok(ring.t < 0.02 && ring.t === wave.elapsed());
  cheat.update(1, true);
  assert.deepEqual(hits, []);
  assert.equal(ring.t, wave.elapsed());
  while (ring.t < due && !hits.length) cheat.update(0.01, false);
  assert.deepEqual(hits, ['stone', 'tree']);
  assert.ok(ring.t >= due && ring.t <= due + 0.011);
  assert.equal(ring.t, wave.elapsed());
  cheat.after(0.1, () => hits.push('late'));
  cheat.wind(1, cheat.still = { q: 0, b: 0, w: 0, next: 0 });
  cheat.letGo(); cheat.update(0.3, false);
  assert.deepEqual(hits, ['stone', 'tree']);
});

test('all 52 spells at extreme stats reach their impact cues without leaving orphaned ground edits', async t => {
  const { Breach } = await import('../src/combat/breach.js');
  const { showLand, FLAT } = await import('../src/world/land.js');
  t.after(() => showLand(FLAT));
  let seed = 41;
  const random = Math.random;
  t.after(() => { Math.random = random; });
  Math.random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const checked = new Set(), ground = new Set(), shocks = new Set();
  for (const c of CHEATS) {
    const w = world(t, Array(16).fill('.'.repeat(24))), { cheat, combat, player } = w;
    Object.assign(player, { level: 99, atk: 100000, mat: 100000, mp: 10000, mmp: 10000 });
    G.three = { camera: new THREE.PerspectiveCamera() };
    G.view = { analysis: { exits: [] }, mesh: { isSolid: () => false, isStackCell: () => false, isPit: () => false,
      isSlope: () => false, floorAt: () => 0, solidTopAt: () => -Infinity, lyingCells: [] } };
    const b = G.breach = combat.breach = new Breach(combat, { palette: () => [[120, 110, 100]] });
    b.startChaos();
    G.floorAt = (x, z) => b.floorAt(x, z) ?? 0;
    const enemy = w.enemy(9, 6);
    enemy.b.hp = enemy.b.mhp = 1e10;
    const update = cheat.update.bind(cheat);
    cheat.update = (dt, paused) => {
      update(dt, paused);
      if (!cheat.flow || paused) return;
      b.time += dt * cheat.flow;
      b.chaos.update();
      // Force a backlog so that a dust-only implementation cannot pass.
      if (!b.works.idle) b.works.step();
      b.showContacts();
      if (b.contacts.size) {
        assert.ok(b.contactLand && b.contactMeshes.length, c.id);
        for (const plan of b.contacts) {
          const x = plan.x / T - 0.5, z = plan.z / T - 0.5;
          assert.ok(Math.abs(G.floorAt(x, z) - b.contactLand.at(plan.x, plan.z)) < 1e-6, c.id);
        }
        ground.add(c.id);
      }
      for (const o of cheat.live) if (o.form === 'shock') {
        assert.ok(o.r > 0 && Number.isFinite(o.r) && o.t <= o.life, c.id);
        shocks.add(c.id);
      }
    };
    assert.ok(cheat.take(c.id), c.id);
    w.run(0.2);
    if (c.id === 'cleave') {
      w.run(0.2, true, i => { G.input.mouse.dx = i ? 80 : 0; });
      G.input.mouse.dx = 0;
    } else if (c.id === 'bomb') {
      w.run(0.1, true); w.run(1); w.run(0.1, true);
    } else if (c.id === 'giant') {
      w.run(0.1, true); w.run(1); w.run(1.5, true);
    } else w.run(3.2, true);
    w.run(0.5);
    if (c.id === 'time') { w.run(0.1, true); w.run(1); }
    if (c.id === 'trance' || c.id === 'echo') player.mp = 0;
    combat.ready = null;
    w.run(Math.max(20, (c.life || 0) + 3));
    assert.ok(w.drawn.length, c.id);
    assert.equal(cheat.soon.length + cheat.falls.length, 0, c.id);
    b.chaos.work.finish(); b.works.finish();
    assert.equal(b.contacts.size, 0, c.id);
    assert.ok(!b.contactLand && !b.chaos.fronts.length, c.id);
    b.clear();
    checked.add(c.id);
  }
  assert.equal(checked.size, 52);
  for (const id of ['explosion', 'beam', 'rail', 'void', 'heaven', 'punch', 'rift']) assert.ok(ground.has(id), id);
  for (const id of ['explosion', 'gather', 'zero', 'singularity']) assert.ok(shocks.has(id), id);
  t.diagnostic('Ground contacts ' + [...ground].join(', '));
  t.diagnostic('Shock waves ' + [...shocks].join(', '));
});

test('every spell from beginning to end, tapped and held, on foes and on none: nothing thrown, nothing left', t => {
  for (const c of CHEATS) for (const held of [0.1, 3.2]) {
    const w = world(t), foes = held > 1 ? [w.enemy(9, 6), w.enemy(10, 7, { boss: true })] : [], hp = w.player.hp;
    G.three = { camera: new THREE.PerspectiveCamera() };
    assert.ok(w.cheat.take(c.id), c.id); w.run(0.2); w.run(held, true); w.run(0.3);
    if (c.id === 'time') { w.run(0.1, true); w.run(1); } else if (c.id === 'cleave' || c.id === 'giant') w.combat.ready = null; else if (['trance', 'echo', 'infinity'].includes(c.id)) w.player.mp = 0;
    w.run(Math.max(30, (c.life || 0) + 3));
    // (the army stays until it is sent away, a bomb until it goes off, the black fire until there is nothing left to burn, a mark and shaped stone for good)
    if (['arise', 'bomb', 'pyre', 'mark', 'forge'].includes(c.id)) { assert.ok(w.cheat.live.filter(s => s.id === c.id).length <= 1, c.id); w.cheat.clear(); G.state.shadows = null; }
    assert.equal(w.cheat.live.length, 0, `${c.id} (${held}) is over`); assert.equal(w.cheat.act, null, c.id); assert.equal(w.cheat.flow, 1, c.id);
    assert.ok(c.strain ? w.player.hp > hp * 0.9 : w.player.hp === hp, `${c.id} spares its caster`); assert.ok(foes.every(e => !e.swept), c.id); assert.equal(G.screen.cheatTone, null, c.id);
  }
});

test('the planes: a sheet through two looks holds both, its furrow runs where it meets the ground', () => {
  const eye = new THREE.Vector3(0, 1.6, 0), a = new THREE.Vector3(-0.3, 0.2, -1).normalize(), b = new THREE.Vector3(0.3, -0.3, -1).normalize(), o = sheetOf(eye, a.toArray(), b.toArray(), 60, 0.24);
  for (const d of [a, b]) for (const far of [3, 12]) { const p = eye.clone().addScaledVector(d, far); assert.ok(inPlane({ ...o, gap: 0.3 }, p.x, p.y, p.z)); }
  assert.ok(!inPlane(o, 0, 5, -6));
  assert.ok(furrow(o, 0) === null || Number.isFinite(furrow(o, 0).x));
  const [u, v] = slash([0, 0, -1], 0.4, 1); assert.ok(Math.abs(Math.hypot(...u) - 1) < 1e-6 && Math.abs(Math.hypot(...v) - 1) < 1e-6);
  assert.ok(winding(2) > winding(0.5)); assert.ok(doomAt(13).back && !doomAt(5).back); assert.equal(cheatOf('doom').way, 'tap');
});

test('their shaders are made while one reads the book, not at the first cast, and not at all for who never opens it', t => {
  const { cheat } = world(t); let made = 0; const was = { shaders: G.shaders, sandbox: G.sandbox, three: G.three, view: G.view };
  t.after(() => { Object.assign(G, was); G.ui.menuSection = null; });
  G.shaders = { ahead: () => made++ }; G.sandbox = { active: false, works: null }; G.three = { ...G.three, renderer: {} }; G.view = { ...G.view, mesh: G.view?.mesh || {} };
  for (let i = 0; i < 80; i++) { cheat.update(0.02, false); cheat.update(0, true); } assert.equal(made, 0);
  G.ui.menuSection = 'cheats'; for (let i = 0; i < 80; i++) cheat.update(0, true);
  assert.ok(made > 8, String(made)); assert.equal(cheat.toMake.length, 0);
});

test('Explosion takes all the MP there is, is as strong as that was full, and lays its caster down for a while', t => {
  const blow = mp => {
    const w = world(t), { cheat, run, enemy, player, combat } = w, c = cheatOf('explosion'), e = enemy(9, 6); Object.assign(player, { mp, mmp: 200 }); Object.assign(e.b, { mhp: 1e7, hp: 1e7 });
    cheat.take('explosion'); run(0.2); run(3, true); assert.equal(player.mp, 0); run(1); assert.ok(cheat.down, 'down'); assert.equal(combat.ready, null, 'the book falls shut');
    run(c.down + 0.5); assert.ok(!cheat.down, 'and up again'); player.mp = 200; cheat.clear(); cheat.take('explosion'); run(0.2); run(3, true); assert.equal(player.mp, 200, 'not again so soon, not even on another map');
    run(c.rest); cheat.take('explosion'); run(0.2); run(3, true); assert.equal(player.mp, 0, 'when it is rested'); return 1e7 - e.b.hp;
  };
  const most = blow(200), less = blow(40); assert.ok(most > less && less > 0, `${most} ${less}`);
  const w = world(t); w.player.mp = cheatOf('explosion').mp - 1; w.cheat.take('explosion'); w.run(0.2); w.run(3, true); assert.equal(w.player.mp, cheatOf('explosion').mp - 1); assert.ok(!w.cheat.down, 'too little for it');
});

test('Shrine cuts everyone about its caster, before and behind, and none beyond its reach or out of sight of the fight', t => {
  for (const held of [0.1, 0.8]) {
    const w = world(t, Array(14).fill('.'.repeat(64))), { cheat, run, enemy, player } = w, r = cheatOf('shrine').reach / 1.5; Object.assign(w.pc, { fx: 32, fy: 7 }); w.look.x = 40; w.look.y = 7;
    const near = [enemy(38, 7), enemy(26, 7), enemy(32, 12), enemy(33, 2)], boss = enemy(30, 9, { boss: true }), far = enemy(32 - Math.ceil(r) - 1, 7), at = [boss.fx, boss.fy], hp = player.hp;
    cheat.take('shrine'); run(0.2); run(held, true); run(8);
    for (const e of near) assert.ok(e.b.hp < e.b.mhp, `${e.fx},${e.fy}`); assert.ok(boss.b.hp < boss.b.mhp); assert.deepEqual([boss.fx, boss.fy], at); assert.equal(far.b.hp, far.b.mhp); assert.equal(player.hp, hp); assert.equal(cheat.live.length, 0);
  }
});
