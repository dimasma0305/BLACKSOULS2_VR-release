import { fetchBinary, listFiles } from '../data/assets.js';
import { $data, loadMap, loadMapNames, destinationName } from '../data/data.js';
import { MarshalReader } from '../data/marshal.js';
import { GameState, spiritActorId, spiritIdOf } from './state.js';
import { exportRmSave } from './rmsave.js';
import { tr } from '../ui/i18n.js';

export function readOriginalSave(bytes) {
  const reader = new MarshalReader(bytes);
  const header = reader.load();
  return { header, contents: new MarshalReader(reader.bytes.subarray(reader.pos)).load() };
}

export async function originalSaveSlots() {
  const slots = new Map();
  for (const file of listFiles('save').filter(file => /^save(?:0[1-9]|1[0-6])\.rvdata2$/i.test(file))) {
    const n = Number(/^save(\d+)/i.exec(file)[1]);
    try {
      const { header, contents } = readOriginalSave(await fetchBinary(file));
      const mapId = contents.get('map').map_id;
      slots.set(n, { file, ok: true, mapId, time: header.get('playtime_s') || '' });
    } catch { slots.set(n, { file, ok: false }); }
  }
  await loadMapNames([...slots.values()].filter(slot => slot.ok).map(slot => slot.mapId));
  for (const slot of slots.values()) if (slot.ok) slot.map = destinationName(slot.mapId);
  return slots;
}

// Keep verification separate from UI and transport. An export is never written
// until the original importer can read its progress and inventory back.
export function verifyOriginalSave(state, bytes) {
  const back = new GameState();
  const { contents } = readOriginalSave(bytes);
  back.importRmSave(contents, 'check');
  const result = back.toJSON();
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ons = values => values.flatMap((value, id) => value ? [id] : []);
  const bag = values => (values || []).filter(([, count]) => count > 0).toSorted((a, b) => a[0] - b[0]);
  const variables = values => Array.from({ length: Math.max(state.variables.length, result.variables.length) }, (_, id) => values[id] ?? 0);
  const equipment = values => values.map(item => item.id ? [item.kind, item.id] : [0]);
  const wrong = [
    ['map', state.mapId === result.mapId && state.start.x === result.start.x && state.start.y === result.start.y && state.start.dir === result.start.dir],
    ['switches', same(ons(state.switches), ons(result.switches))],
    ['variables', same(variables(state.variables), variables(result.variables))],
    ['self switches', same((state.selfSwitches || []).toSorted(), result.selfSwitches.toSorted())],
    ['party', state.party.gold === result.party.gold && same(state.party.actors, result.party.actors)
      && ['items', 'weapons', 'armors'].every(key => same(bag(state.party[key]), bag(result.party[key])))
      && ['item', 'weapon', 'armor'].every(key => same(bag(state.party.kept?.[key]), bag(result.party.kept?.[key])))],
    ['actors', state.actors.every(actor => {
      const other = result.actors.find(value => value.id === actor.id);
      // Check exact exported points before the VR opening curve rescales them on import.
      const pools = other?.openingCurve ? contents.get('actors').data[actor.id] : other;
      return other && other.level === actor.level && pools.hp === actor.hp && pools.mp === actor.mp
        && same(equipment(other.equips), equipment(actor.equips)) && same(other.partners || [], actor.partners || []);
    })],
  ].filter(([, ok]) => !ok).map(([key]) => key);
  if (wrong.length) throw new Error(`Save verification failed: ${wrong.join(', ')}`);
  return result;
}

export async function makeOriginalSave(state, slot, slots, { readBinary = fetchBinary, mapData = loadMap } = {}) {
  if (!Number.isInteger(slot) || slot < 1 || slot > 16) throw new Error('Invalid original save slot');
  if (!Array.isArray(state?.switches) || !Array.isArray(state.variables) || !Array.isArray(state.actors)
      || !state.party || !state.start || !Number.isInteger(state.mapId) || state.mapId < 1) throw new Error('Invalid save file');
  const from = /^Save(\d+)$/i.exec(state.importedFrom || '');
  const template = [from && slots.get(Number(from[1])), slots.get(slot), ...slots.values()].find(value => value?.ok);
  if (!template) throw new Error(tr('원작 세이브가 하나도 없어 틀로 쓸 세이브가 없습니다'));
  const map = await mapData(state.mapId);
  const audio = value => value?.name ? { name: value.name, volume: value.volume, pitch: value.pitch } : null;
  const bytes = exportRmSave(state, await readBinary(template.file), {
    versionId: $data.system.version_id,
    stateInfo: id => {
      const info = $data.states[id];
      return info ? { minTurns: info.min_turns, stepsToRemove: info.steps_to_remove } : null;
    },
    isSpirit: id => spiritIdOf(id) > 0, spiritActorId,
    mapAudio: { bgm: map.autoplay_bgm ? audio(map.bgm) : null, bgs: map.autoplay_bgs ? audio(map.bgs) : null },
  });
  verifyOriginalSave(state, bytes);
  return { bytes, template: template.file };
}

export async function writeOriginalSave(slot, bytes) {
  if (!Number.isInteger(slot) || slot < 1 || slot > 16) throw new Error('Invalid original save slot');
  const file = `Save${String(slot).padStart(2, '0')}.rvdata2`;
  const response = await fetch(`/api/rmexport/${file}`, { method: 'POST', body: bytes });
  if (!response.ok) throw new Error(`Save export failed (${response.status})`);
  const data = await response.json();
  if (!data?.ok) throw new Error(data?.error || 'Save export failed');
  return { ...data, file };
}
