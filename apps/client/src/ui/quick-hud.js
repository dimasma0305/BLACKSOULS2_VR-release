import { G } from '../core/globals.js';
import { $data } from '../data/data.js';
import { tr } from './i18n.js';
import { entryStatus, initialQuickSlot, QUICK_SLOTS } from './quickslots.js';
import { hudFont, diamond } from './desktop-hud.js';
import { inkPanel, focusBand } from './gilded.js';
import { actorDiamond, slotDigit } from './game-trim.js';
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
      inkPanel(ctx, x + 1, 0, cell - 2, 164, row.active ? 0.96 : 0.85);
      if (row.active) {
        focusBand(ctx, x + 8, 7, cell - 16, 150);
        ctx.strokeStyle = '#ffe2a1';
        ctx.lineWidth = 1; ctx.strokeRect(x + 14, 13, cell - 28, 138);
        diamond(ctx, mid, 153, 10, gold);
      }
      if (row.active) rect(x + 12, 14, 39, 40, '#f5d399');
      rect(x + 14, 16, 35, 36, row.active ? '#251e15' : '#453c2a');
      if (!slotDigit(ctx, row.digit, x + 21, 20)) {
        write(String(row.digit), x + 31, 34, 26, '#fff3d6', 32);
      }
      actorDiamond(ctx, mid - 39, 4, 78, row.active, !row.ok);
      ctx.globalAlpha = row.ok ? 1 : 0.5;
      this.drawIcon(ctx, row.icon, mid - 27, 16, 54);
      ctx.globalAlpha = 1;
      const color = row.ok ? '#fff8ed' : '#cbc4c1', width = cell - 22;
      ctx.font = `600 26px ${font}`;
      // Use a vacant cost line for a second word, keeping cooldowns and prices visible.
      const name = row.name || '';
      let split = 0;
      if (!row.sub && ctx.measureText(name).width > width) {
        for (const m of name.matchAll(/\s+/g)) {
          if (Math.abs(m.index - name.length / 2) < Math.abs(split - name.length / 2)) split = m.index;
        }
      }
      write(split ? name.slice(0, split) : name, mid, 93, split ? 24 : 26, color, width);
      if (split) write(name.slice(split).trim(), mid, 128, 24, color, width);
      else if (row.sub) write(row.sub, mid, 132, 26, row.lit ? '#a9ecbd' : row.ok ? '#a1d9ff' : '#ff9b8a', width);
      x += cell;
    }
    if (hints) {
      inkPanel(ctx, x + 1, 0, 346, 164, 0.85);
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
