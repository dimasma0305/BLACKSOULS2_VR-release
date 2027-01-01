import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F, TILE } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { terracePieces } from '../src/world/terrace-parapet.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function terrace(east, offset = 768) {
  const width = 9, height = 7, n = width * height;
  const data = new Uint16Array(4 * n), flags = new Uint16Array(8192), names = Array(9).fill('');
  names[5 + offset / 256] = '地中海Tile_E';
  flags[0] = F.STAR;
  data.fill(2816, 0, n);
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const put = (x, y, tile, bed, lower, upper) => {
    const i = x + width * y;
    data[i] = TILE.A5 + bed;
    data[i + 2 * n] = offset + tile;
    flags[offset + tile] = upper;
    flags[TILE.A5 + bed] = lower;
  };
  const turn = east ? 6 : 2;
  for (let j = 0; j < 5; j++) {
    const x = 2 + j;
    put(x, 4, east ? 16 + j : [148, 148, 149, 150, 151][j],
      (east ? 43 : 19) + j, x === (east ? 2 : 6) ? 0 : F.ALL, F.ALL);
    put(x, 3, (east ? 8 : 139) + j, (east ? [30, 31, 37, 38, 39] : [11, 12, 13, 3, 4])[j],
      x === turn ? F.ALL : 0, F.STAR);
  }
  put(turn, 2, east ? 4 : 131, east ? 31 : 3, 0, F.STAR);
  const draw = (step = 0.375) => {
    const original = data.slice(), m = marketView(grid), models = [], props = [];
    const floor = (x, y) => y === 4 ? (x % 2 ? 0.33 : 0.5) : 0.75 + step * (east ? x - 2 : 6 - x);
    addMarketProps(m.pieces, models, props, floor, T);
    assert.deepEqual(data, original);
    return { view: m.grid, props, models, floor };
  };
  return { grid, draw, turn, data, n };
}

test('both directions leave the stair lane untouched and give each section its own support', () => {
  for (const east of [false, true]) for (const offset of [0, 256, 768]) {
    const { grid, draw, turn } = terrace(east, offset);
    const { view, props, models } = draw();
    assert.equal(props.length, 5);
    assert.equal(new Set(props.map(p => p.damageKey)).size, 5);
    assert.equal(new Set(props.flatMap(p => p.cells.map(String))).size, 11);
    assert.equal(props.flatMap(p => p.feet).length, 6);
    for (let i = 0; i < 5; i++) {
      const x = 2 + i, p = props[i];
      assert.equal(p.material, 'stone');
      assert.equal(models[i].look.style, 'terraceParapet');
      assert.deepEqual(p.feet, x === turn ? [[x, 4], [x, 3]] : [[x, 4]]);
      assert.ok(p.targets.every(([a, b]) => !grid.anyPassable(Math.round(a), Math.round(b))));
      for (const [a, b] of p.cells) {
        assert.equal(view.tile(a, b, 2), 0);
        assert.equal(view.tile(a, b, 0), grid.tile(a, b, 0));
        for (const bit of [1, 2, 4, 8]) assert.equal(view.passage(a, b, bit), grid.passage(a, b, bit));
      }
      assert.ok(view.anyPassable(x, x === turn ? 2 : 3));
    }
  }
});

test('mismatched steps or a reserved corner reject the whole drawing before claiming any tile', () => {
  for (const mode of ['blocked', 'floor', 'partial', 'occupied']) {
    const { grid, data, n, turn } = terrace(true);
    const occupied = new Set(), pieces = [], i = turn + 2 * grid.w;
    if (mode === 'occupied') occupied.add(i);
    if (mode === 'blocked') grid.flags[data[i]] = F.ALL;
    if (mode === 'floor') data[i - 1 + 2 * grid.w] = TILE.A5 + 8;
    if (mode === 'partial') data[i + 2 * n] = 0;
    const before = new Set(occupied);
    terracePieces(grid, pieces, occupied);
    assert.deepEqual(occupied, before);
    assert.deepEqual(pieces, []);
  }
});

test('opposing flights share coping heights across stepped supports and give clean cuts', () => {
  for (const east of [true, false]) for (const rise of [0, 0.375, 0.708333]) {
    const { draw } = terrace(east);
    const { props, models, floor } = draw(rise);
    let last;
    for (const [i, { look, y }] of models.entries()) {
      const p = props[i], model = propModel(look);
      const surface = model.wood.attributes.position, top = [-Infinity, -Infinity];
      for (let j = 0; j < surface.count; j++) {
        const side = surface.getX(j) < 0 ? 0 : 1;
        top[side] = Math.max(top[side], y + surface.getY(j));
      }
      assert.equal(y, T * Math.min(...p.feet.map(a => floor(...a))));
      assert.ok(Math.abs(model.wood.boundingBox.min.y) < 0.001);
      assert.ok(Math.abs(model.wood.boundingBox.min.z + look.deep) < 0.001);
      if (i) assert.ok(Math.abs(last - top[0]) < 0.0011);
      last = top[1];
      assert.ok(Math.abs(Math.max(...p.targets.map(t => t[3])) - model.high) < 0.002);
      const cut = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
      assert.equal(cut?.length, 2);
      for (const g of [model.wood, wreckOf(model, look), ...cut]) {
        assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
        g.dispose();
      }
    }
  }
});

test('breaking and rewinding a turning section clears only its blocked feet', t => {
  const { grid, draw, turn } = terrace(true);
  const { models, props } = draw(), grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  const opened = [], snapshot = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const before = props.map(snapshot), corner = props.at(-1);
  const chaos = { on: true, occupied: (x, y) => x === turn && y === 2, clearTile: (x, y) => opened.push([x, y]) };
  const b = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  b.pieces = () => {};
  b.sound = () => {};
  b.sync();
  assert.ok(!b.byCell.has(turn + ',2'));
  assert.ok(b.strike(corner, 100, new Vector3(), null, 2, null, true));
  assert.deepEqual(opened, corner.feet);
  assert.deepEqual(props.slice(0, -1).map(snapshot), before.slice(0, -1));
  assert.ok(snapshot(corner).every(m => !m.some(Boolean)));
  b.restore(0);
  assert.equal(b.waitingRestore.size, 0);
  assert.deepEqual(props.map(snapshot), before);
});
