import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { sheetDesigns, battleDesigns, pigments } from '../src/world/sculpt-cards.js';
import { sculptFigure, figureProfile } from '../src/world/painted-profiles.js';
import { battleCard, carve } from '../src/world/sculpt-volumes.js';
import { paintedArt } from '../src/entities/painted-art.js';

const paper = (size) => ({ w: size, h: size, px: new Uint8ClampedArray(size * size * 4).fill(255) });
function valid(m, name, w, h) {
  assert.ok(m, name);
  const n = m.position.length / 3;
  assert.ok(n > 0 && m.position.every(Number.isFinite), name);
  assert.ok(m.normal.length === n * 3 && m.normal.every(Number.isFinite), name);
  assert.ok(m.uv.length === n * 2 && m.uv.every((v, i) => v >= 0 && v <= (i % 2 ? h : w)), name);
  assert.ok(m.index.length > 0 && m.index.length % 3 === 0 && m.index.every((i) => Number.isInteger(i) && i >= 0 && i < n), name);
}

test('all sheet profiles bake into a valid indexed walk frame with a bounded palette or two views', () => {
  const front = paper(32);
  for (const [name, [sig, card]] of Object.entries(sheetDesigns)) {
    assert.ok(Number.isInteger(sig) && sig > 0, name);
    assert.match(name, /#\d$/);
    if (!card.startsWith('@')) {
      const tones = card.split(' ')[card.startsWith('!') ? 1 : 2];
      assert.ok(tones.length === 4 && [...tones].every((c) => pigments[c]), name);
    }
    const m = sculptFigure(front, card, 1, front);
    valid(m, name, 1, 1);
    assert.equal(m.skin.px.length, m.skin.w * m.skin.h * 4);
    assert.equal(card.startsWith('@') ? m.skin.crisp : m.skin.palette, true, name);
    assert.equal(figureProfile(front, name.slice(0, -2), +name.at(-1)), null, 'unrelated replacement art');
  }
});

test('every battler guide produces finite positions, valid projected UVs and sliceable indices', () => {
  const p = paper(26);
  for (const [name, card] of Object.entries(battleDesigns)) {
    assert.match(name, /^\d+x\d+:\d+$/);
    assert.match(card, /^(?:[*]?[a-z](?:[0-9]{2})+ )*[*]?[a-z](?:[0-9]{2})+$/);
    const mesh = carve(p, card);
    valid(mesh, name, p.w, p.h);
    const vertices = mesh.position.length / 3;
    assert.ok(vertices < 12000, name);
    assert.equal(mesh.coat.length, 4 * vertices);
    assert.ok(mesh.coat.every(Number.isFinite), name);
    assert.ok(
      mesh.coat.some((v, i) => i % 4 === 3 && v === 1),
      name,
    );
  }
  assert.equal(battleCard(p), undefined);
});

test('authored masses change the same outline and preserve the rear atlas orientation', () => {
  const p = paper(40),
    rear = paper(40);
  rear.px[0] = 37;
  const a = sculptFigure(p, '@o34 c4456', 0, rear);
  const b = sculptFigure(p, '@o74 c4456', 0, rear);
  assert.notDeepEqual(a.position, b.position);
  assert.equal(a.skin.px[(80 * 40 - 1) * 4], 37);
  assert.equal(a.skin.px[0], 255);
  assert.ok(a.normal.some((v, i) => i % 3 === 2 && v < 0));
  p.px.fill(0);
  assert.equal(sculptFigure(p, '@o34 c4456'), null);
  assert.equal(sculptFigure(p, 'helm plate unsR horns ridge'), null);
});

test('separated ink islands fit the normal shatter budget and use a shaded reverse only in the solid shader', () => {
  const p = paper(192);
  for (let i = 0; i < p.w * p.h; i++) if ((i + Math.floor(i / p.w)) % 2 === 1) p.px[i * 4 + 3] = 0;
  const m = carve(p, 'o25 o46 o16 o84');
  valid(m, 'swarm', p.w, p.h);
  assert.ok(m.position.length / 3 < 12000);
  const material = () => new THREE.MeshLambertMaterial({ map: new THREE.Texture() });
  for (const carved of [false, true]) {
    const mat = paintedArt(material(), true, { userData: { carved } }, true);
    const shader = { ...THREE.ShaderLib.lambert };
    mat.onBeforeCompile(shader);
    assert.doesNotMatch(shader.vertexShader, /;#define/);
    assert.equal(shader.fragmentShader.includes('inkSample'), carved);
    assert.equal(shader.fragmentShader.includes('textureLod(map'), carved);
  }
});

test('palette sculptures use geometry for facial details, garments and creature shapes', () => {
  const p = paper(32);
  const palette = (card) => {
    const mesh = sculptFigure(p, card);
    assert.equal(mesh.skin.h, 1);
    assert.ok(mesh.skin.palette);
    assert.ok(mesh.uv.every((v, i) => i % 2 === 0 || v === 0.5));
    return mesh;
  };
  const helmet = palette('helm plate unsR horns ridge cape 6757 lion');
  const narrow = palette('helm plate unsR horns ridge cape 3757 lion');
  assert.equal(helmet.position.length, narrow.position.length);
  assert.ok(helmet.position.some((v, i) => Math.abs(v - narrow.position[i]) > 0.1));
  assert.notEqual(helmet.position.length, palette('helm plate unsR horns ridge cape 6757 order').position.length);
  const bat = palette('!bat gzkR'),
    fly = palette('!fly anAR');
  assert.notEqual(bat.position.length, fly.position.length);
  const swapped = palette('!bat vDGy');
  assert.deepEqual(bat.position, swapped.position);
  assert.notDeepEqual(bat.skin.px, swapped.skin.px);
});

test('the projected ink stays on separate capped sections with their own reverse pigment', () => {
  const p = paper(66);
  const mesh = carve(p, 'k51 p524456 *a326472');
  const first = mesh.coat.findIndex((v, i) => i % 4 === 3 && v >= 0) >> 2;
  assert.ok(first > 0);
  const edges = new Map();
  for (let i = 0; i < mesh.index.length; i += 3) {
    if (mesh.index[i] < first) continue;
    for (let j = 0; j < 3; j++) {
      const a = mesh.index[i + j],
        b = mesh.index[i + ((j + 1) % 3)];
      const key = Math.min(a, b) * 12000 + Math.max(a, b);
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  assert.ok(edges.size > 0 && [...edges.values()].every((n) => n === 2));
  const mat = paintedArt(
    new THREE.MeshLambertMaterial({ map: new THREE.Texture() }),
    true,
    { attributes: { coat: {} }, userData: { carved: true } },
    true,
  );
  const shader = { ...THREE.ShaderLib.lambert };
  mat.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /brushSide = normal.z/);
  assert.match(shader.vertexShader, /backPaint = coat/);
  assert.ok(shader.fragmentShader.includes('mix(backPaint.rgb'));
});
