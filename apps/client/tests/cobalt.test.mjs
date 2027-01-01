import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { cobaltPieces } from '../src/world/cobalt.js';
import { addMarketProps, marketView } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function terrace(base = 768, sheet = '地中海Tile_E') {
  const width = 12, height = 8, size = width * height;
  const data = new Uint16Array(size * 4), flags = new Uint16Array(8192), names = Array(9).fill('');
  names[5 + base / 256] = sheet;
  flags[0] = F.STAR;
  flags[6282] = F.ALL;
  flags[5904] = F.LEFT;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const put = (x, y, k, flag = F.ALL, bed = 2816) => {
    data[x + y * width] = bed;
    data[2 * size + x + y * width] = base + k;
    flags[base + k] = flag;
  };
  const draw = () => {
    const before = data.slice(), { grid: view, pieces } = marketView(grid);
    const props = [], models = [];
    const top = (x, y) => x === 4 ? (y === 2 ? 18.75 : 15.5) : y === 2 ? 11.5 : 9.5;
    addMarketProps(pieces, models, props, () => 0, T, top);
    assert.deepEqual(before, data);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(cells.length, new Set(cells).size);
    return { view, models, props };
  };
  return { grid, put, draw };
}

test('painted shadows disappear with the railing but never acquire a target or a collision foot', () => {
  const { put, draw } = terrace(256);
  put(2, 1, 111, F.STAR);
  for (let y = 2; y <= 4; y++) {
    put(2, y, y === 4 ? 127 : 119);
    put(3, y, 102, 0);
  }
  const { view, props } = draw();
  assert.equal(props.length, 3);
  assert.equal(props.flatMap(p => p.cells).length, 7);
  for (const [i, p] of props.entries()) {
    assert.deepEqual(p.feet, [[2, i + 2]]);
    assert.equal(view.tile(3, i + 2, 2), 0);
    assert.ok(view.anyPassable(3, i + 2));
    assert.equal(p.targets.length, 3);
    for (const [x, y, , , r] of p.targets) {
      assert.ok(x + r / T < 2.5);
      assert.ok(Math.abs(y - i - 2) < 0.34);
    }
  }
  assert.ok(view.anyPassable(2, 1));
});

test('a railing follows the local wall under each post and can lose a single segment', t => {
  const { put, draw } = terrace();
  put(4, 1, 110, F.STAR, 6100);
  put(4, 2, 118, F.ALL, 6080);
  put(4, 3, 126, F.ALL, 6080);
  const { view, models, props } = draw();
  assert.deepEqual(props.map(p => p.base), [18.75, 15.5]);
  assert.ok(props.every(p => p.overheadOnly && p.clearBelow && p.material === 'wood'));
  assert.deepEqual(props.map(p => p.supports), [[[4, 2]], [[4, 3]]]);
  assert.equal(view.tile(4, 2, 0), 6080);
  assert.equal(view.anyPassable(4, 2), false);
  const grove = plant(models);
  t.after(() => grove.dispose());
  const [upper, lower] = props.map(p => grove.at.get(p.stands));
  const snapshot = item => item.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = snapshot(upper), neighbour = snapshot(lower);
  for (const part of upper.parts) hidePart(part);
  assert.ok(before.length && snapshot(upper).every(m => !m.some(Boolean)));
  assert.deepEqual(snapshot(lower), neighbour);
  for (const part of upper.parts) showPart(part);
  assert.deepEqual(snapshot(upper), before);
});

test('a shortened stack across terraces splits at the drop, keeping loose lids and painted returns walkable', () => {
  const { grid, put, draw } = terrace();
  put(1, 1, 224, F.STAR, 6282);
  put(1, 2, 232);
  put(1, 3, 240);
  put(3, 1, 192, F.STAR);
  put(3, 2, 200, F.ALL, 5904);
  put(3, 3, 208, 0, 5904);
  put(7, 1, 241, F.STAR);
  const { view, props } = draw();
  const [high, low, single, lid] = props;
  assert.deepEqual(props.map(p => p.cells.length), [2, 1, 3, 1]);
  assert.deepEqual([high.base, low.base], [11.5, 9.5]);
  assert.notEqual(high.damageKey, low.damageKey);
  assert.equal(view.anyPassable(1, 1), false);
  assert.deepEqual(single.feet, [[3, 2]]);
  assert.equal(view.passage(3, 2, F.LEFT), false);
  assert.equal(view.passage(3, 2, F.RIGHT), true);
  assert.equal(view.anyPassable(3, 3), grid.anyPassable(3, 3));
  assert.equal(view.tile(3, 3, 2), 0);
  assert.ok(view.anyPassable(7, 1));
  assert.ok(lid.overheadOnly && lid.clearBelow);
});

test('complete stacks remain with coastalPieces and a mismatch never consumes a partial drawing', () => {
  const { put, draw, grid } = terrace();
  put(1, 1, 224, F.STAR);
  put(1, 2, 232);
  put(1, 3, 240);
  put(1, 4, 248);
  put(3, 1, 241, F.STAR);
  put(3, 2, 249);
  assert.deepEqual(draw().models.map(m => m.look.style), ['barrelStack', 'barrelStack']);
  put(5, 1, 110, F.STAR);
  put(5, 2, 118);
  put(5, 3, 127);
  put(7, 1, 192, F.STAR);
  put(7, 2, 200);
  put(7, 3, 208, F.ALL);
  put(9, 1, 111, F.STAR);
  put(9, 2, 119);
  put(9, 3, 127);
  const occupied = new Set([9 + 3 * grid.w]), pieces = [];
  cobaltPieces(grid, pieces, occupied);
  const other = terrace(768, 'another sheet');
  other.put(4, 2, 241, F.STAR);
  cobaltPieces(other.grid, pieces, occupied);
  assert.deepEqual(pieces, []);
  assert.equal(occupied.size, 1);
});

test('painted wood stays in its footprint and yields finite wrecks and cut halves', () => {
  const { put, draw } = terrace();
  put(1, 1, 241, F.STAR);
  for (const [x, k] of [[2, 192], [4, 224], [6, 110], [8, 111]]) {
    put(x, 1, k, F.STAR);
    put(x, 2, k + 8);
    put(x, 3, k + 16, k === 192 ? 0 : F.ALL);
  }
  const { models, props } = draw();
  assert.equal(models.length, 8);
  for (const [i, { look }] of models.entries()) {
    const model = propModel(look), box = model.wood.boundingBox;
    assert.equal(box.min.y, 0);
    assert.ok(Math.abs(model.high - props[i].targets[0][3]) < 0.015);
    assert.ok(Math.max(...[box.min.x, box.min.z, box.max.x, box.max.z].map(Math.abs)) <= 0.75);
    const parts = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(parts?.length, 2);
    for (const g of [model.wood, wreckOf(model, look), ...parts]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
});
