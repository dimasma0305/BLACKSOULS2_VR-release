import { G } from '../core/globals.js';
import { tr } from './i18n.js';
import { readSaveState } from '../game/savefiles.js';
import { saveLocation } from '../game/savepresentation.js';
import { originalSaveSlots, makeOriginalSave, writeOriginalSave } from '../game/original-save-export.js';

export async function showOriginalSaveExport({ back, listSaves, metaDate, slotDesc }) {
  const failed = error => G.ui.toast(tr('원작 세이브를 만들지 못했습니다: {err}', { err: String(error?.message || error).slice(0, 120) }), 0, '#ff9a9a');
  const again = () => showOriginalSaveExport({ back, listSaves, metaDate, slotDesc });
  try {
    const slots = (await listSaves('vr', true)).toSorted((a, b) => a.slot - b.slot);
    G.ui.list.open(tr('내보낼 VR 세이브'), slots.map(save => ({
      text: `${save.slot === 0 ? tr('오토') : tr('슬롯 {n}', { n: save.slot })}  ${saveLocation(save.meta)}`,
      right: metaDate(save.meta), desc: slotDesc(save.meta), slot: save.slot,
    })), {
      onSelect: async (i, item) => {
        try { await target(await readSaveState(item.slot)); } catch (error) { failed(error); }
      },
      onCancel: back,
    });
  } catch (error) { failed(error); }

  async function target(state) {
    const originals = await originalSaveSlots();
    if (![...originals.values()].some(value => value.ok)) throw new Error(tr('원작 세이브가 하나도 없어 틀로 쓸 세이브가 없습니다'));
    const from = /^Save(\d+)$/i.exec(state.importedFrom || '');
    const items = Array.from({ length: 16 }, (_, i) => {
      const n = i + 1, value = originals.get(n), label = `Save${String(n).padStart(2, '0')}`;
      return {
        text: value ? (value.ok ? `${label}  ${value.map}` : tr('{f} (읽기 실패)', { f: label })) : `${label}  ${tr('(비어 있음)')}`,
        right: value?.time || '', n,
        desc: from && Number(from[1]) === n ? tr('이 VR 세이브를 가져온 원작 세이브 자리') : value ? tr('원작 게임 폴더에 넣으면 이 세이브를 덮어씁니다') : '',
      };
    });
    let exporting = false;
    G.ui.list.open(tr('만들 원작 세이브 번호'), items, {
      index: from ? Math.min(15, Math.max(0, Number(from[1]) - 1)) : 0,
      onSelect: async (i, item) => {
        if (exporting) return;
        exporting = true;
        try {
          const { bytes } = await makeOriginalSave(state, item.n, originals);
          const result = await writeOriginalSave(item.n, bytes);
          G.ui.list.open(tr('원작 세이브를 만들었습니다: {file}', result), [
            { text: tr('폴더 열기'), id: 'open', desc: result.path },
            { text: tr('확인'), id: 'ok', desc: tr('원작 게임 폴더(Game.exe가 있는 곳)에 복사하면 원작의 {n}번 슬롯에서 이어집니다. 퀵슬롯·VR 설정은 옮겨지지 않습니다', { n: item.n }) },
          ], {
            index: 1,
            onSelect: async (j, choice) => {
              if (choice.id !== 'open') { back(); return; }
              try {
                const response = await fetch('/api/rmexport-open', { method: 'POST' });
                if (!response.ok) throw new Error('Could not open the export folder');
              } catch (error) { failed(error); }
            },
            onCancel: back,
          });
        } catch (error) { failed(error); } finally { exporting = false; }
      },
      onCancel: () => { if (!exporting) again(); },
    });
  }
}
