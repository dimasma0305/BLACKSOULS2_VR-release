import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { wildwoodSheets, wildwoodSurface } from '../src/world/wildwood.js';
import { wildwoodModels } from '../src/world/wildwood-models.js';
import { wallFixture } from '../src/world/wall-fixtures.js';
import { drawStarlight } from '../src/world/starlight.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { pondSurface } from '../src/world/breakables.js';

const [forest, winter, harvest, house, grass] = wildwoodSheets;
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

function carcass(map) {
  for (let y = 0; y < 7; y++) for (let x = 0; x < 8; x++) {
    const k = 72 + 8 * y + x;
    if (k === 79) continue;
    const flag = k === 78 || k === 87 || k === 117 || k >= 123 ? 0 :
      k < 78 || k === 86 || k === 95 ? F.STAR : F.ALL;
    map.put(5 + x, 4 + y, k, flag);
  }
}

test('the forest skeleton leaves the missing corner and path open, keeps one owner and rewinds whole', t => {
  const map = plot(house);
  carcass(map);
  map.paint(15, 4, [[134, 135, 132], [142, 143, 141], [147, 166, 151], [155, 156, 159], [163, 164, 167]]);
  map.put(12, 4, 3, 0);
  const { props, models, grid } = map.draw();
  assert.equal(props.length, 2);
  assert.equal(grid.tile(12, 4, 2), 515);
  const body = props.find(p => p.cells.length === 55);
  assert.equal(body.feet.length, 39);
  assert.ok(body.feet.every(([x, y]) => !map.grid.anyPassable(x, y)));
  const cage = props.find(p => p !== body);
  assert.equal(cage.cells.length, 15);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid: map.grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = snapshot(body), other = snapshot(cage);
  assert.ok(before.some(m => m.some(Boolean)));
  const freed = [];
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => freed.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = () => {};
  world.sound = () => {};
  world.sync();
  assert.ok(world.strike(body, 100, new Vector3(), null, 2, null, true));
  assert.ok(snapshot(body).every(m => !m.some(Boolean)));
  assert.deepEqual(freed, body.feet);
  assert.deepEqual(snapshot(cage), other);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(snapshot(body), before);
});

test('blank upper frames keep underlying walls while bare blocked floor gets a visible rock', () => {
  const { put, draw, grid } = plot(grass);
  put(2, 3, 220, F.ALL, wall);
  put(3, 3, 220);
  put(4, 3, 204, F.STAR);
  put(8, 3, 180, 0, wall);
  const view = draw();
  assert.equal(view.props.length, 2);
  assert.equal(view.grid.tile(2, 3, 0), wall);
  assert.equal(view.grid.tile(2, 3, 2), 0);
  assert.equal(view.grid.tile(4, 3, 2), 0);
  assert.equal(grid.tile(3, 3, 2), 732);
  assert.ok(view.props.find(p => p.x === 3).targets.length);
  assert.ok(view.props.find(p => p.x === 8).clearBelow);
  for (const x of [2, 4, 8]) assert.equal(grid.anyPassable(x, 3), view.grid.anyPassable(x, 3));
  assert.equal(wildwoodSurface(grid, 4, 3, 716), 'empty cliff marker');
  assert.equal(wildwoodSurface(grid, 4, 3, 460), null);
});

test('mounted silk, lantern and hanging vines stay on the original wall, separate from the floor', () => {
  for (const [name, k] of [[winter, 3], [house, 39], [harvest, 48]]) {
    const { grid, put, draw } = plot(name);
    put(4, 3, k, F.ALL, wall);
    if (name === harvest) put(4, 4, 56, F.ALL, wall);
    const r = draw();
    assert.equal(r.starlight.size, 1);
    const bank = [...r.starlight.values()][0];
    assert.ok(wallFixture(name, bank.tiles[0]).startsWith('wildwood '));
    let faces = 0, originals = 0;
    drawStarlight(bank, 4, 3, T, 0, 3, (_, points) => {
      assert.ok(points.flat().every(Number.isFinite));
      faces++;
    }, (...rgb) => rgb, tile => { originals++; return tile; });
    assert.ok(faces > 12);
    assert.equal(originals, bank.tiles.length);
    assert.equal(r.grid.tile(4, 3, 2), 0);
    assert.equal(grid.tile(4, 3, 0), wall);
  }
});

test('special crowns leave no extra trunk and partial drawings fall back unchanged', () => {
  const { paint, draw, put } = plot(harvest);
  const pattern = [[8, 9, 55, 11, 12], [16, 54, 18, 19, 20], [24, 25, 26, 27, 28],
    [32, 49, 50, 51, 36], [40, 57, 58, 59, 44]];
  paint(7, 2, pattern);
  paint(16, 2, pattern);
  put(17, 3, 21, 0);
  const { props, grid } = draw();
  assert.equal(props.length, 1);
  assert.equal(props[0].cells.length, 25);
  assert.deepEqual(props[0].feet, [[9, 6]]);
  assert.equal(grid.tile(17, 3, 2), 533);
  assert.equal(grid.tile(18, 6, 2), 570);
});

test('only a paired bank supports a pond; gallery beams clear the centre lane', () => {
  const bank = plot(forest);
  bank.paint(6, 3, [[97], [113], [81], [81]]);
  bank.paint(9, 3, [[97], [113]]);
  assert.ok(pondSurface(bank.grid, 6, 5, 593));
  const b = bank.draw();
  assert.equal(b.props.length, 1);
  assert.equal(b.grid.tile(6, 5, 2), 593);
  assert.equal(b.grid.tile(9, 4, 2), 625);
  const gallery = plot(house);
  gallery.put(5, 4, 7, 0);
  for (let y = 5; y <= 7; y++) for (let x = 5; x <= 7; x++) gallery.put(x, y, 30 + x, 0);
  const p = gallery.draw().props[0];
  assert.ok(p.clearBelow);
  assert.ok(p.targets.filter(([x]) => x >= 5 && x <= 7).every(([, , low]) => low > 2.3));
});

test('forest models are grounded, match damage heights and split into finite halves', () => {
  const placements = {
    Cleft: [33, 3.6], Bank: [97, 1.24, 1, 2], Rock: [156, 1.24], Bone: [72, 3.52, 8, 7],
    Tower: [52, 2.6], Cage: [134, 4.58, 3, 2], Spade: [195, 1.71], Window: [5, 2.31],
    Sedge: [91, 0.57], Crop: [134, 0.97], Straw: [180, 0.38], Hedge: [79, 0.66, 1, 3],
    Bundle: [186, 0.56], Stand: [59, 4.64, 1, 3], Cypress: [134, 2.63], Gallows: [133, 6.17, 5],
    Gibbet: [142, 6.17, 5], Hollow: [143, 6.17, 5], Face: [2, 6.63, 5], Door: [49, 6.63, 5],
    Branch: [237, 0.21, 1, 3], Rook: [215, 1.43], Web: [2, 0.85], Fence: [63, 1.96],
    Shed: [200, 2.55, 3], Logs: [216, 0.8], Box: [252, 0.32], Gallery: [49, 2.86, 1, 2],
    Porch: [35, 3.85, 3, 3],
  };
  assert.equal(Object.keys(placements).length, Object.keys(wildwoodModels).length);
  for (const [key, [pose, high, w = 1, depth = 1]] of Object.entries(placements)) {
    const style = 'wildwood' + key, models = [], props = [];
    const piece = { wildwood: true, interior: true, model: 'scenery', style, pose, high, w, depth, x: 1, y: 1,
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
