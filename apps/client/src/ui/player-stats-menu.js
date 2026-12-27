import { G } from '../core/globals.js';
import { tr } from './i18n.js';

export class PlayerStatsMenuPart {
  statSaveHint() {
    if (G.sandbox?.active) return tr('샌드박스를 나가면 변경 사항이 사라집니다.');
    if (G.state?.party?.leader?.()?.openingActor) return tr('임시 캐릭터입니다. 출신을 고르면 해당 능력치로 시작합니다.');
    return tr('캐릭터별로 조정합니다. 게임을 저장하면 유지됩니다.');
  }
  showPlayerStats(back = () => this.reopenMain('playerStats')) {
    const actor = G.state?.party?.leader?.();
    const sandbox = !!G.sandbox?.active;
    if (!actor || G.coop?.active || sandbox && G.sandbox.state !== G.state) return back();
    this.menuSection = 'playerStats';
    this.grid.close();
    const labels = [tr('최대 HP'), tr('최대 MP'), tr('ATK · 공격력'), tr('DEF · 방어력'),
      tr('MAT · 마법 공격력'), tr('MDF · 마법 방어력'), tr('AGI · 민첩성'), tr('LUK · 운')];
    const targets = Array(8).fill(null);
    let reset = false, level = actor.level;
    const valid = () => this.menuOpen && this.menuSection === 'playerStats' &&
      actor === G.state?.party?.leader?.() && !G.coop?.active && (!sandbox || G.sandbox?.active && G.sandbox.state === G.state);
    const draw = index => {
      const preview = actor.statsAtLevel(level);
      const rows = labels.map((text, i) => {
        const base = preview.naturalParam(i), range = preview.statRange(i, base);
        const current = actor.param(i), initial = reset ? base : preview.param(i), value = targets[i] ?? initial;
        const right = value === current ? String(current) : current + ' → ' + value;
        const desc = tr('기본 {v} · 범위 {min}–{max}', { v: base, min: range[0], max: range[1] });
        return { text, right, desc, value, initial, range, stat: i };
      });
      if (sandbox) rows.unshift({
        id: 'level', text: tr('레벨'), value: level, range: [1, actor.maxLevel],
        right: level === actor.level ? String(level) : actor.level + ' → ' + level,
        desc: tr('레벨 1–{max} · 직업에 따라 능력치가 바뀝니다.', { max: actor.maxLevel }),
      });
      const change = (i, value) => {
        const row = rows[i];
        if (value !== null) {
          if (row.id === 'level') level = value;
          else targets[row.stat] = value === row.initial ? null : value;
        }
        draw(i);
      };
      const dirty = level !== actor.level || targets.some(v => v !== null) || reset && !!actor.statOffsets;
      this.list.open([tr('플레이어 능력치'), actor.name].filter(Boolean).join(' · '), [
        ...rows,
        { id: 'apply', text: tr('변경 적용'), enabled: dirty, desc: this.statSaveHint() },
        { id: 'reset', text: tr('능력치 모두 복원'), enabled: dirty || !!actor.statOffsets, desc: tr('변경 적용을 눌러 복원합니다. 레벨과 장비는 유지됩니다.') },
      ], {
        index, layout: { rows: rows.length + 2 },
        hint: () => tr(G.vr ? '좌우 ±1 · A 입력 · B 취소' : '←→ ±1 · Enter 입력 · Esc 취소'),
        onCancel: back,
        onAdjust: dx => {
          const i = this.list.index, row = rows[i];
          if (!row || !valid()) return false;
          change(i, Math.min(row.range[1], Math.max(row.range[0], row.value + dx)));
          return true;
        },
        onSelect: async (i, row) => {
          if (!valid()) return back();
          if (row.id === 'apply') {
            if (actor.applyStats(targets, reset, level)) { this.hudDirty = true; back(); }
            else { G.audio?.playSystemSe(3); this.showPlayerStats(back); }
          } else if (row.id === 'reset') {
            reset = true;
            targets.fill(null);
            draw(rows.length);
          } else {
            const value = await this.askNumber(row.text, row.desc, String(row.range[1]).length, row.value, 0, row.range);
            if (valid()) change(i, value);
            else if (this.menuOpen && this.menuSection === 'playerStats') back();
          }
        },
      });
    };
    draw(0);
  }
}
