import test from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/core/globals.js';
import { Interpreter } from '../src/game/interpreter.js';

globalThis.addEventListener ||= () => {};
const { CombatSystem } = await import('../src/combat/combat.js');

function fixture(t) {
  const prior = { ...G }; t.after(() => Object.assign(G, prior));
  const event = id => {
    const list = [{ code: 102, indent: 0, parameters: [['Talk', 'Kill', 'Capture'], 0] }];
    const page = { list };
    // (the choices that kill are known by their place in the game's events: map 5, events 17 and 18, first page)
    return { id, trigger: 0, erased: false, transparent: false, page, event: { pages: [page] }, list,
      viewPos: { x: id, y: 0, z: 0 }, lock() { this.locked = true; } };
  };
  const ev = event(17), other = event(18), battle = { event: ev, done: false };
  const combat = Object.assign(Object.create(CombatSystem.prototype), {
    symbols: new Map(), battles: [battle], detached: [], defeated: new Map(),
  });
  let hitChecks = 0, feedback = 0;
  Object.assign(G, { combat, time: 10, coop: null, audio: null, arena: null, scripts: {},
    input: { haptic() { feedback++; } },
    map: { mapId: 5, events: { 17: ev, 18: other }, eventList: [ev], interpreter: new Interpreter(0, true) },
  });
  const strike = target => combat.swingAtNpcs(c => { hitChecks++; return c.x === target.id; });
  const twice = target => { strike(target); G.time += 0.6; strike(target); };
  return { combat, ev, other, battle, strike, twice, hitChecks: () => hitChecks, feedback: () => feedback };
}

test('weapon hits cannot start a second kill encounter through the hidden source NPC', t => {
  const f = fixture(t);
  assert.equal(f.combat.eventInBattle(f.ev), true);
  assert.equal(f.combat.hidesEvent(f.ev), true);
  f.twice(f.ev);
  assert.equal(G.map.interpreter.running(), false);
  assert.equal(G.map.interpreter.killMode, false);
  assert.equal(f.ev.locked, undefined);
  assert.equal(f.hitChecks(), 0);
  assert.equal(f.feedback(), 0);
  assert.equal(f.combat.battles.length, 1);
});

test('the direct NPC kill entry point also respects an existing encounter owner', t => {
  const f = fixture(t);
  f.combat.startNpcKill(f.ev);
  assert.equal(G.map.interpreter.running(), false);
  assert.equal(f.ev.locked, undefined);
});

for (const result of [0, 2]) test(`the source NPC stays protected during its detached result event (${result})`, t => {
  const f = fixture(t);
  Object.assign(f.battle, { done: true, result });
  f.combat.detached.push({ ev: f.ev, battle: f.battle });
  f.twice(f.ev); f.combat.startNpcKill(f.ev);
  assert.equal(G.map.interpreter.running(), false);
  assert.equal(f.hitChecks(), 0);
});

test('an encounter begun between two weapon hits prevents the second NPC action', t => {
  const f = fixture(t); f.battle.done = true;
  f.strike(f.ev);
  assert.equal(f.ev._killWarn, 10);
  f.battle.done = false; G.time += 0.6;
  f.strike(f.ev);
  assert.equal(G.map.interpreter.running(), false);
  assert.equal(f.hitChecks(), 1);
});

test('no other NPC can be cut down while a fight an event began is on', t => {
  const f = fixture(t); G.map.eventList.push(f.other);
  f.twice(f.other); f.combat.startNpcKill(f.other);
  assert.equal(G.map.interpreter.running(), false); assert.equal(f.other.locked, undefined);
  assert.equal(f.hitChecks(), 0);
});

test('a separate visible NPC keeps its ordinary two-hit kill action beside a roaming fight', t => {
  const f = fixture(t); G.map.eventList.push(f.other); f.battle.symbol = {};
  f.twice(f.other);
  assert.equal(G.map.interpreter.eventId, f.other.id);
  assert.equal(G.map.interpreter.killMode, true);
  assert.equal(f.other.locked, true);
  assert.equal(f.ev.locked, undefined);
  assert.equal(f.battle.done, false);
});

test('a visible NPC becomes available again after its encounter and result event finish', t => {
  const f = fixture(t); f.battle.done = true;
  f.twice(f.ev);
  assert.equal(G.map.interpreter.eventId, f.ev.id);
  assert.equal(G.map.interpreter.killMode, true);
});

test('arena-hidden NPCs cannot be struck or started through the direct entry point', t => {
  const f = fixture(t); f.battle.done = true;
  G.arena = { hides: ev => ev === f.ev };
  f.twice(f.ev); f.combat.startNpcKill(f.ev);
  assert.equal(G.map.interpreter.running(), false);
  assert.equal(f.hitChecks(), 0);
});

test('ordinary NPC actions still wait for the main map interpreter', t => {
  const f = fixture(t); f.battle.done = true;
  G.map.interpreter.setup([{ code: 230, indent: 0, parameters: [60] }], f.other.id);
  f.twice(f.ev); f.combat.startNpcKill(f.ev);
  assert.equal(G.map.interpreter.eventId, f.other.id);
  assert.equal(G.map.interpreter.killMode, false);
  assert.equal(f.hitChecks(), 0);
});
