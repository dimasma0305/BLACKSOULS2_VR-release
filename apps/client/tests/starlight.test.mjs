import test from 'node:test';
import assert from 'node:assert/strict';
import { SRGBColorSpace, Vector3 } from 'three';
import { F, TS } from '../src/world/tiles.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { starlightSheet, starlightPieces, starlightMounts, drawStarlight } from '../src/world/starlight.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { portraitMaps } from '../src/world/interior-models.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { plant } from '../src/world/trees.js';
import { halve } from '../src/world/halve.js';
import { hidePart, showPart } from '../src/world/breakables.js';

function room(base = 768) {
  const width = 20, height = 12, n = width * height;
  const names = Array(9).fill(''), flags = new Uint16Array(8192), data = new Uint16Array(4 * n);
  names[5 + base / 256] = starlightSheet;
  flags[0] = F.STAR;
  flags[7856] = F.ALL;
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function draw(x, y, first, rows) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      const cell = x + i + (y + j) * width, id = base + first + j * 8 + i;
      data[cell] = ch === '.' ? 0 : 7856;
      if (ch === '-') return;
      data[cell + n * 2] = id;
      flags[id] = ch === '*' ? F.STAR : ch === '+' ? 0 : F.ALL;
    }));
  }
  return { grid, draw, data, flags, n };
}

test('only full unsupported drawings become independent glass, preserving walls and passages', () => {
  const { grid, draw, data, flags, n } = room(512);
  draw(2, 2, 67, ['..', '##', '##', '.#']);
  draw(7, 2, 67, ['##', '##', '##', '##']);
  const fits = (reserved = []) => {
    const pieces = [], occupied = new Set(reserved);
    starlightPieces(grid, pieces, occupied);
    if (!pieces.length) assert.deepEqual([...occupied], reserved);
    return pieces;
  };
  const index = 3 + 5 * grid.w;
  assert.equal(fits([index]).length, 0);
  assert.equal(fits().length, 1);
  const original = data.slice(), { grid: view, pieces } = marketView(grid);
  const models = [], props = [];
  addMarketProps(pieces, models, props, () => 1, T);
  assert.equal(props.length, 1);
  const [p] = props;
  assert.equal(p.material, 'glass');
  assert.equal(p.supports.length, 5);
  assert.ok(p.hung && p.clearBelow);
  assert.deepEqual(p.feet, [[2, 5]]);
  assert.deepEqual(p.targets.map(([x, y]) => [x, y]), [[2, p.y], [3, p.y]]);
  for (const [x, y] of p.cells) {
    assert.equal(view.tile(x, y, 2), 0);
    assert.equal(view.tile(x, y, 0), grid.tile(x, y, 0));
    assert.equal(view.anyPassable(x, y), grid.anyPassable(x, y));
  }
  assert.deepEqual(data, original);
  assert.equal(view.tile(7, 2, 2), 512 + 67);
  data[n + index] = 2816;
  assert.equal(fits().length, 0);
  data[n + index] = 0;
  data[2 * n + index] += 256;
  assert.equal(fits().length, 0);
  data[2 * n + index] -= 256;
  flags[512 + 92] = F.STAR;
  assert.equal(fits().length, 0);
  flags[512 + 92] = F.ALL;
  grid.tileset.tileset_names[7] = 'TileE_exterior';
  assert.equal(fits().length, 0);
});

test('the five sash variants share one atlas, cut into finite halves and rewind independently', () => {
  const { grid, draw } = room();
  draw(0, 0, 0, ['.', '.']);
  draw(2, 0, 1, ['.', '.']);
  draw(4, 0, 22, ['..', '..']);
  draw(7, 0, 67, ['..', '##', '##', '.#']);
  draw(10, 0, 69, ['..', '..', '..']);
  draw(13, 0, 69, ['..', '..', '..']);
  const { pieces } = marketView(grid), props = [], models = [];
  addMarketProps(pieces, models, props, () => 0, T);
  assert.deepEqual(models.map(m => m.look.pose), [0, 1, 22, 67, 69, 69]);
  assert.equal(new Set(props.map(p => p.damageKey)).size, 6);
  const calls = new Map(), ctx = { fillRect() {} }, canvas = { getContext: () => ctx };
  const previous = globalThis.document;
  let maps;
  try {
    globalThis.document = { createElement: () => canvas };
    maps = portraitMaps(pieces, { draw(context, id, x, y) {
      assert.equal(context, ctx);
      assert.ok(!calls.has(id));
      calls.set(id, [x, y]);
    } });
  } finally {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  }
  assert.equal(calls.size, 22);
  const atlas = maps.get('starlightArt');
  assert.equal(atlas.colorSpace, SRGBColorSpace);
  for (const [i, { look }] of models.entries()) {
    const model = propModel(look), { min, max } = model.wood.boundingBox;
    assert.equal(model.skin, 'starlightArt');
    assert.ok(Math.abs(min.y) < 1e-5 && Math.abs(max.y - props[i].targets[0][3]) < 1e-5);
    const [left, top] = calls.get(768 + look.pose), { cols } = pieces[i];
    for (const [a, col] of cols.entries()) for (const [j, tile] of col.entries())
      assert.deepEqual(calls.get(tile), [left + a * TS, top + (col.length - j - 1) * TS]);
    const uv = model.wood.attributes.uv;
    let art = 0;
    for (let j = 0; j < uv.count; j++) {
      if (uv.getX(j) < 0.01) continue;
      const u = uv.getX(j) * canvas.width - left, v = (1 - uv.getY(j)) * canvas.height - top;
      assert.ok(u > 0 && v > 0 && u < cols.length * TS && v < cols[0].length * TS);
      art++;
    }
    assert.equal(art, 8);
    const halves = halve(model.wood, new Vector3(0, model.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(halves.length, 2);
    for (const g of [model.wood, wreckOf(model, look), ...halves]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
      g.dispose();
    }
  }
  let disposed = 0;
  atlas.addEventListener('dispose', () => disposed++);
  const grove = plant(models, { pictures: maps });
  try {
    const [a, b] = props.slice(-2).map(p => grove.at.get(p.stands));
    const snapshot = obj => obj.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(16 * i, 16 * i + 16));
    const before = [a, b].map(snapshot);
    for (const part of a.parts) hidePart(part);
    assert.ok(snapshot(a).every(m => m.every(v => v === 0)));
    assert.deepEqual(snapshot(b), before[1]);
    for (const part of a.parts) showPart(part);
    assert.deepEqual(snapshot(a), before[0]);
  } finally {
    grove.dispose();
  }
  assert.equal(disposed, 1);
});

test('the library and clock tower fold tall banks into the available height without changing flags', () => {
  const { grid, draw, data, n } = room(512);
  draw(2, 1, 65, ['#+', '**', '##', '##', '--']);
  draw(5, 1, 69, ['##', '##', '##', '--']);
  draw(5, 5, 67, ['##', '##', '##', '##']);
  const before = data.slice(), market = marketView(grid);
  assert.deepEqual(before, data);
  assert.equal(market.pieces.length, 0);
  assert.equal(market.projection.size, 14);
  for (const id of market.projection) {
    const x = id % grid.w, y = Math.floor(id / grid.w);
    assert.equal(market.grid.tile(x, y, 2), 0);
    assert.equal(market.grid.anyPassable(x, y), grid.anyPassable(x, y));
  }
  assert.equal(market.grid.tile(5, 5, 2), 512 + 67);
  const parts = [...market.starlight.values()];
  assert.deepEqual(parts.map(p => [p.bottom, p.high]), [[0.25, 3.75], [0.25, 3.75], [4, 2], [4, 2]]);
  const mask = new Set();
  data[2 * n + 6 + 6 * grid.w] = 0;
  starlightMounts(grid, new Set([3 + 3 * grid.w]), mask);
  assert.equal(mask.size, 0);
});

test('ribs and casements retain their original panes on side faces, tops and shortened fronts', () => {
  const { grid, draw } = room();
  draw(1, 2, 98, ['+', '+', '+', '+']);
  draw(2, 3, 0, ['-']);
  draw(5, 2, 2, ['#', '#']);
  draw(6, 3, 0, ['-']);
  draw(7, 3, 111, ['+']);
  draw(11, 2, 33, ['##', '##', '--']);
  const { starlight, grid: view } = marketView(grid);
  assert.equal(view.anyPassable(1, 3), true);
  const banks = [...starlight.values()];
  assert.deepEqual(banks.map(p => p.side), ['W', 'E', 'top', 'top', 'top', 'top']);
  banks.push({ tiles: [837, 845, 853], sheet: starlightSheet, bottom: 4, high: 2 });
  for (const bank of banks) {
    const painted = [];
    drawStarlight(bank, 1, 2, T, 0, 6, (material, points, light, normal) => {
      assert.ok(light.every(Number.isFinite) && normal.every(Number.isFinite));
      assert.ok(points.flat().every(Number.isFinite));
      const [a, b, c] = points.map(p => new Vector3(...p));
      assert.ok(b.sub(a).cross(c.sub(a)).dot(new Vector3(...normal)) > 0);
      if (typeof material === 'number') painted.push(material);
    }, (...rgb) => rgb, tile => tile);
    assert.deepEqual(painted, bank.tiles);
  }
});

test('the remaining wall frames emit geometry and one original tile per course in either sheet slot', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const k of [2, 3, 6, 16, 17, 19, 21, 33, 34, 35, 36, 37, 38, 39, 49, 50, 51, 53,
    64, 65, 66, 67, 68, 69, 70, 81, 82, 83, 84, 98, 114]) for (const tile of [k + 512, k + 768, k + 776]) {
    const kind = wallFixture(starlightSheet, tile);
    assert.ok(kind, String(tile));
    let art = 0, faces = 0;
    fitWall(kind, tile, corners, (mat, points, light, normal) => {
      assert.ok(points.flat().every(Number.isFinite) && normal.every(Number.isFinite));
      faces++;
    }, (...rgb) => rgb, () => art++);
    assert.equal(art, 1);
    assert.ok(faces > 0);
  }
  assert.equal(wallFixture('TileE_exterior', 53), 'broken casing');
});
