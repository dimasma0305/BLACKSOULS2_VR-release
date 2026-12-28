import { G } from '../core/globals.js';
import { $data } from '../data/data.js';
import { tr } from './i18n.js';
import { entryStatus, initialQuickSlot, QUICK_SLOTS } from './quickslots.js';
import { hudFont, diamond } from './desktop-hud.js';
import { anchorDesktopPanel } from './desktop-layout.js';
import { fitLabel } from './battler-status.js';

// Read the same costs as the ring without creating slots or repairing macros
// in the player's save. Keep original digit assignments across empty gaps.
export function quickHudRows() {
  const state = G.state, ready = G.combat?.ready;
  const slots = Array.isArray(state.quickSlots) ? state.quickSlots :
    state.party.itemCount && $data.items ? [initialQuickSlot(state.party)] : [];
  const rows = [];
  for (let i = 0; i < QUICK_SLOTS; i++) {
    const e = slots[i];
    if (!e || e.kind === 'item' && !$data.items) continue;
    const macro = e.kind === 'macro' && Array.isArray(state.macros) && state.macros.find(m => m?.id === e.id);
    const status = e.kind === 'macro' ? entryStatus(e, Array.isArray(macro?.steps) ? macro : null) : entryStatus(e);
    if (!status) continue;
    const active = ready?.kind === e.kind && (ready.cheat || ready.prepared?.source || ready.obj)?.id === e.id;
    rows.push({ digit: i + 1, active, ...status });
  }
  return rows;
}

export class QuickHud {
  constructor(Panel, camera, font, drawIcon) {
    this.panel = new Panel(1440, 164, 0.7);
    this.mesh = this.panel.mesh;
    this.mesh.renderOrder = 900;
    camera.add(this.mesh);
    this.font = hudFont(font);
    this.drawIcon = drawIcon;
    this.wait = 0;
  }
  hide() { this.enabled = this.mesh.visible = false; this.wait = 0; this.ready = this.state = null; }
  update(dt, revision) {
    const combat = G.combat;
    if (!combat || combat.quick?.isOpen || G.emotes?.ring?.isOpen || combat.gripAdjust ||
        combat.spectating || G.map?.transferring || !G.map?.grid) return this.hide();
    this.enabled = true;
    this.wait -= dt;
    if (this.wait > 0 && this.ready === combat.ready && this.state === G.state) return;
    this.wait = 0.125;
    this.ready = combat.ready;
    this.state = G.state;
    const rows = quickHudRows();
    const hints = rows.length <= 3;
    const cancel = !!(combat.ready || combat.held || combat.skillArm || combat.macroRun);
    const key = JSON.stringify([rows, cancel, revision]);
    if (this.key === key) return;
    this.key = key;
    const { panel, font } = this, { ctx } = panel;
    const cell = rows.length > 6 ? 180 : 204;
    this.content = cell * rows.length + (hints ? 348 : 0);
    let x = (panel.canvas.width - this.content) / 2;
    panel.clear();
    const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    const write = (text, x, y, size, color, width, align = 'center') => {
      ctx.font = `600 ${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align;
      ctx.fillText(fitLabel(ctx, text, width), x, y, width);
    };
    ctx.textBaseline = 'middle';
    for (const row of rows) {
      const mid = x + cell / 2, gold = row.active ? '#ffe3a7' : '#c8a875';
      rect(x + 5, 4, cell - 10, 156, row.active ? '#493623' : 'rgba(16,14,11,0.82)');
      ctx.strokeStyle = row.active ? '#ffe2a1' : '#8e7951'; ctx.lineWidth = row.active ? 5 : 2;
      ctx.strokeRect(x + 8, 7, cell - 16, 150);
      if (row.active) {
        ctx.lineWidth = 1; ctx.strokeRect(x + 14, 13, cell - 28, 138);
        diamond(ctx, mid, 153, 10, gold);
      }
      rect(x + 14, 16, 35, 36, row.active ? '#f5d399' : '#3c3431');
      write(String(row.digit), x + 31, 34, 26, row.active ? '#181215' : '#fff3d6', 32);
      ctx.globalAlpha = row.ok ? 1 : 0.5;
      this.drawIcon(ctx, row.icon, mid - 30, 12, 60);
      ctx.globalAlpha = 1;
      write(row.name, mid, 93, 26, row.ok ? '#fff8ed' : '#cbc4c1', cell - 22);
      write(row.sub, mid, 132, 26, row.ok ? '#a1d9ff' : '#ff9b8a', cell - 22);
      x += cell;
    }
    if (hints) {
      rect(x + 5, 4, 338, 156, 'rgba(14,12,17,0.86)');
      for (const [key, label, y] of [['Q', tr(cancel ? '취소' : '길게 눌러 퀵슬롯'), 48], ['R', tr('스킬과 마법'), 114]]) {
        rect(x + 18, y - 19, 42, 38, '#3c3431');
        write(key, x + 39, y, 26, '#f5d399', 40);
        write(label, x + 78, y, 26, '#fff8ed', 252, 'left');
      }
    }
    panel.commit();
  }
  place(camera, viewport, rewards) {
    if (!this.enabled) return;
    const right = rewards ? 336 : 292;
    const scale = Math.min(0.5, (viewport.width - 20 - right) / this.content);
    this.mesh.visible = this.content > 0 && scale >= 0.34 && viewport.width >= 640 && viewport.height >= 360;
    if (!this.mesh.visible) return;
    this.height = this.panel.canvas.height * scale;
    anchorDesktopPanel(this.panel, camera, viewport,
      { width: this.panel.canvas.width * scale, x: 'left', y: 'bottom', offsetX: -(this.panel.canvas.width - this.content) * scale / 2 });
  }
}
