import assert from 'node:assert/strict';
import test from 'node:test';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { seaTemplePieces } from '../src/world/sea-temple.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { F } from '../src/world/tiles.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { plant } from '../src/world/trees.js';

function reef(base = 256) {
  const w = 15, h = 10, area = w * h;
  const data = new Uint16Array(area * 4), flags = new Uint16Array(8192), names = Array(9).fill('');
  names[5 + base / 256] = 'do3';
  flags[0] = F.STAR;
  flags[7952] = flags[7960] = F.ALL;
  data.fill(2816, 0, area);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const put = (x, y, k, t = 2816) => {
    data[x + y * w] = t;
    data[x + y * w + 2 * area] = base + k;
    flags[base + k] = k === 0 || k === 16 ? F.STAR : [66, 73, 74, 75].includes(k) ? 0 : F.ALL;
  };
  function shrine(variant) {
    const shallow = variant > 1;
    const rows = [
      variant === 3 ? [32, 33, 34, 35, 36] : [32, 33, 34, 69, 70],
      [40, 41, 42, 43, 44],
      variant === 2 ? [48, 49, 50, 51, 52] : [77, 78, 50, 51, 52],
      variant === 3 ? [56, 37, 38, 39, 60] : variant ? [56, 53, 54, 55, 60] : [56, 57, 58, 59, 60],
      variant === 3 ? [64, 45, 46, 47, 68] : variant ? [64, 61, 62, 63, 68] : [64, 65, 66, 67, 68],
      shallow ? [72, variant === 2 ? 73 : 71, 74, 75, 76] : [79, 71, 74, 75, 79],
    ];
    const lastWall = shallow ? 4 : 3;
    for (const [y, row] of rows.entries()) for (const [x, k] of row.entries())
      put(2 + x, y, k, y < lastWall ? 7952 : y === lastWall ? 7960 : 2816);
  }
  function draw() {
    const before = data.slice(), models = [], props = [];
    const { grid: view, pieces } = marketView(grid);
    addMarketProps(pieces, models, props, () => 0, T);
    assert.deepEqual(data, before);
    return { grid, view, props, models };
  }
  return { grid, put, shrine, draw };
}

function shape(look, height) {
  const model = propModel(look), { min, max } = model.wood.boundingBox;
  assert.equal(min.y, 0);
  assert.ok(Math.abs(max.y - height) < 0.02);
  assert.ok(min.x >= -look.wide && max.x <= look.wide && min.z >= -look.deep && max.z <= look.deep);
  const cuts = halve(model.wood, new Vector3(0, height / 2, 0), new Vector3(0, 1, 0));
  assert.equal(cuts.length, 2);
  for (const mesh of [model.wood, wreckOf(model, look), ...cuts]) {
    assert.ok(mesh.attributes.position.count && mesh.attributes.position.array.every(Number.isFinite));
    assert.ok(mesh.attributes.normal.array.every(Number.isFinite));
    mesh.dispose();
  }
}

test('all four sea shrines keep masonry, passage and original event overrides under the projecting gable', () => {
  for (let v = 0; v < 4; v++) {
    const { shrine, draw } = reef();
    shrine(v);
    const { grid, view, props, models } = draw();
    assert.equal(props.length, 1);
    const [p] = props;
    assert.equal(p.cells.length, 30);
    assert.equal(p.feet.length, [7, 8, 2, 3][v]);
    assert.equal(p.material, 'stone');
    assert.equal(p.eventTiles, undefined);
    for (const [x, y] of p.cells) {
      assert.equal(view.tile(x, y, 2), 0);
      assert.equal(view.tile(x, y, 0), grid.tile(x, y, 0));
      assert.equal(view.anyPassable(x, y), grid.anyPassable(x, y));
      if (view.anyPassable(x, y) || grid.tile(x, y, 0) !== 2816) assert.ok(!p.feet.some(([a, b]) => a === x && b === y));
    }
    assert.equal(view.passage(4, 5, 2, [7952]), false);
    assert.equal(view.anyPassable(4, 5), true);
    assert.ok(p.targets.some(([x, , low]) => x === 4 && low > 2.5));
    const { look } = models[0];
    shape(look, p.targets[0][3]);
    const { wood } = propModel(look), mesh = new Mesh(wood, new MeshBasicMaterial({ side: DoubleSide }));
    for (const y of [1.7, 3.2]) {
      const hit = new Raycaster(new Vector3(0, y, 2), new Vector3(0, 0, -1)).intersectObject(mesh)[0];
      if (y > 3) assert.ok(hit);
      else if (v === 3) assert.ok(hit.point.z < -0.18);
      else assert.equal(hit, undefined);
    }
    wood.dispose();
    mesh.material.dispose();
  }
});

test('a missing or reserved temple course cannot hide other drawings or the doorway', () => {
  const { shrine, grid, put, draw } = reef(768);
  shrine(0);
  const pieces = [], occupied = new Set([6 + 4 * grid.w]);
  seaTemplePieces(grid, pieces, occupied);
  assert.equal(pieces.length, 0);
  assert.equal(occupied.size, 1);
  put(6, 4, 67);
  assert.equal(draw().props.length, 0);
  shrine(0);
  grid.flags[768 + 66] = F.ALL;
  assert.equal(draw().props.length, 0);
  grid.flags[768 + 66] = 0;
  grid.tileset.tileset_names[8] = 'other';
  seaTemplePieces(grid, pieces, new Set());
  assert.equal(pieces.length, 0);
});

test('paired reefs, clipped fans and lone stems use grounded models with finite slices in each palette', () => {
  for (const [k, w, rows] of [[0, 1, 2], [1, 1, 1], [2, 2, 1], [4, 2, 2], [6, 2, 2],
    [9, 1, 1], [10, 1, 1], [11, 1, 1]]) for (const variant of [0, 16]) {
    const { put, draw } = reef(512);
    for (let y = 0; y < rows; y++) for (let x = 0; x < w; x++) put(x, y, k + variant + x + 8 * y);
    const { props, models, view } = draw();
    assert.equal(props.length, 1);
    assert.equal(props[0].cells.length, w * rows);
    assert.equal(props[0].feet.length, k === 0 ? 1 : w * rows);
    assert.equal(view.tile(0, 0, 2), 0);
    assert.equal(models[0].look.pose, k + variant);
    shape(models[0].look, props[0].targets[0][3]);
  }
  const { put, draw } = reef();
  put(1, 1, 4, 0); put(2, 1, 5, 0);
  put(1, 2, 12); put(2, 2, 13);
  put(3, 9, 6); put(4, 9, 7);
  put(6, 6, 27); put(7, 6, 24);
  put(0, 9, 18);
  const { props, models, view } = draw();
  assert.equal(view.tile(0, 9, 2), 256 + 18);
  assert.deepEqual(props.map(p => p.feet.length), [2, 1, 1, 2]);
  models.forEach(({ look }, i) => shape(look, props[i].targets[0][3]));
});

test('breaking and restoring a shrine leaves the walkable threshold, event and adjacent coral untouched', t => {
  const { shrine, put, draw } = reef();
  shrine(0);
  put(7, 5, 11);
  const { grid, props, models } = draw();
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const state = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = props.map(state), cleared = [];
  const chaos = { on: true, occupied: (x, y) => x === 4 && y === 5, clearTile: (x, y) => cleared.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = world.sound = () => {};
  world.sync();
  assert.equal(world.byCell.has('4,5'), false);
  assert.ok(world.strike(props[0], 100, new Vector3(), null, 2, null, true));
  assert.deepEqual(cleared, props[0].feet);
  assert.ok(before[0].length && state(props[0]).every(a => !a.some(Boolean)));
  assert.deepEqual(state(props[1]), before[1]);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(props.map(state), before);
});
