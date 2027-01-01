import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { F } from '../src/world/tiles.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { treatsPieces, treatsSurface, treatsMargin } from '../src/world/treats.js';
import { treatsFixture } from '../src/world/treats-fixtures.js';
import { wallFixture, fitWall } from '../src/world/wall-fixtures.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { halve } from '../src/world/halve.js';
import { portraitMaps } from '../src/world/interior-models.js';
import { plant } from '../src/world/trees.js';
import { hidePart, showPart } from '../src/world/breakables.js';

const wall = 6280;

function room(sheet, offset = 256) {
  const w = 24, h = 16, n = w * h, data = new Uint16Array(4 * n);
  const names = Array(9).fill(''), flags = new Uint16Array(8192);
  names[5 + offset / 256] = sheet;
  flags[0] = F.STAR;
  flags[wall] = F.ALL;
  data.fill(2816, 0, n);
  const grid = new MapGrid({ width: w, height: h, data: { data } }, { tileset_names: names, flags: { data: flags } });
  function put(x, y, k, flag = F.ALL, floor = 2816) {
    data[x + y * w] = floor;
    data[x + y * w + 2 * n] = offset + k;
    flags[offset + k] = flag;
  }
  function rect(x, y, k, width, height, upper = 2816) {
    for (let i = 0; i < width; i++) for (let j = 0; j < height; j++)
      put(x + i, y + j, k + i + j * 8, F.ALL, j ? 2816 : upper);
  }
  function draw(pages) {
    const before = data.slice(), view = marketView(grid, pages), models = [], props = [];
    addMarketProps(view.pieces, models, props, () => 0, T);
    assert.deepEqual(data, before);
    assert.ok(view.pieces.every(p => p.treats));
    const claims = props.flatMap(p => p.cells.map(String));
    assert.equal(new Set(claims).size, claims.length);
    assert.equal(new Set(props.map(p => p.stands)).size, props.length);
    return { ...view, models, props };
  }
  return { grid, put, rect, draw };
}

function checkCuts({ props, models }) {
  for (const [i, { look, id }] of models.entries()) {
    const m = propModel(look);
    assert.ok(Math.abs(m.wood.boundingBox.min.y) < 0.001, id);
    assert.ok(Math.abs(Math.max(...props[i].targets.map(t => t[3])) - m.high) < 0.02, id);
    const cut = halve(m.wood, new Vector3(0, m.high / 2, 0), new Vector3(0, 1, 0));
    assert.equal(cut?.length, 2, id);
    for (const g of [m.wood, wreckOf(m, look), ...cut]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), id);
      g.dispose();
    }
  }
}


test('the pumpkin inn clears its door and preserves side planters at both tileset offsets', () => {
  for (const offset of [256, 768]) {
    const r = room('かぼちゃの家Ｃ', offset);
    for (let y = 0; y < 7; y++) {
      for (let x = 0; x < 8; x++) r.put(x + 3, y + 2, x + 8 * y, x === 0 && y === 6 ? 0 : F.ALL);
      if (y >= 2) r.put(11, y + 2, 56 + 8 * y, y === 6 ? 0 : F.ALL);
    }
    for (const x of [0, 2, 3, 4, 5, 6]) r.put(3 + x, 9, 56 + x, 0);
    r.put(6, 10, 67, 0);
    r.put(8, 10, 69, 0);
    const v = r.draw();
    assert.equal(v.props.length, 1);
    const [p] = v.props;
    assert.equal(p.cells.length, 69);
    assert.equal(p.feet.length, 43);
    assert.deepEqual([p.x, p.y], [7, 6]);
    assert.ok(p.feet.every(([a, b]) => !r.grid.anyPassable(a, b)));
    assert.ok(p.targets.every(([, b]) => b < 9));
    assert.ok(v.grid.anyPassable(7, 9) && v.grid.anyPassable(7, 10));
    checkCuts(v);
    // An incomplete drawing cannot mask a replacement on the inn facade.
    r.put(6, 5, 125);
    const occupied = new Set();
    treatsPieces(r.grid, [], occupied);
    assert.equal(occupied.size, 0);
  }
});

test('paired cupboards, candy, altar and seats get independent cut geometry', () => {
  const r = room('食肉園 (7)', 512);
  r.rect(1, 2, 96, 1, 2);
  r.rect(2, 2, 96, 2, 2);
  r.rect(4, 2, 84, 2, 2, wall);
  r.rect(6, 2, 116, 2, 2);
  r.rect(8, 2, 240, 1, 2, wall);
  r.rect(9, 2, 246, 1, 2);
  r.rect(10, 2, 133, 1, 2, wall);
  r.rect(11, 2, 21, 1, 3, wall);
  for (const [i, k] of [4, 6, 24, 34, 40, 41, 46, 184, 189, 201, 204, 233, 235, 52, 60].entries())
    r.put(1 + i, 7, k, k === 233 ? F.STAR : [40, 41, 52, 60].includes(k) ? 0 : F.ALL);
  const v = r.draw();
  assert.equal(v.props.length, 23);
  assert.equal(v.pieces[0].w, 1);
  assert.equal(v.pieces[1].w, 2);
  assert.ok(v.grid.anyPassable(5, 7) && v.grid.anyPassable(14, 7));
  checkCuts(v);
});

test('kitchen, bottles, seats, lamps and cake share no cells or ghost shadows', () => {
  const r = room('食肉園 (5)');
  r.rect(2, 2, 168, 3, 2, wall);
  r.rect(6, 2, 52, 2, 2, wall);
  r.rect(8, 2, 240, 1, 2);
  r.rect(9, 2, 245, 1, 2);
  r.put(1, 6, 175, F.STAR);
  r.put(1, 7, 199, F.STAR);
  r.put(1, 8, 221, 0);
  for (const [i, k] of [78, 86, 140, 148, 104].entries()) r.put(2 + i, 7, k, k === 104 ? 0 : F.ALL);
  const v = r.draw();
  assert.equal(v.props.length, 10);
  const light = v.props.find(p => p.stands === 'treats:1,8');
  assert.equal(light.cells.length, 3);
  assert.ok(light.clearBelow && v.grid.anyPassable(1, 8));
  assert.ok(light.targets.some(([, , low]) => low > 2));
  checkCuts(v);
});

test('wheelchair orientation, screens, curtains, IV poles and waiting seats respect the ward floor', () => {
  const r = room('病棟');
  r.rect(1, 2, 24, 3, 2);
  r.rect(5, 2, 83, 2, 3);
  r.rect(7, 2, 95, 1, 2);
  r.rect(8, 2, 151, 1, 2, wall);
  r.rect(9, 2, 195, 1, 3);
  r.rect(1, 6, 91, 2, 2);
  for (const [i, k] of [67, 68, 75].entries()) r.put(4 + i, 7, k);
  for (let i = 0; i < 3; i++) r.put(7 + i, 7, 212 + i, 0);
  r.put(9, 10, 8, 0);
  const v = r.draw();
  assert.equal(v.props.length, 10);
  assert.equal(treatsMargin(v.grid, 9, 10, 264), 'transparent floor');
  assert.ok(v.grid.anyPassable(8, 7));
  checkCuts(v);
});

test('each festive tree, portrait and sleigh is a separate cut and rewind owner', () => {
  const r = room('古い羊の店', 768);
  r.rect(1, 2, 53, 2, 3, wall);
  r.rect(3, 2, 55, 1, 3);
  r.rect(4, 2, 75, 2, 3);
  r.rect(6, 2, 77, 1, 2);
  r.rect(7, 2, 78, 2, 2);
  r.rect(9, 2, 48, 1, 2, wall);
  r.put(1, 8, 14);
  r.put(2, 8, 64);
  const v = r.draw();
  assert.equal(v.props.length, 8);
  assert.deepEqual(v.pieces.find(p => p.style === 'treatsPortrait').cols, [[824, 816]]);
  checkCuts(v);
  const calls = [], previous = globalThis.document;
  let pictures;
  try {
    globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {} }) }) };
    pictures = portraitMaps(v.pieces, { draw: (_ctx, t, x, y) => calls.push([t, x, y]) });
  } finally {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  }
  assert.deepEqual(calls, [[824, 4, 36], [816, 4, 4]]);
  const grove = plant(v.models, { pictures });
  try {
    const parts = v.props.map(p => grove.at.get(p.stands).parts);
    const snapshot = () => parts.map(group => group.map(({ seat, i }) =>
      seat.instanceMatrix.array.slice(i * 16, (i + 1) * 16)));
    const before = snapshot();
    for (const [index, group] of parts.entries()) {
      assert.ok(group.length);
      for (const part of group) hidePart(part);
      assert.ok(snapshot()[index].every(m => m.every(n => n === 0)));
      for (const part of group) showPart(part);
      assert.deepEqual(snapshot(), before);
    }
  } finally {
    grove.dispose();
  }
});

test('machine room floor studs stay flat while the deep cabinets retain both feet', () => {
  const r = room('InsideDhai1', 512);
  r.rect(1, 4, 241, 1, 2);
  r.put(2, 4, 243, 0);
  r.put(2, 5, 251, 0);
  const v = r.draw();
  assert.equal(v.props.length, 1);
  assert.equal(v.props[0].feet.length, 2);
  assert.equal(treatsSurface(v.grid, 2, 4, 755), 'floor studs');
  assert.ok(v.grid.anyPassable(2, 4) && v.grid.anyPassable(2, 5));
  checkCuts(v);
});

test('shop, ward and holiday fittings stay inside their masonry courses', () => {
  const corners = [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]];
  for (const studySheet of ['食肉園 (7)', '食肉園 (5)', '病棟', '古い羊の店']) for (let k = 0; k < 256; k++) {
    const kind = treatsFixture(studySheet, k);
    if (!kind) continue;
    assert.equal(wallFixture(studySheet, 256 + k), kind);
    let faces = 0, originals = 0;
    fitWall(kind, 256 + k, corners, (_, points, light, normal) => {
      faces++;
      assert.ok(light.concat(normal).every(Number.isFinite));
      for (const [u, v, d] of points)
        assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1 && d >= 0 && d <= 0.24, String(k));
    }, (...c) => c, depths => {
      assert.ok(depths.every(Number.isFinite));
      originals++;
    });
    assert.equal(originals, 1);
    assert.ok(faces);
  }
});
