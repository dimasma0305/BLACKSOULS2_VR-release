import test from 'node:test';
import assert from 'node:assert/strict';
import { $data } from '../src/data/data.js';
import { G } from '../src/core/globals.js';
import { GameState } from '../src/game/state.js';
import { readSave, writeSave, readTree, writeTree, sym, str, iget, hget, exportRmSave } from '../src/game/rmsave.js';
import { makeOriginalSave, verifyOriginalSave, writeOriginalSave, readOriginalSave } from '../src/game/original-save-export.js';
import { initAssets } from '../src/data/assets.js';
import { showOriginalSaveExport } from '../src/ui/original-save-menu.js';

const arr = a => ({ t: '[', a });
const hash = e => ({ t: '{', e });
const object = (name, values = {}) => ({ t: 'o', c: sym(name), iv: Object.entries(values).map(([key, value]) => [sym('@' + key), value]) });
const interpreter = () => ({ t: 'U', c: sym('Game_Interpreter'), v: arr([0, 9, 5, arr([1]), 17, hash([[0, 1]])]) });

function fixture(t) {
  const previous = { ...G }, data = { ...$data };
  t.after(() => { Object.assign(G, previous); Object.assign($data, data); });
  const stats = [100, 30, 20, 20, 20, 20, 20, 20];
  Object.assign($data, {
    system: { version_id: 7, start_map_id: 1 }, states: [null, null, { id: 2, auto_removal_timing: 1, min_turns: 8, steps_to_remove: 100, features: [] }],
    actors: [null, ...[1, 2, 3].map(id => ({ id, name: `Actor ${id}`, class_id: 1, initial_level: 1, equips: [0, 0, 0, 0, 0], features: [] }))],
    classes: [null, { exp_params: [30, 20, 30, 30], learnings: [], features: [], params: { xsize: 8, ysize: 2, data: new Int16Array([...stats, ...stats]) } }],
    weapons: [], armors: [], items: [],
  });
  G.scripts = {}; G.coop = null; G.map = null;
  const actor = object('Game_Actor', {
    actor_id: 1, name: str('Template actor'), nickname: str(''), class_id: 1, level: 1, exp: hash([[1, 0]]),
    character_name: str('People'), character_index: 0, face_name: str('Face'), face_index: 0,
    hp: 100, mp: 30, tp: 0, param_plus: arr(Array(8).fill(0)), skills: arr([]),
    equips: arr(Array.from({ length: 5 }, () => object('Game_BaseItem', { class: null, item_id: 0 }))),
    states: arr([2]), state_turns: hash([[2, 99]]), state_steps: hash([[2, 88]]), state_frames: hash([]),
    buffs: arr(Array(8).fill(0)), buff_turns: hash([]), partners: arr([]), max_spirits: 1,
    partner_locked: false, is_spirit: false, parent_id: 0,
  });
  const screen = object('Game_Screen', { brightness: 0, fadeout_duration: 10, fadein_duration: 10,
    pictures: object('Game_Pictures', { data: arr([object('Game_Picture', { name: str('Synthetic temporary picture'), origin: 1 })]) }) });
  const template = writeSave({
    header: hash([[sym('characters'), arr([])], [sym('playtime_s'), str('00:00:00')]]),
    contents: hash(Object.entries({
      system: object('Game_System', { version_id: 7, save_count: 1, frames_on_save: 0, w_rcp_sw: arr([]), save_disabled: false, menu_disabled: false }),
      party: object('Game_Party', { gold: 10, steps: 0, actors: arr([1]), spirits: arr([]), items: hash([]), weapons: hash([]), armors: hash([]),
        items_k: hash([]), weapons_k: hash([]), armors_k: hash([]) }),
      actors: object('Game_Actors', { data: arr([null, actor]) }), switches: object('Game_Switches', { data: arr([null, true]) }),
      variables: object('Game_Variables', { data: arr([null, 99, arr([str('Opaque script state')])]) }),
      self_switches: object('Game_SelfSwitches', { data: hash([]) }),
      map: object('Game_Map', { map_id: 9, interpreter: interpreter(), screen }),
      player: object('Game_Player', { x: 1, y: 1, direction: 2, move_speed: 4, move_route_forcing: true, transferring: true, transparent: true }),
      timer: object('Game_Timer', { working: true, count: 100 }),
    }).map(([key, value]) => [sym(key), value])),
  });
  const state = new GameState(); state.importRmSave(readOriginalSave(template).contents, 'Save01');
  const leader = state.actor(1); leader.name = 'Grimm 日本語'; leader.level = 20; leader.hp = 83; leader.mp = 12;
  state.switches[1] = false; state.switches[604] = true; state.variables[1] = 2 ** 31 + 17; state.variables[3] = 'A new variable'; state.variables[4] = 1.25;
  state.selfSwitches.set('2,17,A', true); state.party.gold = 3000000000;
  state.party.items.set(1, 500); state.party.kept.weapon.set(2, 3);
  state.start = { x: 4, y: 5, dir: 8, moveSpeed: 5 }; state.mapId = 2;
  state.system.stateTimers = { 2: 7 }; leader.stateSteps[2] = 3;
  const ctx = { versionId: 7, isSpirit: () => false, spiritActorId: id => id, stateInfo: () => ({ minTurns: 8, stepsToRemove: 100 }) };
  return { template, state: state.toJSON(), ctx };
}

test('the Marshal tree round-trips shared objects, cycles, encoded text and opaque numeric representations', () => {
  const shared = str('日本語 Русский');
  const root = arr([shared, shared, { t: 'f', raw: new TextEncoder().encode('1.125') }, { t: 'l', sign: 43, len: 3, b: new Uint8Array([0, 0, 0, 0, 1, 0]) }]);
  root.a.push(root);
  const bytes = writeTree(root), read = readTree(bytes);
  assert.equal(read.end, bytes.length); assert.equal(read.root.a[0], read.root.a[1]); assert.equal(read.root.a[4], read.root);
  assert.deepEqual(writeTree(read.root), bytes);
});

test('opaque symbol bytes round-trip all high bytes without Windows-1252 substitution', () => {
  const symbol = sym(Array.from({ length: 256 }, (_, i) => String.fromCharCode(i)).join(''));
  const bytes = writeTree(arr([symbol, symbol]));
  assert.deepEqual(writeTree(readTree(bytes).root), bytes);
});

test('save export preserves progress, new high-ID flags, inventories over 99, Unicode actors and original opaque data', t => {
  const f = fixture(t), snapshot = f.template.slice(), stateBefore = structuredClone(f.state);
  const bytes = exportRmSave(f.state, f.template, f.ctx);
  const back = verifyOriginalSave(f.state, bytes);
  assert.equal(back.party.gold, 3000000000); assert.deepEqual(back.party.items, [[1, 500]]);
  assert.equal(back.switches[604], true); assert.equal(back.variables[1], 2 ** 31 + 17); assert.equal(back.variables[4], 1.25);
  assert.equal(back.actors[0].name, 'Grimm 日本語'); assert.equal(back.start.moveSpeed, 5);
  assert.equal(iget(hget(readSave(bytes).contents, 'variables'), '@data').a[2].t, '[');
  assert.deepEqual(f.template, snapshot); assert.deepEqual(f.state, stateBefore);
});

test('exported map reloads with no running interpreter, stale picture, transfer or blackout', t => {
  const f = fixture(t), { contents } = readSave(exportRmSave(f.state, f.template, f.ctx));
  const map = hget(contents, 'map'), player = hget(contents, 'player'), screen = iget(map, '@screen');
  assert.notEqual(iget(hget(contents, 'system'), '@version_id'), 7);
  assert.equal(iget(map, '@interpreter').v.a[3], null); assert.equal(iget(screen, '@brightness'), 255);
  assert.equal(iget(player, '@transferring'), false); assert.equal(iget(player, '@move_route_forcing'), false);
  const picture = iget(iget(screen, '@pictures'), '@data').a[0];
  assert.equal(new TextDecoder().decode(iget(picture, '@name').b), '');
});

test('current state durations replace stale template durations and round up only to the next original turn', t => {
  const f = fixture(t), bytes = exportRmSave(f.state, f.template, f.ctx);
  const actor = readOriginalSave(bytes).contents.get('actors').data[1];
  assert.equal(actor.state_turns.get(2), 2); assert.equal(actor.state_steps.get(2), 3);
});

test('verification rejects changed progress before a file can be submitted', t => {
  const f = fixture(t), bytes = exportRmSave(f.state, f.template, f.ctx);
  f.state.variables[3] = 'Changed';
  assert.throws(() => verifyOriginalSave(f.state, bytes), /variables/);
});

test('export uses the imported original template first and falls back to another readable original slot', async t => {
  const f = fixture(t), reads = [];
  const slots = new Map([[1, { file: 'Save01.rvdata2', ok: true }], [2, { file: 'Save02.rvdata2', ok: true }]]);
  const dependencies = { readBinary: async file => { reads.push(file); return f.template; }, mapData: async () => ({}) };
  await makeOriginalSave(f.state, 2, slots, dependencies); assert.deepEqual(reads, ['Save01.rvdata2']);
  slots.get(1).ok = false;
  await makeOriginalSave(f.state, 2, slots, dependencies); assert.equal(reads.at(-1), 'Save02.rvdata2');
  await assert.rejects(makeOriginalSave(f.state, 1, new Map(), dependencies), /template|틀/);
  await assert.rejects(makeOriginalSave(f.state, 17, slots, dependencies), /Invalid/);
});

test('export transport sends binary only to the selected original slot and reports rejected writes', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => { calls.push({ url, options }); return Response.json({ ok: true, path: 'saves/to_original/Save01.rvdata2' }); });
  const bytes = Uint8Array.from([4, 8, 48]);
  const result = await writeOriginalSave(1, bytes);
  assert.equal(result.file, 'Save01.rvdata2'); assert.equal(calls[0].url, '/api/rmexport/Save01.rvdata2'); assert.equal(calls[0].options.body, bytes);
  await assert.rejects(writeOriginalSave(0, bytes), /Invalid/); assert.equal(calls.length, 1);
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(writeOriginalSave(1, bytes), /503/);
});

test('the real export menu selects a saved character and original slot, prevents duplicate submissions, and opens its result folder', async t => {
  const f = fixture(t), calls = [], errors = [];
  const map = writeTree(object('RPG::Map', { display_name: str('Synthetic room') }));
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options });
    if (url === '/api/manifest') return Response.json({ files: ['Save01.rvdata2', 'Data/Map009.rvdata2', 'Data/Map002.rvdata2'] });
    if (url === '/api/vrsave/0') return Response.json({ state: f.state });
    if (url === '/game/Save01.rvdata2') return new Response(f.template);
    if (url.startsWith('/game/Data/Map')) return new Response(map);
    if (url === '/api/rmexport/Save01.rvdata2') return Response.json({ ok: true, path: 'saves/to_original/Save01.rvdata2' });
    if (url === '/api/rmexport-open') return Response.json({ ok: true });
    throw new Error(`Unexpected request ${url}`);
  });
  await initAssets();
  const list = { open(title, items, options) { Object.assign(this, { title, items, options }); } };
  let returned = 0;
  G.ui = { list, toast: error => errors.push(error) };
  await showOriginalSaveExport({ back: () => returned++, listSaves: async () => [{ slot: 0, meta: { map: 'Synthetic room' } }], metaDate: () => '', slotDesc: () => '' });
  assert.equal(list.items[0].slot, 0);
  await list.options.onSelect(0, list.items[0]);
  assert.equal(list.items.length, 16); assert.equal(list.options.index, 0);
  const select = list.options.onSelect, item = list.items[0];
  await Promise.all([select(0, item), select(0, item)]);
  assert.deepEqual(errors, []); assert.equal(calls.filter(call => call.url === '/api/rmexport/Save01.rvdata2').length, 1);
  assert.equal(list.items[0].id, 'open'); assert.equal(list.options.index, 1);
  await list.options.onSelect(0, list.items[0]);
  assert.equal(calls.at(-1).url, '/api/rmexport-open');
  await list.options.onSelect(1, list.items[1]); assert.equal(returned, 1);
  assert.ok(calls.filter(call => call.options?.method === 'POST').every(call => call.url.startsWith('/api/rmexport')));
});

test('a failed save listing leaves the previous menu available and never writes an export', async t => {
  fixture(t); const calls = [], errors = [];
  t.mock.method(globalThis, 'fetch', async url => { calls.push(url); throw new Error('Network unavailable'); });
  const list = { open() { assert.fail('failed listings cannot show empty save slots'); } };
  G.ui = { list, toast: message => errors.push(message) };
  await showOriginalSaveExport({ back() {}, listSaves: async () => { throw new Error('Network unavailable'); } });
  assert.equal(errors.length, 1); assert.deepEqual(calls, []);
});
