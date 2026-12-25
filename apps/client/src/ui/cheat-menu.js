// The menu's 치트 마법: the book of the spells for playing with (combat/cheat-magic.js), each taken in the hand or put in a quick slot.
import { G } from '../core/globals.js';
import { tr } from './i18n.js';
import { CHEATS, cheatOf } from '../world/cheat-forms.js';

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
    this.list.open(tr('치트 마법'), [...CHEATS.map(c => ({ text: tr(c.name), id: c.id, icon: c.icon, enabled: on, desc: tr(c.desc) })), { text: '‹ ' + tr('뒤로'), id: 'back' }], {
      index: Math.max(0, CHEATS.findIndex(c => c.id === selected)),
      footer: on ? tr('BLACK SOULS II에는 없는, 마음껏 노는 마법입니다 · MP가 들지 않습니다') : tr(G.coop?.active ? '협동 플레이에서는 쓸 수 없습니다' : '여기서는 쓸 수 없습니다'),
      onSelect: (_i, it) => { if (it.id === 'back') this.reopenMain('cheats'); else this.showCheat(it.id); },
      onCancel: () => this.reopenMain('cheats'),
    });
  }
  showCheat(id) {
    const c = cheatOf(id), back = () => this.showCheats(id);
    this.list.open(tr(c.name), [
      { text: tr('손에 들기'), id: 'take', icon: c.icon, desc: tr(c.how) },
      { text: tr('퀵슬롯에 넣기'), id: 'quick', desc: tr(c.desc) },
      { text: '‹ ' + tr('뒤로'), id: 'back' },
    ], {
      onSelect: (_i, it) => {
        if (it.id === 'take') { this.closeMenu(); G.combat.cheat.take(id); } else if (it.id === 'quick') this.showQuickPicker({ kind: 'cheat', id }, back); else back();
      },
      onCancel: back,
    });
  }
}
