import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { chapelFinial, cityFronts, cityMask } from '../src/world/city-fronts.js';
import { cityLandmarks, cityMaterials, cityRelief, cityRoofs, shopRoof } from '../src/world/townhouses.js';
import { addMarketProps, marketView } from '../src/world/market.js';
import { drawRoof } from '../src/world/roof-lines.js';
import { propModel, wreckOf } from '../src/world/props.js';

function town(width = 12, height = 12) {
  const n = width * height, data = new Int16Array(n * 4), flags = new Int16Array(8192);
  const names = [...Array(5).fill(''), 'City_TileB', 'City_TileC', 'City_TileD', 'City_TileE'];
  const grid = new MapGrid({ width, height, data: { data } }, { tileset_names: names, flags: { data: flags } });
  data.fill(1581, 0, n);
  flags[0] = F.STAR;
  const put = (x, y, t, flag = F.ALL) => {
    data[2 * n + x + y * width] = t;
    flags[t] = flag;
  };
  const inspect = (eligible = () => true) => {
    const panels = new Map(), before = data.slice();
    const tips = cityLandmarks(grid, panels, cityMaterials(names), eligible);
    assert.deepEqual(data, before);
    return { panels, tips };
  };
  return { grid, put, inspect, names };
}

test('a chapel keeps the rose window, door and full ridge over the hedge, never across a gap', () => {
  const { grid, put, inspect } = town();
  for (let j = 0; j < 7; j++) for (let i = 0; i < 3; i++) {
    put(3 + i, j, 768 + 43 + 8 * j + i);
    grid.data[3 + i + j * grid.w] = j < 5 ? 5888 : 6274;
  }
  const { panels } = inspect();
  assert.equal(panels.size, 21);
  const p = panels.get(4 + 6 * grid.w);
  assert.equal(p.run.landmark, 'chapel');
  assert.equal(p.front, 4 + 6 * grid.w);
  assert.equal(p.faces[0], 768 + 92);
  assert.equal(p.faces[3], 768 + 68);
  assert.equal(p.rise(0), panels.get(3).rise(1));
  assert.ok(grid.anyPassable(4, 7));
  assert.equal(inspect(i => i !== 4).panels.size, 0);
  put(4, 1, 768 + 52, 0);
  assert.equal(inspect().panels.size, 0);
});

test('the cemetery nave, both aisles and the event doorstep have distinct footprints', () => {
  const { grid, put, names } = town(9, 9);
  names[6] = names[7] = '';
  for (let j = 0; j < 8; j++) for (let i = 0; i < 9; i++)
    put(i, j, 768 + 32 + j * 8 + (i === 8 ? 128 : j >= 4 && i > 0 ? 32 + i : i));
  const panels = new Map();
  const before = grid.data.slice();
  cityFronts(grid, panels, () => true);
  assert.equal(panels.size, 72);
  assert.deepEqual(grid.data, before);
  assert.equal(panels.has(76), false);
  assert.equal(panels.get(4).run.landmark, 'chapel');
  assert.equal(panels.get(4).faces[0], 768 + 124);
  assert.equal(panels.get(8).faces[0], 768 + 216);
  assert.notEqual(panels.get(2).run, panels.get(3).run);
  assert.notEqual(panels.get(5).run, panels.get(6).run);
  for (const x of [0, 1, 3, 4, 6, 7]) assert.equal(panels.get(x).rise(1), panels.get(x + 1).rise(0));
  for (const x of [3, 4, 5]) {
    const panel = panels.get(63 + x);
    panel.eave = 7;
    let count = 0;
    chapelFinial(panel, x, 7, T, 1, 2, 3, (mat, pts, light, normal) => {
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6 && light.every(Number.isFinite));
      for (const [u, v, z] of pts) assert.ok(u >= x * T && u <= (x + 1) * T && v > 6 * T && z >= 7 * T && z <= 8 * T);
      count++;
    });
    assert.ok(count >= 18);
  }
  put(8, 4, 0, F.STAR);
  panels.clear();
  cityFronts(grid, panels, () => true);
  assert.equal(panels.size, 0);
});

test('a cropped steeple faces into the map without occupying its star tiles', () => {
  const { grid, put } = town(5, 5);
  for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++)
    put(3 + i, j, 768 + 11 + i + 8 * j, j < 3 ? F.STAR : F.ALL);
  const panels = new Map(), tips = cityFronts(grid, panels, () => true);
  assert.equal(tips.size, 6);
  assert.equal(panels.size, 4);
  assert.ok(panels.get(18).run.rear);
  assert.ok([...tips.keys()].every(i => grid.anyPassable(i % 5, Math.floor(i / 5)) && !panels.has(i)));
  panels.clear();
  assert.equal(cityFronts(grid, panels, i => i !== 23).size, 0);
  assert.equal(panels.size, 0);
  assert.equal(cityMask('City_TileE', 768 + 255), 'fountain collision mask');
  assert.equal(cityMask('City_TileE', 768 + 18), null);
  assert.equal(cityMask('City_TileD', 768 + 3), null);
});

test('a portcullis preserves the passage, empty threshold and six independently breakable piers', () => {
  for (const threshold of [0, 768 + 246]) {
    const { grid, put } = town();
    for (let j = 0; j < 3; j++) for (let i = -1; i <= 1; i++)
      put(5 + i, 2 + j, !i && j === 2 ? threshold : 768 + 230 + i + j * 8, i ? F.ALL : F.STAR);
    const { pieces, grid: copy } = marketView(grid), props = [], models = [];
    addMarketProps(pieces, models, props, () => 0, T);
    const p = props[0];
    assert.equal(p.material, 'metal');
    assert.ok(p.hung && p.clearBelow && p.overheadOnly && p.base * T > 2.4);
    assert.equal(p.cells.length, threshold ? 3 : 2);
    assert.equal(p.supports.length, 6);
    assert.ok(p.supports.every(([x, y]) => x !== 5 && !copy.anyPassable(x, y) && copy.tile(x, y, 2) === grid.tile(x, y, 2)));
    assert.ok(p.targets.every(([x, y]) => x === 5 && copy.anyPassable(x, y)));
    const { look } = models[0], body = propModel(look);
    for (const geometry of [body.wood, wreckOf(body, look)]) {
      assert.ok(geometry.attributes.position.count && geometry.attributes.position.array.every(Number.isFinite));
      geometry.dispose();
    }
    put(4, 2, 0, F.STAR);
    assert.equal(marketView(grid).pieces.length, 0);
  }
});

test('a projecting tiled awning needs the supporting wall and leaves its alley open', () => {
  const { grid, put } = town();
  for (let j = 0; j < 4; j++) {
    put(3, j, 768 + 227 + 8 * j, F.STAR);
    put(4, j, 768 + 180 + 8 * j, F.STAR);
  }
  put(3, 4, 768 + 228, F.STAR);
  assert.equal(marketView(grid).pieces.length, 0);
  for (let j = 0; j < 4; j++) put(2, j, 544);
  const { pieces, grid: view } = marketView(grid), props = [], models = [];
  addMarketProps(pieces, models, props, () => 0, T);
  assert.equal(models[0].look.style, 'tiledAwning');
  assert.equal(props[0].cells.length, 9);
  assert.ok(props[0].targets.every(([x, y]) => view.anyPassable(x, y)));
  assert.ok(props[0].supports.every(([x, y]) => !view.anyPassable(x, y)));
  const body = propModel(models[0].look);
  assert.ok(body.wood.attributes.position.array.every(Number.isFinite));
  body.wood.dispose();
});

test('the smithy keeps its open hearth edge and counter flags in full and clipped drawings', () => {
  for (const start of [0, 3]) {
    const { grid, put, inspect } = town(8 - start, 9);
    for (let t = 128; t < 200; t++) {
      const x = t % 8 - start;
      if (x < 0 || t === 192) continue;
      put(x, (t - 128) >> 3, t, [134, 135, 142, 143, 183].includes(t) ? F.STAR : F.ALL | F.COUNTER);
    }
    const { panels, tips } = inspect();
    assert.equal(panels.size + tips.size, grid.w * grid.h - (start ? 0 : 1));
    assert.ok(grid.isTableTop(3 - start, 8));
    if (!start) assert.ok(grid.anyPassable(0, 8));
    assert.ok([...tips].every(i => !panels.has(i)));
    const p = panels.get(3 - start + grid.w * 8);
    assert.equal(p.faces[0], 195);
    let quads = 0;
    cityRelief((material, pts, light, normal) => {
      assert.ok(pts.every(([x, y, z]) => x >= 0 && x <= T && y >= 0 && y <= T && z >= 0 && z <= 0.36));
      assert.ok(light.every(Number.isFinite) && Math.hypot(...normal) === 1);
      quads++;
    }, [[0, T, 0], [0, 0, 0], [T, 0, 0], [T, T, 0]], p, 0, 1, 2, 3);
    assert.ok(quads > 0);
    put(2, 2, 72);
    assert.equal(inspect().tips.size, 0);
    assert.equal(inspect().panels.size, 0);
  }
});

test('only continuous paired courses can use a counter tile as shingles', () => {
  const { grid, put } = town();
  put(0, 1, 200, F.ALL | F.COUNTER);
  put(0, 2, 208);
  assert.equal(shopRoof(grid, 0, 1), false);
  put(1, 1, 203, F.ALL | F.COUNTER);
  put(1, 2, 211);
  assert.equal(shopRoof(grid, 0, 1), true);
  assert.ok(grid.isCounter(0, 1));
  put(1, 2, 211, 0);
  assert.equal(shopRoof(grid, 0, 1), false);
});

test('clipped shop windows sit above the matching ground floor, never on isolated counter tiles', () => {
  const { grid, put, names } = town();
  for (const [x, t] of [200, 203, 204, 207].entries()) {
    put(x, 0, t, F.ALL | F.COUNTER);
    put(x, 1, t + 8);
    put(x, 2, t + 16);
  }
  const panels = new Map();
  cityRoofs(grid, panels, cityMaterials(names), () => true);
  assert.deepEqual(panels.get(grid.w * 2 + 1).faces, [251, 243, 219]);
  assert.equal(panels.get(1).front, grid.w * 2 + 1);
  put(1, 2, 218);
  panels.clear();
  cityRoofs(grid, panels, cityMaterials(names), () => true);
  assert.equal(panels.get(grid.w * 2 + 1)?.faces, undefined);
});

test('town arches have four pier feet with a clear lane and a damageable keystone', () => {
  for (const height of [3, 4]) {
    const { grid, put } = town();
    for (let j = 0; j < height; j++) for (let i = 0; i < 3; i++)
      put(2 + i, 4 - j, 512 + 221 + i - 8 * j, j < 2 && i !== 1 ? F.ALL : F.STAR);
    const { pieces, grid: view } = marketView(grid);
    const props = [], models = [];
    addMarketProps(pieces, models, props, () => 0, T);
    assert.equal(pieces.length, 1);
    assert.equal(pieces[0].style, 'townArch');
    assert.equal(props[0].feet.length, 4);
    assert.ok(props[0].feet.every(([x]) => x !== 3));
    assert.ok(props[0].targets.filter(([x]) => x === 3).every(([, , low]) => low > 2));
    assert.ok(view.anyPassable(3, 4) && grid.anyPassable(3, 4));
    assert.equal(grid.anyPassable(2, 4), false);
    const { look } = models[0], body = propModel(look);
    for (const geometry of [body.wood, wreckOf(body, look)]) {
      assert.ok(geometry.attributes.position.count && geometry.attributes.position.array.every(Number.isFinite));
      geometry.dispose();
    }
    put(3, 4, 512 + 222);
    assert.deepEqual(marketView(grid).pieces, []);
  }
});

test('the covered lane needs two walls, a complete balcony and clear ground below', () => {
  const { grid, put } = town();
  for (let x = 0; x < 5; x++) for (let y = 0; y < (x === 4 ? 6 : 4); y++)
    put(x + 2, y, 768 + 179 + x + 8 * y, F.STAR);
  for (const y of [2, 3]) put(0, y, 512 + 151);
  assert.equal(marketView(grid).pieces.length, 0);
  for (const y of [2, 3]) put(7, y, 512 + 152);
  const { pieces, grid: view } = marketView(grid);
  const props = [], models = [];
  addMarketProps(pieces, models, props, x => x === 4 ? 0.25 : 0, T);
  const [p] = props;
  assert.equal(pieces.length, 1);
  assert.equal(models[0].look.style, 'townGallery');
  assert.equal(p.cells.length, 22);
  assert.ok(p.overheadOnly && p.hung && p.supports.length === 4);
  assert.equal(p.targets.length, 12);
  assert.ok(p.targets.every(([x, y, low]) => view.anyPassable(x, y) && grid.anyPassable(x, y) && p.base * T + low > 3));
  assert.equal(view.tile(6, 5, 2), 0);
  assert.equal(grid.tile(6, 5, 2), 768 + 223);
  const body = propModel(models[0].look);
  assert.ok(body.wood.attributes.position.array.every(Number.isFinite));
  body.wood.dispose();
  put(6, 5, 0, F.STAR);
  assert.equal(marketView(grid).pieces.length, 0);
});

test('the stone shop with a recessed corner keeps its opening and shares one ridge', () => {
  const { put, inspect, grid } = town();
  for (let x = 0; x < 4; x++) for (let y = 0; y < 6; y++)
    if (y < 5 || x) put(x, y, 512 + 84 + x + y * 8);
  const { panels } = inspect();
  const post = panels.get(4 * grid.w);
  assert.equal(post.run.landmark, 'cooperage');
  assert.equal(post.run, panels.get(5 * grid.w + 1).run);
  assert.equal(post.faces[0], 512 + 116);
  assert.ok(!panels.has(5 * grid.w) && grid.anyPassable(0, 5));
  put(0, 5, 512 + 124);
  assert.equal(inspect().panels.size, 0);
});

test('clipped shops have upstairs windows, share a roof and stop at an open lane', () => {
  const { grid, put, names } = town();
  for (const x of [0, 1, 3, 4, 6]) {
    put(x, 1, 512 + 64 + x);
    put(x, 2, 512 + 72 + x);
  }
  put(2, 1, 512 + 66, F.STAR);
  put(2, 2, 512 + 74, 0);
  const panels = new Map();
  cityRoofs(grid, panels, cityMaterials(names), () => true);
  assert.equal(panels.size, 8);
  const p = panels.get(2 * grid.w);
  assert.deepEqual(p.faces, [584, 576, 552, 544]);
  assert.equal(p.run, panels.get(grid.w + 1).run);
  assert.notEqual(p.run, panels.get(grid.w + 3).run);
  assert.ok(grid.anyPassable(2, 2) && !panels.has(2 + grid.w * 2));
  assert.ok(!panels.has(6 + grid.w * 2));
  panels.clear();
  cityRoofs(grid, panels, cityMaterials(names), i => i !== grid.w + 1);
  assert.ok(!panels.has(2 * grid.w));
});

test('complete side eaves fold into the four neighbouring roof sections with outward-facing ends', () => {
  const { grid, put, names } = town();
  for (let j = 0; j < 4; j++) {
    put(0, j, 256 + 148 + j * 8, F.STAR);
    put(3, j, 256 + 155 + j * 8, F.STAR);
    put(1, j, 512 + 8 + 8 * j);
    put(2, j, 512 + 9 + 8 * j);
  }
  const panels = new Map(), tips = new Set();
  cityRoofs(grid, panels, cityMaterials(names), () => true, tips);
  assert.equal(tips.size, 8);
  for (const x of [1, 2]) {
    const p = panels.get(x);
    assert.ok(x === 1 ? p.westEave : p.eastEave);
    let outside = 0;
    drawRoof({ ...p, eave: 3 }, x, 0, T, 1, 2, 3, (mat, vs, shade, normal) => {
      if (!vs.some(([u]) => u < x * T || u > (x + 1) * T)) return;
      outside++;
      const [a, b, c] = vs;
      const u = b.map((n, i) => n - a[i]), v = c.map((n, i) => n - a[i]);
      const cross = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      assert.ok(cross.reduce((sum, n, i) => sum + n * normal[i], 0) > 0);
    });
    assert.equal(outside, 5);
  }
  put(0, 2, 88, F.STAR);
  panels.clear();
  tips.clear();
  cityRoofs(grid, panels, cityMaterials(names), () => true, tips);
  assert.equal(tips.size, 4);
  assert.ok(!tips.has(2 * grid.w));
});

test('a covered walk needs both abutments and leaves all three source rows open', () => {
  const { grid, put } = town();
  const course = [106, 108, 107, 107, 109];
  for (let j = 0; j < 3; j++) for (const [i, k] of course.entries()) put(i + 1, j, k + j * 8, F.STAR);
  for (const x of [0, 6]) for (const y of [1, 2]) put(x, y, 512 + 59);
  const view = marketView(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['coveredWalk']);
  const [p] = view.pieces, models = [], props = [];
  assert.equal(p.cells.length, 15);
  assert.ok(p.cells.every(([x, y]) => grid.anyPassable(x, y) && view.grid.anyPassable(x, y) && !view.grid.tile(x, y, 2)));
  addMarketProps(view.pieces, models, props, () => 0, T);
  assert.equal(props[0].supports.length, 4);
  assert.ok(props[0].overheadOnly && props[0].targets.every(([, , low]) => props[0].base * T + low >= 2.7));
  const body = propModel(models[0].look);
  for (const g of [body.wood, wreckOf(body, models[0].look)]) {
    assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
    g.dispose();
  }
  put(6, 1, 0, F.STAR);
  assert.equal(marketView(grid).pieces.length, 0);
});
