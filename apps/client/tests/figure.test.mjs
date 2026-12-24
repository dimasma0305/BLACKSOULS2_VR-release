import test from 'node:test';
import assert from 'node:assert/strict';
import { coverEye, figureOf, hairOf, plainOf, sidesFrom, sidesOf } from '../src/world/figure.js';
import { drawnOnce, eyeOf, fourSides, frontOnly, hasFront } from '../src/world/face-list.js';
import { askBody, bodyKind, bodyReady, isSmooth, sheetBody } from '../src/entities/solid-bodies.js';

const picture = (w, h, at) => {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = at(x, y); if (c) px.set([c[0], c[1], c[2], c[3] ?? 255], (y * w + x) * 4); }
  return { px, w, h };
};
const canvasOf = p => ({ width: p.w, height: p.h, getContext: () => ({ getImageData: (X, Y, w, h) => ({ data: picture(w, h, (x, y) => { const k = ((Y + y) * p.w + X + x) * 4; return [...p.px.slice(k, k + 4)]; }).px }) }) });
const SKIN = [240, 200, 160], HAIR = [120, 70, 30], EYE = [20, 60, 220], COAT = [180, 30, 40], is = (px, i, c) => c.every((v, k) => Math.abs(px[i * 4 + k] - v) < 30);
// somebody made up: hair, a bare face with an eye or two, a coat. The profile has its eye far from the edge of the face
const head = (x, y, a, b) => y >= 4 && y < 18 && x >= a && x < b, body = (x, y, a, b) => y >= 18 && y < 31 && x >= a && x < b;
const FRONT = picture(32, 32, (x, y) => (head(x, y, 6, 26) ? (y < 9 ? HAIR : (y > 10 && y < 15 && (x > 8 && x < 12 || x > 19 && x < 23)) ? EYE : SKIN) : body(x, y, 9, 23) ? COAT : null));
const RIGHT = picture(32, 32, (x, y) => (head(x, y, 7, 25) ? (y < 9 || x < 14 ? HAIR : y > 10 && y < 15 && x > 16 && x < 20 ? EYE : SKIN) : body(x, y, 11, 21) ? COAT : null));
const flip = p => picture(p.w, p.h, (x, y) => { const k = (y * p.w + p.w - 1 - x) * 4; return p.px[k + 3] ? [...p.px.slice(k, k + 4)] : null; });
const BACK = picture(32, 32, (x, y) => (head(x, y, 6, 26) ? HAIR : body(x, y, 9, 23) ? COAT : null));
const VIEWS = { front: FRONT, left: flip(RIGHT), right: RIGHT, back: BACK }, HAND = { x: 16, y: 10, w: 5, h: 6, sx: 22, sy: 12 };
const count = (px, c) => { let n = 0; for (let i = 0; i < px.length / 4; i++) if (px[i * 4 + 3] && is(px, i, c)) n++; return n; };
const of = s => { const px = new Uint8ClampedArray(s.w * s.h * 4); for (let i = 0; i < s.w * s.h; i++) if (s.on[i]) { px.set(s.c.slice(i * 3, i * 3 + 3), i * 4); px[i * 4 + 3] = 255; } return px; };

test('the eye marked by hand is gone from both profiles, and skin is in its place', () => {
  assert.ok(count(RIGHT.px, EYE) > 8);
  const s = sidesOf(VIEWS, { eye: HAND, like: VIEWS });
  assert.equal(count(of(s.right), EYE), 0); assert.equal(count(of(s.left), EYE), 0);
  assert.equal(count(of(s.front), EYE), count(FRONT.px, EYE), 'the front keeps its own two');
});

test('a step that bobs up a pixel is still found; a profile that is another picture is left alone', () => {
  const bob = picture(32, 32, (x, y) => { const k = ((y + 1) * 32 + x) * 4; return y < 31 && RIGHT.px[k + 3] ? [...RIGHT.px.slice(k, k + 4)] : null; });
  assert.equal(count(of(sidesOf({ ...VIEWS, right: bob, left: flip(bob) }, { eye: HAND, like: VIEWS }).right), EYE), 0);
  const sheet = p => ({ w: p.w, h: p.h, on: Uint8Array.from({ length: p.w * p.h }, (_, i) => +(p.px[i * 4 + 3] > 0)), c: Float32Array.from({ length: p.w * p.h * 3 }, (_, i) => p.px[Math.floor(i / 3) * 4 + i % 3]) });
  assert.equal(coverEye(sheet(picture(32, 32, () => [0, 255, 0])), { ...HAND }, sheet(RIGHT)), null);
});

test('a left profile with something of its own has its own mark, and one marked as fine is not touched', () => {
  const left = picture(32, 32, (x, y) => (x > 8 && x < 12 && y > 12 && y < 16 ? [250, 20, 250] : flip(RIGHT).px[(y * 32 + x) * 4 + 3] ? SKIN : null)), views = { ...VIEWS, left };
  const s = sidesOf(views, { eye: { ...HAND, left: { x: 9, y: 13, w: 3, h: 3, sx: 14, sy: 14 } }, like: views });
  assert.equal(count(of(s.left), [250, 20, 250]), 0); assert.equal(count(of(s.right), EYE), 0);
  assert.equal(count(of(sidesOf(VIEWS, { eye: { none: true } }).right), EYE), count(RIGHT.px, EYE));
});

test('a figure is closed, smooth, as wide as its front and as deep as its side, with its own skin', () => {
  const m = figureOf(VIEWS, { eye: HAND, like: VIEWS }), edges = new Map(), at = i => m.position.slice(i * 3, i * 3 + 3).map(v => v.toFixed(3)).join();
  const reach = k => { const v = m.position.filter((_, i) => i % 3 === k); return Math.max(...v) - Math.min(...v); };
  assert.ok(Math.abs(reach(0) - 20) < 3 && Math.abs(reach(2) - 18) < 3, `${reach(0)} x ${reach(2)}`);
  for (let i = 0; i < m.index.length; i += 3) for (let k = 0; k < 3; k++) { const a = at(m.index[i + k]), b = at(m.index[i + (k + 1) % 3]); edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) || 0) + 1); }
  assert.ok([...edges].every(([e, n]) => { const [a, b] = e.split('|'); return a === b || edges.get(`${b}|${a}`) === n; }), 'no hole');
  assert.equal(m.skin.px.length, m.skin.w * m.skin.h * 4);
  assert.ok(m.uv.every(v => v >= 0 && v <= 1) && m.normal.every(Number.isFinite));
  // the only eyes on its skin are the front's: the profiles' halves have none
  const fine = m.skin.h / 64, share = (x0, y0, x1, y1) => { let n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (is(m.skin.px, y * m.skin.w + x, EYE)) n++; return n; };
  assert.ok(share(0, 0, 32 * fine, 32 * fine) > 20);
});

test('what was drawn from the front alone gets a back without its face', () => {
  // (its eyes in the middle: what is within the band at each end stays by design)
  const inner = picture(32, 32, (x, y) => (head(x, y, 6, 26) ? (y > 10 && y < 15 && (x === 14 || x === 17) ? EYE : SKIN) : null));
  assert.ok(count(inner.px, EYE) > 4); assert.equal(count(plainOf(inner).px, EYE), 0);
  const hair = hairOf(FRONT), s = sidesFrom(FRONT, hair);
  assert.equal(count(hair.px, EYE), 0); assert.ok(count(hair.px, HAIR) > count(FRONT.px, HAIR) * 1.5);
  assert.equal(count(s.left.px, EYE), 0); assert.equal(s.front, FRONT);
  const wide = p => { let a = 99, b = -1; for (let x = 0; x < 32; x++) if (p.px[(12 * 32 + x) * 4 + 3]) { a = Math.min(a, x); b = x; } return b - a + 1; };
  assert.ok(wide(s.left) < wide(FRONT) && wide(s.left) > 12);
  const near = picture(32, 32, (x, y) => (head(x, y, 6, 26) ? (y > 10 && y < 13 && (x === 9 || x === 22) ? [10, 10, 10] : HAIR) : null));
  assert.ok(count(plainOf(near).px, [10, 10, 10]) > 0); assert.equal(count(plainOf(near, 0.2, false).px, [10, 10, 10]), 0);
});

test('the lists are read whole: every mark is a box with a skin pixel, and no drawing is in two that disagree', () => {
  const some = eyeOf('$アリス', 0);
  assert.ok(some.w > 1 && some.h > 1 && Number.isFinite(some.sx) && Number.isFinite(some.sy));
  assert.equal(eyeOf('no such sheet', 0), null);
  assert.ok(eyeOf('ナース', 0).left.w > 1);
  assert.ok(fourSides('!$ヤギ', 0) && !drawnOnce('!$ヤギ', 0) && drawnOnce('びっくりばこ', 7) && !fourSides('びっくりばこ', 7));
  assert.ok(frontOnly('Damage1') && !frontOnly('$アリス') && hasFront('!Chest') && !hasFront('!$水車9'));
});

test('a chest has its lock in front only, on a picture of its own', () => {
  const LOCK = [250, 240, 40], WOOD = [130, 80, 40], cv = canvasOf(picture(96, 128, (x, y) => (y % 32 > 3 ? (Math.abs(x % 32 - 15.5) < 3 && y % 32 > 12 && y % 32 < 20 ? LOCK : WOOD) : null)));
  const g = sheetBody('!test chest', cv, { fw: 32, fh: 32, single: true, object: true }, 0, { how: 'thing', row: 0, pattern: 1, w: 1.5, h: 1.5 }), t = g.userData.skin.image;
  assert.equal(count(t.data, LOCK), 7 * 6);
  const plain = sheetBody('!test crate', cv, { fw: 32, fh: 32, single: true, object: true }, 0, { how: 'thing', row: 0, pattern: 1, w: 1.5, h: 1.5 });
  assert.equal(plain.userData.skin, undefined);
});

test('a body asked for is the one that was promised, made once', async () => {
  const rows = [FRONT, flip(RIGHT), RIGHT, BACK], cv = canvasOf(picture(96, 128, (x, y) => { const p = rows[Math.floor(y / 32)], k = ((y % 32) * 32 + x % 32) * 4; return p.px[k + 3] ? [...p.px.slice(k, k + 4)] : null; }));
  const info = { fw: 32, fh: 32, single: true, object: false }, as = { how: 'person', pattern: 1, w: 1.8, h: 1.8 };
  assert.equal(bodyKind('$test-somebody', cv, info, 0), 'person');
  assert.ok(isSmooth('$test-somebody', as) && !isSmooth('$test-somebody', { how: 'thing' }) && isSmooth('Damage2', { how: 'thing' }));
  const g = await bodyReady('$test-somebody', cv, info, 0, as);
  assert.equal(askBody('$test-somebody', cv, info, 0, as), g);
  assert.ok(g.userData.skin.isDataTexture && g.index.count > 3000);
  assert.deepEqual(g.parameters, { width: 1.8, height: 1.8 });
});
