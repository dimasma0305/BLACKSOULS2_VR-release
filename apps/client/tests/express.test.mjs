import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { G } from '../src/core/globals.js';
import { Breakables } from '../src/combat/breakables.js';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { palaceSheet, expressSheet, expressPieces, expressSurface } from '../src/world/express.js';
import { expressModels } from '../src/world/express-models.js';
import { expressFixture, expressMounts } from '../src/world/express-fixtures.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';

function hall(sheet, offset = 512) {
  const w = 31, h = 17, size = w * h, data = new Uint16Array(4 * size), flags = new Uint16Array(8192);
  const names = Array(9).fill('');
  names[5 + offset / 256] = sheet;
  flags[0] = F.STAR;
  flags[7040] = flags[6320] = F.ALL;
  data.fill(2816, 0, size);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  const at = (x, y) => x + w * y;
  function row(x, y, keys, flag = F.ALL, floor = 2816) {
    for (const [i, k] of keys.entries()) {
      data[at(x + i, y)] = floor;
      if (!k) continue;
      data[at(x + i, y) + 2 * size] = k + offset;
      flags[k + offset] = flag;
    }
  }
  function draw(pages) {
    const original = data.slice(), result = marketView(grid, pages);
    const models = [], props = [];
    addMarketProps(result.pieces, models, props, () => 0, T);
    assert.deepEqual(data, original);
    assert.ok(result.pieces.every(p => p.express));
    assert.equal(new Set(props.map(p => p.damageKey)).size, props.length);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    return { ...result, models, props };
  }
  return { grid, row, draw, at };
}

function arch(row) {
  row(3, 1, Array(7).fill(165), F.STAR);
  row(3, 2, [184, 185, 186, 186, 186, 187, 188], F.STAR);
  row(3, 3, [192, 193, 194, 194, 194, 195, 196], F.STAR);
  row(3, 4, [200, 0, 0, 0, 0, 0, 204], F.STAR);
  row(3, 5, [208, 0, 0, 0, 0, 0, 212]);
}

test('palace and rail drawings sit on their supports, slice and leave a finite wreck', () => {
  const palace = hall(palaceSheet, 256), station = hall(expressSheet, 768);
  const { row } = palace;
  row(9, 0, [42], 0);
  row(9, 1, [50], 0);
  row(1, 3, [73, 57, 58, 74], 0);
  row(1, 4, [67, 65, 66, 67]);
  row(3, 6, [64, 68], 0);
  row(8, 4, [21, 5, 128, 129]);
  row(8, 5, [29, 13, 136, 137]);
  row(8, 6, [37, 8, 144, 145]);
  row(12, 3, [38], 2);
  row(12, 4, [47], 4);
  row(12, 5, [36, 59], 0);
  for (const [x, y, surface] of [[12, 3, 'stair tread'], [12, 4, 'stair tread'], [12, 5, 'window light'], [13, 5, 'transparent floor mask']])
    assert.equal(expressSurface(palace.grid, x, y, palace.grid.tile(x, y, 2)), surface);
  const room = palace.draw();
  assert.equal(room.props.length, 11);
  assert.equal(room.props.find(p => p.x === 10.5).seatHeight, 1.05);
  const rails = room.props.filter(p => p.edgeRail);
  assert.equal(rails.length, 2);
  for (const p of rails) {
    assert.ok(p.clearBelow && p.overheadOnly);
    assert.ok(p.targets.every(([x]) => Math.abs(x - p.x) > 0.41));
    assert.ok(room.grid.anyPassable(p.x, p.y));
  }
  const draw = station.row;
  arch(draw);
  draw(14, 1, [28, 29, 30, 31], 0, 7040);
  draw(14, 2, [76, 77, 78, 79]);
  draw(14, 3, [84, 101, 102, 87]);
  for (const y of [4, 5]) draw(15, y, [8, 9]);
  draw(15, 6, [16, 17]);
  draw(15, 9, [2, 3]);
  for (const y of [10, 11]) draw(15, y, [10, 11]);
  draw(15, 12, [22, 23], 0);
  draw(20, 2, [216, 217, 218, 219, 220, 221], F.STAR);
  draw(20, 3, [224, 225, 226, 227, 228, 229], F.STAR);
  draw(20, 4, [234, 235, 236, 234, 235, 236], F.STAR);
  for (const x of [20, 23]) {
    draw(x, 5, [242, 243], 0);
    draw(x + 2, 5, [244]);
  }
  draw(20, 6, [248, 249, 250, 251, 252, 253], 0);
  draw(4, 10, [130]);
  draw(4, 11, [138]);
  draw(0, 12, [144, 145, 145, 145, 146]);
  draw(0, 13, [152, 153, 153, 153, 154], 0);
  draw(6, 12, [172, 172, 172, 173]);
  draw(6, 13, [189, 190, 191]);
  draw(9, 13, [181], 0);
  const pages = new Map([[station.at(6, 2), { id: 41, tile: 112 }]]);
  const depot = station.draw(pages);
  assert.equal(depot.props.length, 9);
  assert.deepEqual(pages.get(station.at(6, 2)), { id: 41, tile: 112 });
  const gate = depot.props.find(p => p.x === 6);
  assert.deepEqual(gate.feet, [[3, 5], [9, 5]]);
  assert.ok(gate.targets.filter(([x]) => x > 3 && x < 9).every(t => t[2] > 3));
  assert.equal(depot.props.filter(p => p.seatHeight === 0.61).length, 2);
  assert.equal(depot.props.filter(p => p.seatHeight === 1.18).length, 4);
  assert.deepEqual(depot.props.find(p => p.x === 22.5).feet, [[22, 5], [25, 5]]);
  for (const [x, y] of [[20, 5], [22, 6], [15, 12], [9, 13], [2, 13], [6, 5]]) {
    assert.ok(depot.grid.anyPassable(x, y));
    assert.ok(!depot.props.some(p => p.feet.some(([a, b]) => x === a && y === b)));
  }
  const styles = new Set();
  for (const { models, props } of [depot, room]) for (const [i, { look }] of models.entries()) {
    const { style } = look;
    styles.add(style);
    const m = propModel(look);
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, style);
    assert.ok(Math.abs(Math.max(...props[i].targets.map(t => t[3])) - m.high) < 0.02, style + ' ' + m.high);
    const halves = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(halves?.length, 2, style);
    for (const geom of [m.wood, wreckOf(m, look), ...halves]) {
      assert.ok(geom.attributes.position.count && geom.attributes.position.array.every(Number.isFinite), style);
      geom.dispose();
    }
  }
  assert.deepEqual(styles, new Set(Object.keys(expressModels)));
  const reserved = new Set([station.at(15, 1), station.at(6, 3)]), remaining = [];
  expressPieces(station.grid, remaining, reserved);
  assert.ok(!remaining.some(p => ['expressArch', 'expressWindow'].includes(p.style)));
  assert.ok(!reserved.has(station.at(9, 5)));
});

test('crests, drapes, clocks and cogs project only onto their own breakable column', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const sheet of [palaceSheet, expressSheet]) for (let k = 0; k < 256; k++) {
    const kind = expressFixture(sheet, k);
    if (!kind) continue;
    const tile = k + 512;
    assert.equal(wallFixture(sheet, tile), kind);
    let draws = 0, art = 0;
    fitWall(kind, tile, corners, (_, vertices, light, normal) => {
      draws++;
      assert.ok(light.concat(normal).every(Number.isFinite), kind);
      for (const [x, y, z] of vertices)
        assert.ok(x >= 0 && x <= 1 && y >= 0 && y <= 1 && z >= 0 && z < 0.24, kind + ' ' + [x, y, z]);
    }, (...rgb) => rgb, depths => {
      art++;
      assert.ok(depths.every(Number.isFinite));
    });
    assert.equal(art, 1);
    assert.ok(draws > 0);
  }
  const { grid, row, at } = hall(expressSheet, 256);
  row(2, 2, [206, 207], F.ALL, 7040);
  row(2, 3, [214, 215], F.ALL, 7040);
  row(2, 4, [0, 0], F.STAR, 7040);
  row(2, 5, [132, 133], F.ALL, 7040);
  const hidden = new Set(), mounts = new Map();
  expressMounts(grid, new Set([at(3, 3)]), hidden, mounts);
  assert.deepEqual(mounts.get(at(2, 5)).map(p => p.tiles), [[388], [462, 470]]);
  assert.equal(hidden.size, 3);
  assert.ok(!hidden.has(at(3, 2)));
  const palace = hall(palaceSheet);
  palace.row(8, 7, [1, 2], 0, 6320);
  palace.row(8, 8, [9, 10], F.ALL, 6320);
  palace.row(8, 9, [0, 0], F.STAR, 6320);
  const view = palace.draw();
  assert.deepEqual(view.starlight.get(at(8, 9))[0].tiles, [513, 521]);
  assert.ok(view.grid.anyPassable(8, 7));
  assert.equal(view.grid.tile(8, 7, 2), 0);
});

test('breaking and rewinding the express arch leaves its passage and neighbouring counter alone', t => {
  const { grid, row, draw } = hall(expressSheet);
  arch(row);
  row(11, 4, [130]);
  row(11, 5, [138]);
  const { models, props } = draw();
  const gate = props.find(p => p.x === 6), other = props.find(p => p !== gate);
  const grove = plant(models), oldMap = G.map, oldView = G.view;
  t.after(() => { G.map = oldMap; G.view = oldView; grove.dispose(); });
  G.map = { grid, nearX: x => x, nearY: y => y };
  G.view = { mesh: { props, isSolid: () => false } };
  for (const p of props) {
    p.model = grove.at.get(p.stands);
    p.parts.push(...p.model.parts);
  }
  const matrices = p => p.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(i * 16, i * 16 + 16));
  const before = matrices(gate), neighbour = matrices(other);
  const cleared = [];
  const chaos = { on: true, occupied: () => false, clearTile: (x, y) => cleared.push([x, y]) };
  const world = new Breakables({ breach: { chaos } }, {
    pixels: () => ({ w: 32, h: 32, px: new Uint8ClampedArray(4096).fill(255) }),
  });
  world.pieces = world.sound = () => {};
  world.sync();
  assert.ok(before.length && world.strike(gate, 100, new Vector3(), null, 2, null, true));
  assert.deepEqual(cleared, gate.feet);
  assert.ok(matrices(gate).every(m => !m.some(Boolean)));
  assert.deepEqual(matrices(other), neighbour);
  world.restore(0);
  assert.equal(world.waitingRestore.size, 0);
  assert.deepEqual(matrices(gate), before);
  assert.ok(grid.anyPassable(6, 5));
});
