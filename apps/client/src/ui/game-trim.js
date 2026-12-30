// Optional UI sheets from the running game. Only crop layouts we know.
import { loadImage, resolveImage } from '../data/assets.js';

const layouts = {
  BTFR: [640, 480], Actor_bg1: [52, 52], Actor_bg2: [52, 52], Actor_bg3: [52, 52],
  NumberL: [140, 18], gauge_bg: [28, 10],
};
let art = {};

export async function loadGameTrim() {
  const next = {};
  await Promise.all(Object.entries(layouts).map(async ([name, [w, h]]) => {
    if (!resolveImage('Graphics/System', name)) return;
    const image = await loadImage('Graphics/System', name);
    if (image?.width === w && image.height === h) next[name] = image;
  }));
  art = next;
}

// The gilded edge and plum wash occupy the lower left of the battle frame.
// Preserve the proportions of the carving even on very wide ribbons.
export function battleTrim(ctx, x, y, w, h, alpha = 1) {
  if (!art.BTFR || h < 36) return;
  const width = Math.min(w / 2, h * 2.16);
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(art.BTFR, 2, 356, 264, 122, x, y, width, h);
  ctx.translate(2 * x + w, 0); ctx.scale(-1, 1);
  ctx.drawImage(art.BTFR, 2, 356, 264, 122, x, y, width, h);
  ctx.restore();
}

export function actorDiamond(ctx, x, y, size, active, danger = false) {
  const border = danger ? art.Actor_bg3 : active ? art.Actor_bg2 : null;
  if (!art.Actor_bg1 && !border) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (art.Actor_bg1) ctx.drawImage(art.Actor_bg1, x, y, size, size);
  if (border) ctx.drawImage(border, x, y, size, size);
  ctx.restore();
  return true;
}

export function slotDigit(ctx, digit, x, y) {
  if (!art.NumberL || !Number.isInteger(digit) || digit < 0 || digit > 9) return false;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.drawImage(art.NumberL, digit * 14, 0, 14, 18, x, y, 21, 27);
  ctx.restore();
  return true;
}

export function enemyGauge(ctx, x, y, w) {
  if (!art.gauge_bg) return false;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  // Keep the ends round. Only the centre strip spans the health bar.
  ctx.drawImage(art.gauge_bg, 0, 0, 5, 10, x, y, 15, 30);
  ctx.drawImage(art.gauge_bg, 5, 0, 18, 10, x + 15, y, w - 30, 30);
  ctx.drawImage(art.gauge_bg, 23, 0, 5, 10, x + w - 15, y, 15, 30);
  ctx.restore();
  return true;
}
