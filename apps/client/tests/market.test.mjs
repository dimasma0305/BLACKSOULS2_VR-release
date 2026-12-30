import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { roofView, pairedRoofs, drawRoof } from '../src/world/roof-lines.js';
import { plant } from '../src/world/trees.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { boatLook } from '../src/world/boats.js';
import { LIBRARY_ART, sceneryLook, scenerySheets, scenerySurface } from '../src/world/scenery-catalog.js';
import { SURFACES } from '../src/game/destruction-library.js';
import { hidePart, showPart, pondSurface } from '../src/world/breakables.js';
import { eventPieces } from '../src/world/mapbuild.js';
import { bridgeSides, deckBoards, deckFloor } from '../src/world/bridges.js';
import { auditScenery } from '../bench/scenery-audit.mjs';
import { cityFort, cityMaterials, cityRoofs, merlon, MERLON_HEIGHT, terraceFace } from '../src/world/townhouses.js';
import { castleRoofs, drawCastleRoof } from '../src/world/castle-roofs.js';
import { winterTowers } from '../src/world/winter-gate.js';
import { cliffTexture, iceBlocks, maskRole, reliefProfile, snowCourse, snowRim, wallRelief } from '../src/world/wall-relief.js';

function market(name = 'ビリングズゲート', height = 6) {
  const width = 12, area = width * height;
  const data = new Int16Array(area * 4), flags = new Int16Array(8192);
  data.fill(2432, 0, area);
  flags[0] = 16; flags[2432] = 20032; flags[4352] = 15;
  const grid = new MapGrid({ width, height, data: { data } }, {
    tileset_names: [...Array(8).fill(''), name], flags: { data: flags },
  });
  const put = (x, y, first, w = 1, h = 1) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const local = first + j * 8 + i;
      data[2 * area + x + i + (y + j) * width] = 768 + local;
      flags[768 + local] = name === 'ビリングズゲート' && [214, 215].includes(local) ? 0 : 15;
    }
  };
  return { grid, put };
}

test('a tackle stand crosses the roof seam only when the full rack and both supports survive', () => {
  const { grid, put } = market();
  grid.flags[5410] = grid.flags[5802] = 15;
  put(3, 1, 64, 2, 2);
  for (const x of [3, 4]) {
    grid.data[grid.w + x] = 5802;
    grid.data[grid.w * 2 + x] = 5410;
  }
  const view = marketView(grid), props = [], models = [];
  assert.deepEqual(view.pieces.map(p => p.style), ['tackleStand']);
  addMarketProps(view.pieces, models, props, () => 0, T, () => 2.35);
  assert.equal(props[0].base, 2.35);
  assert.deepEqual(props[0].supports, [[3, 2], [4, 2]]);
  assert.ok(props[0].overheadOnly && props[0].cells.every(([x, y]) => !view.grid.anyPassable(x, y)));
  const body = propModel(models[0].look);
  for (const g of [body.wood, wreckOf(body, models[0].look)]) {
    assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite));
    g.dispose();
  }
  grid.data[grid.w * 2 + 3] = 5802;
  assert.equal(marketView(grid).pieces.length, 0);
  grid.data[grid.w * 2 + 3] = 5410;
  put(4, 1, 73);
  assert.equal(marketView(grid).pieces.length, 0);
});

test('a repeated crate lid belongs to the stack on the floor, never to the supporting wall', () => {
  const { grid, put } = market();
  put(3, 1, 80, 2);
  put(3, 2, 80, 2, 2);
  grid.flags[6616] = 15;
  grid.data[grid.w + 3] = grid.data[grid.w + 4] = 6616;
  const { grid: view, pieces } = marketView(grid);
  assert.equal(pieces.length, 1);
  assert.equal(pieces[0].style, 'crateStack');
  assert.equal(pieces[0].cells.length, 6);
  assert.deepEqual(pieces[0].feet, [[3, 3], [3, 2], [4, 3], [4, 2]]);
  assert.equal(view.anyPassable(3, 1), false);
  assert.equal(view.anyPassable(3, 2), true);
  const models = [];
  addMarketProps(pieces, models, [], () => 0, T);
  const m = propModel(models[0].look);
  m.wood.computeBoundingBox();
  assert.ok(m.wood.boundingBox.max.y > 3.4);
  m.wood.dispose();
  put(4, 1, 99);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'crateStack'));
});

test('a submerged mast keeps the neighbouring reed, blocked shelf and open aisle', () => {
  const { grid, put } = market('オイスターＢ', 8);
  put(2, 1, 168, 3, 6);
  put(4, 1, 79);
  grid.flags[768 + 79] = 0;
  for (let k = 168; k < 208; k++) grid.flags[768 + k] = 16;
  grid.flags[3440] = 15;
  for (let x = 2; x < 5; x++) grid.data[grid.w * grid.h + grid.w * 6 + x] = 3440;
  const { grid: view, pieces } = marketView(grid);
  assert.equal(view.tile(4, 1, 2), 768 + 79);
  assert.equal(pieces[0].cells.length, 17);
  assert.ok(view.anyPassable(3, 5));
  assert.ok(!view.anyPassable(3, 6));
  const props = [], models = [];
  addMarketProps(pieces, models, props, () => 0, T, () => 2);
  assert.equal(props[0].base, 2);
  assert.ok(props[0].overheadOnly);
  assert.equal(props[0].supports.length, 3);
  assert.equal(props[0].targets.length, 7);
  put(4, 1, 77);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'lostMast'));
});

test('the iron shoe closes a mast without closing the walking tiles painted on its shaft', () => {
  const { grid, put } = market('mapc_01', 8);
  put(4, 1, 162, 2);
  put(4, 2, 170, 2);
  put(4, 3, 172, 2, 2);
  grid.flags[768 + 170] = grid.flags[768 + 171] = 0;
  grid.data[grid.w * 2 + 4] = grid.data[grid.w * 2 + 5] = 4352;
  const { pieces, grid: view } = marketView(grid);
  assert.equal(pieces.length, 1);
  assert.equal(pieces[0].style, 'deckMast');
  assert.equal(pieces[0].cells.length, 8);
  assert.ok(view.anyPassable(4, 2) && view.anyPassable(5, 2));
  assert.ok(!pieces[0].feet.some(([, y]) => y === 2));
});

test('repeated hull boards share a bay, keep the aft path clear and leave the next bay independent', () => {
  const { grid, put } = market('mapc_01', 8);
  for (const x of [4, 5]) {
    for (const [y, k] of [226, 234, 242, 243, 243, 250].entries()) put(x, 1 + y, k);
  }
  grid.flags[768 + 226] = 16;
  const { pieces, grid: view } = marketView(grid);
  assert.equal(pieces.length, 2);
  for (const p of pieces) {
    assert.equal(p.style, 'wreckRail');
    assert.equal(p.cells.length, 6);
    assert.equal(p.feet.length, 5);
    assert.ok(p.feet.every(([x, y]) => y > 1 && x === p.x));
    assert.ok(view.anyPassable(p.x, 1));
  }
  put(4, 3, 18);
  assert.equal(marketView(grid).pieces.filter(p => p.style === 'wreckRail').length, 1);
});

test('ward cabinets can cover a missing strip of flagstones, never an unbounded void', () => {
  const { grid, put } = market('FW_Horror_Tile-C');
  const row = grid.w * 2;
  grid.flags[6472] = 15;
  grid.data[row + 1] = grid.data[row + 6] = 1544;
  for (let x = 2; x <= 5; x++) {
    grid.data[row + x] = 0;
    grid.data[grid.w + x] = 6472;
    put(x, 1, 225 + x, 1, 2);
  }
  const { pieces, grid: view } = marketView(grid);
  assert.equal(pieces.length, 4);
  for (const piece of pieces) {
    const x = piece.x;
    assert.deepEqual(piece.feet, [[x, 2]]);
    assert.equal(view.tile(x, 2, 0), 1544);
    assert.equal(view.tile(x, 1, 0), 6472);
    assert.equal(grid.tile(x, 2, 0), 0);
    assert.equal(grid.anyPassable(x, 2), false);
    assert.equal(scenerySurface(piece.style), 'metal');
  }
  grid.data[row + 6] = 0;
  assert.equal(marketView(grid).grid.tile(3, 2, 0), 0);
});

test('outdoor markers require a blocked foot and dolls on solid ground leave its collision alone', () => {
  const { grid, put } = market('Outside_B');
  put(2, 2, 150); put(4, 2, 187);
  assert.deepEqual(marketView(grid).pieces.map(p => p.style).sort(), ['rushes', 'snowCross']);
  grid.flags[768 + 187] = 0;
  assert.deepEqual(marketView(grid).pieces.map(p => p.style), ['snowCross']);
  const ward = market('FW_Horror_Tile-C');
  ward.grid.flags[2432] = 15;
  for (let x = 1; x <= 5; x++) ward.put(x, 2, 252);
  const { pieces } = marketView(ward.grid), props = [], models = [];
  addMarketProps(pieces, models, props, () => 0, T, () => 1);
  assert.equal(props.length, 5);
  assert.ok(props.every(p => p.overheadOnly && p.base === 1));
  assert.ok(new Set(models.map(m => m.id)).size > 1);
});

test('coral claims both halves together and exposes the directional seabed without changing the map', () => {
  const { grid, put } = market('オイスターＢ');
  grid.tileset.tileset_names[3] = 'オイスターＡ４';
  const i = 2 * grid.w + 3;
  grid.data[i] = 7588;
  grid.flags[7588] = 3592;
  put(3, 2, 34);
  assert.equal(marketView(grid).pieces.length, 0);
  put(4, 2, 35);
  const { pieces, grid: view } = marketView(grid);
  assert.deepEqual(pieces.map(p => p.style), ['plateCoral']);
  assert.deepEqual(pieces[0].feet, [[3, 2], [4, 2]]);
  assert.equal(view.passable(3, 2, 2), true);
  assert.equal(view.passable(3, 2, 8), false);
  assert.equal(grid.anyPassable(3, 2), false);
  grid.flags[7588] |= 15;
  assert.equal(marketView(grid).pieces.length, 0);
});

test('seabed shapes meet the ground inside their own footprint with a bounded triangle count', () => {
  for (const sheet of ['オイスターＢ', 'オイスターＣ']) for (const [first, w, , style] of scenerySheets.get(sheet)) {
    const model = propModel(sceneryLook(style, 0.75 * w, 0.75, first));
    const g = model.wood;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    assert.ok(Math.abs(min.y) <= 0.015, style);
    assert.ok(min.x >= -0.75 * w && max.x <= 0.75 * w && min.z >= -0.75 && max.z <= 0.75, style);
    assert.ok(g.index.count <= 2000 * 3, style);
    g.dispose();
  }
});

test('a repeated shaft and matching capital break with the column foot alone', () => {
  const { grid, put } = market('TileE_exterior');
  put(3, 1, 234);
  put(3, 2, 242);
  put(3, 3, 242);
  put(3, 4, 250);
  grid.flags[768 + 234] = grid.flags[768 + 242] = 16;
  const { pieces } = marketView(grid);
  assert.equal(pieces.length, 1);
  assert.equal(pieces[0].style, 'towerPillar');
  assert.deepEqual(pieces[0].feet, [[3, 4]]);
  assert.equal(pieces[0].cells.length, 4);
  put(3, 1, 235);
  assert.equal(marketView(grid).pieces.length, 0);
});

test('deck seams preserve a sealed, level perimeter in both board directions', () => {
  assert.equal(deckBoards('Inside_B', 6), 0);
  for (const [sheet, frame, count] of [['VXTileB', 6, -2], ['VXTileB', 19, 2], ['mapc_01', 2, -4], ['mapc_01', 1, 4],
    ['VXTileE', 117, -4], ['VXTileE', 118, 4]]) {
    assert.equal(deckBoards(sheet, 256 + frame), count);
    const vertices = [];
    const buf = { quad(corners, uv, shades, n) {
      vertices.push(...corners);
      assert.ok(uv.every(t => t >= 0.25 && t <= 0.5));
      assert.ok(shades.every(Number.isFinite));
      assert.ok(n[1] > 0);
    } };
    deckFloor(buf, [0.25, 0.25, 0.5, 0.5], [1, 1, 1, 1], 2, 3, T, 4, count);
    assert.ok(vertices.some(([, y]) => y < 4));
    for (const [x, y, z] of vertices) {
      assert.ok(x >= 2 && x <= 2 + T && z >= 3 && z <= 3 + T);
      if (x === 2 || x === 2 + T || z === 3 || z === 3 + T) assert.equal(y, 4);
    }
  }
});

test('only complete shades claim static event overlays and the audit counts each source page separately', () => {
  const { grid, put } = market('地中海Tile_D');
  put(1, 0, 37);
  put(1, 1, 53, 2);
  put(4, 0, 85, 2, 3);
  put(7, 0, 69, 3, 2);
  put(7, 2, 77, 3, 1);
  put(7, 4, 87);
  for (const t of [37, 38, 53, 54, 85, 86, 93, 94, 101, 102, 69, 70, 71, 77, 78, 79, 87]) grid.flags[768 + t] = 16;
  const page = { priority_type: 2, move_type: 0, graphic: { tile_id: 768 + 38 }, list: [{ code: 0 }] };
  const events = grid.map.events = [{ id: 1, x: 2, y: 0, pages: [page] },
    { id: 2, x: 0, y: 4, pages: [{ graphic: { character_name: '!Flame' } }] }];
  const view = marketView(grid, eventPieces(grid, events));
  assert.deepEqual(view.pieces.map(p => p.style), ['shadeLeft', 'shadeRight', 'shadeFront']);
  assert.equal(view.grid.tile(7, 4, 2), 768 + 87);
  assert.equal(view.grid.tile(7, 2, 2), 0);
  assert.equal(view.pieces[2].cells.length, 9);
  assert.deepEqual(view.overlays.map(p => p.id), [1]);
  const audit = auditScenery();
  audit.add(2, grid);
  const rows = audit.report().rows;
  assert.equal(rows.find(r => r.source === 'tile event').treatment, 'shade');
  assert.equal(rows.find(r => r.sheet === '!Flame').treatment, 'original effect');
  for (const patch of [{ move_type: 1 }, { through: true }, { step_anime: true }, { list: [{ code: 201 }] }]) {
    const active = [{ ...events[0], pages: [{ ...page, ...patch }] }];
    const miss = marketView(grid, eventPieces(grid, active));
    assert.equal(miss.grid.tile(1, 0, 2), 768 + 37);
    assert.equal(miss.overlays.length, 0);
  }
});

test('shades on deep facades move their targets with the canvas or stand at terrace height', () => {
  const { grid, put } = market('地中海Tile_D');
  put(1, 0, 37, 2, 3);
  put(5, 0, 69, 3, 2);
  for (const t of [37, 38, 45, 46, 53, 54, 69, 70, 71, 77, 78, 79]) grid.flags[768 + t] = 16;
  const { pieces } = marketView(grid), models = [], props = [];
  addMarketProps(pieces, models, props, () => 0, T, x => x === 3 ? 9 : 11, x => x === 3);
  assert.deepEqual(props.map(p => [p.x, p.y, p.base]), [[2.5, 1, 9], [6, 2, 11]]);
  assert.equal(models[0].x, 3 * T);
  assert.deepEqual(props[0].targets.slice(0, 6).map(t => t[0]), [2, 2, 2, 3, 3, 3]);
  assert.equal(pieces[0].x, 1.5);
});

test('Winterbell chairs use four distinct facings and the feet of beds and tables stay out of the aisle', () => {
  const { grid, put } = market('地中海Tile_B');
  put(0, 0, 18, 2, 2);
  put(0, 2, 34, 2, 2);
  put(3, 0, 20, 2, 4);
  put(6, 0, 20, 2, 3);
  put(9, 0, 48, 2, 3);
  for (const t of [18, 19, 34, 35]) grid.flags[768 + t] = 16;
  for (const t of [44, 45, 56, 57, 64, 65]) grid.flags[768 + t] = 0;
  const { pieces } = marketView(grid);
  const models = [];
  addMarketProps(pieces, models, [], () => 0, T);
  assert.equal(new Set(models.filter(m => m.look.style === 'seaChair').map(m => m.id)).size, 4);
  assert.deepEqual(pieces.filter(p => p.style === 'seaBed').map(p => [p.depth, p.cells.length, p.feet.length]),
    [[3, 6, 6], [3, 8, 6]]);
  assert.deepEqual(pieces.find(p => p.style === 'seaTable').feet, [[9, 0], [10, 0]]);
});

test('the cap of a cemetery fence stays with its own foot', () => {
  const { grid, put } = market('TileD_exterior1');
  put(1, 0, 152, 3, 3);
  for (const t of [152, 153, 154, 160, 161, 162]) grid.flags[768 + t] = 16;
  const { pieces } = marketView(grid);
  assert.deepEqual(pieces.map(p => p.style), ['finial', 'picket', 'finial']);
  assert.deepEqual(pieces[1].feet, [[2, 2]]);
  assert.equal(pieces[1].cells.length, 3);
});

test('an inset bath has one owner and borrows only a fully enclosing floor in the render grid', () => {
  const { grid, put } = market('FW_Horror_Tile-C');
  put(3, 2, 154, 2);
  const i = grid.w * 2 + 3;
  grid.data[i] = grid.data[i + 1] = 0;
  const result = marketView(grid);
  assert.deepEqual(result.pieces.map(p => p.style), ['stainedBath']);
  assert.deepEqual(result.pieces[0].feet, [[3, 2], [4, 2]]);
  for (const x of [3, 4]) {
    assert.equal(result.grid.tile(x, 2, 0), 2432);
    assert.equal(result.grid.tile(x, 2, 2), 0);
    assert.equal(grid.tile(x, 2, 0), 0);
    assert.equal(grid.anyPassable(x, 2), false);
  }
  grid.data[i + grid.w] = 0;
  assert.equal(marketView(grid).pieces.length, 0);
});

test('each scenery drawing has one owner, a solid mesh, a physical surface and a finite broken remnant', () => {
  for (const [sheet, entries] of scenerySheets) for (const [first, w, h, style] of entries) {
    const { grid, put } = market(sheet, Math.max(6, h + 1));
    put(1, 1, first, w, h);
    if ((['do8', 'World_B', '食肉園 (7)', '名無しの森 (2)', '名無しの森 (3)'].includes(sheet) || style === 'strawWatcher') && style !== 'ribbonCasket') {
      for (let j = 0; j < h - (['hayWain', 'splitTrunk', 'shelfLog', 'ivyStump'].includes(style) ? 2 : 1); j++)
        for (let i = 0; i < w; i++) grid.flags[768 + first + j * 8 + i] = 16;
      if (style === 'fanPalm') grid.flags[768 + 197] = grid.flags[768 + 199] = 0;
      if (style === 'webArc') grid.flags[768 + 250] = 0;
      if (style === 'vineArc') grid.flags[768 + 238] = 0;
      if (style === 'rootHeap') for (const k of [5, 6, 7, 15]) grid.flags[768 + k] = 0;
    }
    // Match the overhead capital and the actual wall behind the upper shelves.
    if (style === 'courtColumn') grid.flags[768 + first] = grid.flags[768 + first + 8] = 16;
    if (['scholarCase', 'wardBooks', 'medicineCase'].includes(style)) for (const y of [1, 2]) for (let x = 1; x <= w; x++)
      grid.data[x + grid.w * y] = 6368;
    const original = grid.data.slice(), models = [], props = [];
    const { pieces } = marketView(grid);
    assert.deepEqual(pieces.map(p => p.style), [style], sheet + '/' + first);
    addMarketProps(pieces, models, props, () => 0.5, T);
    assert.equal(props[0].cells.length, w * h);
    assert.ok(props[0].feet.length);
    assert.equal(props[0].material, scenerySurface(style));
    assert.ok(Object.hasOwn(SURFACES, props[0].material));
    const { look } = models[0], model = propModel(look);
    assert.ok(model.high > 0 && model.wood.index.count > 0, style);
    for (const geo of [model.wood, wreckOf(model, look)]) {
      assert.ok(geo.attributes.position.count && geo.attributes.position.array.every(Number.isFinite), style);
      geo.dispose();
    }
    assert.deepEqual(grid.data, original);
  }
});

test('beds do not consume the adjoining one or partial drawings on a different sheet', () => {
  const { grid, put } = market('VXTileD');
  put(1, 1, 144, 1, 3); put(2, 1, 145, 1, 2); put(3, 1, 146);
  assert.deepEqual(marketView(grid).pieces.map(p => [p.style, p.cells.length]), [['blueBed', 2], ['greenBed', 3]]);
  assert.equal(marketView(grid).grid.tile(3, 1, 2), 768 + 146);
  grid.tileset.tileset_names[8] = 'Different';
  assert.equal(marketView(grid).pieces.length, 0);
});

test('crystals use the solid cliff top and a bookcase near the right edge stays one cell wide', () => {
  const { grid, put } = market('VXTileE');
  put(2, 1, 19, 1, 2);
  const models = [], props = [];
  addMarketProps(marketView(grid).pieces, models, props, () => 0, T, () => 2);
  assert.equal(models[0].y, 2 * T);
  assert.equal(props[0].base, 2);
  const room = market('VXTileD');
  room.put(10, 1, 129, 1, 2);
  assert.equal(marketView(room.grid).pieces[0].w, 1);
});

test('adjacent canopies stay independent and the gold booth keeps its opening', () => {
  const { grid, put } = market();
  put(0, 1, 196, 4, 4); put(4, 1, 192, 4, 4); put(8, 1, 224, 4, 4);
  put(8, 1, 75);
  const original = grid.data.slice(), view = marketView(grid);
  assert.deepEqual(view.pieces.map(p => [p.style, p.cells.length, p.feet.length]),
    [['gold', 16, 14], ['white', 16, 16], ['red', 15, 12]]);
  assert.equal(view.grid.tile(8, 1, 2), 768 + 75);
  assert.equal(view.grid.tile(4, 4, 2), 0);
  assert.equal(view.grid.anyPassable(4, 4), true);
  assert.equal(view.grid.passage(4, 4, 1, [4352]), false);
  assert.equal(grid.anyPassable(4, 4), false);
  assert.equal(grid.anyPassable(2, 3), true);
  assert.equal(view.pieces[0].feet.some(([x, y]) => x === 2 && y === 3), false);
  assert.deepEqual(grid.data, original);
});

test('only match complete drawings on their own sheet and leave real walls behind them', () => {
  const other = market('Other');
  other.put(0, 1, 192, 4, 4);
  assert.equal(marketView(other.grid).grid, other.grid);
  const { grid, put } = market();
  put(1, 1, 196, 4, 4); put(1, 1, 74);
  put(5, 1, 193, 3, 4);
  assert.equal(marketView(grid).grid, grid);
  const edge = market();
  edge.put(0, 1, 193, 3, 4);
  edge.grid.data[edge.grid.w + 1] = 4352;
  const { pieces, grid: view } = marketView(edge.grid);
  assert.equal(pieces.length, 1);
  assert.equal(pieces[0].depth, 3);
  assert.equal(pieces[0].feet.length, 9);
  assert.equal(view.tile(1, 1, 0), 4352);
  assert.equal(view.anyPassable(1, 1), false);
});

test('near, far and shadow instances hide and restore together without losing the next stall', t => {
  const { grid, put } = market();
  put(0, 1, 172, 4, 3); put(4, 1, 172, 4, 3); put(8, 1, 80, 2, 2);
  const models = [], props = [];
  addMarketProps(marketView(grid).pieces, models, props, () => 0, T);
  const grove = plant(models);
  t.after(() => grove.dispose());
  const [crate, first, second] = props.map(p => grove.at.get(p.stands));
  assert.equal(crate.look.style, 'crate');
  assert.equal(first.model.wood, second.model.wood);
  assert.equal(first.size, 1);
  assert.equal(first.turn, 0);
  const geometry = first.model.wood;
  assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  assert.ok(geometry.boundingBox.max.x >= 2 * T && geometry.boundingBox.max.y > 3);
  const matrices = obj => obj.parts.map(({ seat, i }) => seat.instanceMatrix.array.slice(16 * i, 16 * i + 16));
  const before = matrices(first), neighbor = matrices(second);
  assert.equal(before.length, 3);
  for (const part of first.parts) hidePart(part);
  assert.ok(matrices(first).every(m => !m.some(Boolean)));
  assert.deepEqual(matrices(second), neighbor);
  for (const part of first.parts) showPart(part);
  assert.deepEqual(matrices(first), before);
});

test('boats retain their orientation, the overlapping fish and the eastern map edge', () => {
  const { grid, put } = market();
  put(0, 1, 129, 3, 2); put(0, 2, 6);
  put(4, 1, 132, 2, 3); put(10, 1, 129, 2, 2);
  const view = marketView(grid), models = [];
  assert.equal(view.grid.tile(0, 2, 2), 768 + 6);
  assert.deepEqual(view.pieces.map(p => p.cells.length), [5, 4, 6]);
  addMarketProps(view.pieces, models, [], () => 0, T);
  const boxes = models.map(m => propModel(m.look).wood.boundingBox.max);
  assert.ok(boxes[0].x > boxes[0].z);
  assert.ok(boxes[1].x <= T);
  assert.ok(boxes[2].z > boxes[2].x);
});

test('other waterfront sheets keep blocked water, roof support, cropped skiffs and loose cargo', () => {
  const { grid, put } = market('mapc_01');
  put(1, 1, 29, 3, 2); put(5, 1, 29, 3, 2); put(9, 1, 112, 2, 2);
  grid.flags[2432] = 15;
  grid.flags[4400] = 15;
  for (const y of [1, 2]) grid.data.fill(4400, y * grid.w + 5, y * grid.w + 8);
  const view = marketView(grid), models = [];
  assert.deepEqual(view.pieces.map(p => p.style), ['boat', 'boat']);
  assert.ok(!view.grid.anyPassable(1, 2));
  assert.equal(view.grid.tile(1, 2, 0), 2432);
  assert.equal(view.grid.tile(5, 2, 0), 4400);
  assert.equal(view.grid.tile(9, 2, 2), 768 + 120);
  addMarketProps(view.pieces, models, [], () => 0, T, x => x === 5 ? 2 : 0);
  assert.deepEqual(models.map(m => m.y), [0, 2 * T]);
  const edge = market();
  edge.put(0, 0, 140, 2, 2); edge.put(3, 1, 140, 2, 2);
  assert.deepEqual(marketView(edge.grid).pieces.map(p => p.cells.length), [4]);
});

test('a book tower collects its irregular overlay but leaves the pile behind it and uses the table height', () => {
  const { grid, put } = market(LIBRARY_ART);
  put(2, 0, 42);
  put(2, 1, 11);
  put(2, 2, 44);
  put(2, 3, 59);
  grid.flags[768 + 11] = grid.flags[768 + 44] = 16;
  const view = marketView(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['books', 'bookTower']);
  assert.deepEqual(view.pieces[1].cells, [[2, 3], [2, 2], [2, 1]]);
  assert.deepEqual(view.pieces[1].feet, [[2, 3]]);
  const props = [];
  addMarketProps(view.pieces, [], props, () => 0, T, (x, y) => y === 3 ? 0.68 : 0);
  assert.deepEqual(props.map(p => p.base), [0, 0.68]);
});

test('single rail overlays sit on the taller wall and leave the approach and floor grates alone', () => {
  for (const [name, k, wall, style] of [['mapc_01', 226, 5794, 'deckEdge'], ['オイスターＣ', 182, 7954, 'reefEdge']]) {
    const { grid, put } = market(name);
    put(3, 1, k);
    put(4, 1, k);
    grid.flags[768 + k] = 16;
    grid.data[grid.w * 2 + 3] = wall;
    grid.flags[wall] = 15;
    const view = marketView(grid), props = [], models = [];
    assert.deepEqual(view.pieces.map(p => p.style), [style]);
    assert.ok(view.grid.anyPassable(3, 1));
    assert.equal(view.grid.tile(4, 1, 2), 768 + k);
    addMarketProps(view.pieces, models, props, () => 0, T, (x, y) => y === 2 ? 6 : 0);
    assert.equal(props[0].base, 6);
    assert.ok(props[0].overheadOnly);
    assert.deepEqual(props[0].supports, [[3, 2]]);
    assert.equal(props[0].targets.length, 3);
    assert.equal(models[0].look.style, style);
  }
});

test('a shortened lookout rests at the deck edge and cannot open a path over a void', () => {
  const { grid, put } = market('mapc_01');
  grid.data.fill(0, 0, grid.w * 4);
  put(3, 0, 69, 2, 2);
  put(2, 2, 84, 4, 2);
  for (const k of [69, 70, 84, 85, 86, 87, 92, 93, 94, 95]) grid.flags[768 + k] = 16;
  const view = marketView(grid), props = [], models = [];
  addMarketProps(view.pieces, models, props, () => 0, T);
  assert.equal(models[0].look.style, 'deckLookout');
  assert.equal(props[0].cells.length, 12);
  assert.ok(props[0].overheadOnly && props[0].hung);
  assert.deepEqual(props[0].targets, [[2, 3], [3, 3], [4, 3], [5, 3]]);
  assert.ok(!view.grid.anyPassable(2, 3));
  grid.data[3 * grid.w + 3] = 2432;
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'deckLookout'));
});

test('transparent padding belongs to the basket, including a mast cropped at the map boundary', () => {
  const { grid, put } = market('mapc_01');
  grid.data.fill(0, 0, grid.w * 4);
  put(3, 0, 69, 2);
  put(3, 1, 77, 3);
  put(2, 2, 84, 4, 2);
  for (const k of [69, 70, 84, 85, 86, 87, 92, 93, 94, 95]) grid.flags[768 + k] = 16;
  const view = marketView(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['deckLookout']);
  assert.equal(view.grid.tile(5, 1, 2), 0);
  const roof = market('mapc_01');
  roof.grid.data.fill(5408, 0, roof.grid.w * 6);
  roof.grid.flags[5408] = 15;
  roof.put(0, 0, 69, 2);
  roof.put(0, 1, 77, 3, 5);
  roof.put(3, 1, 79);
  const cropped = marketView(roof.grid);
  assert.deepEqual(cropped.pieces.map(p => p.style), ['lookout']);
  assert.equal(cropped.pieces[0].cells.length, 17);
  assert.equal(cropped.grid.tile(3, 1, 2), 847);
  const props = [];
  addMarketProps(cropped.pieces, [], props, () => 0, T, () => 3);
  assert.equal(props[0].base, 3);
  assert.ok(props[0].overheadOnly);
  assert.ok(!cropped.grid.anyPassable(1, 5));
});

test('ship rails preserve a walkable ladder and water, and stacked cargo breaks by box', () => {
  const { grid, put } = market('mapc_01');
  put(2, 1, 156, 1, 2);
  put(3, 1, 153, 1, 3);
  put(4, 1, 129, 1, 2);
  for (const y of [1, 2]) grid.data[y * grid.w + 4] = 2576;
  grid.flags[2576] = 15;
  for (const k of [153, 161, 169]) grid.flags[768 + k] = 0;
  put(7, 1, 206);
  put(7, 2, 206, 1, 2);
  grid.flags[768 + 214] = 15;
  put(9, 1, 226);
  let view = marketView(grid);
  assert.equal(view.pieces.find(p => p.style === 'deckWall').feet.length, 2);
  assert.ok(view.pieces.find(p => p.style === 'portRail').guard);
  assert.ok(!view.grid.anyPassable(4, 1));
  assert.equal(view.pieces.filter(p => p.style === 'crate').length, 2);
  assert.ok(!view.pieces.some(p => p.style === 'deckLadder'));
  for (const y of [1, 2, 3]) assert.ok(view.grid.anyPassable(3, y));
  for (const k of [161, 169]) grid.flags[768 + k] = 15;
  view = marketView(grid);
  assert.deepEqual(view.pieces.find(p => p.style === 'deckLadder').feet, [[3, 2], [3, 3]]);
  const models = [];
  addMarketProps(view.pieces, models, [], () => 0, T);
  for (const { look } of models) {
    const m = propModel(look);
    for (const g of [m.wood, wreckOf(m, look)]) {
      assert.ok(g.attributes.position.count && g.attributes.position.array.every(Number.isFinite), look.style);
      g.dispose();
    }
  }
});

test('a sail partition includes the central mast and all eight blocked feet', () => {
  const { grid, put } = market('mapc_01');
  put(1, 1, 184, 8, 2);
  for (let k = 184; k <= 191; k++) if (k !== 187) grid.flags[768 + k] = 16;
  const { pieces } = marketView(grid);
  assert.equal(pieces.length, 1);
  assert.equal(pieces[0].style, 'sailScreen');
  assert.equal(pieces[0].feet.length, 9);
  assert.ok(grid.anyPassable(3, 1) && !grid.anyPassable(4, 1));
  grid.flags[768 + 193] = 0;
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'sailScreen'));
});

test('furled sails and the gangway end retain deck passage and leave orphan tiles alone', () => {
  const { grid, put } = market('mapc_01');
  put(1, 0, 188, 4, 2);
  put(6, 0, 47, 1, 4);
  put(8, 0, 190);
  for (const t of [188, 189, 190, 191, 196, 197, 198, 199, 71]) grid.flags[768 + t] = 16;
  const view = marketView(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['deckDrape', 'gangway']);
  assert.equal(view.grid.tile(8, 0, 2), 768 + 190);
  assert.equal(view.grid.tile(6, 3, 2), 0);
  assert.equal(view.pieces[1].feet.length, 3);
  for (const [x, y] of [...view.pieces[0].cells, [6, 3]]) {
    assert.ok(grid.anyPassable(x, y) && view.grid.anyPassable(x, y));
  }
  const props = [];
  addMarketProps(view.pieces, [], props, () => 0, T);
  assert.equal(props[0].targets.length, 4);
  assert.ok(props[0].targets.every(([, , low]) => low > 2));
});

test('the canopy spans open ground, leaves wall and counter intact and only occupies its posts', () => {
  const { grid, put } = market('VXTileC');
  for (let x = 1; x <= 7; x++) {
    put(x, 0, 198, 1, 2);
    grid.data[x] = grid.data[x + grid.w] = 4352;
    if (x === 1 || x === 7) put(x, 2, 214, 1, 2);
    else put(x, 2, 230);
  }
  grid.flags[768 + 214] = 15; grid.flags[768 + 230] = 16;
  put(4, 3, 120);
  const before = grid.data.slice(), view = marketView(grid);
  assert.equal(view.pieces.length, 1);
  const [p] = view.pieces;
  assert.deepEqual([p.style, p.w, p.depth], ['stripedCanopy', 7, 2]);
  assert.deepEqual(p.feet, [[1, 3], [1, 2], [7, 3], [7, 2]]);
  assert.equal(view.grid.tile(1, 0, 0), 4352);
  assert.equal(view.grid.tile(4, 3, 2), 768 + 120);
  assert.ok(view.grid.anyPassable(3, 2) && grid.anyPassable(3, 2));
  assert.deepEqual(grid.data, before);
  const models = [], props = [];
  addMarketProps(view.pieces, models, props, () => 0, T);
  assert.ok(props[0].targets.some(([x, y, low, high]) => x === 4 && y === 3 && low > 2 && high > 2.7));
  assert.ok(!props[0].feet.some(([x]) => x === 4));
  const built = propModel(models[0].look);
  assert.ok(built.high > 3 && built.wood.attributes.position.array.every(Number.isFinite));
  built.wood.dispose();
  put(6, 1, 18);
  assert.equal(marketView(grid).pieces.length, 0);
});

test('the White Gate bell only replaces a complete set of inert active pages and never owns passage', () => {
  const { grid, put } = market('雪国 (1)', 10);
  const point = t => [1 + t % 8, (t >> 3) - 1];
  for (const t of [12, 13, 20, 21, 54, 59, 60, 62]) {
    put(...point(t), t);
    grid.flags[768 + t] = t === 54 ? 16 : 0;
  }
  put(3, 9, 82); put(8, 9, 87);
  const pages = [19, 20, 21, 22, 27, 28, 29, 30, 35, 36, 37, 38, 43, 44, 45, 46, 52, 53, 60, 61];
  const events = pages.map(t => {
    const [x, y] = point(t);
    return { id: t, x, y, pages: [{ through: true, priority_type: 2, move_type: 0,
      graphic: { tile_id: 768 + t }, list: [{ code: 0 }] }] };
  });
  const view = marketView(grid, eventPieces(grid, events)), models = [], props = [];
  assert.equal(view.overlays.length, 20);
  assert.equal(view.pieces.length, 1);
  assert.equal(view.grid.tile(5, 0, 2), 0);
  assert.equal(grid.tile(5, 0, 2), 780);
  addMarketProps(view.pieces, models, props, () => 0, T);
  const [bell] = props;
  assert.ok(bell.overheadOnly);
  assert.deepEqual(bell.supports, [[3, 9], [8, 9]]);
  for (const t of [83, 86]) put(...point(t), t);
  for (const t of [83, 86]) grid.flags[768 + t] = 0;
  const shadows = [67, 68, 69, 70, 75, 76, 77, 78, 84, 85].map(t => {
    const [x, y] = point(t);
    return { id: t, x, y, pages: [{ through: true, priority_type: 0, move_type: 0,
      graphic: { tile_id: 768 + t }, list: [{ code: 0 }] }] };
  });
  const combined = marketView(grid, eventPieces(grid, events.concat(shadows)));
  assert.equal(combined.overlays.length, 30);
  assert.equal(combined.grid.tile(4, 9, 2), 0);
  assert.equal(marketView(grid, eventPieces(grid, events.concat(shadows.slice(1)))).overlays.length, 20);
  assert.ok(bell.cols.every(col => col.length === 6 && col.some(Boolean)));
  assert.ok(bell.targets.every(([, y, low]) => y === 9 && low > 4));
  const geometry = propModel(models[0].look).wood;
  assert.ok(geometry.boundingBox.min.y > 4 && geometry.boundingBox.max.y < 8.1);
  geometry.dispose();
  for (const change of [{ step_anime: true }, { move_type: 1 }, { list: [{ code: 201 }] },
    { graphic: { tile_id: 716 }, priority_type: 1, through: false }]) {
    const active = eventPieces(grid, events, e => e.id === 53 ? { ...e.pages[0], ...change } : e.pages[0]);
    const miss = marketView(grid, active);
    assert.equal(miss.grid, grid);
    assert.equal(miss.pieces.length, 0);
  }
});

function tilePages(rows, priorities, x = 2, y = 1) {
  return rows.flatMap((row, j) => row.flatMap((t, i) => t == null ? [] : [{
    x: x + i, y: y + j, id: j * 10 + i + 1, pages: [{ graphic: { tile_id: 768 + t },
      priority_type: priorities[j], move_type: 0, list: [{ code: 0 }] }],
  }]));
}

test('the tent and the hoist under its event half retain independent support and damage', () => {
  const { grid, put } = market('ウィンターベル (7)');
  put(2, 1, 189, 3, 4);
  put(4, 1, 110, 2, 1);
  put(5, 2, 119, 1, 2);
  const events = tilePages([[118], [126]], [1, 1], 4, 2);
  const pieces = marketView(grid, eventPieces(grid, events)).pieces;
  const models = [], props = [];
  addMarketProps(pieces, models, props, () => 0, T);
  assert.equal(props.length, 2);
  const tent = props.find(p => p.eventTiles), hoist = props.find(p => !p.eventTiles);
  assert.equal(tent.eventTiles.length, 2);
  assert.deepEqual(tent.feet, [[5, 3], [5, 2]]);
  assert.equal(tent.targets.length, 4);
  assert.ok(hoist.cells.some(([a, b]) => a === 4 && b === 2));
  assert.ok(!hoist.cells.some(([a, b]) => a === 4 && b === 1));
  const geo = propModel(models.find(m => m.look.style === 'ridgeTent').look).wood;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) > 2) assert.ok(Math.abs(pos.getX(i)) < 0.4);
  geo.dispose();
});

test('ship mast leaves its apron and overhead space walkable and rejects an incomplete drawing', () => {
  const { grid, put } = market('PirateShipInsideD_set', 12);
  put(4, 1, 141, 2, 5);
  put(3, 6, 180, 4, 4);
  const flags = grid.tileset.flags.data;
  for (const first of [141, 149, 157]) flags.fill(16, 768 + first, 768 + first + 2);
  flags.fill(0, 768 + 204, 768 + 208);
  const view = marketView(grid);
  const mast = view.pieces.find(p => p.style === 'holdMast');
  assert.equal(mast.feet.length, 16);
  assert.equal(mast.cells.length, 26);
  assert.ok(mast.feet.every(([, y]) => y >= 4 && y <= 8));
  assert.ok(view.grid.anyPassable(4, 9) && view.grid.anyPassable(4, 1));
  put(4, 2, 13);
  assert.equal(marketView(grid).pieces.length, 0);
});

test('pier rails follow the walkable deck, with event posts independent of the underlying hull', () => {
  const { grid, put } = market('PirateShipInv-Cove');
  put(3, 1, 109, 1, 3);
  put(2, 2, 117);
  grid.tileset.flags.data[768 + 117] = 0;
  const events = tilePages([[105], [null], [121]], [1, 0, 1]);
  const draw = () => marketView(grid, eventPieces(grid, events)).pieces;
  assert.deepEqual([...bridgeSides(grid).values()].map(e => e.dy), [1, -1]);
  const props = [];
  addMarketProps(draw(), [], props, (_, y) => y, T);
  assert.deepEqual(props.map(p => p.base), [2, 2]);
  assert.ok(props.every(p => p.overheadOnly && p.eventTiles.length === 1));
  grid.tileset.flags.data[768 + 117] = 15;
  assert.equal(draw().length + bridgeSides(grid).size, 0);
});

test('wreck, twin lantern, knife and fallen wood target the appropriate ground rows', () => {
  for (const [name, rows, priority, first, w, h, style, count] of [
    ['オイスターＢ', [[132, 133, 134, 135]], 2, 140, 4, 2, 'wreckRight', 8],
    ['ラドウィッジ下層 (3)', [[212]], 1, 220, 1, 2, 'twinLantern', 1],
    ['6896940', [[103], [111]], 1, 0, 0, 0, 'lostKnife', 1],
    ['名無しの森', [[160, 161]], 0, 0, 0, 0, 'fallenTrunk', 2],
  ]) {
    const { grid, put } = market(name);
    put(2, 2, first, w, h);
    const events = tilePages(rows, rows.map(() => priority));
    const pieces = marketView(grid, eventPieces(grid, events)).pieces, props = [];
    addMarketProps(pieces, [], props, () => 0, T);
    assert.equal(pieces[0]?.style, style);
    assert.equal(props[0].eventTiles.length, events.length);
    assert.equal(props[0].targets.length, count);
    events[0].pages[0].list.unshift({ code: 201 });
    assert.ok(!marketView(grid, eventPieces(grid, events)).pieces.some(p => p.pages));
  }
});

test('noticeboard trim requires two talking posts and never takes their event IDs', () => {
  const { grid } = market('クイーン・ランド (3)');
  const events = tilePages([[36, 37], [44, 45]], [1, 1]);
  for (const e of events.slice(2)) e.pages[0].list.unshift({ code: 101 }, { code: 401 });
  const draw = () => marketView(grid, eventPieces(grid, events)).pieces;
  const props = [];
  addMarketProps(draw(), [], props, () => 0, T);
  assert.deepEqual(props[0].eventTiles.map(p => p.id), [1, 2]);
  assert.deepEqual(props[0].targets, [[2, 2, 1.77, 2.29], [3, 2, 1.77, 2.29]]);
  events[2].pages[0].list.unshift({ code: 102 });
  assert.equal(draw().length, 0);
});

test('a gate may span two sheets but must never take a scripted encounter as a post', () => {
  const { grid } = market('Rural_TileD');
  grid.tileset.tileset_names[7] = 'Rural_TileC';
  const ev = tilePages([[245], [165]], [2, 1]);
  const draw = () => marketView(grid, eventPieces(grid, ev)).pieces;
  assert.equal(draw().length, 0);
  ev[0].pages[0].graphic.tile_id = 512 + 245;
  assert.equal(draw()[0].style, 'stakeGate');
  ev[1].pages[0].move_route = { list: [{ code: 45, parameters: ['enable_symbol_encount(2)'] }] };
  assert.equal(draw().length, 0);
  grid.map.events = new Map(ev.map(e => [e.id, e]));
  const audit = auditScenery();
  audit.add(39, grid);
  assert.ok(audit.report().rows.some(r => r.treatment === 'enemy event' && r.frame === 165));
});

test('a quill and counter share a target and the lamp shade leaves its background untouched', () => {
  const { grid, put } = market('かぼちゃの家Ｂ');
  put(2, 1, 73);
  const ev = tilePages([[94]], [1]);
  const desk = marketView(grid, eventPieces(grid, ev));
  assert.deepEqual(desk.pieces.map(p => p.style), ['writingDesk']);
  assert.ok(desk.pieces[0].fixedFeet);
  assert.equal(desk.grid.tile(2, 1, 2), 0);
  assert.equal(marketView(grid).pieces[0].style, 'counterBay');
  const room = market('地中海Tile_B');
  room.put(2, 1, 100);
  room.put(2, 2, 40);
  const shade = tilePages([[32]], [2]);
  const light = marketView(room.grid, eventPieces(room.grid, shade));
  assert.deepEqual(light.pieces.find(p => p.style === 'seaLamp').feet, [[2, 2]]);
  assert.deepEqual(light.pieces.find(p => p.style === 'sofaLeft').feet, [[2, 1]]);
});

test('overhead planks require a complete span and leave the path below them alone', () => {
  const { grid } = market('ウィンターベル (7)', 8);
  const draw = events => marketView(grid, eventPieces(grid, events)).pieces;
  const wide = tilePages(Array(4).fill([11, 12, 13]), [2, 2, 2, 2]);
  const narrow = tilePages([[12], [12], [12]], [2, 2, 2]);
  narrow[2].pages[0].through = true;
  for (const [events, style] of [[wide, 'snowSpan'], [narrow, 'snowWalk']]) {
    const pieces = draw(events), props = [];
    assert.deepEqual(pieces.map(p => p.style), [style]);
    addMarketProps(pieces, [], props, () => 0, T, () => 3);
    assert.ok(props[0].overheadOnly && props[0].hung && props[0].base * T > 2.4);
    assert.equal(props[0].targets.length, events.length);
    assert.equal(draw(events.slice(1)).length, 0);
  }
  assert.equal(draw(wide.filter(e => e.x === 3)).length, 0);
  narrow[1].pages[0].list.unshift({ code: 201 });
  assert.equal(draw(narrow).length, 0);
});

test('pond water lies flat only between matching bank and surface frames with unchanged passage', () => {
  for (const [name, bank, surface] of [['do8', 121, 129], ['名無しの森', 113, 81]]) {
    const { grid, put } = market(name);
    put(1, 1, bank);
    put(1, 2, surface);
    const check = y => pondSurface(grid, 1, y, grid.tile(1, y, 2));
    assert.equal(check(2), false);
    put(1, 3, surface);
    assert.ok(check(2) && check(3));
    assert.equal(grid.anyPassable(1, 2), false);
    put(1, 1, bank - 1);
    assert.ok(!check(2) && !check(3));
  }
});

test('university gate accepts comments but never consumes an actor, dialogue or incomplete span', () => {
  const { grid } = market('TileD_exterior1');
  const gate = tilePages([[128, 129, 130], [136, 137, 138], [144, 145, 146]], [2, 2, 1]);
  const draw = events => marketView(grid, eventPieces(grid, events)).pieces;
  const page = gate[2].pages[0];
  page.list.unshift({ code: 108 }, { code: 408 });
  assert.deepEqual(draw(gate).map(p => [p.style, p.pages.length]), [['collegeGate', 9]]);
  assert.equal(draw(gate.slice(1)).length, 0);
  page.move_type = 1;
  assert.equal(draw(gate).length, 0);
  page.move_type = 0;
  page.list.unshift({ code: 101 });
  assert.equal(draw(gate).length, 0);
});

test('adjacent royal seats keep separate owners and a hittable centre cushion', () => {
  const { grid, put } = market('Inside_B');
  put(0, 1, 181, 3, 2);
  const events = tilePages([[181, 182, 183], [189, 190, 191]], [1, 1]);
  for (const e of events) if (e.x === 3) e.pages[0].priority_type = 0;
  const view = marketView(grid, eventPieces(grid, events)), props = [], models = [];
  addMarketProps(view.pieces, models, props, () => 0, T);
  assert.deepEqual(models.map(m => m.look.style), ['throne', 'throne']);
  assert.notEqual(props[0].stands, props[1].stands);
  const seat = props.find(p => p.eventTiles);
  assert.deepEqual(seat.targets, [[2, 2], [3, 2], [4, 2]]);
  assert.equal(seat.eventTiles.length, 6);
  assert.ok(seat.overheadOnly);
});

test('mansion drawings must match the original chain, base and shadow before merging', () => {
  const { grid, put } = market('evilcastle_B');
  grid.tileset.tileset_names[7] = 'evilcastle_E';
  const events = tilePages([[57, 58], [65, 66]], [1, 1]);
  for (let i = 0; i < 2; i++) events.push({ x: 2 + i, y: 0, id: 41 + i,
    pages: [{ graphic: { tile_id: 512 + 24 + i }, priority_type: 1, move_type: 0, list: [{ code: 0 }] }] });
  put(2, 3, 73, 2, 2);
  const view = () => marketView(grid, eventPieces(grid, events));
  const cage = view().pieces.find(p => p.style === 'ironCage');
  assert.equal(cage.pages.length, 6);
  assert.equal(cage.cells.length, 10);
  assert.deepEqual(cage.feet, [[2, 3], [3, 3]]);
  assert.equal(view().grid.tile(2, 4, 2), 0);
  events.pop();
  assert.equal(view().grid.tile(2, 4, 2), 768 + 81);
  assert.ok(!view().pieces.some(p => p.style === 'ironCage'));
});

test('ward cots leave their underlying wall and void intact', () => {
  const { grid, put } = market('FW_Horror_Tile-C');
  for (const x of [1, 3]) {
    put(x, 1, 83, 1, 2);
    grid.data[grid.w + x] = grid.data[2 * grid.w + x] = x === 1 ? 7088 : 0;
  }
  const view = marketView(grid), props = [];
  addMarketProps(view.pieces, [], props, () => -3, T);
  assert.deepEqual(view.pieces.map(p => p.style).sort(), ['foldedCot', 'hospitalBed']);
  assert.deepEqual(props.find(p => p.hung).supports, [[1, 2]]);
  assert.equal(view.grid.tile(1, 2, 0), 7088);
  assert.equal(view.grid.tile(3, 2, 0), 0);
});

test('cathedral sculptures cross the sheet seam and a replacement picture gets independent damage', () => {
  const { grid } = market('リポン3');
  const priorities = [2, 2, 1, 1];
  const first = tilePages([[6, 7, null], [14, 15, 136], [22, 23, 144], [30, 31, 152]], priorities);
  const second = tilePages([[132, 133, 134], [140, 141, 142], [148, 149, 150], [30, 31, 158]], priorities);
  const events = second.map(e => ({ ...e, pages: [
    first.find(a => a.id === e.id)?.pages[0] || { graphic: { tile_id: 0 } },
    { ...e.pages[0], condition: { switch1_valid: true } },
  ] }));
  const draw = index => {
    const view = marketView(grid, eventPieces(grid, events, e => e.pages[index]));
    const props = [], models = [];
    addMarketProps(view.pieces, models, props, () => 0, T);
    const shape = propModel(models[0].look);
    assert.ok(shape.high > 5 && shape.wood.boundingBox.min.y >= 0);
    shape.wood.dispose();
    assert.equal(props[0].targets.length, 6);
    assert.equal(props[0].material, 'stone');
    assert.equal(view.overlays.length, index ? 12 : 11);
    return [models[0].look.style, props[0].eventKey];
  };
  const before = draw(0), after = draw(1);
  assert.equal(before[0], 'dragonStatue');
  assert.equal(after[0], 'serpentStatue');
  assert.notEqual(before[1], after[1]);
  grid.map.events = new Map(events.map(e => [e.id, e]));
  const audit = auditScenery();
  audit.add(34, grid);
  const counts = {};
  for (const r of audit.report().rows) counts[r.treatment] = (counts[r.treatment] || 0) + r.count;
  assert.deepEqual(counts, { dragonStatue: 11, 'serpentStatue alternate candidate': 12 });
  for (const patch of [{ through: true }, { step_anime: true }, { move_type: 1 }, { priority_type: 0 },
    { list: [{ code: 201 }] }, { graphic: { tile_id: 0 } }]) {
    const active = eventPieces(grid, first, e => e.id === 11 ? { ...e.pages[0], ...patch } : e.pages[0]);
    assert.equal(marketView(grid, active).pieces.length, 0);
  }
  first.push({ id: 600, x: 0, y: 0, pages: [{ list: [{ code: 205, parameters: [11, { list: [{ code: 2 }] }] }] }] });
  assert.equal(marketView(grid, eventPieces(grid, first)).pieces.length, 0);
});

test('a scripted snow arch takes the two corner tiles only with the complete set of matching pages', () => {
  const { grid, put } = market('ウィンターベル (1)');
  put(2, 1, 128);
  const closed = tilePages([[null, 129, null], [136, 137, 138], [144, 145, 146]], [2, 2, 1]);
  const opened = tilePages([[null, 132, null], [139, 140, 141], [147, null, 149]], [2, 2, 1]);
  for (const e of opened) if (e.x === 3) e.pages[0].priority_type = 0;
  const draw = events => marketView(grid, eventPieces(grid, events));
  assert.equal(draw(closed).grid.tile(2, 1, 2), 768 + 128);
  put(4, 1, 130);
  for (const events of [opened, closed]) {
    const view = draw(events), props = [];
    assert.equal(view.grid.tile(2, 1, 2), 0);
    assert.equal(view.grid.tile(4, 1, 2), 0);
    assert.equal(grid.tile(4, 1, 2), 768 + 130);
    assert.equal(view.overlays.length, events.length);
    addMarketProps(view.pieces, [], props, () => 0, T);
    const centre = props[0].targets.find(([x]) => x === 3);
    assert.equal(centre[2] || 0, events === opened ? 2.69 : 0);
  }
  assert.ok(!draw(closed.slice(1)).overlays?.length);
});

test('a six-row chapel takes hits on its full footprint, and moving or scripted bars retain original art', () => {
  const { grid } = market('Rural_TileD', 8);
  const events = tilePages(Array.from({ length: 6 }, (_, j) => Array.from({ length: 6 }, (_, i) => 8 * j + i)),
    [1, 1, 1, 1, 1, 1]);
  const view = marketView(grid, eventPieces(grid, events)), models = [], props = [];
  addMarketProps(view.pieces, models, props, () => 0, T);
  assert.equal(props[0].targets.length, 36);
  assert.equal(props[0].eventTiles.length, 36);
  assert.equal(props[0].y, 3.5);
  assert.equal(models[0].look.style, 'logChapel');
  const inside = market('Inside_B').grid, bars = tilePages([[244], [252]], [1, 1]);
  assert.equal(marketView(inside, eventPieces(inside, bars)).pieces[0].style, 'bars');
  for (const e of bars) e.pages[0].condition = { variable_valid: true };
  inside.map.events = new Map(bars.map(e => [e.id, e]));
  assert.equal(eventPieces(inside, bars).size, 0);
  const audit = auditScenery();
  audit.add(363, inside);
  assert.ok(audit.report().rows.every(r => r.treatment === 'bars alternate candidate'));
  bars[1].pages[0].list = [{ code: 102 }, { code: 205, parameters: [0, { list: [{ code: 1 }] }] }];
  assert.ok(!marketView(inside, eventPieces(inside, bars, e => e.pages[0])).overlays?.length);
});

test('snowmen assembled from inert events keep underlying tree tiles, page ids and cropped edges', () => {
  const { grid, put } = market('雪国 (4)');
  grid.tileset.tileset_names[6] = '雪国 (2)';
  grid.data[2 * grid.w * grid.h + 3 * grid.w + 3] = 256 + 17;
  const events = [4, 5, 12, 13, 20, 21].map(t => ({ id: t, x: 2 + (t & 1), y: 1 + (t >> 3),
    pages: [{ graphic: { tile_id: 768 + t }, list: [{ code: 0 }], priority_type: 1, move_type: 0 }] }));
  const assemble = active => marketView(grid, eventPieces(grid, active));
  const view = assemble(events);
  assert.equal(view.grid.tile(3, 3, 2), 256 + 17);
  assert.equal(view.overlays.length, 6);
  const props = [];
  addMarketProps(view.pieces, [], props, () => 1.5, T);
  assert.equal(props[0].base, 1.5);
  assert.ok(props[0].overheadOnly);
  assert.equal(props[0].eventTiles.length, 6);
  assert.equal(assemble(events.slice(0, 5)).overlays.length, 5);
  assert.equal(assemble(events.slice(1)).pieces.length, 0);
  events[0].pages.push({ ...events[0].pages[0], list: [{ code: 201 }] });
  assert.equal(assemble(events).pieces.length, 0);
  const edge = events.filter(e => !(e.id & 1)).map(e => ({ ...e, x: grid.w - 1, pages: e.pages.slice(0, 1) }));
  assert.equal(assemble(edge).pieces[0].w, 1);
});

test('the passable centre of a snow arch can be hit only above the player', () => {
  const { grid, put } = market('ウィンターベル (1)');
  put(1, 1, 131, 3, 3);
  for (const t of [131, 132, 133, 139, 141]) grid.flags[768 + t] = 16;
  for (const t of [140, 148]) grid.flags[768 + t] = 0;
  const props = [];
  addMarketProps(marketView(grid).pieces, [], props, () => 0, T);
  assert.deepEqual(props[0].feet, [[1, 3], [3, 3]]);
  assert.equal(props[0].targets.find(([x]) => x === 2)[2], 2.69);
});

test('winter turrets match across sheet halves and never span walkable cells', () => {
  const { grid, put } = market('雪国 (1)', 10);
  for (const [x, t] of [24, 25, 26, 31, 152, 153].entries()) put(x, 2, t, 1, 8);
  const panels = new Map();
  winterTowers(grid, panels, () => true);
  assert.equal(panels.size, 48);
  assert.notEqual(panels.get(2 + 2 * grid.w).run, panels.get(3 + 2 * grid.w).run);
  panels.clear();
  grid.flags[768 + 152] = 0;
  winterTowers(grid, panels, () => true);
  assert.equal(panels.size, 24);
});

test('mixed townhouse drawings keep their ground doors, stop at passages and share a ridge', () => {
  const { grid, put } = market('City_TileD');
  const names = grid.tileset.tileset_names;
  names[6] = 'City_TileC';
  put(2, 0, 2, 5, 2);
  for (let i = 0; i < 2 * grid.w; i++) {
    const k = grid.w * grid.h * 2 + i;
    if (!grid.data[k]) continue;
    grid.data[k] -= 512;
    grid.flags[grid.data[k]] = 15;
  }
  put(2, 2, 64, 5, 2);
  put(2, 4, 64, 5, 2);
  grid.flags[256 + 4] = 0;
  const panels = new Map(), data = grid.data.slice();
  cityRoofs(grid, panels, cityMaterials(names), () => true);
  assert.equal(panels.size, 24);
  assert.equal(panels.get(2).run, panels.get(3).run);
  assert.notEqual(panels.get(2).run, panels.get(5).run);
  assert.equal(panels.get(2).rise(1), panels.get(3).rise(0));
  assert.equal(panels.get(2).run.wallRows, 4);
  assert.equal(terraceFace(names, 768 + 73, 0, 324), 768 + 73);
  assert.equal(terraceFace(names, 768 + 73, 2, 324), 768 + 77);
  assert.equal(terraceFace(names, 266, 3, 324), 324);
  assert.deepEqual(grid.data, data);
});

test('tower hips and battlements close each cell and leave the street under their tips open', () => {
  for (const [sheet, start, kind] of [['ウィンターベル (7)', 226, 'spire'],
    ['ウィンターベル (7)', 224, 'battlement'], ['雪国 (1)', 141, 'slate']]) {
    const { grid, put } = market(sheet);
    put(3, 0, start - 8, 2, 3);
    put(3, 3, kind === 'slate' ? 165 : 240, 2);
    grid.flags[768 + start - 8] = grid.flags[768 + start - 7] = 16;
    const panels = new Map(), data = grid.data.slice();
    assert.deepEqual([...castleRoofs(grid, panels, () => true)], [3, 4]);
    assert.ok(grid.anyPassable(3, 0));
    assert.equal(panels.size, 6);
    for (const [k, p] of panels) {
      const x = k % grid.w, y = Math.floor(k / grid.w);
      assert.equal(p.run.castle, kind);
      if (x === 3) assert.equal(p.height(1, 0.5), panels.get(k + 1).height(0, 0.5));
      if (y < 3) assert.equal(p.height(0.5, 1), panels.get(k + grid.w).height(0.5, 0));
      let faces = 0;
      drawCastleRoof({ ...p, eave: 4 }, x, y, 1, 'tile', 'brick', 'snow', (_, pts, shade, n) => {
        assert.ok(pts.every(([a, b, c]) => x <= a && a <= x + 1 && y <= c && c <= y + 1 && b >= 4));
        assert.ok(shade.every(Number.isFinite) && Math.abs(Math.hypot(...n) - 1) < 1e-6);
        faces++;
      });
      assert.ok(faces >= 5);
    }
    assert.deepEqual(grid.data, data);
    panels.clear();
    assert.equal(castleRoofs(grid, panels, k => k !== 3 + grid.w).size, 0);
    assert.equal(panels.size, 0);
  }
});

test('the handcart and its single shaft break together without taking its neighbour', () => {
  for (const [first, end, dir] of [[76, 87, 1], [93, 100, -1]]) {
    const { grid, put } = market('ウィンターベル (7)');
    const x = dir > 0 ? 6 : 2;
    put(3, 1, first, 3, 2);
    put(x, 2, end);
    put(x, 1, 131);
    const before = grid.data.slice(), view = marketView(grid);
    assert.equal(view.pieces.length, 1);
    const [p] = view.pieces;
    assert.equal(p.pose, dir);
    assert.deepEqual(p.feet.at(-1), [x, 2]);
    assert.equal(p.cells.length, 7);
    assert.equal(view.grid.tile(x, 2, 2), 0);
    assert.equal(view.grid.tile(x, 1, 2), 768 + 131);
    assert.deepEqual(grid.data, before);
  }
});

test('the igloo mask has staggered solid courses while the moon keeps its horizon', () => {
  assert.equal(maskRole(341, 'A5_おばけ改編①', 264), 'igloo wall');
  assert.equal(maskRole(17, 'A5_おばけ改編①', 264), 'horizon mask');
  assert.equal(maskRole(341, 'World_B', 264), null);
  assert.equal(maskRole(341, 'A5_おばけ改編①', 336), null);
  assert.equal(snowRim('ウィンターベル (10)', 585), true);
  assert.equal(snowRim('ウィンターベル (10)', 590), false);
  const faces = [];
  iceBlocks({ quad(pts, uv) { faces.push(pts); assert.ok(uv.every(q => q >= 0 && q <= 1)); } },
    [[0, 1, 0], [0, 0, 0], [1, 0, 0], [1, 1, 0]], [0, 0, 1, 1], 1, 0.5, [0, 0, 1]);
  assert.equal(faces.length, 27);
  const joints = faces.flat().filter(([x, y]) => x === 0.5 && y === 0.5);
  assert.ok(joints.length && joints.every(([, , z]) => z === 0));
  assert.ok(faces.flat().some(([, , z]) => z < 0));
  assert.ok(faces.flat().every(([x, y, z]) => x >= 0 && x <= 1 && y >= 0 && y <= 1 && z <= 0 && z >= -0.044));
});

test('curtain walls use the original stone sheet, exclude gateways and keep the contact height', () => {
  const { grid } = market('City_TileE');
  for (const t of [156, 172, 225, 226]) assert.equal(cityFort(grid.tileset.tileset_names, 768 + t), 8);
  for (const t of [12, 132, 219, 229, 246]) assert.equal(cityFort(grid.tileset.tileset_names, 768 + t), 0);
  assert.equal(cityFort(grid.tileset.tileset_names, 512 + 156), 0);
  const pts = [];
  merlon((texture, vertices, shade, normal) => {
    const [a, b, c] = vertices, u = b.map((n, i) => n - a[i]), v = c.map((n, i) => n - a[i]);
    const cross = u.map((_, i) => u[(i + 1) % 3] * v[(i + 2) % 3] - u[(i + 2) % 3] * v[(i + 1) % 3]);
    assert.ok(normal.reduce((s, n, i) => s + n * cross[i], 0) > 0);
    pts.push(...vertices);
  }, [[0, 2, 1], [0, 1, 1], [1, 1, 1], [1, 2, 1]], [0, 0, 1], 1, {}, {});
  assert.equal(pts.length, 24);
  assert.equal(Math.max(...pts.map(p => p[1])), 2 + MERLON_HEIGHT);
});

test('a seafood tray owns its table and matching apron without taking the floor or a marked neighbour', () => {
  const { grid, put } = market();
  grid.tileset.tileset_names[1] = 'VXTileA2';
  const area = grid.w * grid.h;
  for (const x of [1, 2, 3]) {
    put(x, 1, 52);
    grid.data[area + grid.w + x] = 4338;
    grid.data[area + grid.w * 2 + x] = 4344;
  }
  grid.flags[4338] = grid.flags[4344] = 3599;
  grid.data[area * 3 + grid.w + 3] = 256;
  put(2, 2, 6);
  grid.flags[768 + 6] = 1536;
  const before = grid.data.slice(), { grid: view, pieces } = marketView(grid);
  assert.deepEqual(pieces.map(p => p.style), ['lobsterTray', 'lobsterTray']);
  assert.deepEqual(pieces[0].feet, [[1, 1], [1, 2]]);
  assert.deepEqual(pieces[1].feet, [[2, 1]]);
  assert.equal(view.tile(1, 2, 1), 0);
  assert.equal(view.tile(2, 2, 1), 4344);
  assert.equal(view.tile(2, 2, 2), 774);
  assert.equal(view.tile(3, 1, 1), 4338);
  assert.equal(view.tile(1, 1, 0), 2432);
  assert.deepEqual(grid.data, before);
});

test('loose cargo leaves complete blue awnings and tall crates under one owner', () => {
  const { grid, put } = market();
  put(1, 0, 172, 4, 3);
  put(1, 4, 183); put(2, 4, 191);
  put(5, 1, 96, 1, 2);
  put(6, 1, 80, 2, 1); put(6, 2, 80, 2, 2);
  put(8, 0, 247, 1, 2); put(9, 0, 158);
  const { pieces } = marketView(grid);
  assert.equal(pieces.find(p => p.style === 'blue').cells.length, 12);
  assert.equal(pieces.find(p => p.x === 5).cells.length, 2);
  assert.deepEqual(pieces.filter(p => p.x === 6.5).map(p => p.cells.length), [2, 4]);
  const cells = pieces.flatMap(p => p.cells.map(String));
  assert.equal(cells.length, new Set(cells).size);
  assert.equal(cells.length, 25);
});

test('adjacent hooded and winged statues stay inside their own footprint with finite normals', () => {
  const { grid, put } = market('Outside_C');
  for (const [x, cell] of [80, 81, 82, 96, 98].entries()) {
    put(x, 0, cell, 1, 2);
    grid.flags[768 + cell] = 16;
  }
  const { pieces } = marketView(grid), models = [], props = [];
  assert.equal(pieces.length, 5);
  addMarketProps(pieces, models, props, () => 0, T);
  for (const [x, { look }] of models.entries()) {
    assert.deepEqual(props[x].feet, [[x, 1]]);
    const model = propModel(look), geo = model.wood;
    assert.ok(geo.attributes.normal.array.every(Number.isFinite));
    assert.ok(geo.attributes.position.array.every(Number.isFinite));
    geo.computeBoundingBox();
    assert.ok(geo.boundingBox.max.x <= T / 2 && geo.boundingBox.min.x >= -T / 2);
    assert.ok(Math.abs(geo.boundingBox.min.y) < 0.02);
    geo.dispose();
  }
});

test('the cloaked statue owns both rows, never its neighbour or a partial drawing', () => {
  const { grid, put } = market('evilcastle_C');
  put(1, 1, 111, 1, 2); put(2, 1, 111, 1, 2); put(3, 1, 111);
  const { pieces, grid: rendered } = marketView(grid);
  assert.equal(pieces.length, 2);
  assert.equal(rendered.tile(3, 1, 2), 768 + 111);
  const models = [], props = [];
  addMarketProps(pieces, models, props, () => 0, T);
  assert.deepEqual(props[0].feet, [[1, 2], [1, 1]]);
  assert.notEqual(props[0].stands, props[1].stands);
  const model = propModel(models[0].look);
  assert.equal(models[0].look.style, 'cloakedSentinel');
  assert.ok(model.high > 2 && model.wood.attributes.position.array.every(Number.isFinite));
  model.wood.dispose();
});

test('red towers and the gatehouse have distinct roofs and leave incomplete or walkable gates alone', () => {
  const { grid, put } = market('City_TileE-2 (2)', 7);
  put(1, 0, 81, 2, 6);
  put(4, 0, 85, 3, 6);
  put(8, 1, 218, 2, 5);
  const panels = new Map(), before = grid.data.slice();
  castleRoofs(grid, panels, () => true);
  assert.equal(panels.size, 40);
  assert.equal(panels.get(1).run.castle, 'red');
  assert.equal(panels.get(5).run.castle, 'gatehouse');
  assert.equal(panels.get(4).rise(1), panels.get(5).rise(0));
  assert.equal(panels.get(5).rise(1), panels.get(6).rise(0));
  for (const [i, panel] of panels) {
    let faces = 0;
    drawCastleRoof({ ...panel, eave: 6 }, i % grid.w, Math.floor(i / grid.w), 1, {}, {}, {}, (_, vertices) => {
      assert.ok(vertices.flat().every(Number.isFinite));
      faces++;
    });
    assert.ok(faces >= 5);
  }
  assert.deepEqual(grid.data, before);
  for (const eligible of [i => i !== 4, () => true]) {
    panels.clear();
    castleRoofs(grid, panels, eligible);
    assert.equal(panels.size, 22);
    grid.flags[768 + 127] = 0;
  }
});

test('adjoining townhouse columns form a continuous ridge and stop at the original walkway', () => {
  const { grid, put } = market('City_TileD');
  grid.tileset.tileset_names[6] = 'City_TileC';
  grid.tileset.tileset_names[7] = 'City_TileE';
  put(1, 0, 160, 5, 6);
  put(7, 0, 160, 1, 6);
  const panels = new Map(), before = grid.data.slice();
  const scan = () => cityRoofs(grid, panels, cityMaterials(grid.tileset.tileset_names), () => true);
  scan();
  assert.equal(panels.size, 30);
  const centre = panels.get(3), left = panels.get(2);
  assert.equal(left.rise(1), centre.rise(0));
  assert.ok(centre.rise(0.5) > left.rise(0.5));
  assert.equal(centre.tile, 256 + 12);
  assert.deepEqual(grid.data, before);
  panels.clear();
  grid.flags[768 + 202] = 0;
  scan();
  assert.equal(panels.size, 24);
  assert.ok(!panels.has(3 + 5 * grid.w));
  assert.ok(grid.anyPassable(3, 5));
});

test('the upper part of a tower never takes priority over the full drawing', () => {
  const { grid, put } = market('City_TileD');
  grid.tileset.tileset_names[6] = 'City_TileC';
  put(2, 0, 165, 3, 6);
  put(6, 3, 173, 3, 3);
  const panels = new Map();
  cityRoofs(grid, panels, cityMaterials(grid.tileset.tileset_names), () => true);
  assert.equal(panels.size, 27);
  assert.equal(panels.get(2).run, panels.get(2 + grid.w * 5).run);
  assert.equal(panels.get(2).run.wallRows, 6);
  assert.equal(panels.get(6 + grid.w * 5).run.wallRows, 3);
});

test('wall relief stays inside each edge and leaves portal artwork untouched', () => {
  assert.equal(snowCourse('雪国 (10)', 256 + 128, false), 256 + 136);
  assert.equal(snowCourse('雪国 (10)', 256 + 162, true), 256 + 130);
  assert.equal(snowCourse('雪国 (10)', 256 + 132, true), 0);
  assert.equal(cliffTexture('ウィンターベル (8)', 256 + 193), 256 + 25);
  assert.equal(cliffTexture('do5', 521), 537);
  assert.equal(cliffTexture('do5', 512 + 54), 0);
  assert.equal(cliffTexture('ウィンターベル (8)', 256 + 78), 0);
  assert.equal(reliefProfile('Inside_B', 113), null);
  for (const [sheet, frame] of [['Inside_C', 113], ['do5', 25], ['ウィンターベル (6)', 153], ['TileE_exterior', 242]]) {
    const faces = [];
    const buf = { quad(corners, uv, shades, n) {
      faces.push(corners);
      assert.ok(uv.every(q => q >= 0.25 && q <= 0.5));
      assert.ok(shades.every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...n) - 1) < 0.0001 && n[2] > 0);
    } };
    wallRelief(buf, [[0, T, 0], [0, 0, 0], [T, 0, 0], [T, T, 0]], [0.25, 0.25, 0.5, 0.5], 1, 0.5,
      [0, 0, 1], reliefProfile(sheet, frame), true);
    assert.ok(faces.flat().some(p => p[2] > 0.04));
    for (const [x, y, z] of faces.flat()) if (!x || !y || x === T || y === T) assert.equal(z, 0);
  }
});

test('overlapping pod drawings require matching upper rows and keep a single damage owner', () => {
  const { grid, put } = market('do5');
  put(1, 0, 172, 2, 2);
  put(1, 2, 184, 2);
  put(4, 0, 172, 2, 2);
  put(4, 2, 186, 2);
  put(7, 0, 172, 2, 2);
  put(7, 2, 184, 2);
  put(8, 1, 5);
  for (const t of [172, 173, 180, 181]) grid.flags[768 + t] = 16;
  const view = marketView(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['pod', 'brokenPod']);
  assert.deepEqual(view.pieces.map(p => p.feet.length), [2, 2]);
  assert.equal(view.grid.tile(8, 1, 2), 768 + 5);
  assert.equal(view.grid.tile(7, 2, 2), 768 + 184);
});

test('adjacent graves are separate targets even in rows large enough to be mistaken for a building', () => {
  const { grid, put } = market('ウィンターベル (1)');
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 6; x++) put(x, y, y === 1 ? 181 : 182);
  const before = grid.data.slice(), view = marketView(grid), props = [];
  addMarketProps(view.pieces, [], props, () => 0, T);
  assert.equal(props.length, 18);
  assert.ok(props.every(p => p.feet.length === 1 && p.material === 'stone'));
  assert.equal(new Set(props.map(p => p.stands)).size, 18);
  assert.equal(view.grid.tile(3, 2, 2), 0);
  assert.equal(grid.anyPassable(3, 2), false);
  assert.deepEqual(grid.data, before);
  grid.flags[3008] = 32271;
  grid.data[grid.w * grid.h + 3 + 2 * grid.w] = 3008;
  const alternate = marketView(grid);
  assert.equal(alternate.pieces.length, 18);
  assert.equal(alternate.grid.tile(3, 2, 1), 3008);
  assert.equal(alternate.grid.anyPassable(3, 2), false);
});

test('winter rail sections line up across static, event and mixed cells without taking a second prop', t => {
  const { grid, put } = market('ウィンターベル (1)');
  put(1, 1, 161, 1, 2);
  put(2, 1, 161);
  grid.flags[768 + 161] = 16;
  const mixed = tilePages([[169]], [1], 2, 2);
  const paired = tilePages([[161], [169]], [1, 1], 3, 1);
  for (const e of paired) e.id += 20;
  const events = eventPieces(grid, [...mixed, ...paired]);
  const layer = grid.w * grid.h * 2;
  grid.tileset.tileset_names[5] = 'Inside_B';
  grid.flags[225] = 15;
  grid.data[layer + 2 + 2 * grid.w] = 225;
  const view = marketView(grid, events), props = [], models = [];
  addMarketProps(view.pieces, models, props, () => 0, T);
  const grove = plant(models);
  t.after(() => grove.dispose());
  const bodies = props.map(p => grove.at.get(p.stands));
  assert.deepEqual(bodies.map(b => b.look.style).sort(), ['crate', 'snowRail', 'snowRail', 'snowRail']);
  assert.equal(new Set(bodies).size, 4);
  assert.equal(new Set(bodies.flatMap(b => b.parts.map(p => p.seat.uuid + '/' + p.i))).size, 12);
  assert.equal(view.overlays.length, 3);
  assert.equal(view.grid.tile(2, 1, 2), 0);
  assert.equal(grid.tile(2, 2, 2), 225);
  grid.map.events = new Map([...mixed, ...paired].map(e => [e.id, e]));
  const audit = auditScenery();
  audit.add(347, grid);
  const cells = audit.report().rows.filter(r => r.source === 'tile');
  assert.equal(cells.find(r => r.frame === 161).count, 2);
  assert.equal(cells.find(r => r.frame === 225).treatment, 'crate');
  assert.ok(props.every(p => p.y === 2 && p.base === 0));
  assert.deepEqual(props.find(p => p.eventTiles?.length === 1).targets, [[2, 2]]);
  assert.equal(marketView(grid, eventPieces(grid, [paired[1]])).overlays.length, 0);
});

test('a continuous band of green shingles becomes a pitched roof, never timber barricades', () => {
  const { grid, put } = market('VXTileC');
  grid.tileset.tileset_names[4] = 'VXTileA5';
  for (let x = 1; x <= 4; x++) put(x, 1, 7, 1, 3);
  const before = grid.data.slice();
  assert.equal(marketView(grid).pieces.length, 0);
  const view = roofView(grid);
  assert.equal(view.panels.size, 12);
  const tile = view.panels.get(2 + grid.w * 2);
  assert.equal(tile.tile, 768 + 15);
  assert.ok(tile.rise(0.5) > tile.rise(0));
  assert.equal(view.grid.tile(2, 2, 2), 0);
  assert.equal(view.grid.anyPassable(2, 2), false);
  assert.deepEqual(grid.data, before);
  const faces = [];
  drawRoof({ ...tile, eave: 2 }, 2, 2, T, 'roof', 'wall', 'trim', (material, corners, shade, normal) => {
    assert.ok(corners.flat().every(Number.isFinite));
    assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6);
    if (material === 'roof') faces.push(corners);
  });
  assert.equal(faces.length, 2);
  assert.deepEqual(faces[0][3], faces[1][0]);
  grid.tileset.tileset_names[8] = 'Other';
  assert.equal(roofView(grid).grid, grid);
});

test('paired A3 roof and facade rows stop at a walkable opening or a different wall', () => {
  const { grid } = market();
  grid.tileset.tileset_names[2] = 'VXTileA3';
  grid.flags[4736] = 15;
  for (let x = 1; x <= 6; x++) {
    grid.data[x] = 4352;
    if (x !== 3) grid.data[x + grid.w] = 4736;
  }
  const panels = new Map();
  pairedRoofs(grid, panels, i => i !== 6);
  assert.deepEqual([...panels.keys()].sort((a, b) => a - b), [1, 2, 4, 5, 13, 14, 16, 17]);
});

test('shipyard timber breaks by vertical bay, including when the deck ends underneath it', () => {
  const { grid, put } = market('mapc_01');
  grid.data.fill(0, 0, grid.w * grid.h);
  put(1, 1, 40, 3, 3);
  const before = grid.data.slice(), view = marketView(grid);
  assert.deepEqual(view.pieces.map(p => [p.style, p.feet.length]), Array(3).fill(['timber', 3]));
  assert.equal(new Set(view.pieces.flatMap(p => p.cells.map(String))).size, 9);
  assert.deepEqual(grid.data, before);
  assert.ok(!view.grid.anyPassable(1, 3));
});

test('hulls, wrecks, timber and cargo have finite, indexed bodies and separate wreck geometry', () => {
  const looks = ['boat', 'sail', 'dinghy'].map(style => boatLook(style, false));
  const keel = boatLook('boat', true);
  assert.ok(propModel(keel).high < propModel(looks[0]).high);
  assert.ok(propModel(looks[1]).high > 4);
  for (const [name, id, w, h] of [['オイスターＢ', 132, 4, 3], ['オイスターＢ', 156, 4, 3],
    ['VXTileB', 86, 1, 1], ['VXTileB', 114, 1, 2], ['mapc_01', 152, 1, 1], ['mapc_01', 242, 1, 1],
    ['mapc_01', 4, 1, 2], ['ビリングズゲート', 144, 2, 2], ['ビリングズゲート', 3, 3, 2], ['ビリングズゲート', 16, 1, 2],
    ['ビリングズゲート', 35, 3, 2], ['TileC_exterior', 25, 2, 1]]) {
    const { grid, put } = market(name), models = [];
    put(1, 1, id, w, h);
    addMarketProps(marketView(grid).pieces, models, [], () => 0, T);
    assert.equal(models.length, 1, name);
    looks.push(models[0].look);
  }
  for (const look of [...looks, keel]) {
    const model = propModel(look);
    assert.ok(model.wood.index.count > 0);
    for (const geometry of [model.wood, wreckOf(model, look)]) {
      for (const a of Object.values(geometry.attributes)) assert.ok(a.array.every(Number.isFinite), look.style);
      geometry.dispose();
    }
  }
});

test('joined page models have finite geometry before and after damage', () => {
  for (const style of ['angelStatue', 'batStatue', 'birdStatue', 'dragonStatue', 'serpentStatue',
    'collegeGate', 'familyPortrait', 'changedPortrait', 'throne', 'ironCage', 'cauldron', 'altarBook', 'foldedCot',
    'stationClock', 'roadStone', 'sailorBones', 'snowWalk', 'snowSpan',
    'brokenWine', 'snowStairs', 'snowRubble', 'riverStone', 'reedClump', 'waterLily', 'flowers', 'pumpkin',
    'offering', 'testTubes', 'microscope', 'openCask', 'shell',
    'logChapel', 'winterArch', 'winterGate', 'emptyMirror', 'hauntedMirror', 'bars', 'snowPier', 'snowRail', 'palaceGate']) {
    const look = sceneryLook(style), model = propModel(look);
    for (const g of [model.wood, wreckOf(model, look)]) {
      assert.ok(g.attributes.position.count > 0, style);
      for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), style);
      g.dispose();
    }
  }
});

test('each market model produces finite intact and broken geometry', () => {
  for (const [id, w, h] of [[168, 4, 3], [172, 4, 3], [192, 4, 4], [196, 4, 4], [224, 4, 4],
    [198, 2, 4], [80, 2, 2], [82, 2, 2], [86, 2, 2], [228, 4, 2], [132, 2, 3], [244, 3, 2]]) {
    const { grid, put } = market(), models = [];
    put(1, 1, id, w, h);
    addMarketProps(marketView(grid).pieces, models, [], () => 0, T);
    const [{ look }] = models, model = propModel(look);
    for (const g of [model.wood, wreckOf(model, look)]) {
      assert.ok((g.index ?? g.attributes.position).count > 0);
      for (const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite), look.style);
      g.dispose();
    }
  }
});
