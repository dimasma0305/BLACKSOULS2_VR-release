// The menu's 치트 마법: the book of the spells for playing with (combat/cheat-magic.js), each taken in the hand or put in a quick slot.
import { G } from '../core/globals.js';
import { tr } from './i18n.js';
import { CHEATS, cheatOf, recoveryOf, spellType, waveOf } from '../game/skill-library.js';
import { blastRadii, footprint } from '../combat/impact.js';
import { cheatPrice } from '../combat/cheat-cost.js';

// (never made: its methods are UI's own - mixed into it in ui.js)
export class CheatMenuPart {
  // (B) straight to the book, and shut again
  toggleCheats() {
    const i = G.map?.interpreter;
    if (!G.map || G.map.transferring || !G.state?.party.leader() || G.combat?.playerDead || this.sceneOpen || this.keyboard.visible || this.prompt?.shown || this.remote?.shown || this.messageBusy() || this.dialogueActive() || i?.running() && i.waitMode !== 'battle') return false;
    if (this.menuOpen && this.menuSection === 'cheats') { this.closeMenu(); return true; }
    if (!this.menuOpen) { this.menuOpen = true; this.menuIndex = 0; this.unlockPointer(); this.placeRoot(true); }
    this.onMenu('cheats');
    return true;
  }
  showCheats(selected = G.combat?.cheat?.last) {
    const on = !!G.combat?.cheat?.on;
    this.menuSection = 'cheats'; this.grid.close();
    const actor = G.state?.party?.leader?.();
    const spells = CHEATS.map(c => {
      const { label, enough } = cheatPrice(c);
      const cd = G.combat?.cheat?.cooling?.(c) || 0;
      const wait = cd > 0 ? tr('재사용 대기 {s}초', { s: cd.toFixed(1) }) : '';
      return { text: tr(c.name), id: c.id, icon: c.icon, enabled: on, right: label,
        desc: [wait, !enough && tr('MP가 부족합니다'), tr(c.desc)].filter(Boolean).join(' · ') };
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
    const wave = waveOf(c);
    const details = [c.share && (c.blade ? 'ATK → DEF' : 'MAT → MDF'),
      tr('재사용 {s}초', { s: recoveryOf(c) }),
      wave && tr('최대 충격파 반경 {m}m', { m: blastRadii(wave[0], footprint(spellType(c))).outer.toFixed(1) })];
    this.list.open(tr(c.name), [
      { text: tr('손에 들기'), id: 'take', icon: c.icon, right: cheatPrice(c).label, desc: tr(c.how) },
      { text: tr('퀵슬롯에 넣기'), id: 'quick', desc: tr(c.desc) },
      { text: '‹ ' + tr('뒤로'), id: 'back' },
    ], {
      footer: details.filter(Boolean).join(' · '),
      onSelect: (_i, it) => {
        if (it.id === 'take') { this.closeMenu(); G.combat.cheat.take(id); } else if (it.id === 'quick') this.showQuickPicker({ kind: 'cheat', id }, back); else back();
      },
      onCancel: back,
    });
  }
}
