import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { lodgingSheets, lodgingSurface } from '../src/world/lodging.js';
import { lodgingModels } from '../src/world/lodging-models.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

const [inn, clinic] = lodgingSheets;
const wall = 7282, roof = 6204, plane = 2816;

function room(sheet) {
  const w = 34, h = 28, n = w * h;
  const data = new Uint16Array(4 * n), flags = new Uint16Array(8192);
  data.fill(plane, 0, n);
  flags[0] = F.STAR;
  flags[wall] = flags[roof] = F.ALL;
  const grid = new MapGrid({ width: w, height: h, data: { data } }, {
    tileset_names: ['', '', '', '', '', '', '', sheet], flags: { data: flags },
  });
  function put(x, y, k, flag = F.ALL, lower = plane) {
    flags[512 + k] = flag;
    data[x + y * w] = lower;
    data[2 * n + x + y * w] = 512 + k;
  }
  function stamp(x, y, k, width = 1, height = 2) {
    for (let a = 0; a < width; a++) for (let b = 0; b < height; b++) put(x + a, y + b, k + a + b * 8);
  }
  function draw() {
    const before = data.slice(), view = marketView(grid), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (a, b) => grid.tile(a, b, 0) === roof ? 3 : 0);
    assert.deepEqual(data, before);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    for (const p of props) {
      assert.equal(p.damageKey, p.stands);
      assert.equal(p.w, p.cols.length);
      assert.ok(p.cells.every(([a, b]) => view.grid.tile(a, b, 2) === 0));
    }
    return { ...view, props, models };
  }
  return { grid, put, stamp, draw };
}

test('bedspreads, seats and shadows leave authored lanes and incomplete drawings intact', () => {
  const { put, stamp, draw, grid } = room(inn);
  stamp(2, 4, 16, 1, 3);
  put(2, 4, 16, F.STAR, wall);
  put(2, 6, 32, 0);
  stamp(7, 4, 18, 3, 3);
  for (const [x, y, k] of [[7, 4, 18], [9, 4, 20], [7, 6, 34], [9, 6, 36]]) put(x, y, k, 0);
  put(14, 4, 16, F.STAR);
  const result = draw();
  assert.equal(result.props.length, 2);
  const [bed, group] = result.props;
  assert.deepEqual(bed.feet, [[2, 5]]);
  assert.equal(group.feet.length, 5);
  assert.equal(group.targets.length, 5);
  for (const [x, y] of [[7, 4], [7, 6], [9, 4], [9, 6], [2, 6], [2, 4]]) {
    for (const bit of [1, 2, 4, 8]) assert.equal(result.grid.passage(x, y, bit), grid.passage(x, y, bit));
  }
  assert.equal(result.grid.tile(14, 4, 2), 528);
  const clinicRoom = room(clinic);
  clinicRoom.put(3, 4, 244);
  clinicRoom.put(4, 4, 245, 0);
  const display = clinicRoom.draw();
  assert.equal(display.props[0].cells.length, 2);
  assert.deepEqual(display.props[0].feet, [[3, 4]]);
  assert.ok(display.grid.anyPassable(4, 4));
});

test('inn and clinic objects have finite grounded meshes, fitted targets and cuttable solids', () => {
  const a = room(inn), b = room(clinic), seen = new Set();
  for (const [x, k, w, h] of [[1, 16, 1, 3], [3, 22, 2, 3], [6, 18, 3, 3], [10, 4, 2, 2], [13, 21, 1, 3],
    [15, 1], [17, 7], [19, 68, 2], [22, 89], [24, 166], [26, 196, 1, 3], [28, 201], [30, 218, 2]])
    a.stamp(x, 2, k, w, h);
  a.stamp(1, 7, 110, 2, 3);
  for (const x of [1, 2]) for (const y of [7, 8]) a.put(x, y, 109 + x + (y - 7) * 8, F.ALL, wall);
  for (const [i, k] of [220, 221, 228, 231, 250, 251, 252, 253].entries()) a.put(5 + i, 7, k);
  a.stamp(15, 7, 234, 3);
  for (const [i, k] of [238, 239, 254, 255].entries()) a.put(20 + i % 2, 7 + (i >> 1), k);
  for (const [x, k, w, h] of [[1, 56], [3, 77, 2], [6, 88, 2, 3], [9, 90], [11, 130], [14, 142],
    [16, 143, 1, 3], [18, 187], [20, 211, 1, 3], [22, 220]]) b.stamp(x, 4, k, w, h);
  for (const [i, k] of [192, 204, 205, 244, 201].entries()) b.put(i + 1, 9, k);
  for (let y = 0; y < 7; y++) b.put(10, y + 10, 8 * y, F.ALL, y < 3 ? 0 : roof);
  for (const [i, k] of [2, 1, 4, 5, 168, 169].entries()) {
    b.put(12 + i, 11, k, F.ALL, 0);
    b.put(12 + i, 12, k + 8, F.ALL, roof);
  }
  for (const { models, props } of [a.draw(), b.draw()]) for (const [i, { look }] of models.entries()) {
    const prop = props[i], m = propModel(look);
    if (look.style.startsWith('lodging')) seen.add(look.style);
    if (look.style === 'lodgingPanel' || look.style === 'lodgingFridge') {
      assert.equal(prop.base, 3);
      assert.ok(prop.feet.every(([, y]) => y >= 12));
    }
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.003, look.style);
    assert.ok(Math.abs(Math.max(...prop.targets.map(t => t[3])) - m.high) < 0.02, look.style);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, look.style);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(lodgingModels)));
});

test('projected signs and raised lights stay with an exposed wall and use installed paintings', () => {
  const { grid, put, draw } = room(clinic);
  put(4, 4, 223, F.ALL, roof);
  put(4, 5, 231, F.ALL, wall);
  put(4, 6, 63, F.ALL, wall);
  put(4, 7, 71, F.ALL, wall);
  put(4, 8, 79, 0);
  assert.equal(lodgingSurface(grid, 4, 4, 735), 'menu board crest');
  const view = draw();
  assert.deepEqual(view.starlight.get(4 + 7 * grid.w).tiles, [735, 743]);
  assert.equal(view.grid.tile(4, 4, 2), 0);
  assert.ok(view.grid.anyPassable(4, 8));
  const room2 = room(inn);
  room2.put(1, 0, 150, F.ALL, wall);
  room2.put(1, 1, 158, F.ALL, wall);
  const mounted = room2.draw();
  assert.equal(mounted.starlight.size, 2);
  for (const item of mounted.starlight.values()) assert.equal(item.side, 'top');
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const sheet of lodgingSheets) for (let k = 0; k < 256; k++) {
    const t = 512 + k, kind = wallFixture(sheet, t);
    if (!kind?.startsWith('lodging ')) continue;
    let faces = 0, art = 0;
    fitWall(kind, t, corners, (_, points) => {
      faces++;
      for (const [x, y, z] of points)
        assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1 && z >= 0 && z <= 0.24, kind + k);
    }, (...rgb) => rgb, () => art++);
    assert.ok(faces >= 5);
    assert.equal(art, 1);
  }
});

test('a broken table rewinds with its chairs and leaves neighbouring props and floors alone', t => {
  const { grid, stamp, draw } = room(inn);
  stamp(5, 5, 18, 3, 3);
  stamp(8, 5, 68, 2);
  const { props, models } = draw(), grove = plant(models);
  const oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = props.map(snapshot);
  assert.ok(before.every(parts => parts.length && parts.some(m => m.some(Boolean))));
  const released = [];
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => released.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(props[0], 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(props[0]).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(props[1]), before[1]);
  assert.deepEqual(released, props[0].feet);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
  assert.equal(grid.tile(5, 5, 0), plane);
});
