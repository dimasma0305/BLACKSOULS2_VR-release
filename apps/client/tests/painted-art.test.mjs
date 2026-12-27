import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { paintedArt } from '../src/entities/painted-art.js';
import { worldFx } from '../src/world/worldfx.js';
import { bodyReady, sheetBody, paintingBody } from '../src/entities/solid-bodies.js';
import { sculptFigure, figureProfile, sculptPainting } from '../src/world/painted-profiles.js';
import { paintSkin, paintedRelief } from '../src/world/painted-relief.js';

const picture = (w, h, draw) => {
  const px = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const color = draw(x, y);
      if (color !== null) px.set([color, color, color, 255], (y * w + x) * 4);
    }
  return { px, w, h };
};
const canvas = (p) => ({
  width: p.w,
  height: p.h,
  getContext: () => ({
    getImageData(x, y, w, h) {
      const data = new Uint8ClampedArray(w * h * 4);
      for (let j = 0; j < h; j++) data.set(p.px.subarray(((y + j) * p.w + x) * 4, ((y + j) * p.w + x + w) * 4), j * w * 4);
      return { data };
    },
  }),
});
const front = picture(32, 32, (x, y) => (x >= 4 && x < 28 && y < 31 ? 112 : null));

test('painted sculpts retain an indexed body, palette and opposing walk frames', () => {
  for (const name of ['knight', 'wanderer']) {
    const left = sculptFigure(front, name, -1),
      right = sculptFigure(front, name, 1);
    assert.equal(left.skin.plate, name === 'knight');
    assert.deepEqual(left.skin.px, right.skin.px);
    assert.ok(left.skin.px.every((v, i) => i % 4 !== 3 || v === 255));
    assert.deepEqual(left.index, right.index);
    assert.ok(left.index.every((i) => i >= 0 && i < left.position.length / 3));
    assert.ok(left.position.every(Number.isFinite) && left.normal.every(Number.isFinite));
    assert.ok(left.uv.every((t) => t > 0 && t < 1));
    assert.ok(left.position.some((v, i) => i % 3 === 2 && Math.abs(v - right.position[i]) > 1));
    assert.ok(left.position.every((v, i) => i % 3 !== 1 || (v >= 0.999 && v <= 32.001)));
  }
  assert.equal(figureProfile(front), null, 'a replacement drawing retains its own design');
  assert.equal(sculptPainting(picture(140, 230, () => 80)), null);
});

test('the single pose twin sheet keeps its own body on otherwise empty frames', async () => {
  const art = canvas(picture(150, 168, (x, y) => (x >= 55 && x < 94 && y < 39 ? 108 : null)));
  const info = { fw: 50, fh: 42, single: true };
  const opts = { how: 'thing', row: 3, pattern: 0, w: 1.5, h: 1.26 };
  const pose = await bodyReady('$双子', art, info, 0, opts);
  assert.ok(pose.attributes.position.count > 0 && pose.userData.skin);
  assert.equal(pose, sheetBody('$双子', art, info, 0, { ...opts, pattern: 1, row: 0 }));
  assert.notEqual(pose, sheetBody('$双子', art, info, 0, { ...opts, h: 2 }));
});

test('paint relief shapes the front along a light seam without moving a transparent rim or back', () => {
  const p = picture(32, 32, (x, y) => (x < 3 ? null : x === 12 ? 245 : 45));
  const mesh = { position: [0, 0, 4, 1, 0, 4, 2, 0, -4], normal: [0, 0, 1, 0, 0, 1, 0, 0, -1], uv: [12, 13, 0, 0, 12, 13] };
  paintedRelief(p, mesh, 2);
  assert.ok(mesh.position[2] > 4);
  assert.equal(mesh.position[5], 4);
  assert.equal(mesh.position[8], -4);
  assert.ok(mesh.normal.every(Number.isFinite));
  const flat = new Float32Array(16 * 16 * 3).fill(54);
  assert.deepEqual(paintSkin(flat, 4, 4, 4), flat);
  const g = paintingBody(canvas(p), 1, 1);
  assert.ok(g.attributes.normal.array.every(Number.isFinite));
});

test('painted shaders preserve world effects, UVs, hit colour and the original flat option', () => {
  const texture = new THREE.Texture();
  const material = () => new THREE.MeshLambertMaterial({ map: texture, transparent: true, opacity: 0.63 });
  const variants = new Set();
  for (const geo of [null, { userData: { plate: true } }, { attributes: { coat: {} } }]) {
    const mat = worldFx(paintedArt(material(), true, geo, !!geo?.attributes), 'map');
    variants.add(mat.customProgramCacheKey());
    const shader = { ...THREE.ShaderLib.lambert, uniforms: {} };
    mat.onBeforeCompile(shader);
    assert.ok('BS_WORLD_FX' in mat.defines && 'BS_SIDE_MAP' in mat.defines);
    assert.ok(shader.fragmentShader.includes('paintWash'));
    assert.equal(shader.vertexShader.includes('attribute vec4 coat'), !!geo?.attributes);
    assert.equal(shader.fragmentShader.includes('paintSample'), !!geo?.attributes);
    assert.match(shader.fragmentShader, /#include <opaque_fragment>/);
    assert.equal(mat.opacity, 0.63);
    assert.equal(mat.map, texture);
  }
  assert.equal(variants.size, 3);
  const flat = material(),
    original = flat.onBeforeCompile;
  assert.equal(paintedArt(flat, false).onBeforeCompile, original);
  assert.equal(paintedArt(new THREE.MeshLambertMaterial(), true).onBeforeCompile, original);
});

test('a walk with one missing view borrows that view from rest and a wholly blank frame stays empty', () => {
  const art = canvas(
    picture(96, 128, (x, y) => {
      const col = Math.floor(x / 32),
        row = Math.floor(y / 32);
      if (col === 2 || (col === 0 && row === 0)) return null;
      return x % 32 > 6 && x % 32 < 26 && y % 32 > 3 ? 128 : null;
    }),
  );
  const body = (pattern) =>
    sheetBody('$missingView', art, { fw: 32, fh: 32, single: true }, 0, { how: 'person', pattern, w: 1, h: 1 });
  assert.ok(body(0).attributes.position.count > 0);
  assert.equal(body(2).attributes.position.count, 0);
});
