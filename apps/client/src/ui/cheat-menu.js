// The menu's 치트 마법: the book of the spells for playing with (combat/cheat-magic.js), each taken in the hand or put in a quick slot.
import { G } from '../core/globals.js';
import { tr } from './i18n.js';
import { CHEATS, cheatOf, recoveryOf, spellType, waveOf } from '../game/skill-library.js';
import { blastRadii, footprint } from '../combat/impact.js';
import { cheatPrice } from '../combat/cheat-cost.js';
import { activeSpell } from './spell-effects.js';

const methods = { tap: '시전: 누르기', draw: '시전: 그리기', turn: '시전: 전환', hold: '시전: 누르고 놓기', pour: '시전: 유지' };
export function spellDetails(c) {
  const wave = waveOf(c);
  return [c.share && (c.blade ? 'ATK → DEF' : 'MAT → MDF'),
    c.fate && tr('최대 HP 피해: 적 {n}% · 보스 {b}%', { n: +(Math.min(1, c.fate[0]) * 100).toFixed(1), b: +(Math.min(1, c.fate[1]) * 100).toFixed(1) }),
    tr('재사용 {s}초', { s: c.rest || recoveryOf(c) }),
    wave && tr('최대 충격파 반경 {m}m', { m: blastRadii(wave[0], footprint(spellType(c))).outer.toFixed(1) })].filter(Boolean);
}

// Readying is free even while waiting for MP or recovery. Only the cast spends MP.
export function spellRow(c, chain) {
  const combat = G.combat, magic = combat?.cheat;
  const { label, enough, mp } = cheatPrice(c);
  const cd = magic?.cooling?.(c) || 0;
  const blocked = !magic?.on || combat.spectating || combat.playerDead
    ? tr(G.coop?.active || G.coop?.phantom ? '협동 플레이에서는 쓸 수 없습니다' : '여기서는 쓸 수 없습니다')
    : chain?.released ? tr('예약한 스킬을 사용하고 있습니다')
      : chain?.queued ? tr('이 스킬은 연속 사용에 추가할 수 없습니다') : '';
  const wait = cd > 0 ? tr('재사용 대기 {s}초', { s: cd.toFixed(1) }) : '';
  const reason = blocked || [wait, !enough && tr('MP가 부족합니다')].filter(Boolean).join(' · ');
  const runs = activeSpell(c.id, magic), going = runs ? `${tr('발동 중')} · ${runs.value}` : '';
  return { kind: 'cheat', id: c.id, text: tr(c.name), desc: tr(c.desc), how: tr(c.how), icon: c.icon,
    method: tr(methods[c.way]), recovery: tr('재사용 {s}초', { s: c.rest || recoveryOf(c) }),
    enabled: !blocked, available: !reason, reason: [going, reason].filter(Boolean).join(' · ') || tr('사용 가능'), cost: label, mp };
}

export class CheatMenuPart {
  showCheats(selected = G.combat?.cheat?.last) {
    const on = !!G.combat?.cheat?.on;
    this.menuSection = 'cheats'; this.grid.close();
    const actor = G.state?.party?.leader?.();
    const spells = CHEATS.map(c => {
      const { label, enough } = cheatPrice(c);
      const cd = G.combat?.cheat?.cooling?.(c) || 0;
      const wait = cd > 0 ? tr('재사용 대기 {s}초', { s: cd.toFixed(1) }) : '';
      return { text: tr(c.name), id: c.id, icon: c.icon, enabled: on, right: label,
        desc: [activeSpell(c.id) && `${tr('발동 중')} · ${activeSpell(c.id).value}`, wait, !enough && tr('MP가 부족합니다'), tr(c.desc)].filter(Boolean).join(' · ') };
    });
    this.list.open(tr('치트 마법'), [...spells, { text: '‹ ' + tr('뒤로'), id: 'back' }], {
      index: Math.max(0, CHEATS.findIndex(c => c.id === selected)),
      footer: on ? `MP ${actor?.mp ?? 0} / ${actor?.mmp ?? 0} · ${tr('첫 1초 포함 · 이후 초당 추가 소모')}` : tr(G.coop?.active ? '협동 플레이에서는 쓸 수 없습니다' : '여기서는 쓸 수 없습니다'),
      onSelect: (_i, it) => {
        if (it.id === 'back') this.reopenMain('cheats');
        else this.showCheat(it.id);
      },
      onCancel: () => this.reopenMain('cheats'),
    });
  }
  showCheat(id) {
    const c = cheatOf(id), back = () => this.showCheats(id);
    this.list.open(tr(c.name), [
      { text: tr('손에 들기'), id: 'take', icon: c.icon, right: cheatPrice(c).label, desc: tr(c.how) },
      { text: tr('퀵슬롯에 넣기'), id: 'quick', desc: tr(c.desc) },
      { text: '‹ ' + tr('뒤로'), id: 'back' },
    ], {
      footer: spellDetails(c).join(' · '),
      onSelect: (_i, it) => {
        if (it.id === 'take') { this.closeMenu(); G.combat.cheat.take(id); } else if (it.id === 'quick') this.showQuickPicker({ kind: 'cheat', id }, back); else back();
      },
      onCancel: back,
    });
  }
}
