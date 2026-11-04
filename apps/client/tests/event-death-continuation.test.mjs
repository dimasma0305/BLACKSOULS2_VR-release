import test from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';

globalThis.addEventListener ||= () => {};
const { Interpreter } = await import('../src/game/interpreter.js');
const cmd = (code, ...parameters) => ({ code, parameters, indent: 0 });

function fixture(t, { main = false, kind = '', foughtOut = false } = {}) {
  const previous = { ...G }, events = $data.commonEvents;
  t.after(() => { Object.assign(G, previous); $data.commonEvents = events; });
  const switches = new Map(); let redirected = 0, owned = 0;
  G.state = { sw: id => switches.get(id), setSw: (id, value) => switches.set(id, value) };
  G.ui = { messageBusy: () => false };
  G.coop = null;
  G.combat = { onPartyDead: () => redirected++, onDeathCommonEvent: () => owned++ };
  G.map = { mapId: 1, events: {}, transferring: false,
    reserveTransfer(mapId) { this.transfer = { mapId }; this.transferring = true; } };
  $data.commonEvents = [];
  $data.commonEvents[11] = { list: [cmd(201, 0, 2, 1, 1, 2, 2), cmd(0)] };
  const root = new Interpreter(0, main, kind);
  root.setup([cmd(117, 11), cmd(121, 431, 431, 0), cmd(0)]);
  root.foughtOut = foughtOut;
  return { root, switches, redirected: () => redirected, owned: () => owned };
}

for (const kind of ['main', 'symbol']) test(`a detached ${kind} event resumes after death processing and transfer`, t => {
  const f = fixture(t, { kind, foughtOut: true });
  f.root.update();
  assert.equal(G.map.transferring, true); assert.equal(f.owned(), 1); assert.equal(f.redirected(), 0);
  assert.equal(f.switches.has(431), false); assert.ok(f.root.child?.running());
  G.map.mapId = 2; G.map.transferring = false;
  f.root.update();
  assert.equal(f.switches.get(431), true); assert.equal(f.root.running(), false);
});

for (const options of [{ kind: 'parallel', foughtOut: true }, { foughtOut: true }, { kind: 'main', foughtOut: false }])
  test(`death processing redirects an unrelated run ${JSON.stringify(options)}`, t => {
    const f = fixture(t, options); f.root.update();
    assert.equal(f.redirected(), 1); assert.equal(f.owned(), 0); assert.equal(f.root.running(), false);
    assert.equal(f.switches.has(431), false);
  });

test('the ordinary main interpreter still owns death processing and its following command', t => {
  const f = fixture(t, { main: true }); f.root.update();
  G.map.mapId = 2; G.map.transferring = false; f.root.update();
  assert.equal(f.owned(), 1); assert.equal(f.switches.get(431), true);
});
