import test from 'node:test';
import assert from 'node:assert/strict';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { ladderFlight, ladderStyle } from '../src/world/stairs.js';
import { lensCap, nightmareEye } from '../src/world/wall-relief.js';
import { deckBoards, logFloor } from '../src/world/bridges.js';

test('roots stay on the two nightmare jambs without floating in a portal', () => {
  for (const k of [41, 49, 46, 54]) {
    assert.equal(wallFixture('do5', k), null);
    for (const d of [-1, 1]) assert.equal(wallFixture('do5', k + d), 'ossuary rim');
  }
});

test('the two log bridge directions have rounded courses with closed ends inside one tile', () => {
  for (const [frame, count] of [[16, 2], [17, -3]]) {
    assert.equal(deckBoards('Outside_B', frame + 512), count);
    let faces = 0;
    logFloor({ quad(points, uv, shade, normal) {
      checkFace(points, normal);
      assert.ok(uv.every(u => u >= 0.25 && u <= 0.5));
      for (const [x, y, z] of points) assert.ok(x >= 2 && x <= 3.5 && z >= 7 && z <= 8.5 && y >= 2.9 && y < 3.08);
      faces++;
    } }, [0.25, 0.25, 0.5, 0.5], [1, 1, 1, 1], 2, 7, 1.5, 3, count);
    assert.equal(faces, 12 * Math.abs(count));
  }
});

test('nightmare relief keeps the atlas bounds, joins both halves and closes each cut independently', () => {
  const cut = [];
  for (const k of [196, 204, 197, 205]) {
    assert.ok(nightmareEye('少女の悪夢', k + 512, 1545));
    assert.ok(!nightmareEye('少女の悪夢', k, 1585));
    assert.ok(!nightmareEye('Dungeon_B', k, 1545));
    const seam = [], top = [];
    lensCap({ quad(vertices, uv, light, normal) {
      checkFace(vertices, normal);
      assert.ok(light.every(Number.isFinite));
      assert.ok(uv.every((v, i) => i % 2 ? v >= 0.51 && v <= 0.54 : v >= 0.25 && v <= 0.28));
      if (normal[1]) top.push(...vertices.map(p => p[1]));
      else seam.push(...vertices.map(String));
    } }, [0.25, 0.51, 0.28, 0.54], 1, 6, k === 204 ? 1.5 : 0, 1.5, k, 0.8);
    assert.ok(Math.max(...top) > 6.18 && Math.min(...top) === 6);
    if (k % 2) assert.equal(seam.length, 0);
    else cut.push(seam.sort());
  }
  assert.equal(cut[0].length, 32);
  assert.deepEqual(cut[0], cut[1]);
  assert.equal(fitting('少女の悪夢', 186).art.length, 1);
});

const corners = [[2, 3, 7], [2, 1.5, 7], [3.5, 1.5, 7], [3.5, 3, 7]];
function checkFace([a, b, c, d], normal) {
  const [u, v, w] = b.map((t, i) => t - a[i]);
  const [p, q, r] = c.map((t, i) => t - a[i]);
  const cross = [v * r - w * q, w * p - u * r, u * q - v * p];
  assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6);
  assert.ok(cross.reduce((n, t, i) => n + t * normal[i], 0) > 1e-10);
  assert.ok(d.every(Number.isFinite));
}

function fitting(sheet, tile) {
  const faces = [], art = [];
  fitWall(wallFixture(sheet, tile), tile, corners, (mat, vs, light, normal) => {
    checkFace(vs, normal);
    assert.ok(mat.every(Number.isFinite) && light.every(Number.isFinite));
    for (const [x, y, z] of vs) {
      assert.ok(x >= 2 && x <= 3.5 && y >= 1.5 && y <= 3 && z > 6.9 && z < 7.55,
        [sheet, tile, x, y, z].join(' '));
    }
    faces.push(vs);
  }, (...rgb) => rgb, depths => art.push(depths));
  return { faces, art };
}

test('wall furnishings stay inside the damage column for each tileset slot', () => {
  for (const sheet of ['フリッセル', 'TileE_interior2', 'do2', '地中海Tile_C', 'TileE_exterior', 'B_おばけ改編③', '781c035dc5496cbcb657bcf6614820cd_7de2f85da276dda46891a8622757a406',
    'VXTileD', 'VXTileE', 'InsideChai2', 'ラドウィッジ下層 (3)', 'Dungeon_C', 'Inside_B', 'Inside_C', 'tilec_interior', 'クリミア (6)', 'evilcastle_B', 'ウィンターベル (9)',
    'クイーン・ランド4', 'クイーン・ランド６', 'do8', '食肉園 (7)', 'ウィンターベル (1)', 'evilcastle_E',
    'ビリングズゲート', 'InsideBhai2a2', 'Outside_C', 'FW_Horror_Tile-C', 'クインランド', 'VXTileB', 'VXTileC', 'mapc_01',
    'Outside_B', 'Dungeon_B', 'クリミア (5)', 'きのこTile03', 'do5', '少女の悪夢', 'ウィンターベル (7)', 'ウィンターベル (10)', 'TileD_exterior1', 'InsideDhai2', 'InsideEhai2']) {
    for (let k = 0; k < 256; k++) {
      assert.equal(wallFixture(sheet, k), wallFixture(sheet, k + 768));
      if (wallFixture(sheet, k) === 'winter breach') {
        assert.deepEqual(fitting(sheet, k + 768).art, [[0.009, 0.023, 0.011, 0.018, 0.009]]);
      } else if (wallFixture(sheet, k)) assert.ok(fitting(sheet, k + 768).faces.length > 1);
    }
  }
  assert.equal(wallFixture('mapc_01', 64), null);
  for (const k of [6, 10, 11, 16, 18, 19, 24, 75, 76, 110, 111, 118, 119, 128, 129, 131])
    assert.ok(fitting('B_おばけ改変①', k + 512).faces.length > 1);
  assert.equal(wallFixture('InsideBhai2a2', 110), null);
  assert.equal(wallFixture('ビリングズゲート', 166), null);
  assert.equal(fitting('VXTileC', 76).art.length, 1);
  for (const k of [64, 65, 72, 73]) assert.equal(fitting('ビリングズゲート', k).art.length, 0);
});

test('the hospital scroll guard has a wall anchor on each side of the cut', () => {
  for (const [frame, seam] of [[81, 1.5], [89, 3]]) {
    const points = fitting('クリミア (5)', 512 + frame).faces.flat();
    for (const side of [-1, 1]) {
      assert.ok(points.some(([x, y, z]) => y === seam && z === 7 && Math.abs(x - 2.75 - side * 0.036) < 1e-6));
    }
  }
});

test('Winterbell portal trim ends at each jamb and skips the transfer cell', () => {
  for (const k of [240, 241, 242, 248, 250]) {
    assert.equal(wallFixture('地中海Tile_C', k), 'plaster portal');
    assert.equal(fitting('地中海Tile_C', k).faces.length, k === 241 ? 35 : k >= 248 ? 10 : 25);
  }
  assert.equal(wallFixture('地中海Tile_C', 249), null);
});

test('hospital supply cartons stay on supported trays in the original wall damage range', () => {
  for (const k of [220, 221, 228, 229]) {
    assert.equal(wallFixture('クリミア (5)', k), 'carton rack');
    assert.ok(fitting('クリミア (5)', k).faces.length > 50);
    assert.notEqual(wallFixture('クリミア (4)', k), 'carton rack');
  }
});

test('curtains share the same pleats across courses and retain their torn edges', () => {
  for (const [sheet, k] of [['VXTileD', 4], ['Dungeon_C', 208], ['Inside_B', 148], ['クリミア (6)', 186]]) {
    const a = fitting(sheet, k), b = fitting(sheet, k + 8);
    assert.equal(a.art.length, 1);
    assert.deepEqual(a.art, b.art);
    assert.ok(Math.max(...a.art[0]) - Math.min(...a.art[0]) > 0.1);
    assert.ok(a.faces.length > b.faces.length);
  }
  assert.equal(wallFixture('Inside_B', 208), null);
  assert.equal(wallFixture('Dungeon_C', 144), null);
});

test('theatre curtains and pennants keep the original art on a folded surface', () => {
  const sheet = 'クイーン・ランド (5)';
  for (const k of [247, 255, 5, 6, 13, 14, 21, 22, 29, 30]) {
    const { art, faces } = fitting(sheet, 768 + k);
    assert.equal(art.length, 1);
    assert.ok(new Set(art[0]).size > 1);
    if (k === 247) assert.ok(faces.length);
  }
});

test('pipe cross sections line up across a valve and down to its return', () => {
  const verts = k => fitting('InsideBhai2a2', k).faces.flat();
  const port = (k, axis, edge) => [...new Set(verts(k)
    .filter(p => Math.abs(p[axis] - edge) < 0.002).map(p => [p[1 - axis], p[2]].join(',')))].sort();
  assert.equal(port(66, 0, 2).length, 8);
  assert.deepEqual(port(49, 0, 3.5), port(66, 0, 2));
  assert.deepEqual(port(66, 0, 3.5), port(77, 0, 2));
  assert.deepEqual(port(66, 1, 1.5), port(100, 1, 3));
  assert.equal(port(77, 0, 3.5).length, 0);
});

test('raised ladder rails share the continuous incline and omit unrelated ship tiles', () => {
  assert.equal(ladderStyle('mapc_01', 1004), null);
  assert.equal(ladderStyle('VXTileE', 770), 'rope');
  assert.equal(ladderStyle('VXTileE', 778), 'rope');
  assert.equal(ladderStyle('VXTileE', 779), null);
  assert.equal(ladderStyle('Outside_B', 1004), 'iron');
  assert.equal(ladderStyle('Outside_B', 1005), 'rope');
  assert.equal(ladderStyle('InsideBhai2a2', 14), 'wood');
  for (const end of [1, 3]) for (const rope of [true, false]) {
    const faces = [];
    ladderFlight({ quad(vs, uv, shade, normal) {
      checkFace(vs, normal);
      for (const [x, y, z] of vs) {
        const height = y - 2 - (end - 2) * (z - 7) / 1.5;
        assert.ok(x >= 2 && x <= 3.5 && z >= 7 && z <= 8.5 && height >= -0.007 && height <= 0.151);
      }
      faces.push(uv);
    } }, 'floor', 'rail', [1, 1, 1, 1], 2, 7, 1.5, 2, end, rope);
    assert.equal(faces[0], 'floor');
    assert.equal(faces.length, rope ? 41 : 21);
    assert.ok(faces.slice(1).every(f => f === 'rail'));
  }
});
