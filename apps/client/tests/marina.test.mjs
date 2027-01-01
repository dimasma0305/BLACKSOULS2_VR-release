import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { marinaSheets, marinaSurface, marinaCrest } from '../src/world/marina.js';
import { marinaModels } from '../src/world/marina-models.js';
import { wallFixture } from '../src/world/wall-fixtures.js';
import { drawStarlight } from '../src/world/starlight.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

const [harbour, chapel, sea, statues, dungeon, altar, pirate, gallery] = marinaSheets;
const wall = 7282, ground = 2816;
function plot(sheet) {
  const w = 33, h = 24, n = w * h, data = new Uint16Array(n * 4);
  const flags = new Uint16Array(8192);
  flags[0] = F.STAR;
  flags[wall] = F.ALL;
  data.fill(ground, 0, n);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, {
    tileset_names: ['', '', '', '', '', '', '', sheet], flags: { data: flags },
  });
  function put(x, y, k, bits = F.ALL, floor = ground) {
    flags[512 + k] = bits;
    data[y * w + x] = floor;
    data[n * 2 + y * w + x] = 512 + k;
  }
  function paint(x, y, pattern) {
    pattern.forEach((row, j) => row.forEach((k, i) => {
      if (k != null) put(x + i, y + j, k);
    }));
  }
  function draw() {
    const saved = data.slice(), view = marketView(grid), props = [], models = [];
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => grid.tile(x, y, 0) === wall ? 2 : 0);
    assert.deepEqual(saved, data);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(cells.length, new Set(cells).size);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    for (const p of props) {
      assert.equal(p.damageKey, p.stands);
      for (const [a, b] of p.cells) {
        assert.equal(view.grid.tile(a, b, 2), 0);
        if (grid.anyPassable(a, b)) assert.ok(view.grid.anyPassable(a, b));
      }
    }
    return { ...view, props, models };
  }
  return { grid, put, paint, draw };
}

test('a standing griffin can be cut and rewound independently of the neighbouring serpent', t => {
  const map = plot(statues);
  for (let x = 0; x < 3; x++) for (let y = 0; y < 4; y++) {
    for (const left of [5, 8]) map.put(left + x, 4 + y, 129 + left - 5 + x + 8 * y,
      y < 2 ? F.STAR : F.ALL, y < 2 ? wall : ground);
  }
  map.put(21, 4, 129, F.STAR);
  const { props, models, grid } = map.draw();
  const [griffin, next] = props;
  assert.equal(props.length, 2);
  assert.equal(griffin.cells.length, 12);
  assert.equal(griffin.feet.length, 6);
  assert.equal(griffin.material, 'stone');
  assert.equal(grid.tile(21, 4, 2), 641);
  assert.equal(grid.tile(5, 4, 0), wall);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid: map.grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = snapshot(griffin), other = snapshot(next), free = [];
  assert.ok(before.some(m => m.some(Boolean)));
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => free.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(griffin, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(griffin).every(m => !m.some(Boolean)));
  assert.deepEqual(free, griffin.feet);
  assert.deepEqual(snapshot(next), other);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(snapshot(griffin), before);
});

test('the cutaway belfry has an open centre and the plaster strip above a void stays with its wall', () => {
  const map = plot(harbour);
  for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++)
    map.put(5 + x, 7 + y, 155 + x + 8 * y, F.STAR, y < 2 ? wall : ground);
  map.put(12, 5, 48, 8, wall);
  map.put(3, 7, 24, F.STAR, 0);
  map.put(3, 8, 32, F.STAR, 0);
  map.grid.map.data.data[map.grid.w * 9 + 3] = wall;
  map.put(14, 7, 24, F.STAR);
  map.put(14, 8, 32, F.STAR);
  map.put(14, 9, 40);
  map.put(21, 7, 24, F.STAR);
  const { props, grid } = map.draw();
  assert.equal(props.length, 2);
  const belfry = props.find(p => p.w === 5);
  assert.ok(belfry.clearBelow);
  assert.equal(belfry.cells.length, 25);
  assert.equal(belfry.feet.length, 4);
  assert.equal(belfry.targets.find(([a]) => a === 7)[2], 2.55);
  assert.equal(grid.tile(3, 7, 2), 536);
  assert.equal(marinaCrest(grid, 3, 7, 536), 'terrace wall crest');
  assert.equal(marinaSurface(grid, 3, 7, 536), null);
  assert.equal(grid.tile(14, 7, 2), 536);
  assert.equal(grid.tile(14, 8, 2), 544);
  assert.equal(grid.tile(21, 7, 2), 0);
  assert.ok(grid.anyPassable(7, 11));
  assert.equal(marinaSurface(grid, 12, 5, 560), 'diagonal stair tread');
  assert.ok(!grid.passage(12, 5, 8));
});

test('the deep sea hull leaves its missing board, shoreline and empty margins open', () => {
  const { put, draw, grid } = plot(sea);
  for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) {
    if (j === 3 && i < 2 || j === 4 && i === 0) continue;
    const k = 64 + j * 8 + i;
    put(grid.w - 8 + i, j, k, k === 101 || k >= 104 ? 0 : F.ALL);
  }
  const r = draw();
  assert.equal(r.props.length, 1);
  const hull = r.props[0];
  assert.equal(hull.cells.length, 44);
  assert.ok(!hull.feet.some(([a, b]) => a === grid.w - 3 && b === 4));
  assert.ok(r.grid.anyPassable(grid.w - 3, 4));
  assert.equal(marinaSurface(grid, grid.w - 8, 6, 624), 'empty drawing margin');
  put(grid.w - 4, 3, 42);
  assert.equal(draw().props.length, 0);
});

test('bloodied dress form, clean dress form, barrel and altar clear only their standing footprints', () => {
  const forms = plot(gallery);
  for (const [x, start] of [[3, 52], [7, 76]]) {
    forms.put(x, 2, start, F.STAR, wall);
    forms.put(x, 3, start + 8, F.STAR, wall);
    forms.put(x, 4, start + 16);
  }
  const r = forms.draw();
  assert.deepEqual(r.props.map(p => p.feet), [[[3, 4]], [[7, 4]]]);
  assert.notEqual(r.models[0].id, r.models[1].id);
  const service = plot(altar);
  service.paint(4, 6, [[40, 41, 42]]);
  for (let i = 0; i < 3; i++) service.put(4 + i, 7, 48 + i, 0);
  const stand = service.draw();
  assert.equal(stand.props[0].cells.length, 6);
  assert.deepEqual(stand.props[0].feet, [[4, 6], [5, 6], [6, 6]]);
  const keg = plot(pirate);
  keg.put(12, 5, 24);
  keg.put(13, 5, 158, F.STAR);
  assert.deepEqual(keg.draw().props[0].feet, [[12, 5]]);
  assert.equal(marinaSurface(keg.grid, 13, 5, 670), 'empty drawing margin');
});

test('windows and ironwork sit on the exposed wall without taking the floor reflection', () => {
  for (const [sheet, frames] of [[chapel, [142, 150, 158]], [dungeon, [227, 235]], [harbour, [5, 13]]]) {
    const { put, draw } = plot(sheet);
    for (const [i, k] of frames.entries()) put(10, 4 + i, k, F.ALL, wall);
    if (sheet === chapel) put(10, 7, 166, 0);
    const r = draw();
    if (sheet === chapel) {
      assert.equal(r.grid.tile(10, 7, 2), 678);
      assert.equal(marinaSurface(r.grid, 10, 7, 678), 'stained glass reflection');
    }
    assert.equal(r.starlight.size, 1);
    const banks = [...r.starlight.values()][0];
    for (const b of banks) assert.ok(wallFixture(sheet, b.tiles[0]).startsWith('marina '));
    let art = 0, faces = 0;
    drawStarlight(banks, 10, 6, T, 0, 4, (_, points) => {
      assert.ok(points.flat().every(Number.isFinite));
      faces++;
    }, (...rgb) => rgb, t => { art++; return t; });
    assert.equal(art, frames.length);
    assert.ok(faces > 10);
  }
});

test('port furniture and woodwork have finite grounded originals, cuts and wreckage', () => {
  const placements = {
    Seat: [147, 0.711], Pew: [240, 1.36], Altar: [40, 1.46, 3], Form: [76, 2.416], Pilaster: [40, 0.47],
    Coping: [32, 0.264], Bow: [65, 3.58, 7, 7], Clock: [226, 2.39],
  };
  assert.equal(Object.keys(placements).length, Object.keys(marinaModels).length);
  for (const [key, [pose, high, w = 1, depth = 1]] of Object.entries(placements)) {
    const style = 'marina' + key, models = [], props = [];
    const piece = { marina: true, interior: true, model: 'scenery', style, pose, high, w, depth, x: 1, y: 1,
      anchor: [1, 1], feet: [[1, 1]], cells: [[1, 1]], cols: [[pose]], radius: 0.5 };
    addMarketProps([piece], models, props, () => 0, T, () => 0);
    const { look } = models[0], m = propModel(look);
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.006, style);
    assert.ok(Math.abs(m.high - high) < 0.024, style);
    const halves = halve(m.wood, new Vector3(0, m.high * 0.5, 0), new Vector3(0, 1, 0));
    assert.equal(halves?.length, 2, style);
    for (const g of [m.wood, wreckOf(m, look), ...halves]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
});
