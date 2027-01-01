import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { castleRoofs, drawCastleRoof } from '../src/world/castle-roofs.js';
import { drawStarlight } from '../src/world/starlight.js';

function fixture(sheet) {
  const w = 32, h = 18, n = w * h;
  const data = new Uint16Array(4 * n), flags = new Uint16Array(8192);
  data.fill(2816, 0, n);
  flags[0] = F.STAR;
  flags[6512] = F.ALL;
  const grid = new MapGrid({ width: w, height: h, data: { data } },
    { tileset_names: ['', '', '', '', '', '', '', sheet], flags: { data: flags } });
  function place(x, y, k, width = 1, height = 1, flag = F.ALL) {
    for (let i = 0; i < width; i++) for (let j = 0; j < height; j++) {
      const tile = 512 + k + i + j * 8;
      flags[tile] = flag;
      data[2 * n + x + i + (y + j) * w] = tile;
    }
  }
  function draw() {
    const before = data.slice(), view = marketView(grid), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T, () => 0);
    assert.deepEqual(data, before);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    const cells = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(cells).size, cells.length);
    for (const [i, { look }] of models.entries()) {
      const m = propModel(look), label = look.style + '/' + look.pose;
      const low = m.wood.boundingBox.min.y;
      const lintel = look.style === 'phantomBeam' && look.pose === 241;
      assert.ok(Math.abs(low - (lintel ? 2.818 : 0)) < 0.041, label + ' base ' + low);
      const high = Math.max(...props[i].targets.map(t => t[3]));
      assert.ok(Math.abs(high - m.high) < 0.05, label + ' top ' + m.high + ' vs ' + high);
      const cut = halve(m.wood, new Vector3(0, (m.high + low) * 0.5, 0), new Vector3(0, 1, 0));
      assert.equal(cut?.length, 2, label);
      const remnant = wreckOf(m, look);
      // A lintel above a door has no stump or ground-level wreck.
      if (lintel) {
        assert.equal(remnant.attributes.position.count, 0);
        remnant.dispose();
      }
      for (const g of lintel ? [m.wood, ...cut] : [m.wood, remnant, ...cut]) {
        assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), label);
        g.dispose();
      }
    }
    return props;
  }
  return { grid, data, place, draw };
}

test('the portcullis stays clear between independent stone rail sections', () => {
  const { grid, place, draw } = fixture('evilcastle_C');
  const edges = [[8, 16, 24, 32, 40, 40, 48], [11, 19, 19, 27, 35, 43, 51]];
  for (const [i, side] of edges.entries()) for (const [j, k] of side.entries()) place(3 + 4 * i, 1 + j, k);
  place(4, 1, 9, 2, 1, 0);
  assert.equal(draw().length, 14);
  assert.ok(grid.anyPassable(4, 1));
  place(3, 4, 32, 1, 1, 0);
  assert.equal(draw().length, 0);
});

test('the guardian stands on its plinth, the seal and outer wings leave the route free', () => {
  const { place, draw } = fixture('evilcastle_C');
  place(1, 1, 6, 2, 2);
  place(4, 1, 22, 1, 2);
  place(6, 1, 146, 1, 2);
  place(8, 1, 37, 2, 2, 0);
  place(13, 1, 47, 1, 5);
  place(15, 1, 193, 3, 4, 0);
  place(16, 3, 210);
  const props = draw();
  assert.equal(props.length, 6);
  assert.deepEqual(props.find(p => p.cells.length === 12).feet, [[16, 3]]);
  assert.ok(props.find(p => p.x === 8.5).overheadOnly);
});

test('the rose arches, lily beds and fallen trunks have individual destruction meshes', () => {
  const g = fixture('心臓の庭園');
  g.place(1, 2, 12, 4, 3);
  g.place(6, 2, 184, 4, 3);
  for (const prop of g.draw()) {
    assert.equal(prop.feet.length, 2);
    assert.ok(prop.targets.filter(t => Math.abs(t[0] - prop.x) < 1).every(t => t[2] > 2.5));
  }
  const p = fixture('心臓の庭園3');
  p.place(1, 1, 56, 5, 3);
  p.place(7, 1, 80, 5, 3);
  p.place(2, 6, 47, 1, 1, 0);
  p.place(5, 6, 61, 3, 2, 0);
  p.place(9, 6, 78, 2, 2, 0);
  p.place(14, 6, 94, 2, 2, 0);
  p.place(19, 6, 107, 3, 3, 0);
  assert.equal(p.draw().length, 7);
});

test('the clock rim follows the final wall owner, incomplete mosaics are left alone', () => {
  const { grid, data, place } = fixture('時計塔');
  data.fill(6512, 0, grid.w * 14);
  for (let i = 0; i <= 10; i++) place(2 + i, 2, i > 7 ? i + 120 : i, 1, i < 8 ? 11 : 10);
  const view = marketView(grid);
  assert.equal(view.starlight.size, 10);
  assert.equal(view.projection.size, 118);
  let art = 0;
  for (const [i, strip] of view.starlight) {
    assert.equal(Math.floor(i / grid.w), 13);
    drawStarlight(strip, i % grid.w, 13, T, 0, 14, (_, points, light, normal) => {
      assert.ok([...points.flat(), ...normal, ...light].every(Number.isFinite));
    }, () => 1, () => ++art);
  }
  assert.equal(art, 118);
  place(3, 2, 77);
  assert.ok(!marketView(grid).starlight?.size);
});

test('complete castle wings get hipped roofs on solid cells only', () => {
  const { grid, place } = fixture('City_TileE-2 (2)');
  place(5, 0, 8, 8, 15);
  place(13, 0, 136, 6, 15);
  place(5, 0, 8, 1, 1, 0);
  const panels = new Map(), caps = castleRoofs(grid, panels, i => i !== 6);
  assert.equal(panels.size, 208);
  assert.ok(caps.has(5) && !panels.has(5) && !panels.has(6));
  assert.equal(panels.get(10 + 9 * grid.w).run.castle, 'gatehouse');
  let quads = 0;
  for (const [i, panel] of panels) if (panel.run.wing) {
    panel.eave = 4;
    drawCastleRoof(panel, i % grid.w, Math.floor(i / grid.w), T, 1, 2, 3, (_, pts, shade, normal) => {
      assert.ok([...pts.flat(), ...shade, ...normal].every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6);
      quads++;
    });
  }
  assert.ok(quads > 100);
});

test('vaults leave the aisle free, only complete drawings take over the painted ribs', () => {
  const { place, draw, grid } = fixture('海底');
  grid.data.fill(1538, 0, grid.w * grid.h);
  place(2, 4, 24, 5, 2, F.STAR);
  place(2, 6, 24, 4, 2, F.STAR);
  const props = draw();
  assert.equal(props.length, 1);
  assert.ok(props[0].overheadOnly);
  assert.deepEqual(props[0].feet, [[2, 5], [6, 5]]);
  assert.ok(props[0].targets.filter(([x]) => x === 4).every(t => t[2] > 3));
});

test('station cargo avoids the platform, freight and kiosks have separate damage owners', () => {
  const { place, draw, grid } = fixture('廃駅 (2)');
  place(1, 1, 40, 5, 5);
  place(7, 1, 0, 5, 5);
  place(1, 8, 208, 4, 4);
  place(7, 8, 212, 4, 4);
  place(14, 1, 101, 2, 2);
  place(14, 2, 109, 2, 1, 0);
  place(16, 4, 182, 2, 2);
  place(16, 7, 166, 2, 2);
  place(19, 3, 240, 2, 2);
  place(23, 3, 149);
  place(24, 3, 69);
  const props = draw();
  assert.equal(props.length, 10);
  assert.ok(grid.anyPassable(14, 2));
  assert.deepEqual(props.find(p => p.x === 14.5).feet, [[14, 1], [15, 1]]);
});

test('banquet tables, over-door trim and the laundry line respect the original openings', () => {
  const f = fixture('B_おばけ改変①');
  f.place(1, 1, 192, 2, 2);
  f.place(4, 1, 243, 2, 2);
  f.place(7, 1, 144, 3, 2);
  f.place(11, 1, 71, 1, 3);
  f.place(13, 1, 94, 2, 2);
  f.place(15, 1, 55, 1, 2);
  f.place(16, 1, 8);
  f.place(17, 1, 232, 1, 1, F.STAR);
  f.place(18, 1, 241, 1, 1, F.STAR);
  f.place(19, 1, 75, 2);
  const furniture = f.draw();
  assert.equal(furniture.length, 10);
  assert.ok(furniture.find(p => p.x === 18).targets.every(t => t[2] > 2));
  const g = fixture('B_おばけ改編③');
  g.place(1, 1, 216, 3, 2, F.STAR);
  g.place(2, 2, 234, 1, 1, F.STAR);
  g.place(5, 1, 28, 2, 2, 0);
  g.place(8, 1, 132);
  g.place(10, 1, 248);
  const props = g.draw();
  assert.equal(props.length, 4);
  assert.deepEqual(props[0].feet, [[1, 2], [3, 2]]);
});
