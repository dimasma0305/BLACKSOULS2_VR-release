// Shared canvas ornaments. Geometry is in panel pixels, independent of the
// desktop projection, headset pose and ray targets.
import { drawGameWindow, drawGameCursor } from './window-skin.js';
import { battleTrim } from './game-trim.js';

export const gold = '#e4c88b', ivory = '#f2ebd9', muted = '#beb8a7';
export const serif = font => 'Georgia, "Noto Serif", "Times New Roman", ' + font;

function band(c, x, y, w, h, color, edge, middle) {
  const g = c.createLinearGradient?.(x, y, x + w, y);
  if (g) {
    g.addColorStop(0, edge); g.addColorStop(0.17, color);
    g.addColorStop(0.5, middle || color); g.addColorStop(0.83, color); g.addColorStop(1, edge);
  }
  c.fillStyle = g || color;
  c.fillRect(x, y, w, h);
}

export function rule(c, x, y, w, bright = false) {
  band(c, x, y, w, 2, bright ? '#a88a53' : '#584e39', 'rgba(144,113,63,0)', bright ? '#f4e1ac' : '#99815a');
}

// Stacked tapered strokes keep even the smallest finials sharp.
export function lozenge(c, x, y, r, color = gold) {
  c.fillStyle = color;
  for (let i = 0; i < r; i++) {
    const half = (r - i) * 0.7;
    c.fillRect(x - half, y - i, 2 * half, 2 * i + 1);
  }
}

export function inkPanel(c, x, y, w, h, opacity = 0.96) {
  if (w < 2 || h < 2) return;
  c.save();
  c.globalAlpha *= opacity;
  const g = c.createLinearGradient?.(x, y, x + w * 0.24, y + h);
  if (g) {
    g.addColorStop(0, '#212320'); g.addColorStop(0.27, '#141714');
    g.addColorStop(0.68, '#101211'); g.addColorStop(1, '#171713');
  }
  c.fillStyle = g || '#111310'; c.fillRect(x, y, w, h);
  // Let the installed card suits and filigree show through the ink.
  const framed = w >= 64 && h >= 64 && drawGameWindow(c, x, y, w, h, 0.105 * opacity, 0.86 * opacity, true);
  if (w > 60 && h > 22) {
    const inset = h > 100 ? 7 : 3;
    rule(c, x, y + inset, w, framed); rule(c, x, y + h - inset - 2, w, framed);
    c.fillStyle = framed ? '#99815a' : '#695c42';
    for (const a of [x + inset, x + w - inset - 1]) c.fillRect(a, y + inset, 1, h - 2 * inset);
    if (h > 100 && !framed) {
      for (const a of [x + inset, x + w - inset]) for (const b of [y + inset, y + h - inset]) {
        lozenge(c, a, b, 6);
        const dx = a > x + w / 2 ? -1 : 1, dy = b > y + h / 2 ? -1 : 1;
        c.fillStyle = '#af955f';
        c.fillRect(a, b, dx * 46, dy * 2); c.fillRect(a, b, dx * 2, dy * 28);
        c.fillRect(a + dx * 6, b + dy * 6, dx * 16, dy);
      }
    }
  }
  c.restore();
}

export function focusBand(c, x, y, w, h, mark = false) {
  c.save();
  c.save(); c.globalAlpha *= 0.14;
  drawGameCursor(c, x, y, w, h);
  c.restore();
  band(c, x, y, w, h, 'rgba(166,137,77,.46)', 'rgba(160,129,67,0)', 'rgba(210,186,121,.37)');
  if (h >= 56 && w >= 220) battleTrim(c, x, y, w, h, 0.92);
  rule(c, x, y, w, true); rule(c, x, y + h - 2, w, true);
  if (mark) lozenge(c, x + 12, y + Math.round(h / 2), 8, '#ffe9b2');
  c.restore();
}

// Fallback silhouettes when an installation lacks a menu icon.
const commands = {
  items: 'M-7 -17 L7 -17 L4 -9 L14 3 L12 14 L0 18 L-12 14 L-14 3 L-4 -9 Z M-8 -8 H8 M0 -6 V10 M-5 5 L0 11 L5 5',
  skills: 'M0 -20 L4 -5 L15 -12 L7 0 L15 12 L4 6 L0 20 L-4 6 L-15 12 L-7 0 L-15 -12 L-4 -5 Z M0 -7 L3 0 L0 7 L-3 0 Z',
  equip: 'M-15 -12 L0 -17 L15 -12 L12 4 L7 12 L0 18 L-7 12 L-12 4 Z M0 -12 V12 M-10 -6 H10',
  status: 'M-13 16 L-13 11 L-5 5 L-5 1 L-9 -4 L-8 -13 L0 -18 L8 -13 L9 -4 L5 1 L5 5 L13 11 L13 16 Z M-6 6 L0 13 L6 6',
  oath: 'M0 -8 L-8 -15 L-16 -7 L-16 0 L0 17 L16 0 L16 -7 L8 -15 Z M0 -17 V10 M-5 -1 L0 5 L5 -1',
  save: 'M-12 -16 H12 V16 H-12 Z M-7 -16 V16 M-1 -16 V1 L3 -3 L7 1 V-16 M-2 10 H7',
  title: 'M-14 16 H14 M-10 16 V-12 L0 -18 L10 -12 V-6 M10 9 V16 M0 1 H19 M13 -5 L19 1 L13 7',
};
const paths = new Map();
export function commandIcon(c, id, x, y, color) {
  if (!commands[id] || typeof Path2D === 'undefined') return;
  if (!paths.has(id)) paths.set(id, new Path2D(commands[id]));
  c.save(); c.translate(x, y); c.lineWidth = 2.3; c.lineJoin = 'round';
  c.strokeStyle = color; c.stroke(paths.get(id)); c.restore();
}

// A thorned crescent and a needle, drawn once per title repaint.
function crest(c, x, y) {
  c.save(); c.translate(x, y);
  c.strokeStyle = '#c7a96e'; c.lineWidth = 2;
  for (const side of [-1, 1]) {
    c.save(); c.scale(side, 1);
    c.beginPath(); c.moveTo(0, 53);
    c.bezierCurveTo(26, 30, 71, 21, 37, -31);
    c.bezierCurveTo(54, 7, 24, 23, 0, 39); c.stroke();
    for (let i = 0; i < 5; i++) {
      c.beginPath(); c.moveTo(28, 31);
      c.quadraticCurveTo(53, 22, 77 + 9 * i, 13 - 10 * i);
      c.quadraticCurveTo(53, 8, 28, 31); c.fillStyle = i % 2 ? '#866a42' : '#bea36c'; c.fill();
      c.rotate(-0.13);
    }
    c.restore();
  }
  c.beginPath(); c.arc(0, -7, 27, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#edd8a1'; c.fillRect(-1, -69, 2, 134);
  lozenge(c, 0, -7, 15); lozenge(c, 0, -64, 6); lozenge(c, 0, 66, 5);
  c.restore();
}

export function titleMenu(c, canvas, list, { font, hint, wrap, clean, vr }) {
  const w = canvas.width, mid = w / 2;
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  inkPanel(c, 0, 0, w, canvas.height, vr ? 0.87 : 0.94);
  c.shadowColor = '#000'; c.shadowBlur = 8;
  crest(c, mid, list.titleArt ? 139 : 86);
  if (!list.titleArt) {
    c.font = '82px ' + serif(font); c.fillStyle = gold;
    c.fillText('BLACK SOULS II', mid, 204, w - 48);
  }
  c.font = '31px ' + serif(font); c.fillStyle = gold; c.fillText('V   R', mid, 272);
  for (const s of [-1, 1]) {
    rule(c, mid + (s < 0 ? -308 : 66), 271, 242, true);
    lozenge(c, mid + 66 * s, 272, 5);
  }
  c.shadowBlur = 0;
  list.items.forEach((row, i) => {
    const y = list.rowTop + list.rowH * i, current = list.index === i;
    if (current) {
      focusBand(c, 30, y + 1, w - 60, list.rowH - 2);
      for (const s of [-1, 1]) lozenge(c, mid + s * (mid - 84), y + list.rowH / 2, 8);
    }
    c.fillStyle = row.enabled === false ? '#96968d' : current ? '#fff4d4' : '#e0dac9';
    c.font = (current ? '40px ' : '37px ') + serif(font);
    c.fillText(clean(row.text), mid, y + list.rowH / 2, w - 208);
  });
  const end = canvas.height;
  c.font = '28px ' + serif(font); c.fillStyle = '#e6dbc6';
  const info = list.items[list.index]?.desc;
  if (info) wrap(c, clean(info), w - 90, 2).forEach((line, i) => c.fillText(line, mid, end - 145 + i * 34, w - 90));
  rule(c, 72, end - 73, w - 144);
  c.fillStyle = gold; c.font = '25px ' + serif(font);
  c.fillText(hint, mid, end - 35, w - 80);
  c.restore();
}
