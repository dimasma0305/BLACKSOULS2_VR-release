import test from 'node:test';
import assert from 'node:assert/strict';
import { G } from '../src/core/globals.js';

globalThis.addEventListener ||= () => {};
const { UI } = await import('../src/ui/ui.js');
const chars = n => Array.from({ length: n }, () => ({ k: 'ch', c: 'x' }));

function fixture(t, ops) {
  const previous = { ...G };
  t.after(() => Object.assign(G, previous));
  let advance = false;
  G.input = { advance: () => advance };
  const ui = Object.assign(Object.create(UI.prototype), {
    msg: { state: 'typing', cursor: 0, reveal: 0, ops, total: ops.filter(o => o.k === 'ch').length },
    msgPanel: { mesh: { visible: false } }, drawMessage() {},
  });
  return { ui, confirm: () => { advance = true; } };
}

for (const hz of [30, 60, 72, 90, 120, 165]) test(`dialogue types 60 letters per second at ${hz} Hz`, t => {
  const { ui } = fixture(t, chars(200));
  for (let frame = 0; frame < hz; frame++) ui.updateMessage(1 / hz);
  assert.equal(ui.msg.reveal, 60);
});

for (const hz of [60, 90, 165]) test(`remote co-op dialogue uses the same clock at ${hz} Hz`, t => {
  const { ui } = fixture(t, []);
  ui.msg = null; ui.dialogueActive = () => false;
  ui.remote = { shown: true, reveal: 0, total: 200 };
  for (let frame = 0; frame < hz; frame++) ui.updateRemote(1 / hz);
  assert.equal(ui.remote.reveal, 60);
});

for (const hz of [60, 90, 165]) for (const frames of [15, 60]) test(`the ${frames}-frame inline pause lasts ${frames / 60}s at ${hz} Hz`, t => {
  const { ui } = fixture(t, [{ k: 'wait', f: frames }, ...chars(100)]);
  ui.updateMessage(1 / hz);
  let elapsed = 0;
  while (ui.msg.reveal === 0 && elapsed < 2) { ui.updateMessage(1 / hz); elapsed += 1 / hz; }
  assert.ok(Math.abs(elapsed - frames / 60) <= 2 / hz, `pause lasted ${elapsed}`);
});

test('a render hitch reveals at most a quarter second while fresh confirmation skips an inline wait', t => {
  const { ui, confirm } = fixture(t, [...chars(100), { k: 'wait', f: 60 }, ...chars(100)]);
  ui.updateMessage(5); assert.equal(ui.msg.reveal, 15);
  confirm(); ui.updateMessage(1 / 165);
  assert.equal(ui.msg.reveal, 200); assert.equal(ui.msg.wait, 0); assert.equal(ui.msg.state, 'done-typing');
});

test('fast-text escape codes start and stop within their line without consuming future typing credit', t => {
  const { ui } = fixture(t, [{ k: 'fast', on: true }, ...chars(20), { k: 'fast', on: false }, ...chars(20)]);
  ui.updateMessage(1 / 60); assert.equal(ui.msg.reveal, 21);
  ui.updateMessage(1 / 60); assert.equal(ui.msg.reveal, 22);
  assert.ok(ui.msg.typed >= -1e-9);
});
