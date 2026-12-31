import test from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/core/globals.js';
import { $data } from '../src/data/data.js';
import { GameState } from '../src/game/state.js';
import { Interpreter } from '../src/game/interpreter.js';
import { commonEventList } from '../src/entities/character.js';

const command = (code, ...parameters) => ({ code, indent: 0, parameters });
const increase = id => command(122, id, id, 1, 0, 1);

function dungeon(t) {
  const old = { ...G }, events = $data.commonEvents;
  t.after(() => {
    $data.commonEvents = events;
    for (const k of Object.keys(G)) if (!(k in old)) delete G[k];
    Object.assign(G, old);
  });
  const state = G.state = new GameState();
  G.map = { mapId: 267, requestRefresh() {} };
  const messages = [];
  G.ui = { messageBusy: () => false, showMessage: msg => messages.push(msg.lines) };
  const original = Object.freeze([command(122, 4, 4, 0, 2, 1, 5), command(117, 284), command(0)]);
  $data.commonEvents = [];
  $data.commonEvents[283] = { id: 283, list: original };
  $data.commonEvents[284] = { id: 284, list: [increase(60), increase(117), command(101, '', 0, 0, 2),
    command(401, 'Depth up'), command(0)] };
  state.setSw(675, true);
  const arrive = layer => {
    state.setV(119, layer);
    const it = new Interpreter();
    it.setup([command(117, 283), command(0)], 1);
    it.update();
    if (it.running()) it.update();
    assert.equal(it.running(), false);
    assert.equal(state.v(4), 0, 'no shared random variable written');
    return [state.v(117), state.v(60), state.v(866)];
  };
  return { state, arrive, messages, original };
}

test('Chaos Dungeon guarantees one increase on each tenth layer, including skipped milestones', t => {
  const { arrive, messages } = dungeon(t);
  assert.deepEqual(arrive(9), [0, 0, 0]);
  assert.deepEqual(arrive(10), [1, 1, 1]);
  assert.deepEqual(arrive(10), [1, 1, 1]);
  assert.deepEqual(arrive(19), [1, 1, 1]);
  assert.deepEqual(arrive(22), [2, 2, 2]);
  assert.deepEqual(arrive(30), [3, 3, 3]);
  assert.equal(messages.length, 3);
});

test('a suspended layer 22 run catches up once on descent without resetting previous records', t => {
  const { state, arrive, messages } = dungeon(t);
  state.setV(866, 5);
  assert.deepEqual(arrive(23), [2, 2, 5]);
  assert.deepEqual(arrive(24), [2, 2, 5]);
  assert.deepEqual(arrive(1), [2, 2, 5]);
  assert.deepEqual(messages, [['Depth up']]);
});

test('boss gate, dungeon record and original difficulty ceiling remain independent', t => {
  const { state, arrive } = dungeon(t);
  assert.deepEqual(arrive(90), [9, 9, 8]);
  assert.deepEqual(arrive(115), [9, 9, 8]);
  state.setSw(860, true);
  assert.deepEqual(arrive(116), [11, 11, 8]);
  assert.deepEqual(arrive(189), [18, 18, 8]);
  assert.deepEqual(arrive(190), [19, 19, 8]);
  assert.deepEqual(arrive(300), [19, 19, 8]);
  state.setV(117, 14);
  state.setV(60, 18);
  assert.deepEqual(arrive(301), [15, 19, 8]);
});

test('hub, Space-Time Dungeon and unrelated common events keep their own commands', t => {
  const { state, original } = dungeon(t);
  state.setSw(675, false);
  assert.equal(commonEventList(283), original);
  state.setSw(675, true);
  state.setSw(676, true);
  assert.equal(commonEventList(283), original);
  state.setSw(676, false);
  const unrelated = [command(0)];
  $data.commonEvents[283].list = unrelated;
  assert.equal(commonEventList(283), unrelated);
  assert.equal(commonEventList(284), $data.commonEvents[284].list);
});
