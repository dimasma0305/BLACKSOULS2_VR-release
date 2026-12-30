// Desktop combat information has a fixed resource card and a separate effect strip.
// Use the game's font for scripts missing from the local interface font.
import { serif as hudFont } from './gilded.js';
import { battleTrim, actorDiamond } from './game-trim.js';
import { drawSuitPattern } from './window-skin.js';
export { hudFont };

export function diamond(ctx, x, y, r, color) {
  ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.68, y);
  ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.68, y); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
}

// Feather both ends of the ink and brass so the scene shows through at the edges.
export function ribbon(ctx, x, y, w, h, critical = false) {
  const band = (color, top, height) => {
    const fade = ctx.createLinearGradient(x, 0, x + w, 0);
    if (fade) {
      fade.addColorStop(0, 'transparent'); fade.addColorStop(0.06, color);
      fade.addColorStop(0.94, color); fade.addColorStop(1, 'transparent');
    }
    ctx.fillStyle = fade || color;
    ctx.beginPath(); ctx.rect(x, top, w, height); ctx.fill();
  };
  band('rgba(13,16,14,0.86)', y, h);
  battleTrim(ctx, x, y, w, h, 0.75);
  band(critical ? '#e06651' : '#c4aa70', y, 2);
  band(critical ? '#a9362e' : '#88754c', y + h - 2, 2);
}

export function hudFrame(ctx, width, height, critical = false) {
  ribbon(ctx, 0, 4, width, height - 8, critical);
  drawSuitPattern(ctx, 18, 8, width - 36, height - 16, 0.085);
  diamond(ctx, width / 2, 6, 6, critical ? '#ff7568' : '#edd29a');
  for (const s of [-1, 1]) diamond(ctx, width / 2 + 13 * s, 5, 3, '#c4aa70');
}
// The caller owns anchoring, visibility and caching; no time-based pages move either card.
// The combat action chain owns these charges; the HUD has no expiry clock.
export function bonusHudStatus(value, fallbackIcon = 0) {
  if (!Number.isSafeInteger(value?.count) || value.count <= 0) return null;
  const icon = [value.icon, fallbackIcon].find(index => Number.isSafeInteger(index) && index > 0) || 0;
  return { count: value.count, icon, key: `${value.count}/${icon}` };
}

export function paintDesktopHud({ hud, status, purse, leader, stamina, sen, menuVar, currency, effects = [], faceCanvas, fractureKey = false, bonus: rawBonus, mpCost = 0, helpers }) {
  const { windowBg, drawIcon, textColor, fitLabel, stripEscapes, tr } = helpers;
  const FONT = hudFont(helpers.FONT);
  const bonus = bonusHudStatus(rawBonus);
  const W = hud.canvas.width, height = 224 + (bonus ? 44 : 0);
  const number = value => (Number.isFinite(Number(value)) ? Number(value) : 0).toLocaleString();
  const hp = Number(leader.hp), mhp = Number(leader.mhp);
  const critical = Number.isFinite(hp) && mhp > 0 && hp / mhp <= 0.25;
  const frame = (panel, h) => {
    panel.clear();
    const c = panel.ctx;
    windowBg(c, 2, 2, panel.canvas.width - 4, h - 4, 0.06, 0.14);
    hudFrame(c, panel.canvas.width, h, panel === hud && critical);
    c.textBaseline = 'middle';
  };
  const write = (c, text, x, y, room, size, { align = 'left', color = textColor(0), fit = false } = {}) => {
    text = String(text);
    c.font = `${size}px ${FONT}`;
    const width = c.measureText(text).width;
    if (width > room && !fit) c.font = `${Math.max(14, Math.floor(size * room / width))}px ${FONT}`;
    c.textAlign = align; c.fillStyle = color;
    const label = fit ? fitLabel(c, text, room) : text;
    c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = 'rgba(0,0,0,0.92)'; c.strokeText(label, x, y);
    c.fillText(label, x, y);
  };
  frame(hud, height);
  const ctx = hud.ctx;
  // The game's active battle script crops this eye strip from the selected
  // original 96px face cell. Missing portraits never borrow another actor's art.
  const faceIndex = Math.max(0, Math.trunc(leader.faceIndex || 0));
  const sx = faceIndex % 4 * 96, sy = Math.floor(faceIndex / 4) * 96 + 38;
  const hasFace = !!leader.faceName && faceCanvas?.width >= sx + 96 && faceCanvas?.height >= sy + 24;
  if (hasFace) {
    ctx.imageSmoothingEnabled = false;
    windowBg(ctx, 22, 12, 148, 40, 0.25, 0.4);
    ctx.drawImage(faceCanvas, sx, sy, 96, 24, 24, 14, 144, 36);
  }
  const level = leader.level == null ? '' : `Lv ${number(leader.level)}`;
  ctx.font = `24px ${FONT}`;
  const levelRoom = level ? Math.min(144, ctx.measureText(level).width + 20) : 0;
  const nameX = hasFace ? 184 : 24;
  write(ctx, stripEscapes(leader.name || tr('플레이어')), nameX, 28, W - 40 - nameX - levelRoom, 26, { fit: true });
  if (level) write(ctx, level, W - 24, 28, levelRoom, 24, { align: 'right', color: '#f5d399', fit: true });
  ctx.globalAlpha = 0.35; ctx.fillStyle = textColor(21); ctx.fillRect(24, 64, W - 48, 1); ctx.globalAlpha = 1;

  const resource = (label, value, maximum, y, barY, barHeight, colors, percentage = false) => {
    const ratio = Number.isFinite(Number(value)) && maximum > 0 ? Math.max(0, Math.min(1, Number(value) / maximum)) : 0;
    const size = label === 'HP' ? 33 : 27;
    const tint = percentage ? '#98ebc4' : label === 'HP' ? '#ff9a90' : '#92d6ff';
    write(ctx, label, 24, y, 128, 25, { color: tint });
    ctx.font = `24px ${FONT}`;
    const labelRoom = Math.min(150, ctx.measureText(label).width + 20);
    write(ctx, percentage ? `${Math.round(ratio * 100)}%` : `${number(value)} / ${number(maximum)}`,
      W - 24, y, W - 48 - labelRoom, size, { align: 'right', color: label === 'HP' && critical ? textColor(18) : textColor(0) });
    ctx.fillStyle = '#9f8656'; ctx.fillRect(21, barY - 3, W - 42, barHeight + 6);
    ctx.fillStyle = '#221e1a'; ctx.fillRect(22, barY - 2, W - 44, barHeight + 4);
    const gradient = ctx.createLinearGradient(0, barY, 0, barY + barHeight);
    gradient.addColorStop(0, colors[0]); gradient.addColorStop(0.45, colors[1]); gradient.addColorStop(1, colors[2]);
    ctx.fillStyle = gradient; ctx.fillRect(24, barY, (W - 48) * ratio, barHeight);
    for (const x of [20, W - 20]) {
      if (!actorDiamond(ctx, x - 14, barY + barHeight / 2 - 14, 28, label === 'MP', label === 'HP' && critical)) {
        diamond(ctx, x, barY + barHeight / 2, 13, '#c9ac72');
      }
      diamond(ctx, x, barY + barHeight / 2, 9, colors[2]);
    }
    // Show the MP that a cast would spend, without reserving it.
    if (label === 'MP' && mpCost > 0 && maximum > 0) {
      const cost = (W - 48) * Math.min(ratio, mpCost / maximum);
      const start = 24 + (W - 48) * ratio - cost;
      ctx.fillStyle = mpCost > value ? '#ff846e' : '#b6e6ff';
      ctx.fillRect(start, barY, cost, barHeight);
      ctx.fillStyle = '#fff7de'; ctx.fillRect(start, barY - 2, 2, barHeight + 4);
    }
    if (label === 'HP') {
      ctx.fillStyle = '#241921';
      for (let i = 1; i < 4; i++) ctx.fillRect(23 + (W - 48) * i / 4, barY, 2, barHeight);
    }
  };
  resource('HP', hp, mhp, 86, 104, 16, ['#f38d70', '#c6332a', '#721417']);
  resource('MP', Number(leader.mp), Number(leader.mmp), 136, 154, 10, ['#9bd4ea', '#3276ae', '#203e77']);
  if (stamina !== undefined) resource(tr('스태미나'), Number(stamina), 1, 180, 198, 10, ['#c0d79e', '#72a555', '#345127'], true);
  if (critical) {
    ctx.globalAlpha = 0.65; ctx.strokeStyle = textColor(18); ctx.lineWidth = 1;
    ctx.strokeRect(18, 68, W - 36, 58); ctx.globalAlpha = 1;
  }
  const coin = `${number(currency?.amount ?? currency ?? 0)} ${stripEscapes(currency?.unit || '')}`.trim();
  const mind = sen == null ? '' : `${menuVar?.label || 'SEN'} ${sen}${menuVar?.suffix || ''}`;
  if (purse && purse.lastGold !== coin + '/' + mind) {
    purse.lastGold = coin + '/' + mind;
    purse.clear();
    const c = purse.ctx;
    ribbon(c, 0, 0, W, 64);
    c.textBaseline = 'middle';
    diamond(c, W - 36, 32, 19, '#c3a368');
    diamond(c, W - 36, 32, 12, '#322819');
    diamond(c, W - 36, 32, 6, '#fff1b4');
    write(c, coin, W - 66, 32, mind ? 272 : W - 94, 33, { color: '#f7dfaa', align: 'right' });
    if (mind) write(c, mind, 30, 32, 134, 28, { fit: true });
    purse.commit();
  }
  if (bonus) {
    if (bonus.icon) drawIcon(ctx, bonus.icon, 24, 228, 28);
    const x = bonus.icon ? 60 : 24;
    write(ctx, (fractureKey ? '[Y] ' : '') + tr('보너스 행동 ×{n}', { n: bonus.count }), x, 241, W - x - 24, 24, { color: '#f5d399', fit: true });
  }
  hud.commit();

  if (status) {
    if (!effects.length) { status.clear(); status.commit(); }
    else {
      frame(status, 128);
      const c = status.ctx, width = status.canvas.width, colWidth = (width - 48) / 2;
      effects.slice(0, 4).forEach((effect, i) => {
        const x = 20 + (i % 2) * (colWidth + 8), y = 14 + Math.floor(i / 2) * 36;
        drawIcon(c, effect.icon, x, y, 30);
        write(c, stripEscapes(effect.name), x + 38, y + 15, colWidth - 40, 24, { fit: true });
      });
      const extra = effects.length > 4 ? `+${effects.length - 4} · ` : '';
      write(c, extra + tr('전체 효과: 메뉴 → 상태'), 24, 103, width - 48, 18, { color: textColor(8), fit: true });
      status.commit();
    }
  }
  return { height, statusHeight: effects.length ? 128 : 0, statusVisible: effects.length > 0, critical };
}
