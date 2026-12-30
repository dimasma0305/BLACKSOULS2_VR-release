import test from 'node:test';
import assert from 'node:assert/strict';
import { forestEdge, forestKind, forestPalette, levelWoods, rootCourse } from '../src/world/forest-walls.js';

test('only the matching canopy and bark chute sheets get woodland treatment', () => {
  assert.ok(forestKind('VXTileA4', 90));
  assert.ok(!forestKind('Inside_A4', 90));
  assert.ok(!forestKind('VXTileA4', 89));
  assert.ok(rootCourse('do8', 1609, 1601));
  assert.ok(!rootCourse('do8', 1609, 0));
  assert.ok(!rootCourse('VXTileA5', 1609, 1601));
});

test('two banks retain their heights and blend without a central cliff regardless of scan order', () => {
  function profile(a, b) {
    const top = [0, a, 2, 2, 2, 2, 2, 2, b, 0], base = top.map(t => t - 2);
    levelWoods(10, 1, i => i > 0 && i < 9, i => !i || i === 9, base, top, top.map(() => 2));
    assert.equal(top[1], a);
    assert.equal(top[8], b);
    for (let i = 1; i <= 8; i++) {
      assert.equal(top[i] - base[i], 2);
      if (i > 1) assert.ok(Math.abs(top[i] - top[i - 1]) < 4);
    }
    return top;
  }
  assert.deepEqual(profile(1, 12), profile(12, 1).reverse());
});

test('woodland propagation cannot wrap rows, cross masonry or change disconnected cells', () => {
  const top = [0, 2, 11, 2, 2, 6, 2, 2, 2], base = top.map(t => t - 2);
  levelWoods(3, 3, i => [1, 2, 3, 6].includes(i), i => i === 5,
    base, top, top.map(() => 2));
  assert.deepEqual(top, [0, 11, 11, 2, 2, 6, 2, 2, 2]);
});

test('forest relief stays grounded, faces outward on every side and fits inside the wall width', () => {
  const palette = forestPalette(() => null, (...rgb) => rgb);
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const corners = [[0, 2, 0], [0, -1, 0], [z * 1.5, -1, -x * 1.5], [z * 1.5, 2, -x * 1.5]];
    const parts = [];
    forestEdge((...args) => parts.push(args), corners, [x, 0, z], palette, 311);
    assert.ok(parts.length > 20 && parts.length < 40);
    for (const [material, points, lights, normal] of parts) {
      assert.ok(Object.values(palette).includes(material));
      assert.ok([...points.flat(), ...lights, ...normal].every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6);
      for (const [u, y, v] of points) {
        assert.ok(y >= -1 && y < 2.3);
        assert.ok(u * z - v * x >= 0 && u * z - v * x <= 1.5);
        assert.ok(u * x + v * z < 0.33);
      }
    }
    assert.ok(parts[1][3][0] * x + parts[1][3][2] * z > 0.9);
    assert.equal(Math.min(...parts.flatMap(p => p[1].map(v => v[1]))), -1);
  }
});
