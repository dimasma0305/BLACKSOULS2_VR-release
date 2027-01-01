import test from 'node:test';
import assert from 'node:assert/strict';
import { MapGrid, T } from '../src/world/mapmesh.js';
import { marketView, addMarketProps } from '../src/world/market.js';
import { propModel, wreckOf } from '../src/world/props.js';
import { isGrille } from '../src/world/timber-walls.js';
import { districtCourse, districtMaterials } from '../src/world/district-walls.js';
import { coping, courtRails, drawCourtRail, stoneCrossings } from '../src/world/court-rails.js';
import { rampartBlock, snowHouses } from '../src/world/winter-gate.js';
import { cavernFace, reliefProfile } from '../src/world/wall-relief.js';
import { bridgeSides, gratingCells, parapetView, steelGrate } from '../src/world/bridges.js';
import { originalEventRole } from '../src/entities/event-scenery.js';
import { driftEdge, snowBank } from '../src/world/railings.js';
import { attachSails } from '../src/world/coastal-town.js';
import { auditScenery } from '../bench/scenery-audit.mjs';
import { eventPieces } from '../src/world/mapbuild.js';
import { villageRoofs } from '../src/world/village.js';
import { ossuarySheet } from '../src/world/vault.js';
import { silkSheet, gardenSheet, gardenBasins } from '../src/world/silk.js';
import { autumnPool, autumnSurface } from '../src/world/autumn.js';
import { lutwidge, millSurface, works } from '../src/world/mill.js';
import { ladderFoot } from '../src/world/stairs.js';
import { bankPlant } from '../src/world/field.js';
import { webTread, webFloor } from '../src/world/nightmare.js';
import { queenSheet, queenStep, stairBanister } from '../src/world/queen.js';
import { snowfield, snowCover } from '../src/world/snowfield.js';
import { hallSheet } from '../src/world/frost-hall.js';
import { regalSheet, studySheet } from '../src/world/regal.js';
import { galleryCourse, quadRoofs, quadSheet } from '../src/world/quad.js';
import { cabinetToe, cabinets, machines, stacks } from '../src/world/foundry.js';
import { parish } from '../src/world/parish.js';
import { stairFloors } from '../src/world/maphints.js';

function scene(sheet, width = 11, height = 18) {
  const n = width * height;
  const data = new Int16Array(4 * n), flags = new Int16Array(8192);
  flags[0] = 16;
  flags[2048] = 15;
  data.fill(1537, 0, n);
  const grid = new MapGrid({ width, height, data: { data } }, {
    tileset_names: [...Array(6).fill(''), sheet], flags: { data: flags },
  });
  function put(x, y, frame, flag = 15) {
    data[2 * n + x + width * y] = frame + 256;
    flags[frame + 256] = flag;
  }
  return { grid, put };
}

test('the rig covers only the matching static sail event, never a changed page or a partial ship', () => {
  const { grid, put } = scene('PirateShipC', 16, 40);
  grid.tileset.tileset_names[5] = 'PirateShipB';
  grid.tileset.tileset_names[7] = 'PirateShipD';
  for (const [x, y, t] of [[7, 0, 198], [8, 0, 129], [7, 8, 39], [8, 8, 384], [4, 18, 116],
    [7, 22, 375], [8, 22, 496], [7, 24, 519], [8, 24, 640], [10, 27, 8],
    [0, 13, 72], [3, 10, 51], [4, 12, 68], [2, 38, 12]]) put(x, y, t - 256, y === 18 ? 16 : y === 10 ? 0 : 15);
  for (let y = 30; y <= 31; y++) for (let x = 0; x < 16; x++)
    put(x, y, 256 + (y - 24) * 8 + x + (x < 8 ? 0 : 120));
  const { models, props, view } = draw(grid);
  const mast = props[models.findIndex(m => m.look.style === 'squareRig')];
  assert.deepEqual(mast.feet, [[7, 22], [8, 22]]);
  assert.ok(mast.targets.some(([x, , low, high]) => x < 2 && low > 4 && high >= 10));
  assert.ok(view.boards.has(3 + 10 * 16) && view.grid.anyPassable(3, 10));
  assert.equal(view.grid.tile(2, 38, 2), 12);
  assert.equal(new Set(props.map(p => p.stands)).size, props.length);
  assert.equal(new Set(models.map(m => m.look.style)).size, 6);
  const page = { move_type: 0, priority_type: 2, graphic: { tile_id: 116 }, list: [{ code: 0 }] };
  const events = () => eventPieces(grid, [{ x: 4, y: 18, pages: [page], id: 3 }]);
  assert.equal(marketView(grid, events()).overlays[0].id, 3);
  for (const field of ['move_type', 'step_anime']) {
    page[field] = 1;
    assert.equal(events().size, 0);
    page[field] = 0;
  }
  page.list[0].code = 101;
  assert.equal(events().size, 0);
  page.list[0].code = 0;
  put(0, 31, 93);
  const incomplete = marketView(grid, events());
  assert.ok(!incomplete.overlays?.length);
  assert.equal(incomplete.grid.tile(4, 18, 2), 116);
});

test('log roofs preserve the door notch, reject incomplete facades and leave the source intact', () => {
  const { grid, put } = scene('Rural_TileC');
  for (let j = 0; j < 6; j++) for (let u = 0; u < 6; u++)
    put(u + 1, j, j * 8 + u, j === 0 ? 16 : j === 5 && u === 3 ? 0 : 15);
  const before = grid.data.slice(), panels = new Map();
  const tips = villageRoofs(grid, panels, () => true);
  assert.equal(panels.size, 29);
  assert.equal(tips.size, 7);
  assert.ok(tips.has(59) && !panels.has(59) && grid.anyPassable(4, 5));
  assert.equal(panels.get(48).faces[0], 299);
  assert.equal(panels.get(12).rise(1), panels.get(23).rise(0));
  assert.deepEqual(before, grid.data);
  panels.clear();
  assert.equal(villageRoofs(grid, panels, i => i !== 48).size, 0);
  put(1, 4, 206);
  assert.equal(villageRoofs(grid, panels, () => true).size, 0);
  assert.equal(panels.size, 0);
});

test('farm counters own their merchandise, with separate damage per crop row', () => {
  const { grid, put } = scene('Rural_TileB');
  for (const [x, k, width] of [[1, 53, 3], [4, 48, 3], [7, 51, 2]])
    for (let j = 0; j < 4; j++) for (let i = 0; i < width; i++) put(x + i, j, k + j * 8 + i, j < 2 ? 16 : 15);
  for (const [x, k] of [81, 82, 85, 105].entries()) for (let j = 0; j < 3; j++) put(x, j + 7, k + j * 8);
  const { props, models, view } = draw(grid);
  assert.equal(models.length, 7);
  assert.equal(props[0].feet.length, 6);
  assert.ok(view.grid.anyPassable(1, 1));
  assert.equal(new Set(props.map(p => p.stands)).size, 7);
  put(2, 1, 0);
  assert.equal(draw(grid).models.length, 6);
});

test('small markers and tubs have independent feet, pails keep the original filling', () => {
  const { grid, put } = scene('VXTileB');
  for (const [x, k] of [78, 79, 229].entries()) put(x, 3, k);
  for (const [x, k] of [210, 211, 212].entries()) put(x, 4, k);
  const { models, props } = draw(grid);
  assert.deepEqual(models.slice(0, 3).map(m => m.look.style), ['timberCross', 'timberCross', 'washTub']);
  assert.deepEqual(models.slice(3).map(m => m.look.pose), [210, 211, 212]);
  assert.equal(props[2].feet.length, 1);
});

test('pasture fences turn at corners without becoming walls or claiming a raised support', () => {
  const { grid } = scene('VXTileB');
  grid.tileset.tileset_names[1] = 'cleaverA2';
  for (const i of [11, 12, 23, 34]) {
    grid.data[i] = i === 34 ? 7856 : i === 23 ? 3372 : 1552;
    grid.data[grid.w * grid.h + i] = 3089;
  }
  grid.tileset.flags.data[3089] = 15;
  const rails = courtRails(grid);
  assert.equal(rails.size, 3);
  assert.equal(rails.get(12).run, 'WS');
  assert.equal(rails.get(23).run, 'NS');
  assert.ok(!grid.anyPassable(1, 1));
  const quads = [];
  drawCourtRail((_, pts) => quads.push(...pts), 1, 1, T, 0, 0.68, rails.get(12), {}, {}, {});
  assert.equal(Math.max(...quads.map(p => p[1])), 0.68 * T);
});

test('the rail has a footing but the wayside cross never blocks a walking lane', () => {
  const { grid, put } = scene('Rural_TileC');
  grid.tileset.tileset_names[7] = 'Rural_TileD';
  put(0, 0, 52);
  for (let j = 0; j < 3; j++) for (let x = 1; x <= 2; x++) put(x, j, 256 + 149 + x + j * 8, 16);
  const { props, view } = draw(grid);
  assert.equal(props.length, 2);
  assert.ok(!props[0].overheadOnly && props[1].overheadOnly);
  assert.ok(view.grid.anyPassable(1, 2));
});

test('terrace umbrella uses the socket elevation, even when the painted cap spans another wall', () => {
  const { grid, put } = scene('地中海Tile_D');
  const rows = [[131, 132, 133], [139, 140, 141], [150, 148, 150], [142, 134, 135]];
  for (const [j, row] of rows.entries()) for (const [x, k] of row.entries()) put(x, j, k, j < 2 || k === 148 ? 16 : k === 134 ? 15 : 0);
  grid.data[34] = 5888;
  const { props, view } = draw(grid);
  assert.ok(view.pieces[0].foundation && view.pieces[0].onLedge);
  assert.deepEqual(props[0].supports, [[1, 3]]);
  assert.equal(view.grid.anyPassable(1, 3), grid.anyPassable(1, 3));
  assert.equal(view.grid.tile(1, 3, 0), 5888);
  assert.ok(props[0].targets.some(([, , low]) => low > 2));
  put(0, 1, 8);
  assert.equal(marketView(grid).grid.tile(1, 3, 2), 390);
});

test('cemetery rows split into single monuments and retain the walkable cap and empty margin', () => {
  const { grid, put } = scene('7bfeb8dd28879fdd8390d864b296480b_ae32b1ea7fe24e2e707a3c418333fbae');
  grid.data.fill(2816, 0, grid.w * grid.h);
  for (const [x, y, k, flag] of [[1, 1, 2, 16], [2, 1, 50, 15], [2, 3, 17, 15],
    [3, 3, 176, 16], [4, 3, 180, 15], [5, 3, 51, 15]]) {
    put(x, y, k, flag);
    if (x !== 5) put(x, y + 1, k + 8);
  }
  put(1, 6, 169);
  put(6, 6, 23);
  put(3, 9, 255, 4);
  const { view, props, models } = draw(grid);
  assert.equal(props.length, 6);
  assert.equal(models.at(-1).look.style, 'votiveStone');
  assert.deepEqual(props.at(-1).cells, [[6, 6]]);
  assert.ok(props.every(p => p.material === 'stone'));
  assert.deepEqual(props[0].feet, [[1, 2]]);
  assert.deepEqual(props[1].feet, [[2, 2], [2, 1]]);
  assert.deepEqual(props[2].feet, [[2, 4], [2, 3]]);
  assert.equal(new Set(props.map(p => p.stands)).size, props.length);
  assert.ok(view.grid.anyPassable(1, 1));
  for (const [x, y] of [[4, 3], [5, 3], [3, 9]]) assert.equal(view.grid.tile(x, y, 2), grid.tile(x, y, 2));
});

test('flower graves and the tall cross use the stone or wooden support, leaving the open grave alone', () => {
  const { grid, put } = scene('835ec206312dc739d38b7f855ed385f7_543d8933d1ddd4e0e18f0a5695d36036');
  grid.data.fill(3216, 0, grid.w * grid.h);
  for (const [x, k] of [0, 10, 16, 17, 18, 11].entries()) put(x, 6, k);
  for (const [i, k] of [13, 21, 29].entries()) put(8, i + 4, k, i < 2 ? 16 : 15);
  grid.data[8 + 7 * grid.w] = 3726;
  const { view, props } = draw(grid);
  assert.equal(props.filter(p => p.material === 'stone').length, 5);
  assert.equal(props.filter(p => p.material === 'wood').length, 2);
  assert.deepEqual(props.find(p => p.x === 8).feet, [[8, 6]]);
  assert.equal(view.grid.tile(8, 7, 0), 3726);
});

test('nightmare root masses use the entire lower footprint with a single damage owner', () => {
  const { grid, put } = scene('少女の悪夢');
  for (const [y, k, h] of [[0, 224, 4], [5, 244, 2], [9, 224, 4]])
    for (let i = 0; i < 4; i++) for (let j = 0; j < h; j++)
      if (y !== 9 || i || j) put(2 + i, y + j, k + i + j * 8, j < h / 2 ? 16 : 15);
  const { view, props } = draw(grid);
  assert.deepEqual(props.map(p => p.feet.length), [8, 4]);
  for (const p of props) {
    assert.equal(p.material, 'flesh');
    assert.equal(p.targets.length, p.feet.length);
    assert.equal(p.cells.length, p.feet.length * 2);
  }
  assert.ok(view.grid.anyPassable(3, 1));
  assert.equal(view.grid.tile(3, 10, 2), 489);
});

test('nightmare columns distinguish projected caps, wall insets, floor heaps and incomplete drawings', () => {
  const { grid, put } = scene('少女の悪夢');
  grid.flags[6280] = 15;
  for (const [x, k] of [78, 79, 165, 179, 180, 181, 28, 118, 212, 213].entries()) {
    put(x, 3, k, x < 3 ? 16 : 15);
    put(x, 4, k + 8);
    if (x >= 3 && x !== 7) grid.data[x + 3 * grid.w] = 6280;
  }
  put(3, 7, 20);
  put(5, 7, 28);
  put(5, 8, 36);
  put(7, 7, 212);
  put(7, 8, 220);
  const { props, models, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['sinewPillar', 'sinewPillar',
    'maskPillar', 'maskPillar', 'maskPillar', 'maskPillar', 'boneHeap', 'heartMass',
    'labConsole', 'skullHeap', 'boneHeap']);
  assert.deepEqual(props.map(p => p.feet.length), [1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 2]);
  assert.equal(view.grid.tile(8, 3, 0), 6280);
  assert.equal(view.grid.tile(7, 7, 2), 468);
  assert.ok(view.grid.anyPassable(2, 3));
  assert.equal(props[8].material, 'metal');
});

test('nightmare frames mount above the ledge, leaving the passable cutout and water intact', () => {
  const { grid, put } = scene('少女の悪夢');
  grid.flags[1545] = grid.flags[1561] = grid.flags[2624] = 15;
  for (const [x, k] of [128, 130, 146, 147, 148].entries()) {
    put(x, 1, k);
    put(x, 2, k + 8, x < 2 ? 0 : 15);
    grid.data[x + grid.w] = x < 2 ? 1545 : 2624;
    grid.data[x + 2 * grid.w] = x < 2 ? 1545 : x === 2 ? 2624 : 3284;
  }
  put(6, 3, 94);
  grid.data[6 + 3 * grid.w] = 1561;
  put(7, 1, 130);
  put(7, 2, 138, 0);
  put(9, 1, 146);
  put(9, 2, 154);
  const { props, view } = draw(grid);
  assert.equal(props.length, 6);
  assert.equal(props.filter(p => p.material === 'ice' && p.feet.length === 2).length, 3);
  assert.ok(view.grid.anyPassable(0, 2));
  assert.ok(!view.grid.anyPassable(0, 1));
  assert.equal(view.grid.tile(2, 2, 0), 2624);
  assert.equal(view.grid.tile(7, 2, 2), 394);
  assert.equal(view.grid.tile(9, 2, 2), 410);
  for (const i of [0, 1, 5]) {
    assert.ok(props[i].overheadOnly && props[i].hung);
    assert.deepEqual(props[i].supports, [props[i].cells[0]]);
    assert.equal(props[i].base, 1.25);
  }
});

test('ward monitors and cots have separate targets and leave the wall and foot aisle intact', () => {
  const { grid, put } = scene('クリミア (4)');
  for (const x of [1, 5, 10]) for (let j = 0; j < 3; j++) {
    put(x, j + 1, 173 + j * 8);
    if (x < 10) put(x + 1, j + 1, 174 + j * 8, j === 2 ? 0 : 15);
  }
  grid.data[grid.w + 1] = grid.data[grid.w + 2] = 6616;
  const { props, view, models } = draw(grid);
  assert.equal(props.length, 5);
  assert.equal(models.filter(m => m.look.style === 'ivMonitor').length, 3);
  assert.equal(new Set(props.map(p => p.stands)).size, 5);
  assert.deepEqual(props[0].feet, [[1, 3], [1, 2]]);
  assert.deepEqual(props[1].feet, [[2, 2]]);
  assert.deepEqual(props[3].feet, [[6, 2], [6, 1]]);
  assert.equal(view.grid.tile(2, 1, 0), 6616);
  assert.ok(view.grid.anyPassable(2, 3));
  assert.ok(props.every(p => p.material === 'metal' && p.targets.length));
  put(6, 2, 181);
  assert.equal(marketView(grid).pieces.filter(p => p.ward).length, 3);
});

test('narrow clinic cases stand on the bottom tile and retain both real wall courses', () => {
  const { grid, put } = scene('クリミア (4)');
  for (const [x, k] of [[1, 68], [2, 111], [3, 68]]) {
    for (let j = 0; j < 3; j++) {
      put(x, j + 4, k + j * 8);
      if (j < 2 || x === 3) grid.data[x + (j + 4) * grid.w] = 6608;
    }
  }
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style).sort(), ['medicineCase', 'wardBooks']);
  assert.ok(props.every(p => p.depth === 1 && p.feet.length === 1 && p.feet[0][1] === 6));
  assert.equal(view.grid.tile(2, 4, 0), 6608);
  assert.equal(view.grid.tile(3, 6, 2), 340);
});

test('flooded equipment leaves a continuous floor under the feet in the rendering grid', () => {
  const { grid, put } = scene('クリミア (4)');
  grid.data.fill(2049, 0, grid.w * grid.h);
  for (let j = 0; j < 3; j++) {
    put(5, j, 173 + j * 8);
    put(6, j, 174 + j * 8, j === 2 ? 0 : 15);
  }
  const { view } = draw(grid);
  assert.equal(view.pieces.length, 2);
  assert.ok(view.grid.anyPassable(5, 1));
  assert.ok(!grid.anyPassable(5, 1));
});

test('palace guards own the suit but not the real wall or the lane under a helmet', () => {
  const { grid, put } = scene('tilec_interior');
  grid.data.fill(2928, 0, grid.w * grid.h);
  for (const [x, y, k] of [[1, 3, 47], [3, 5, 71], [5, 16, 71], [7, 4, 95], [9, 9, 47]]) {
    for (let j = 0; j < 3 && grid.valid(x, y + j); j++) {
      if (x === 9 && j === 2) continue; // Interior fragment, not a clipped edge.
      put(x, y + j, k + j * 8, j || k === 95 ? 15 : 16);
      if (x === 7 && j < 2) grid.data[x + (y + j) * grid.w] = 8096 + j * 8;
    }
  }
  const { props, view, models } = draw(grid);
  assert.equal(models.filter(m => m.look.style === 'palaceGuard').length, 4);
  assert.ok(props.every(p => p.material === 'metal'));
  assert.deepEqual(props.find(p => p.x === 7).feet, [[7, 6]]);
  assert.deepEqual(props.find(p => p.x === 1).feet, [[1, 5], [1, 4]]);
  assert.deepEqual(props.find(p => p.x === 5).feet, [[5, 17]]);
  assert.equal(view.grid.tile(7, 5, 0), 8104);
  assert.equal(view.grid.tile(9, 9, 2), 303);
});

test('arcade projections consume only the artwork below each blocked support', () => {
  const { grid, put } = scene('tilec_interior');
  grid.data.fill(2932, 0, grid.w * grid.h);
  for (let x = 1; x <= 3; x++) for (let j = 0; j < 4; j++)
    put(x, 6 + j, 128 + x + 8 * j, j ? 16 : 15);
  const { view, props } = draw(grid);
  assert.equal(props.length, 3);
  for (const p of props) {
    assert.deepEqual(p.feet, [[p.x, 6]]);
    assert.equal(p.cells.length, 4);
    for (let y = 7; y <= 9; y++) assert.ok(view.grid.anyPassable(p.x, y));
  }
});

test('pond walls span the blocked courses including a cropped edge, leaving the entrance clear', () => {
  const { grid, put } = scene('VXTileE');
  grid.data.fill(2624, 0, grid.w * grid.h);
  for (const [x, y, col] of [[1, 3, [177, 185, 193, 201]], [1, 15, [177, 185, 193]],
    [2, 3, [177, 180, 188, 196]], [4, 3, [177, 179, 187, 195]], [1, 7, [209]]])
    col.forEach((k, j) => put(x, y + j, k));
  put(3, 4, 208, 16);
  const { props, view } = draw(grid);
  assert.equal(props.length, 5);
  assert.deepEqual(props.map(p => p.depth).sort(), [1, 3, 4, 4, 4]);
  assert.ok(props.every(p => p.material === 'stone' && p.depth === p.feet.length));
  assert.equal(view.grid.tile(3, 4, 2), 464);
});

test('palace railings follow the ledge and leave single decorations and stair gaps alone', () => {
  const { grid, put } = scene('RoyalTileset-TileE');
  grid.data.fill(2940, 0, grid.w * grid.h);
  for (const x of [1, 3, 4, 6, 7]) {
    put(x, 3, 67);
    if (x > 5) grid.data[3 * grid.w + x] = 8010;
  }
  const rails = courtRails(grid);
  assert.equal(rails.size, 4);
  for (const [i, rail] of rails) {
    assert.equal(rail.raised, i % grid.w > 5);
    const faces = [];
    drawCourtRail((mat, points) => faces.push(points), 0, 0, T, 0, 0.68, rail, 1, 2, 3);
    assert.ok(faces.length >= 54 && faces.flat(2).every(Number.isFinite));
  }
  put(4, 3, 67, 16);
  assert.equal(courtRails(grid).size, 0);
});

function draw(grid) {
  const before = grid.data.slice(), view = marketView(grid), models = [], props = [];
  addMarketProps(view.pieces, models, props, () => 0, T, () => 1.25);
  const owned = view.pieces.flatMap(p => p.cells.map(String));
  assert.equal(owned.length, new Set(owned).size);
  assert.deepEqual(grid.data, before);
  for (const { look } of models) {
    const m = propModel(look);
    for (const geo of [m.wood, wreckOf(m, look)]) {
      assert.ok(geo.attributes.position.count && geo.attributes.position.array.every(Number.isFinite), look.style);
      geo.dispose();
    }
  }
  return { view, props, models };
}

test('belfries distinguish a supported roof from the full freestanding maze footprint', () => {
  for (const roof of [false, true]) {
    const { grid, put } = scene(parish);
    grid.flags[4400] = 15;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
      if (!j && i !== 1) continue;
      put(2 + i, 2 + j, 128 + j * 8 + i, roof && j < 3 ? 16 : 15);
      grid.data[2 + i + (2 + j) * grid.w] = roof ? 4400 : 3248;
    }
    const { props: [p], view } = draw(grid);
    assert.equal(p.cells.length, 10);
    assert.equal(p.feet.length, 9);
    assert.equal(!!p.hung, roof);
    assert.equal(view.grid.tile(3, 5, 0), roof ? 4400 : 3248);
    assert.equal(view.grid.anyPassable(3, 5), !roof);
    assert.equal(p.targets.at(-1)[3], roof ? 5.18 : 6.28);
    put(3, 4, 0);
    assert.equal(draw(grid).props.length, 0);
  }
});

test('paired slate follows both terrace levels and leaves unrelated roof courses alone', () => {
  const { grid, put } = scene(parish);
  put(4, 4, 2, 16);
  put(4, 5, 10, 16);
  grid.data[4 + 4 * grid.w] = 5704;
  grid.data[4 + 5 * grid.w] = 7644;
  grid.flags[5704] = 15;
  const { view, props } = draw(grid);
  assert.equal(props.length, 2);
  assert.ok(props.every(p => p.hung && p.clearBelow));
  assert.equal(view.grid.anyPassable(4, 4), false);
  assert.equal(view.grid.anyPassable(4, 5), true);
  put(4, 6, 18);
  assert.equal(draw(grid).props.length, 0);
});

test('the conveyor preserves directional passage below a destructible head beam', () => {
  const { grid, put } = scene(machines);
  for (let y = 0; y < 6; y++) for (let i = 0; i < 3; i++) {
    put(2 + i, 1 + y, 1 + i + 8 * y, y === 0 ? 16 : y === 4 && i === 1 ? 0 : y === 5 ? [4, 6, 2][i] : 15);
    if (y > 0 && y < 4) grid.data[2 + i + (1 + y) * grid.w] = 6514;
  }
  grid.data[2 + 5 * grid.w] = 6166;
  for (let j = 5; j <= 7; j++) grid.data[3 + j * grid.w] = 1623;
  grid.flags[1623] = 6;
  put(3, 7, 50, 6);
  const { view, props: [p] } = draw(grid);
  assert.deepEqual(p.feet, [[2, 5], [4, 5]]);
  assert.equal(p.cells.length, 19);
  assert.deepEqual(p.targets.at(-1), [3, 5, 2.37, 5.9, 0.75]);
  for (const y of [5, 6, 7]) for (const bit of [1, 2, 4, 8])
    assert.equal(view.grid.passage(3, y, bit), grid.passage(3, y, bit));
  put(3, 7, 49, 4);
  assert.equal(draw(grid).props.length, 0);
});

test('stacked drums break by column, supplies stay on their counter and door stains stay flat', () => {
  const { grid, put } = scene(machines);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++)
    put(i + 1, j + 1, 200 + i + 8 * j, [16, 15, 0][j]);
  put(4, 3, 223);
  grid.data[grid.w * (grid.h + 3) + 4] = 4288;
  grid.flags[4288] = 15 | 128;
  put(6, 3, 158);
  const { view, props } = draw(grid);
  assert.equal(new Set(props.map(p => p.damageKey)).size, 3);
  assert.deepEqual(props.slice(0, 2).map(p => p.feet), [[[1, 2]], [[2, 2]]]);
  assert.ok(props[2].hung && props[2].clearBelow);
  assert.equal(view.grid.tile(4, 3, 1), 4288);
  assert.equal(millSurface(grid, 6, 3, 414), 'floor spatter');
});

test('each hanging cage has its own break point and no contact in either aisle', () => {
  const { grid, put } = scene(cabinets);
  for (const x of [2, 3]) {
    put(x, 4, 177, 16);
    put(x, 5, 185);
    put(x, 6, 193, 0);
  }
  const { props } = draw(grid);
  assert.deepEqual(props.map(p => p.feet), [[[2, 5]], [[3, 5]]]);
  assert.notEqual(props[0].damageKey, props[1].damageKey);
  assert.ok(grid.anyPassable(2, 4) && grid.anyPassable(2, 6));
  put(2, 6, 124, 0);
  assert.equal(draw(grid).props.length, 1);
});

test('the cabinet foot only folds up under a matching two-course wall', () => {
  const { grid, put } = scene(cabinets);
  put(4, 1, 128, 16);
  put(4, 2, 136);
  put(4, 3, 144, 0);
  grid.data[4 + grid.w] = 6610;
  grid.data[4 + 2 * grid.w] = 6616;
  assert.ok(cabinetToe(grid, 4, 3, 400) && grid.anyPassable(4, 3));
  put(4, 1, 129, 16);
  assert.equal(cabinetToe(grid, 4, 3, 400), false);
});

test('a flue owns its six supports and upper shaft, leaving the rear lane free', () => {
  const { grid, put } = scene(stacks);
  for (let j = 0; j < 10; j++) for (let i = 0; i < (j < 4 ? 4 : 5); i++) {
    const foot = j >= 7 && j <= 8 && i >= 1 && i <= 3;
    put(1 + i, 1 + j, 48 + i + j * 8, foot ? 15 : 0);
  }
  const { props: [p] } = draw(grid);
  assert.equal(p.cells.length, 46);
  assert.equal(p.feet.length, 6);
  assert.equal(p.targets.length, 7);
  assert.deepEqual(p.targets.at(-1), [3, 8.5, 2.64, 10.26, 1.19]);
  assert.ok(grid.anyPassable(3, 2));
  put(2, 2, 0, 0);
  assert.equal(draw(grid).props.length, 0);
});

test('catwalk posts require matching side rails and never replace a missing grate with floor', () => {
  const { grid, put } = scene(stacks);
  for (let j = 0; j < 5; j++) {
    put(2, 3 + j, 4 + j * 8);
    put(3, 3 + j, 5 + j * 8, j === 3 ? 16 : j === 0 || j === 4 ? 15 : 0);
  }
  const gap = 3 + 6 * grid.w;
  grid.data[gap] = 0;
  const sides = bridgeSides(grid), view = parapetView(grid, sides);
  assert.equal(sides.get(2 + 3 * grid.w).floor, 3 + 4 * grid.w);
  assert.equal(sides.get(2 + 7 * grid.w).gap, gap);
  assert.equal(view.tile(3, 6, 2), 0);
  assert.equal(grid.tile(3, 6, 2), 285);
  assert.equal(view.anyPassable(3, 6), false);
  put(2, 4, 20);
  assert.ok(!bridgeSides(grid).has(2 + 3 * grid.w));
});

test('the clipped oak roof follows the wall and drops out if a column is unsupported', () => {
  const { grid, put } = scene(quadSheet);
  for (let i = 0; i < 12; i++) {
    const x = i % 3, y = Math.floor(i / 3);
    put(x, y, 5 + x + y * 8, 0);
    grid.data[x + y * grid.w] = 7384;
  }
  const panels = new Map();
  quadRoofs(grid, panels, () => true);
  assert.equal(panels.size, 12);
  assert.equal(panels.get(1).rise(1), panels.get(2).rise(0));
  assert.ok(panels.get(1).rise(0.5) > panels.get(0).rise(0));
  panels.clear();
  quadRoofs(grid, panels, i => i !== grid.w);
  assert.equal(panels.size, 0);
  put(1, 2, 118);
  quadRoofs(grid, panels, () => true);
  assert.equal(panels.size, 0);
});

test('balcony art belongs to its own column and does not extend to incomplete courses', () => {
  const { grid, put } = scene(quadSheet);
  for (let j = 0; j < 4; j++) put(2, j, 217 + j * 8, j ? 15 : 0);
  assert.ok(galleryCourse(grid, 2, 0, 256 + 217));
  assert.ok(galleryCourse(grid, 2, 3, 256 + 241));
  put(2, 2, 232);
  assert.ok(!galleryCourse(grid, 2, 3, 256 + 241));
});

test('stocks follow uneven ledges and the two landing ornaments keep the transfer open', () => {
  const { grid, put } = scene(quadSheet);
  for (let i = 0; i < 2; i++) {
    put(2 + i, 1, 45 + i, 0);
    put(2 + i, 2, 53 + i);
    put(5 + i * 2, 3, 248 + i);
    grid.data[5 + i * 2 + grid.w * 3] = 4064;
  }
  for (let i = 0; i < 3; i++) put(5 + i, 4, 227 + i, 0);
  const { view } = draw(grid);
  for (const d of [1, -1]) {
    const models = [], props = [];
    addMarketProps(view.pieces, models, props, (_, y) => y === 4 ? 0.12 : 0, T, x => x === (d > 0 ? 2 : 3) ? 3 : 0.5);
    assert.equal(props[0].base, 0.5);
    assert.equal(models[0].look.pose, d * 2.5 * T);
    assert.equal(props[0].targets[d > 0 ? 0 : 1][2], 2.5 * T);
    assert.equal(props.length, 3);
    for (const p of props.slice(1)) {
      assert.equal(p.base, 0.12);
      assert.equal(p.y, p.targets[0][1]);
      assert.ok(p.y > 3.5 && p.clearBelow);
    }
    assert.ok(view.grid.anyPassable(6, 4));
  }
});

test('the portcullis and pointed gate leave a clear path up the middle', () => {
  for (const [style, rows] of [
    ['quadGrille', [[56, 57, 58, 59], [64, 65, 66, 67], [72, 73, 74, 75], [80, 81, 82, 83]]],
    ['quadArch', [[131, 132, 133], [139, 140, 141], [147, 148, 149]]],
    ['quadSpire', [[null, 177, null], [184, 185, 186], [192, null, 194], [200, null, 202], [208, null, 210]]],
  ]) {
    const { grid, put } = scene(quadSheet);
    rows.forEach((row, y) => row.forEach((k, x) => {
      if (k !== null) put(x, y, k, y === rows.length - 1 && (!x || x === row.length - 1) ? 15 : 16);
    }));
    const { view, props } = draw(grid);
    assert.equal(view.pieces[0].style, style);
    assert.equal(props[0].material, 'stone');
    assert.equal(props[0].feet.length, 2);
    assert.ok(view.grid.anyPassable(1, rows.length - 1));
    assert.ok(props[0].targets.some(([x, , low]) => x === 1 && low > 2));
    assert.ok(!props[0].targets.some(([x, , low]) => x === 1 && low < 2));
    put(1, 0, 119);
    assert.ok(!marketView(grid).pieces.some(p => p.style === style));
  }
});

test('each section of the Hanover vault owns its center support and the beams over both lanes', () => {
  const { grid, put } = scene(quadSheet);
  const rows = [[60, 60, 59, 60, 60], [60, 60, 59, 60, 60], [60, 60, 59, 60, 60],
    [76, 76, 68, 76, 76], [61, 62, 68, 61, 62], [69, 70, 68, 69, 70]];
  rows.forEach((row, y) => row.forEach((k, x) => put(x, y, k, x === 2 ? 15 : y === 5 ? 0 : 16)));
  const { view, props } = draw(grid);
  assert.equal(props.length, 6);
  assert.equal(new Set(props.map(p => p.damageKey)).size, 6);
  for (const [y, p] of props.entries()) {
    assert.deepEqual(p.feet, [[2, y]]);
    assert.equal(p.cells.length, 5);
    for (const x of [0, 1, 3, 4]) assert.ok(view.grid.anyPassable(x, y));
  }
  put(4, 5, 71);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'quadVault'));
});

test('the clock tower crossbeam and platform share a single damage owner without claiming the actors', () => {
  const { grid, put } = scene(quadSheet);
  [[88, 42, 42, 42, 89], [96, 50, 50, 50, 97], [104, 112, 112, 113, 105], [null, 120, 120, 121, null]]
    .forEach((row, y) => row.forEach((k, x) => { if (k !== null) put(x, y, k); }));
  const { view, props } = draw(grid);
  assert.equal(props.length, 1);
  assert.equal(props[0].material, 'wood');
  assert.equal(props[0].cells.length, 18);
  assert.equal(props[0].feet.length, 8);
  assert.ok(props[0].feet.every(([, y]) => y > 1));
  assert.equal(view.overlays.length, 0);
});

test('the court throne and canopy occupy floor rows only and leave the original occupant cell in place', () => {
  for (const [start, rows, back, width, name] of [
    [184, 5, 3, 3, 'regalThrone'], [165, 4, 2, 3, 'regalBed'], [198, 4, 0, 2, 'regalBed'],
  ]) {
    const { grid, put } = scene(regalSheet);
    for (let j = 0; j < rows; j++) for (let i = 0; i < width; i++) {
      put(1 + i, 1 + j, start + i + j * 8, j || start !== 165 ? 15 : 0);
      if (j < back) grid.data[1 + i + (1 + j) * grid.w] = 8096;
    }
    const { models, props, view } = draw(grid);
    assert.deepEqual(models.map(m => m.look.style), [name]);
    const p = props[0];
    assert.equal(p.feet.length, width * (rows - back));
    assert.ok(p.seatHeight > 0.7);
    assert.equal(p.feet.some(([, y]) => y <= back), false);
    for (let y = 1; y <= back; y++) assert.equal(view.grid.tile(1, y, 0), 8096);
    if (start === 165) {
      assert.ok(p.targets.some(([x, , lo]) => x === 2 && lo > 2.8));
      assert.ok(!p.targets.some(([x, , lo, hi]) => x === 2 && lo < 1.5 && hi > 1.5));
    }
    put(1, rows, 27);
    assert.equal(marketView(grid).pieces.length, 0);
  }
});

test('the dungeon couch follows the long wall without blocking its passable end or the next couch', () => {
  const { grid, put } = scene(regalSheet);
  for (const k of [35, 36]) {
    const x = k === 35 ? 2 : 8;
    for (let j = 0; j <= 6; j++) put(x, j, k + (j === 0 ? 0 : j === 6 ? 16 : 8), j === 6 ? 0 : 15);
  }
  const { props, models, view } = draw(grid);
  assert.equal(new Set(props.map(p => p.damageKey)).size, 2);
  for (const [i, p] of props.entries()) {
    assert.equal(p.feet.length, 6);
    assert.equal(p.cells.length, 7);
    assert.ok(view.grid.anyPassable(p.x, 6));
    assert.ok(p.targets.filter(([, , lo]) => lo > 0).every(([a]) => i ? a > p.x : a < p.x));
    const { wood } = propModel(models[i].look);
    wood.computeBoundingBox();
    assert.ok(wood.boundingBox.max.y < 1.5 && wood.boundingBox.max.z > 4.3);
    wood.dispose();
  }
});

test('a winged statue takes high hits at the sides, leaving floor, neighbouring prop and rugs intact', () => {
  const { grid, put } = scene(regalSheet);
  for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) put(i, j, 161 + i + j * 8, 16);
  put(1, 2, 178);
  put(2, 2, 106);
  put(0, 2, 16, 0);
  const { props, view } = draw(grid);
  assert.equal(props.length, 2);
  assert.deepEqual(props[0].feet, [[1, 2]]);
  assert.ok(props[0].targets.filter(([a]) => a !== 1).every(([, , lo]) => lo > 2.5));
  assert.equal(props[0].material, 'stone');
  assert.equal(millSurface(view.grid, 0, 2, view.grid.tile(0, 2, 2)), 'hide rug');
  assert.equal(view.grid.anyPassable(0, 0), true);
  assert.equal(view.grid.anyPassable(2, 0), true);
});

test('the study chair, pedestal plant and gallery urn have separate intact and broken meshes', () => {
  const { grid, put } = scene(studySheet);
  put(4, 1, 237, 16);
  put(4, 2, 245);
  put(5, 2, 248);
  put(6, 1, 243, 16);
  put(6, 2, 251);
  const { models, props } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['regalDiningChair', 'regalUrn', 'regalFern']);
  assert.deepEqual(props.map(p => p.feet), [[[4, 2]], [[5, 2]], [[6, 2]]]);
  assert.deepEqual(props.map(p => p.material), ['wood', 'clay', 'stone']);
  assert.equal(models[0].look.pose, -Math.PI / 2);
  put(4, 1, 238, 16);
  assert.deepEqual(draw(grid).models.map(m => m.look.style), ['regalUrn', 'regalFern']);
});

test('the passable bar seats preserve the counter approach and the side chair keeps its reversed foot', () => {
  const { grid, put } = scene(studySheet);
  for (let x = 2; x < 9; x++) put(x, 3, 8, 0);
  put(1, 4, 236);
  put(1, 5, 244, 0);
  const { view, props } = draw(grid);
  assert.equal(props.length, 8);
  for (const p of props.slice(0, 7)) {
    assert.ok(p.hung && p.clearBelow && p.seatHeight === 0.51);
    assert.equal(view.grid.anyPassable(p.x, p.y), true);
  }
  assert.deepEqual(props[7].feet, [[1, 4]]);
  assert.ok(view.grid.anyPassable(1, 5));
});

test('portraits at the scripted drop only move onto matching empty masonry and preserve passage', () => {
  const { grid, put } = scene(regalSheet);
  grid.flags[8096] = 15;
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
    const x = 4 + i + (j >> 1);
    put(x, j, 240 + i + (j & 1) * 8 + (j & 2), 0);
    grid.data[x + j * grid.w] = grid.data[2 + i + j * grid.w] = 8096;
  }
  const { grid: out } = marketView(grid);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) {
    const x = 4 + i + (j >> 1);
    assert.equal(out.tile(x, j, 2), 0);
    assert.equal(out.tile(2 + i, j, 2), grid.tile(x, j, 2));
    for (const a of [x, 2 + i]) for (const d of [2, 4, 6, 8]) assert.equal(out.passable(a, j, d), grid.passable(a, j, d));
  }
  put(2, 2, 66);
  assert.equal(marketView(grid).grid.tile(4, 0, 2), 496);
});

test('the short altarpiece takes its upper section from the void only for the complete drawing', () => {
  const { grid, put } = scene(regalSheet);
  grid.data[4] = 0;
  put(4, 0, 180, 0);
  for (const [i, k] of [187, 188, 187, 195, 196, 197, 203, 204, 205].entries()) {
    const x = 3 + i % 3, y = 1 + Math.floor(i / 3);
    grid.data[x + grid.w * y] = 8096;
    put(x, y, k, y < 3 ? 0 : 15);
  }
  const v = marketView(grid);
  assert.deepEqual(v.panels.get(4 + 3 * grid.w), [460, 452, 444, 436]);
  assert.equal(v.grid.tile(4, 0, 2), 0);
  assert.equal(v.grid.anyPassable(4, 0), grid.anyPassable(4, 0));
  put(3, 2, 30);
  assert.equal(marketView(grid).grid.tile(4, 0, 2), 436);
});

test('White Castletown arches leave their walking and transfer centres open', () => {
  for (const [first, w, style, flags] of [
    [40, 3, 'iceDoor', ['***', '***', '*.*', '#.#']],
    [130, 5, 'icePortico', ['*****', '*****', '##.##', '##.##']],
    [168, 5, 'icePortal', ['#####', '#####', '##.##', '##.##']],
  ]) {
    const { grid, put } = scene(hallSheet);
    for (let j = 0; j < 4; j++) for (let i = 0; i < w; i++) {
      const k = first + i + j * 8;
      put(2 + i, j + 1, k, ({ '#': 15, '.': 0, '*': 16 })[flags[j][i]]);
      if (first === 130 && j === 3 && (i === 0 || i === w - 1)) grid.data[2 + i + 4 * grid.w] = 5360;
      if (first === 168 && j < 3) {
        grid.data[2 + i + (j + 1) * grid.w] = 1647;
        grid.flags[1647] = 15;
      }
    }
    const { models, props, view } = draw(grid), centre = 2 + (w - 1) / 2;
    assert.deepEqual(models.map(m => m.look.style), [style]);
    const p = props[0];
    assert.equal(p.material, 'ice');
    assert.equal(p.cells.length, w * 4);
    assert.ok(p.feet.every(([x]) => x !== centre));
    assert.ok(p.targets.some(([x, , low]) => x === centre && low > 2.4));
    assert.ok(p.targets.every(([x, , low, , r]) => low > 2 || Math.abs(centre - x) * T > (r ?? T / 2)));
    assert.ok(view.grid.anyPassable(centre, 3) && view.grid.anyPassable(centre, 4));
    assert.equal(view.grid.tile(centre, 3, 0), grid.tile(centre, 3, 0));
    grid.data[grid.w * grid.h * 2 + 4 * grid.w + centre] = 0;
    assert.ok(!marketView(grid).pieces.some(p => p.style === style));
  }
});

test('frost hall canopy uses four masonry supports and keeps the wall intact', () => {
  const { grid, put } = scene(hallSheet);
  grid.flags[5360] = 15;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 7; j++) {
    const k = 72 + i + j * 8;
    grid.data[i + 2 + (j + 1) * grid.w] = 5360;
    put(i + 2, j + 1, k, [105, 107, 112, 116, 121, 123].includes(k) ? 15 :
      [106, 114, 120, 122, 124].includes(k) ? 0 : 16);
  }
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['iceCanopy']);
  assert.deepEqual(props[0].supports, [[2, 6], [3, 7], [5, 7], [6, 6]]);
  assert.ok(props[0].hung && props[0].clearBelow);
  for (const [x, y] of props[0].cells) {
    assert.equal(view.grid.tile(x, y, 0), 5360);
    assert.equal(view.grid.anyPassable(x, y), grid.anyPassable(x, y));
  }
  grid.data[2 + 6 * grid.w] = 1537;
  assert.ok(!marketView(grid).pieces.length);
});

test('ice statues face inward and the penguin leaves its event approachable', () => {
  const { grid, put } = scene(hallSheet);
  for (const [x, start] of [[1, 93], [7, 61]]) for (let j = 0; j < 4; j++)
    for (let i = 0; i < 3; i++) put(x + i, 2 + j, start + i + 8 * j, j < 3 ? 16 : 15);
  put(5, 8, 68, 0);
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.pose), [93, 61, 68]);
  assert.ok(props.slice(0, 2).every(p => p.feet.length === 3 && p.feet.every(([, y]) => y === 5)));
  assert.ok(view.grid.anyPassable(5, 8) && props[2].clearBelow);
  assert.equal(props[2].targets[0][4], 0.26);
});

test('the ice stairs rise to one landing and keep the original floor artwork', () => {
  assert.deepEqual(stairFloors(352), [[11, 10, 13, 12, 0.9, 0],
    [5, 7, 7, 9, 0, 0.9, 'x'], [17, 7, 19, 9, 0.9, 0, 'x']]);
  const { grid, put } = scene(hallSheet);
  put(4, 8, 16, 0);
  assert.equal(millSurface(grid, 4, 8, 272), null);
  grid.data[4 + 8 * grid.w] = 1559;
  assert.equal(millSurface(grid, 4, 8, 272), 'ice stair surface');
});

test('banquet counters keep their own height and collision apart from the dishes', () => {
  const { grid, put } = scene('Inside_C');
  grid.data[grid.w * grid.h + 2 * grid.w + 1] = 3954;
  grid.tileset.flags.data[3954] = 3727;
  put(1, 2, 37);
  put(2, 2, 37);
  put(3, 2, 23, 4);
  put(4, 2, 26, 0);
  put(5, 2, 27);
  grid.data[2 * grid.w + 5] = 8096;
  const { models, props, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['berryCake', 'berryCake', 'cellarService', 'cellarService']);
  assert.equal(view.grid.tile(1, 2, 1), 3954);
  assert.equal(view.grid.tile(5, 2, 2), 283);
  assert.ok(props[0].hung && props[0].clearBelow && !props[1].hung);
  assert.equal(props[0].base, 1.25);
  assert.ok(props[1].targets[0][3] > props[0].targets[0][3]);
  assert.equal(props[3].material, 'glass');
  for (const x of [1, 3, 4]) for (const bit of [1, 2, 4, 8])
    assert.equal(view.grid.passage(x, 2, bit), grid.passage(x, 2, bit));
});

test('balcony corners, matched statue and pillar feet preserve adjacent stairs and walls', () => {
  const { grid, put } = scene('Inside_C');
  put(2, 2, 229, 17);
  put(3, 2, 242, 2);
  put(4, 2, 243, 4);
  for (const x of [3, 4]) grid.data[2 * grid.w + x] = 6680;
  for (const y of [3, 4]) {
    put(5, y, 241);
    grid.data[y * grid.w + 5] = 8006;
  }
  put(5, 5, 249);
  put(6, 4, 171, 16);
  put(6, 5, 179);
  put(7, 4, 171, 16);
  const { models, props, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['gallerySpindles', 'balconyReturn', 'balconyReturn', 'galleryPillar', 'votiveStatue']);
  assert.ok(props[1].targets[0][0] < 3 && props[2].targets[0][0] > 4);
  assert.equal(props[0].stands, models[0].standKey);
  assert.equal(props[0].damageKey, props[0].stands);
  assert.ok(props.slice(0, 3).every(p => p.edgeRail) && !props[3].edgeRail);
  assert.notEqual(props[0].stands, `${models[0].x},${models[0].z}`);
  assert.equal(props[3].cells.length, 3);
  assert.deepEqual(props[3].feet, [[5, 5]]);
  assert.deepEqual(props[4].feet, [[6, 5]]);
  assert.equal(view.grid.tile(7, 4, 2), 427);
  assert.equal(view.grid.tile(5, 4, 0), 8006);
  for (const x of [2, 3, 4]) for (const bit of [1, 2, 4, 8])
    assert.equal(view.grid.passage(x, 2, bit), grid.passage(x, 2, bit));
});

test('interior stores generate finite intact and wreck meshes across the display variants', () => {
  const { grid, put } = scene('Inside_C');
  const frames = [2, 10, 18, 25, 31, 32, 39, 53, 59, 82, 86, 92, 95, 98, 101, 104, 106, 118, 125, 156, 158, 159, 160, 166];
  frames.forEach((k, i) => put(1 + i % 8, 1 + Math.floor(i / 8), k));
  for (const [x, k] of [[1, 168], [2, 184], [3, 187]]) {
    put(x, 6, k, 16);
    put(x, 7, k + 8);
  }
  const { props } = draw(grid);
  assert.equal(props.length, frames.length + 3);
  assert.equal(new Set(props.map(p => p.stands)).size, props.length);
});

test('static cages keep the chain, two bars and floor under one owner across sheet slots', () => {
  for (const empty of [false, true]) {
    const { grid, put } = scene('evilcastle_B');
    grid.tileset.tileset_names[7] = 'evilcastle_E';
    const bars = empty ? 256 + 6 : 65;
    for (let i = 0; i < 2; i++) {
      put(2 + i, 1, 256 + 16 + i, 16);
      put(2 + i, 2, 57 + i, 16);
      put(2 + i, 3, bars + i, 16);
      put(2 + i, 4, bars + 8 + i);
      put(2 + i, 5, 81 + i, 0);
    }
    const { models, props, view } = draw(grid);
    assert.deepEqual(models.map(m => m.look.style), ['ironCage']);
    assert.equal(props[0].cells.length, 8);
    assert.deepEqual(props[0].feet, [[2, 4], [3, 4]]);
    assert.equal(props[0].material, 'metal');
    assert.ok(props[0].targets[1][4] < 0.2);
    assert.ok(view.grid.anyPassable(3, 2) && view.grid.anyPassable(2, 5));
    assert.equal(millSurface(grid, 2, 5, 256 + 81), 'cage shadow');
    put(3, 4, bars + 9, 0);
    assert.ok(!marketView(grid).pieces.some(p => p.style === 'ironCage'));
  }
});

test('a wall recess keeps its masonry, while the two cauldrons stand on separate feet', () => {
  const { grid, put } = scene('evilcastle_B');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) {
    put(1 + i, 1 + j, 57 + 8 * j + i, j === 2 ? 15 : 16);
    grid.data[grid.w * (1 + j) + 1 + i] = 6272;
  }
  for (let i = 0; i < 4; i++) {
    put(4 + i, 3, 67 + i, 16);
    put(4 + i, 4, 75 + i);
  }
  const { models, props, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.pose), [67, 69]);
  assert.deepEqual(props.map(p => p.feet), [[[4, 4], [5, 4]], [[6, 4], [7, 4]]]);
  assert.equal(view.grid.tile(1, 3, 2), 256 + 73);
  assert.equal(view.grid.tile(2, 2, 0), 6272);
});

test('the fallen column follows its irregular support and does not fill its passable corners', () => {
  const { grid, put } = scene('evilcastle_B');
  for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++)
    put(2 + x, 4 + y, 128 + 8 * y + x, !y && x >= 2 || y === 2 && (x === 0 || x === 3) ? 0 : 15);
  const { props, view } = draw(grid);
  assert.equal(props.length, 1);
  assert.equal(props[0].material, 'stone');
  assert.equal(props[0].cells.length, 12);
  assert.equal(props[0].feet.length, 8);
  for (const [x, y] of [[4, 4], [5, 4], [2, 6], [5, 6]]) {
    assert.ok(view.grid.anyPassable(x, y));
    assert.ok(!props[0].targets.some(([a, b]) => a === x && b === y));
  }
});

test('loose links respect passage, intact sigils remain painted, incomplete cages stay unclaimed', () => {
  const { grid, put } = scene('evilcastle_B');
  grid.tileset.tileset_names[7] = 'evilcastle_E';
  for (let y = 3; y < 6; y++) put(7, y, 256 + 17, 16);
  put(3, 2, 57, 16);
  put(4, 2, 58, 16);
  put(3, 3, 65, 16);
  put(3, 4, 73);
  put(2, 8, 256 + 128, 0);
  const { models, props, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), Array(3).fill('floorLinks'));
  assert.ok(props.every(p => p.clearBelow && p.overheadOnly));
  assert.ok(view.grid.anyPassable(7, 4));
  assert.equal(view.grid.tile(3, 4, 2), 256 + 73);
  assert.equal(millSurface(grid, 2, 8, 512 + 128), 'ritual circle');
});

test('only a complete silver casket owns all four floor cells and its lid', () => {
  const { grid, put } = scene('evilcastle_B');
  for (const i of [0, 1]) for (const j of [0, 1]) put(2 + i, 7 + j, 202 + i + 8 * j);
  const { models, props } = draw(grid);
  assert.equal(models[0].look.style, 'silverCasket');
  assert.equal(props[0].material, 'metal');
  assert.equal(props[0].feet.length, 4);
  put(3, 8, 211, 0);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'silverCasket'));
});

test('the hanging manor chain projects onto the front of its ledge, keeping the layer below intact', () => {
  const { grid, put } = scene('evilcastle_B');
  grid.tileset.tileset_names[7] = 'evilcastle_E';
  grid.flags[3024] = 15;
  for (const x of [3, 4]) {
    for (const y of [2, 3]) grid.data[grid.w * y + x] = 6520;
    for (let y = 4; y <= 9; y++) grid.data[grid.w * (grid.h + y) + x] = 3024;
    [8, 16, 8, 16, 24].forEach((k, i) => put(x, 2 + i, 256 + k + x - 3, 16));
  }
  const { models, props, view } = draw(grid);
  assert.equal(models[0].look.style, 'dropChain');
  assert.deepEqual(props[0].supports, [[3, 9], [4, 9]]);
  assert.equal(props[0].y, 10);
  assert.ok(props[0].overheadOnly && props[0].clearBelow);
  assert.equal(view.grid.tile(4, 4, 1), 3024);
  assert.ok(!view.grid.anyPassable(4, 4));
  assert.ok(view.grid.anyPassable(4, 10));
});

test('icy banks use their actual support and keep water and walkable ground intact', () => {
  const { grid, put } = scene(snowfield);
  for (const x of [2, 3]) {
    for (let j = 0; j < 2; j++) {
      grid.data[(4 + j) * grid.w + x] = 2048;
      put(x, 4 + j, 218 + x - 2 + j * 8, j ? 15 : 16);
    }
  }
  put(7, 2, 66, 16); put(7, 3, 74, 0); put(7, 4, 82, 16); put(7, 5, 90);
  put(2, 8, 126, 0);
  const { models, props, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['rimeStump', 'serac', 'iceGrass']);
  assert.deepEqual(props[0].feet, [[7, 5]]);
  assert.deepEqual(props[1].feet, [[2, 5], [3, 5]]);
  assert.ok(props[1].overheadOnly && props[2].overheadOnly);
  assert.deepEqual(props.map(p => p.material), ['wood', 'ice', 'plant']);
  for (const [x, y] of [[7, 3], [2, 8], [2, 4], [3, 5]]) {
    assert.equal(view.grid.tile(x, y, 0), grid.tile(x, y, 0));
    assert.equal(view.grid.anyPassable(x, y), grid.anyPassable(x, y));
  }
  assert.ok(snowCover(snowfield, 512 + 137, 0));
  for (const f of [2, 4, 15, 16]) assert.ok(!snowCover(snowfield, 137, f));
  assert.ok(!snowCover('Inside_C', 137, 0));
});

test('the Windless Valley cave leaves the transfer open and does not extend the map through the cliff', () => {
  const { grid, put } = scene(snowfield);
  for (let x = 1; x <= 3; x++) {
    grid.data[grid.w * 7 + x] = 0;
    put(x, 7, x === 2 ? 205 : 153);
    put(x, 8, x === 2 ? 213 : 161, x === 2 ? 0 : 15);
  }
  const { models, props, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['iceCave']);
  assert.deepEqual(props[0].feet, [[1, 8], [3, 8]]);
  assert.deepEqual(props[0].targets.filter(([x]) => x === 2), [[2, 8, 2.64, 4.42, 0.94]]);
  assert.ok(view.grid.anyPassable(2, 8));
  assert.ok(!view.grid.anyPassable(2, 7));
  put(2, 8, 213, 15);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'iceCave'));
});

test('the snowfield transfer has a solid crown, supports on both sides and three clear lanes', () => {
  const { grid, put } = scene(snowfield);
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
    if (!x && !y) continue;
    put(x + 2, y + 3, 176 + y * 8 + x, x > 0 && x < 4 ? y < 3 ? 16 : 0 : 15);
  }
  const { models, props, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['glacierArch']);
  assert.equal(props[0].cells.length, 24);
  assert.equal(props[0].feet.length, 8);
  assert.ok(props[0].targets.some(([x, , lo]) => x === 4 && lo > 3));
  assert.ok(props[0].targets.every(([x, , lo]) => x === 2 || x === 6 || lo > 3));
  for (let y = 3; y <= 7; y++) for (let x = 3; x <= 5; x++)
    assert.equal(view.grid.anyPassable(x, y), grid.anyPassable(x, y));
  put(4, 6, 206, 15);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'glacierArch'));
});

test('palace props own all columns, spare neighbouring bays and stand on their original supports', () => {
  for (const [frame, width, flags, style] of [
    [70, 1, [16, 15], 'queenEffigy'], [40, 1, [16, 15], 'palaceCandles'],
    [55, 1, [16, 15], 'phonograph'], [104, 1, [16, 15], 'stoneBust'],
    [181, 1, [16, 15], 'courtFlowers'], [187, 1, [15], 'brassLamp'],
    [1, 2, [15, 15, 15], 'drapedBay'], [3, 2, [15, 15, 15], 'latticeBay'],
    [26, 2, [15, 15], 'drapedBay'], [152, 1, [16, 15, 0], 'foldingScreen'],
    [163, 1, [15], 'clubChair'], [171, 3, [15], 'clubSofa'],
  ]) {
    const { grid, put } = scene(queenSheet);
    flags.forEach((flag, j) => {
      for (let i = 0; i < width; i++) put(2 + i, 1 + j, frame + i + j * 8, flag);
    });
    const { props, models, view } = draw(grid);
    assert.deepEqual(models.map(m => m.look.style), [style]);
    assert.equal(props[0].cells.length, width * flags.length);
    assert.equal(props[0].targets.length, width);
    if (style === 'foldingScreen') {
      assert.deepEqual(props[0].feet, [[2, 2]]);
      assert.equal(view.grid.anyPassable(2, 3), true);
    }
    if (style.startsWith('club')) assert.equal(props[0].seatHeight, 0.56);
    const { wood } = propModel(models[0].look);
    wood.computeBoundingBox();
    assert.ok(Math.abs(wood.boundingBox.min.y) < 0.001, style);
    assert.ok(wood.boundingBox.max.y <= props[0].targets[0][3] + 0.04, style);
    wood.dispose();
  }
});

test('gallery rails and the crest over a transfer retain each original directional passage', () => {
  const { grid, put } = scene(queenSheet);
  put(1, 6, 88, 4);
  put(8, 6, 230, 2);
  put(4, 4, 5, 16); put(5, 4, 6, 16);
  put(4, 5, 13, 9); put(5, 5, 14, 0);
  put(4, 6, 141, 0); put(5, 6, 142, 0);
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['courtPortal', 'galleryBaluster', 'galleryBaluster']);
  assert.equal(props[0].targets.length, 3);
  assert.ok(props[0].targets.every(([x, , lo]) => lo > 2 || Math.abs(x - 4.5) > 0.8));
  for (const p of props) {
    assert.ok(p.overheadOnly && p.clearBelow);
    for (const [x, y] of p.cells) for (const d of [2, 4, 6, 8])
      assert.equal(view.grid.passable(x, y, d), grid.passable(x, y, d));
  }
  put(4, 6, 142, 0);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'courtPortal'));
});

test('both sides of each staircase have closed handrail ends at the next step height', () => {
  assert.ok(queenStep(queenSheet, 256 + 66));
  assert.ok(queenStep(queenSheet, 512 + 227));
  assert.ok(!queenStep(queenSheet, 70) && !queenStep('Inside_C', 66));
  for (const rise of [-0.75, 0.75]) {
    const ends = [[], []];
    for (let i = 0; i < 2; i++) stairBanister({ quad(points, uv, light, normal) {
      assert.ok(points.flat().every(Number.isFinite));
      assert.ok(points.every(([x]) => x >= i * T && x <= (i + 1) * T));
      if (points.every(([x]) => x === T)) ends[i].push(...points.map(p => p.map(v => v.toFixed(5)).join()));
      const [a, b, c] = points, u = b.map((n, j) => n - a[j]), v = c.map((n, j) => n - a[j]);
      const dot = normal.reduce((n, d, j) => n + d * (u[(j + 1) % 3] * v[(j + 2) % 3] -
        v[(j + 1) % 3] * u[(j + 2) % 3]), 0);
      assert.ok(dot > 0);
    } }, 1, 2, i * T, 0, T, 3 + i * rise, 3 + (i + 1) * rise);
    assert.equal(ends[0].length, 16);
    assert.deepEqual(ends[0].sort(), ends[1].sort());
  }
});

test('ward furniture joins whole drawings and only targets floor cells', () => {
  for (const [frame, w, h, style] of [[195, 3, 2, 'restraintSeat'], [178, 3, 2, 'velvetSeat'],
    [177, 1, 2, 'restraintSeat'], [70, 2, 2, 'wardCabinet'], [101, 3, 2, 'grandPiano'],
    [161, 1, 2, 'wardClock'], [117, 3, 2, 'wardTable'], [246, 1, 2, 'specimenTank'],
    [115, 1, 1, 'steelBench'], [159, 1, 1, 'wardLamp'], [157, 1, 1, 'instrumentPan'], [129, 1, 2, 'wardStove']]) {
    const { grid, put } = scene('FW_Horror_Tile-C');
    for (let i = 0; i < w; i++) {
      for (let j = 0; j < h; j++) put(i + 2, 1 + j, frame === 129 && j ? 139 : frame + i + 8 * j);
      if (h > 1) grid.data[grid.w + i + 2] = 6466;
    }
    const { props, models } = draw(grid);
    assert.deepEqual(models.map(m => m.look.style), [style]);
    assert.equal(props[0].cells.length, w * h);
    assert.equal(props[0].targets.length, w);
    assert.ok(props[0].targets.every(([, y]) => y === h));
    if (style.endsWith('Seat')) assert.equal(props[0].seatHeight, 0.62);
    const { wood } = propModel(models[0].look);
    wood.computeBoundingBox();
    assert.ok(Math.abs(wood.boundingBox.min.y) < 0.001, style);
    wood.dispose();
  }
});

test('the ward leaves original walkable lanes open under stools, loose remains and floor spikes', () => {
  for (const k of [104, 105, 142, 143, 174, 175, 206, 208, 210, 211, 213, 214, 215, 220, 221, 231, 234, 239, 243, 247, 255]) {
    const { grid, put } = scene('FW_Horror_Tile-C');
    const loose = [104, 105, 243, 247].includes(k);
    put(4, 4, k, loose ? 0 : 15);
    const { view, props } = draw(grid);
    assert.equal(props.length, 1, String(k));
    assert.equal(view.grid.tile(4, 4, 2), 0);
    if (loose) {
      assert.ok(props[0].overheadOnly && props[0].clearBelow);
      for (const d of [2, 4, 6, 8]) assert.equal(view.grid.passable(4, 4, d), grid.passable(4, 4, d));
    }
  }
});

test('ward bays embedded entirely in masonry leave the wall and neighbouring bench independent', () => {
  const { grid, put } = scene('FW_Horror_Tile-C');
  for (let j = 0; j < 2; j++) {
    grid.data[(j + 1) * grid.w + 2] = 6466;
    put(2, j + 1, 53 + 8 * j);
    put(j + 2, 3, 114 + j);
  }
  put(4, 2, 195);
  const { props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['steelBench', 'steelBench']);
  assert.deepEqual(props.map(p => p.feet), [[[2, 3]], [[3, 3]]]);
});

test('shears rest on the original raised ledge without replacing its support', () => {
  const { grid, put } = scene('FW_Horror_Tile-C');
  grid.data[3 * grid.w + 3] = 4448;
  grid.flags[4448] = 15;
  put(3, 3, 206);
  const { props, view, models } = draw(grid);
  assert.equal(view.grid.tile(3, 3, 0), 4448);
  assert.equal(view.grid.tile(3, 3, 2), 0);
  assert.equal(view.grid.anyPassable(3, 3), false);
  assert.equal(models[0].look.style, 'shears');
  assert.equal(models[0].y, 1.25 * T);
  assert.deepEqual(props[0].supports, [[3, 3]]);
});

test('White Castletown uses one overhead span downstairs and two low rails around a stone walk upstairs', () => {
  for (const above of [false, true]) {
    const { grid, put } = scene('ウィンターベル (1)');
    for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++)
      put(1 + x, 1 + y, 216 + (x === 4 ? 2 : x ? 1 : 0) + 8 * y, above ? y === 2 ? 0 : 15 : 16);
    for (const [j, left] of [227, 235, 235, 243, 251].entries())
      for (let i = 0; i < 3; i++) put(i + 3, 7 + j, left + i, i === 1 ? 0 : 15);
    const { view, props } = draw(grid);
    assert.equal(view.pieces.filter(p => p.style === 'snowOverpass').length, above ? 0 : 1);
    assert.equal(view.pieces.filter(p => p.style === 'snowParapet').length, above ? 6 : 0);
    assert.equal(view.pieces.filter(p => p.style === 'frostRail').length, 10);
    assert.equal(view.boards.size, above ? 10 : 5);
    assert.ok(view.grid.anyPassable(3, 3) && view.grid.anyPassable(4, 10));
    if (!above) assert.ok(props[0].clearBelow && props[0].overheadOnly);
    put(4, 9, 10, 0);
    assert.equal(marketView(grid).pieces.filter(p => p.style === 'frostRail').length, 0);
  }
});

test('only the upper route gets paved coping and the cliff retains its own damage', () => {
  for (const high of [false, true]) {
    const { grid, put } = scene('ウィンターベル (1)');
    for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++)
      put(3 + i, 2 + j, 57 + i + 8 * j, j >= 2 ? 0 : high ? j ? 15 : 0 : 16);
    put(7, 4, 60, 0);
    grid.data[7 + 4 * grid.w] = 4736;
    const { view, props } = draw(grid);
    assert.equal(view.boards.size, high ? 2 : 0);
    assert.equal(view.grid.tile(7, 4, 2), 316);
    assert.equal(view.pieces[0].style, high ? 'snowParapet' : 'raisedGrille');
    assert.equal(props.length, high ? 2 : 1);
    assert.ok(view.grid.anyPassable(3, 2) && view.grid.anyPassable(3, 5));
    assert.equal(view.grid.anyPassable(3, 3), !high);
  }
});

test('White Castletown keeps portcullis clearance, stall stock and paired drift footprints', () => {
  const { grid, put } = scene('ウィンターベル (1)', 18, 18);
  for (const [i, lower] of [104, 108, 116, 124].entries()) for (let d = 0; d < 2; d++) {
    put(1 + i * 2 + d, 1, 100 + d, 16);
    put(1 + i * 2 + d, 2, lower + d, lower === 124 ? 0 : 15);
  }
  for (const [x, y, k, h] of [[2, 4, 90, 4], [6, 4, 45, 2], [9, 4, 112, 2], [3, 12, 61, 2]])
    for (let j = 0; j < h; j++) for (let i = 0; i < 2; i++)
      put(x + i, y + j, k + 8 * j + i, k === 61 ? j ? 0 : 16 : 15);
  for (const [i, a] of [[77, 85, 93], [189, 197]].entries())
    for (const [j, v] of a.entries()) put(13 + i, 6 + j, v, i ? 0 : j < 2 ? 16 : 15);
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.filter(p => p.style === 'winterStall').map(p => p.pose), [104, 108, 116, 124]);
  const grille = props[view.pieces.findIndex(p => p.style === 'raisedGrille')];
  assert.ok(grille.clearBelow && grille.targets.slice(0, 2).every(t => t[2] >= 2.2));
  assert.ok(view.grid.anyPassable(3, 13) && view.grid.anyPassable(14, 7));
  assert.equal(view.pieces.length, 10);
});

test('nightmare heart and seal table own the drawing without removing the ceiling or rock face', () => {
  const { grid, put } = scene('do5');
  grid.tileset.tileset_names[4] = 'do5';
  grid.flags[1545] = 15;
  grid.data[grid.w * 6 + 4] = 1545;
  for (let x = 2; x <= 4; x++) {
    put(x, 2, 125 + x - 2);
    for (let j = 0; j < 5; j++) put(x, 3 + j, 133 + x - 2 + 8 * j, j < 3 ? 16 : 15);
  }
  for (let i = 0; i < 2; i++) {
    put(7 + i, 3, 174 + i, 16);
    put(7 + i, 4, 182 + i);
  }
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['amberHeart', 'sealTable']);
  assert.deepEqual(props.map(p => [p.cells.length, p.feet.length, p.material]), [[15, 5, 'glass'], [4, 2, 'stone']]);
  assert.equal(view.grid.tile(2, 2, 2), 381);
  assert.equal(view.grid.anyPassable(4, 6), false);
  assert.equal(view.grid.anyPassable(3, 6), true);
  put(3, 4, 22);
  put(7, 4, 18);
  assert.equal(marketView(grid).pieces.length, 0);
});

test('cropped pods only complete at the map edge and never block a walkable margin', () => {
  const { grid, put } = scene('do5', 8, 8);
  for (const x of [4, 7]) {
    put(x, 1, 172, 16);
    put(x, 2, 180, 16);
    put(x, 3, 184);
  }
  for (const y of [4, 6]) for (const i of [0, 1]) {
    put(1 + i, y, 168 + i, 16);
    put(1 + i, y + 1, 176 + i, 16);
  }
  const { view, props } = draw(grid);
  assert.deepEqual(props.map(p => p.cells.length), [3, 4]);
  assert.ok(props[1].clearBelow && props[1].overheadOnly);
  assert.equal(view.grid.anyPassable(1, 7), true);
  assert.equal(view.grid.tile(4, 3, 2), 440);
});

test('the complete webbed passage has raised ribs with level seams and continuous atlas coordinates', () => {
  const { grid, put } = scene('do5');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) put(i, j, 5 + j * 8 + i, 0);
  assert.ok(webTread(grid, 0, 0, 261) && webTread(grid, 2, 2, 279));
  put(1, 0, 41);
  assert.ok(!webTread(grid, 2, 2, 279));
  const ribs = [];
  webFloor({ quad(p, uv, light, normal) {
    assert.ok([...p.flat(), ...uv, ...light, ...normal].every(Number.isFinite));
    if (ribs.length) assert.deepEqual(ribs.at(-1).p[1], p[0]);
    ribs.push({ p, uv });
  } }, [0.1, 0.2, 0.3, 0.4], [1, 1, 1, 1], 3, 4, T, 1);
  assert.equal(ribs.length, 6);
  assert.equal(ribs[0].p[0][1], 1);
  assert.equal(ribs.at(-1).p[1][1], 1);
  assert.equal(ribs.at(-1).uv[3], 0.4);
});

test('both field tents keep the doorway clear and give the whole canvas one owner', () => {
  for (const k of [208, 232]) {
    const { grid, put } = scene('Outside_B');
    if (k === 232) {
      grid.data.fill(5456, 0, grid.w * grid.h);
      grid.flags[5456] = 15;
    }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) {
      put(2 + i, 3 + j, k + j * 8 + i, j === 0 ? 16 : j === 2 && i === 1 ? 0 : 15);
    }
    const { view, props } = draw(grid);
    assert.equal(props.length, 1);
    assert.equal(view.pieces[0].style, 'campTent');
    assert.equal(props[0].cells.length, 9);
    assert.equal(props[0].feet.length, 5);
    assert.equal(props[0].feet.some(([x, y]) => x === 3 && y === 5), false);
    assert.equal(view.grid.anyPassable(3, 5), true);
    assert.equal(view.grid.anyPassable(2, 5), k !== 232);
    assert.deepEqual(props[0].targets.at(-1).slice(0, 3), [3, 5, 1.86]);
    assert.equal(!!props[0].overheadOnly, k === 232);
    grid.flags[256 + k + 17] = 15;
    assert.equal(marketView(grid).pieces.length, 0);
    grid.flags[256 + k + 17] = 0;
    put(3, 4, 1);
    assert.equal(marketView(grid).pieces.length, 0);
  }
});

test('Carroll River conifers accept edge variants of the same bank and reject unrelated cliffs', () => {
  const { grid, put } = scene('Outside_B');
  grid.data.fill(5936, 0, grid.w * grid.h);
  grid.data[3 * grid.w + 4] = 5944;
  put(4, 1, 157, 16);
  put(4, 2, 158);
  put(4, 3, 165);
  put(2, 3, 156);
  put(3, 3, 159);
  put(5, 3, 163, 0);
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['snowFir', 'frostStump', 'winterRock', 'parkRock']);
  assert.deepEqual(props[0].feet, [[4, 2], [4, 3]]);
  assert.equal(view.grid.anyPassable(2, 3), true);
  assert.equal(grid.anyPassable(2, 3), false);
  assert.ok(props[3].overheadOnly);
  grid.data[3 * grid.w + 4] = 6320;
  assert.equal(marketView(grid).grid.tile(4, 2, 2), 256 + 158);
});

test('lily pads stay with the pond and small field plants never take a walking lane', () => {
  const { grid, put } = scene('Outside_B');
  const flowers = [189, 190, 191];
  for (const [x, k] of flowers.entries()) {
    put(x, 2, k);
    grid.data[2 * grid.w + x] = 2048;
  }
  grid.data[grid.w * grid.h + 2 * grid.w + 2] = 2190;
  grid.data[3 * grid.w + 3] = 2624;
  grid.data[grid.w * grid.h + 3 * grid.w + 3] = 3488;
  for (const [x, k] of [110, 111, 148, 154, 163, 170, 171, 175].entries()) put(x, 3, k, 0);
  const { view, props } = draw(grid);
  assert.equal(view.pieces.length, 11);
  assert.ok(props.every(p => p.overheadOnly && p.clearBelow));
  assert.ok(props.slice(0, 3).every(p => p.base === -0.06));
  for (let x = 0; x < 8; x++) assert.ok(view.grid.anyPassable(x, 3));
  assert.equal(view.grid.anyPassable(1, 2), false);
  assert.equal(view.grid.tile(2, 2, 1), 2190);
});

test('outdoor foliage stays on solid cliffs and becomes rooted on flat land', () => {
  const { grid, put } = scene('Outside_B');
  for (const [x, k] of [87, 100, 102, 105, 132, 133, 134, 135, 142, 156, 159, 160, 162, 164, 166,
    167, 173, 177, 179, 181, 182, 185].entries()) put(x % 11, 2 + Math.floor(x / 11), k);
  put(1, 6, 194);
  put(1, 7, 202);
  grid.data[3 * grid.w] = 7794;
  put(2, 6, 194);
  put(3, 6, 87);
  grid.data[6 * grid.w + 3] = 6562;
  grid.flags[6562] = 15;
  put(5, 6, 144);
  grid.data[6 * grid.w + 5] = 5456;
  const { view, props } = draw(grid);
  assert.equal(props.length, 25);
  assert.equal(view.grid.tile(3, 6, 2), 343);
  assert.deepEqual(props.slice(-3).map(p => p.cells.length), [2, 1, 1]);
  assert.ok(props.at(-1).overheadOnly);
});

test('level ladder landings match an uninterrupted run on the same sheet', () => {
  const { grid, put } = scene('Outside_B');
  put(2, 4, 237, 32);
  put(2, 5, 245, 0);
  assert.ok(ladderFoot(grid, 2, 5, 501));
  assert.ok(!ladderFoot(grid, 2, 5, 500));
  grid.flags[493] = 0;
  assert.ok(!ladderFoot(grid, 2, 5, 501));
});

test('a vine claims its lower drawing only on a second flat blocked bank cell', () => {
  const { grid, put } = scene('Outside_B');
  const index = grid.w + 2, consumed = new Uint8Array(grid.w * grid.h), pieces = [];
  grid.data[index] = 1649;
  grid.data[index + grid.w] = 1657;
  grid.flags[1649] = grid.flags[1657] = 15;
  put(2, 1, 192);
  put(2, 2, 200);
  bankPlant(grid, 2, 1, 448, () => false, pieces, consumed);
  assert.equal(pieces[0].depth, 1);
  assert.equal(consumed[index + grid.w], 0);
  bankPlant(grid, 2, 1, 448, () => true, pieces, consumed);
  assert.deepEqual(pieces[1].cols, [[456, 448]]);
  assert.equal(consumed[index + grid.w], 1);
  const models = [], props = [];
  addMarketProps(pieces.slice(1), models, props, () => 0, T);
  assert.equal(props[0].feet.length, 2);
  assert.equal(props[0].material, 'wood');
  const mesh = propModel(models[0].look);
  assert.ok(mesh.wood.attributes.position.array.every(Number.isFinite));
  mesh.wood.dispose();
});

test('a complete pressure tank has one owner and the grille shadow is walkable', () => {
  const { grid, put } = scene(works);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) put(2 + i, 1 + j, 152 + 8 * j + i, [16, 16, 15, 0][j]);
  put(5, 1, 152, 16);
  put(6, 1, 153, 16);
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['rustTank']);
  assert.deepEqual(props[0].feet, [[2, 3], [3, 3]]);
  assert.equal(props[0].cells.length, 8);
  assert.equal(props[0].material, 'metal');
  assert.ok(view.grid.tile(5, 1, 2));
  assert.ok(view.grid.anyPassable(3, 4));
  assert.equal(grid.anyPassable(2, 3), false);
});

test('the washroom uses its original flags and supports while a paper scrap stays flat', () => {
  const { grid, put } = scene(works);
  for (let i = 0; i < 3; i++) {
    put(1 + i, 2, 65);
    put(1 + i, 3, 73, 0);
  }
  put(5, 2, 113);
  put(5, 3, 121);
  put(6, 4, 13, 0);
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['washBowl', 'washBowl', 'washBowl', 'cistern']);
  assert.ok(props.slice(0, 3).every(p => p.overheadOnly && p.clearBelow && p.supports.length === 1));
  assert.equal(millSurface(grid, 6, 4, grid.tile(6, 4, 2)), 'loose papers');
  assert.ok(view.grid.anyPassable(1, 3));
  assert.ok(!grid.anyPassable(5, 3));
});

test('a mirror and two layered basin drawings form one fixture only when both sheets match', () => {
  const { grid, put } = scene(works), n = grid.w * grid.h;
  grid.tileset.tileset_names[5] = 'InsideBhai2a2';
  for (let y = 1; y <= 3; y++) grid.data[2 + y * grid.w] = 6464;
  for (const [y, t] of [[1, 9], [2, 17]]) {
    grid.data[2 + y * grid.w + 2 * n] = t;
    grid.flags[t] = 15;
  }
  put(2, 3, 65);
  put(2, 4, 73, 0);
  const { props, view } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['mirrorBowl']);
  assert.equal(props[0].cells.length, 4);
  assert.deepEqual(props[0].feet, [[2, 4]]);
  grid.tileset.tileset_names[5] = 'unrelated';
  const next = marketView(grid);
  assert.equal(next.grid.tile(2, 2, 2), 17);
  assert.equal(next.pieces[0].style, 'washBowl');
});

test('matching hazard stripes can mark a clear walkway or a solid stack', () => {
  for (const flag of [0, 15]) {
    const { grid, put } = scene(works);
    put(2, 4, 209, flag);
    put(2, 5, 217, flag);
    const { props, models } = draw(grid);
    assert.equal(models[0].look.style, flag ? 'safetyStack' : 'safetyPlate');
    assert.equal(!!props[0].overheadOnly, !flag);
    assert.equal(grid.anyPassable(2, 4), !flag);
    assert.ok(props[0].targets.every(a => flag ? a[3] >= 2 : a[3] <= 0.07));
  }
});

test('bracket lamps require a wall on the correct side and leave the lane clear', () => {
  const { grid, put } = scene(lutwidge);
  grid.data[2 + grid.w] = 6100;
  put(1, 1, 213, 16);
  put(3, 1, 214, 16);
  put(3, 2, 214, 16);
  const { props, view } = draw(grid);
  assert.equal(props.length, 2);
  for (const p of props) {
    assert.deepEqual(p.supports, [[2, 1]]);
    assert.ok(p.targets.every(a => p.base * T + a[2] >= 2.1));
    assert.ok(p.clearBelow && p.overheadOnly);
  }
  assert.equal(view.grid.tile(3, 2, 2), 470);
});

test('town rails require their own walkable plank and span either axis without changing map passage', () => {
  const { grid, put } = scene(lutwidge);
  for (let i = 0; i < 3; i++) {
    put(1 + i, 2, 192 + i, i === 1 ? 0 : 15);
    put(5, 1 + i, 216 + i * 8, i === 1 ? 0 : 15);
  }
  put(7, 1, 216);
  put(7, 2, 225, 0);
  const edges = bridgeSides(grid);
  assert.equal(edges.size, 4);
  for (const [i, { floor }] of edges) {
    assert.ok(!grid.anyPassable(i % grid.w, Math.floor(i / grid.w)));
    assert.ok(grid.anyPassable(floor % grid.w, Math.floor(floor / grid.w)));
  }
  grid.flags[256 + 224] = 15;
  assert.equal(bridgeSides(grid).size, 2);
});

test('packed cellar rows stay individual barrels, crates and bins before the wall pass', () => {
  const { grid, put } = scene('Outside_B');
  for (let y = 1; y < 4; y++) for (let x = 2; x < 5; x++) put(x, y, 77);
  for (const [x, k] of [116, 124, 117, 125, 81, 82, 85].entries()) put(x, 4, k);
  grid.data[7 + 4 * grid.w] = 7952;
  put(7, 4, 77);
  const { view, models, props } = draw(grid);
  assert.deepEqual(models.slice(0, 9).map(m => m.look.model), Array(9).fill('barrel'));
  assert.deepEqual(models.slice(9).map(m => m.look.style),
    ['crate', 'darkcrate', 'emptybin', 'emptybin', 'tub', 'tubful', 'oakSign']);
  assert.equal(new Set(props.map(p => p.stands)).size, 16);
  assert.ok(props.every(p => p.feet.length === 1 && p.cells.length === 1));
  assert.equal(view.grid.tile(7, 4, 2), 333);
  assert.equal(view.grid.tile(3, 2, 2), 0);
  assert.equal(grid.tile(3, 2, 2), 333);
});

test('a complete armchair stands at the seat even when the back covers a wall', () => {
  const { grid, put } = scene('VXTileD');
  grid.data[2 + grid.w] = 7952;
  put(2, 1, 68, 16); put(2, 2, 76);
  put(4, 1, 68, 16); put(6, 2, 76);
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.model), ['armchair']);
  assert.deepEqual(props[0].feet, [[2, 2]]);
  assert.equal(view.grid.tile(2, 1, 0), 7952);
  assert.equal(view.grid.tile(4, 1, 2), 324);
  assert.equal(view.grid.tile(6, 2, 2), 332);
  grid.data[2 + grid.w * 2] = 7960;
  assert.equal(draw(grid).models.length, 0);
});

test('pews and continuous sofa backs retain the seat lane and require both ends', () => {
  const { grid, put } = scene('VXTileD');
  for (let x = 1; x < 7; x++) put(x, 3, 120 + (x - 1) % 3, 0);
  put(8, 1, 108);
  for (let j = 2; j < 7; j++) put(8, j, 116, 2);
  put(8, 7, 124);
  const { props, view } = draw(grid);
  assert.deepEqual(props.map(p => p.feet.length), [7, 3, 3]);
  assert.ok(props[1].seatHeight > 0.4 && props[1].clearBelow);
  assert.ok(view.grid.anyPassable(2, 3));
  for (const bit of [1, 2, 4, 8]) assert.equal(view.grid.passage(8, 4, bit), grid.passage(8, 4, bit));
  put(8, 7, 125);
  assert.equal(draw(grid).models.length, 2);
});

test('kitchens and ovens anchor at the foot while shelf contents keep their own support', () => {
  const { grid, put } = scene('VXTileD');
  for (const [x, k] of [5, 21, 22, 23, 7].entries()) {
    grid.data[x + grid.w] = 7048;
    put(x, 1, k); put(x, 2, k === 5 ? 13 : k > 22 || k === 7 ? 15 : 14);
  }
  for (let col = 0; col < 2; col++) for (let j = 0; j < 3; j++) put(6 + col, j, 232 + 8 * j + col, j ? 15 : 16);
  grid.data[4 * grid.w] = 3569;
  grid.tileset.flags.data[3569] = 128 + 15;
  put(0, 4, 220);
  const { models, props, view } = draw(grid);
  assert.deepEqual(props[0].feet, [[6, 2], [7, 2]]);
  assert.equal(props[0].cells.length, 6);
  assert.equal(new Set(models.slice(1, 6).map(m => m.id)).size, 5);
  assert.ok(props.slice(1, 6).every(p => p.feet.length === 1 && p.y === 2));
  assert.equal(props[6].base, 1.25);
  assert.ok(props[6].hung && props[6].clearBelow);
  assert.equal(view.grid.tile(0, 4, 0), 3569);
  assert.equal(view.grid.tile(1, 1, 0), 7048);
});

test('parlour fixtures, crockery and church fittings have finite intact and broken meshes', () => {
  const { grid, put } = scene('VXTileD', 24);
  for (const [i, k] of [127, 169, 173, 186, 187, 203, 211, 212, 219, 220, 224, 225, 226, 227, 228].entries())
    put(i, 0, k, k === 169 ? 0 : 15);
  const rows = [[87, 95], [11, 19], [164, 172], [171, 179], [194, 202], [143, 140], [103, 111],
    [110, 118, 126], [168, 184], [192, 200], [193, 201], [208, 216], [209, 217], [210, 218], [150, 158, 166]];
  for (const [i, frames] of rows.entries()) frames.forEach((k, j) =>
    put(i, j + 2, k, [87, 164, 171, 103, 110, 118, 193, 208, 150].includes(k) ? 16 : k === 168 || k === 184 ? 0 : 15));
  for (let i = 0; i < 3; i++) {
    put(i, 6, 104 + i, 16); put(i, 7, 112 + i);
    put(i, 9, 83 + i, 16); put(i, 10, 91 + i); put(i, 11, 99 + i);
  }
  const { props, models } = draw(grid);
  assert.equal(props.length, 32);
  assert.equal(models.at(-1).look.style, 'grandPiano');
  assert.equal(props.at(-1).cells.length, 9);
  assert.equal(new Set(props.map(p => p.stands)).size, props.length);
});

test('crypt arches keep the lane open below the crown, including an incomplete return', () => {
  const { grid, put } = scene('VXTileE');
  for (const [x, frames] of [[1, [176, 179, 187, 195]], [2, [177, 186]], [3, [177, 208]],
    [4, [177, 184]], [5, [178, 180, 188, 196]], [7, [177, 179, 187, 195]], [8, [178, 186, 194]]])
    frames.forEach((k, j) => put(x, j + 1, k, j < 2 ? 16 : k === 194 ? 0 : 15));
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['cryptArc', 'cryptArc']);
  assert.deepEqual(props[0].feet, [[1, 3], [5, 3], [1, 4], [5, 4]]);
  assert.deepEqual(props[0].targets.filter(([, , low]) => low > 2).map(([x]) => x), [2, 3, 4]);
  assert.ok(view.grid.anyPassable(3, 3));
  assert.equal(props[1].targets.at(-1)[0], 8);
  put(3, 2, 208, 15);
  assert.equal(draw(grid).view.grid.tile(3, 2, 2), 464);
});

test('dungeon props leave walkable rails and scattered papers on their own support', () => {
  const { grid, put } = scene('VXTileE');
  for (const [i, k] of [135, 157, 142, 158, 119, 255].entries()) put(i + 1, 1, k, 0);
  for (const [i, k] of [5, 13, 16, 20, 24, 105, 106, 113, 114, 159].entries()) put(i, 3, k);
  for (const [i, k] of [174, 203, 211, 213, 238, 240, 241, 249].entries()) put(i, 5, k);
  grid.data[4 + 8 * grid.w] = 1555;
  for (const [i, k] of [130, 131, 132, 204, 242].entries()) {
    put(i, 8, k, 16);
    put(i, 9, k + 8);
  }
  const { props, models, view } = draw(grid);
  assert.equal(props.length, 29);
  for (const p of props.filter(p => p.y === 1)) {
    assert.ok(p.hung && p.clearBelow && p.targets[0][3] < 0.25);
    assert.ok(view.grid.anyPassable(p.x, p.y));
  }
  assert.equal(models.filter(m => m.look.style === 'mineTrack').length, 4);
  assert.equal(new Set(props.map(p => p.stands)).size, props.length);
});

test('dungeon monuments, treasure and stalls require a complete drawing on the right backing', () => {
  const { grid, put } = scene('VXTileE');
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    grid.data[i + j * grid.w] = 1571;
    put(i, j, 80 + i + j * 8);
    if (j < 2) {
      put(i, j + 5, 146 + i + j * 8, j ? 15 : 16);
      if (i < 2) {
        grid.data[i + 5 + j * grid.w] = 5936;
        put(i + 5, j, 228 + i + j * 8);
      }
    }
  }
  const { props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['treasureMound', 'clothCounter', 'memorialSlab']);
  assert.deepEqual(props.map(p => p.cells.length), [9, 4, 6]);
  put(2, 2, 97);
  assert.ok(!draw(grid).models.some(m => m.look.style === 'treasureMound'));
});

test('outdoor stalls keep a clear merchant lane and leave the wall behind a shallow canopy', () => {
  for (const front of [160, 184]) for (const side of [15, 16]) {
    const { grid, put } = scene('VXTileB');
    for (const [j, first] of [164, 172, 180, front, front + 8, front + 16].entries()) {
      for (let i = 0; i < 4; i++) {
        const edge = i === 0 || i === 3;
        put(3 + i, 1 + j, first + i, j === 5 ? 15 : !j || !edge ? 16 : j < 3 ? side : 15);
      }
    }
    const { props, models, view } = draw(grid);
    assert.equal(models[0].look.style, front === 160 ? 'draperStall' : 'grocerStall');
    assert.equal(props[0].cells.length, 24);
    assert.equal(props[0].feet.length, side === 15 ? 12 : 8);
    assert.equal(props[0].depth, side === 15 ? 5 : 3);
    assert.ok(view.grid.anyPassable(5, 5));
    assert.deepEqual(props[0].targets.filter(([x, y]) => x === 5 && y === 5).map(t => t[2]), [2.59]);
    put(4, 2, 173, 15);
    assert.ok(!marketView(grid).pieces.some(p => p.common));
    put(4, 2, 173, 16);
    put(3, 5, 0, 16);
    assert.ok(!marketView(grid).pieces.some(p => p.common));
  }
});

test('benches, trees and laundry have separate damage owners and retain walkable cells', () => {
  const { grid, put } = scene('VXTileB');
  for (const [j, t] of [104, 112, 120].entries()) put(2, 3 + j, t, 0);
  for (const [j, t] of [50, 59, 59, 58].entries()) put(4, 3 + j, t, j ? 15 : 16);
  for (const [j, t] of [221, 223, 223, 221].entries()) {
    put(3 + j, 8, 214, 0);
    put(3 + j, 9, t, 16);
  }
  const { view, models, props } = draw(grid);
  assert.equal(new Set(props.map(p => p.stands)).size, 3);
  const prop = style => props[models.findIndex(m => m.look.style === style)];
  assert.equal(prop('parkBench').depth, 3);
  assert.ok(prop('parkBench').clearBelow && view.grid.anyPassable(2, 4));
  assert.equal(prop('parkCypress').feet.length, 3);
  assert.ok(prop('parkCypress').targets.some(([, y, low]) => y === 6 && !low));
  assert.ok(prop('linenLine').targets.filter(([x]) => x === 4).every(([, , low]) => low >= 2));
  assert.ok(view.grid.anyPassable(4, 9));
});

test('outdoor plants, stones and tools start on the ground even when the model has a width', () => {
  const { grid, put } = scene('VXTileB');
  const tiles = [34, 40, 45, 51, 52, 76, 77, 93, 94, 95, 109, 110, 111, 117, 118, 119, 122, 126, 127, 148, 154, 156, 233];
  tiles.forEach((k, i) => put(i % 8 + 1, 2 + 2 * Math.floor(i / 8), k));
  const { models } = draw(grid);
  assert.equal(models.length, tiles.length);
  for (const { look } of models) {
    const geometry = propModel(look).wood;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    assert.ok(min.y <= 0.02 && min.y >= -0.15 && max.y > 0.17, look.style + ' ' + min.y);
    geometry.dispose();
  }
});

test('the pond curb, shrine and turf landing keep their own supports and directional limits', () => {
  const { grid, put } = scene('VXTileB');
  for (const [x, y, k] of [[2, 4, 255], [3, 4, 252], [2, 5, 245]]) {
    grid.data[x + y * grid.w] = 2048;
    grid.data[x + (grid.h + y) * grid.w] = 2144;
    put(x, y, k);
  }
  for (const [j, t] of [5931, 5921, 5933].entries()) {
    grid.data[4 + j + 8 * grid.w] = 2048;
    grid.data[4 + j + 9 * grid.w] = t;
    grid.data[4 + j + 10 * grid.w] = 1588;
    put(4 + j, 9, 240 + j, [10, 8, 12][j]);
  }
  put(8, 5, 224, 16);
  put(8, 6, 232);
  grid.data[8 + 6 * grid.w] = 2048;
  const { view, models } = draw(grid);
  assert.equal(models.filter(m => m.look.style === 'pondCurb').length, 3);
  assert.ok(models.some(m => m.look.style === 'poolStatue'));
  assert.equal(view.grid.tile(5, 9, 0), 1588);
  for (let x = 4; x <= 6; x++) for (const d of [2, 4, 6, 8])
    assert.equal(view.grid.passable(x, 9, d), grid.passable(x, 9, d));
  grid.data[8 + 6 * grid.w] = 7184;
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'poolStatue'));
});

test('a cropped ship prow can cross a second layer but must have every painted course', () => {
  const { grid, put } = scene('mapc_01');
  const n = grid.w * grid.h;
  grid.data.fill(0, 0, n);
  grid.data[n + 2] = 3047;
  for (const [j, row] of [[0, [65, 66]], [1, [73, 74]], [2, [81, 82]], [3, [88, 89, 90, 91]], [4, [96, 97, 98, 99]]])
    row.forEach((k, i) => put((j < 3 ? 2 : 1) + i, j, k, j ? 15 : 16));
  put(8, 1, 128, 16);
  put(8, 2, 135, 0);
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['foreRig']);
  assert.deepEqual(props[0].feet, [[1, 4], [2, 4], [3, 4], [4, 4]]);
  assert.equal(props[0].cells.length, 14);
  for (const y of [1, 2]) {
    assert.equal(view.grid.tile(8, y, 2), 0);
    assert.equal(view.grid.anyPassable(8, y), grid.anyPassable(8, y));
  }
  put(3, 3, 1);
  assert.equal(marketView(grid).pieces.some(p => p.style === 'foreRig'), false);
});

test('blocked fish on the wreck sea share short banks and never replace passable cabin paint', () => {
  const { grid, put } = scene('mapc_01');
  grid.tileset.tileset_names[1] = 'オイスターＡ２';
  const n = grid.w * grid.h;
  grid.data.fill(0, 0, n);
  for (let j = 0; j < 4; j++) for (let i = j < 2 ? 1 : 0; i < (j ? 4 : 3); i++)
    put(i, j, 68 + j * 8 + i, j === 1 && i === 3 ? 15 : 16);
  grid.flags[3047] = 15;
  grid.data.fill(3047, n + 55, n + 60);
  grid.data[n + 60] = 3048;
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.filter(p => p.style === 'fishBank').map(p => p.w), [3, 2]);
  assert.equal(props.filter(p => p.material === 'flesh' && p.clearBelow).length, 2);
  assert.equal(view.grid.tile(1, 5, 1), 0);
  assert.equal(view.grid.tile(5, 5, 1), 3048);
  assert.ok(!view.grid.anyPassable(1, 5) && view.grid.anyPassable(5, 5));
  grid.tileset.tileset_names[1] = 'Outside_A2';
  assert.equal(marketView(grid).grid.tile(1, 5, 1), 3047);
});

test('a rig on a painted seafood counter keeps the aisle open without consuming scripted counters', () => {
  const { grid, put } = scene('mapc_01');
  grid.tileset.tileset_names[1] = 'VXTileA2';
  const n = grid.w * grid.h;
  const table = [[4338, 4324, 4324, 4340], [4320, 4304, 4304, 4328], [0, 4304, 4304, 0],
    [0, 4304, 4304, 0], [0, 4332, 4332, 0]];
  table.forEach((row, j) => row.forEach((k, i) => {
    if (!k) return;
    grid.data[n + 2 + i + grid.w * (j + 1)] = k;
    grid.flags[k] = 15;
    if (j < 4 && i > 0 && i < 3) put(i + 2, j + 1, (j ? 72 : 64) + i, j ? 15 : 16);
  }));
  const { view, props } = draw(grid);
  assert.equal(view.pieces.filter(p => p.style === 'quayCounter').length, 3);
  assert.equal(view.grid.tile(3, 2, 1), 0);
  assert.equal(view.grid.tile(4, 5, 1), 0);
  assert.ok(view.grid.anyPassable(3, 2));
  assert.ok(props[0].targets.some(([, , lo, hi]) => lo > 3 && hi > 4));
  grid.flags[4304] |= 128;
  const scripted = marketView(grid);
  assert.equal(scripted.grid.tile(3, 2, 1), 4304);
  assert.ok(!scripted.pieces.some(p => p.style === 'quayCounter'));
});

test('quay rails, open deck boards, hatch, wheel and stair lanes have distinct damage contacts', () => {
  const { grid, put } = scene('mapc_01');
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 3; i++) {
      put(1 + i, 2 + j, 52 + i + j * 8, i === 1 || i === 2 && !j ? 0 : 15);
      put(5 + i, 2 + j, 245 + i + j * 8, i === 1 && !j ? 0 : 15);
    }
    put(9, 2 + j, 207 + 8 * j);
    grid.data[9 + grid.w * (2 + j)] = 0;
    put(8, 5 + j, 229 + 8 * j, 0);
    grid.data[8 + grid.w * (5 + j)] = 2048;
  }
  put(0, 0, 180); put(1, 0, 181);
  put(1, 6, 231); put(4, 6, 6); put(5, 6, 145, 0);
  const { view, props } = draw(grid);
  for (const s of ['boundSpar', 'quayBanister', 'quaySteps', 'bronzeVent', 'quayLight', 'helmStand', 'sternTip', 'cargoHatch'])
    assert.ok(view.pieces.some(p => p.style === s), s);
  assert.ok(view.boards.has(5 + grid.w * 6));
  assert.ok(view.grid.anyPassable(6, 2) && view.grid.anyPassable(2, 3) && view.grid.anyPassable(8, 5));
  assert.ok(props[view.pieces.findIndex(p => p.style === 'quaySteps')].clearBelow);
  assert.equal(new Set(props.map(p => p.stands)).size, props.length);
});

test('autumn banks, low drifts, broken stone steps and rocks retain the right beds and targets', () => {
  const { grid, put } = scene('do2');
  put(1, 2, 57);
  grid.data[1 + 2 * grid.w] = 2658;
  grid.tileset.flags.data[2658] = 15;
  put(2, 2, 103);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) put(3 + i, 4 + j, 76 + i + 8 * j, 0);
    for (let i = 0; i < 3; i++) put(4 + i, 7 + j, 13 + i + 8 * j, [2, 0, 4][i]);
  }
  put(4, 9, 76, 0);
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['emberBank', 'riverStones', 'leafDrift', 'leafSteps', 'leafSteps', 'leafSteps']);
  assert.equal(view.grid.anyPassable(1, 2), false);
  assert.equal(view.grid.tile(1, 2, 0), 2658);
  assert.equal(view.grid.anyPassable(2, 2), true);
  assert.equal(view.grid.tile(4, 9, 2), 332);
  assert.equal(props[2].targets.length, 4);
  for (const p of props.slice(2)) {
    assert.ok(p.clearBelow && p.overheadOnly);
    for (const [x, y] of p.cells) for (const d of [2, 4, 6, 8])
      assert.equal(view.grid.passable(x, y, d), grid.passable(x, y, d));
  }
});

test('forest cliff ridges close on the host column on all four sides', () => {
  const rocks = districtMaterials((slot, key) => key, () => 'shade')('autumn', 6);
  assert.equal(rocks.trim, 'autumn-leaves');
  assert.equal(rocks.face(281), 'autumn-rock');
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let r = 0; r < 3; r++) {
    const pts = [[0, 1.5, 0], [0, 0, 0], [z * 1.5, 0, -x * 1.5], [z * 1.5, 1.5, -x * 1.5]];
    let caps = 0, count = 0;
    rocks.detail((mat, vs, light, normal) => {
      if (mat === rocks.trim) caps++;
      count++;
      assert.ok(Math.abs(1 - Math.hypot(...normal)) < 1e-6);
      for (const [a, b, c] of vs) {
        assert.ok(b >= 0 && b <= 1.5);
        assert.ok(a * x + c * z >= 0 && a * x + c * z < 0.25);
        assert.ok(a * z - c * x >= 0 && a * z - c * x <= 1.5);
      }
    }, pts, [x, 0, z], r, 2, 4);
    assert.equal(count, r === 2 ? 8 : 0);
    assert.equal(caps, r === 2 ? 4 : 0);
  }
});

test('only the green do2 shallows and the matching waterline are wet', () => {
  const { grid, put } = scene('do2');
  grid.tileset.tileset_names[4] = 'do2';
  grid.data[1 + 2 * grid.w] = 1545;
  grid.data[1 + 3 * grid.w] = 1628;
  put(1, 2, 97, 0);
  put(1, 3, 87, 0);
  grid.data[1 + grid.w] = 1545;
  put(1, 1, 89, 0);
  assert.equal(autumnPool(grid, 1, 1), 1628);
  assert.equal(autumnPool(grid, 1, 2), 1628);
  assert.equal(autumnPool(grid, 1, 3), 1628);
  put(1, 2, 96, 0);
  assert.equal(autumnPool(grid, 1, 1), 0);
  grid.data[2 + grid.w] = 1625;
  grid.data[2 + 2 * grid.w] = 1633;
  grid.data[2 + 3 * grid.w] = 1628;
  assert.equal(autumnPool(grid, 2, 1), 1628);
  put(2, 2, 94);
  assert.equal(autumnPool(grid, 2, 1), 0);
  grid.data[1 + 3 * grid.w] = 1545;
  assert.equal(autumnPool(grid, 1, 2), 0);
  put(1, 3, 101, 0);
  assert.equal(autumnSurface(grid, 1, 3, 357), 'ravine shadow');
  assert.equal(autumnPool(grid, 1, 3), 0);
  grid.data[1 + 3 * grid.w] = 1628;
  grid.tileset.tileset_names[4] = 'do3';
  assert.equal(autumnPool(grid, 1, 3), 0);
});

test('walkable webs hang from the four corners with one owner and no changes to passage', () => {
  for (const [first, n] of [[152, 4], [156, 4], [198, 2], [214, 2]]) {
    const { grid, put } = scene(silkSheet);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) put(2 + x, 2 + y, first + x + 8 * y, 0);
    const { view, props, models } = draw(grid);
    assert.equal(models[0].look.style, 'floorWeb');
    assert.equal(props.length, 1);
    const [p] = props;
    assert.equal(p.targets.length, n * n);
    assert.ok(p.clearBelow && p.overheadOnly);
    assert.equal(p.supports.length, 4);
    for (const [x, y] of p.cells) assert.ok(view.grid.anyPassable(x, y) && !view.grid.tile(x, y, 2));
    put(2, 2, first, 15);
    assert.equal(marketView(grid).pieces.length, 0);
    put(2, 2, first, 0);
    put(3, 3, 12, 0);
    assert.equal(marketView(grid).pieces.length, 0);
  }
});

test('hanging sacks keep separate rack feet and do not consume the masonry behind a drawing', () => {
  const { grid, put } = scene(silkSheet);
  for (let i = 0; i < 4; i++) {
    put(i, 1, 216 + i);
    put(i, 2, 224 + i);
  }
  grid.data[grid.w] = 2048;
  const { view, props } = draw(grid);
  assert.equal(props.length, 4);
  assert.deepEqual(props[0].feet, [[0, 2]]);
  assert.equal(view.grid.anyPassable(0, 1), false);
  assert.ok(props.slice(1).every(p => p.depth === 2 && p.targets.length === 2));
  put(2, 2, 226, 16);
  assert.equal(marketView(grid).pieces.length, 3);
});

test('lily beds retain their banks and flags without filling unrelated holes or crossing row boundaries', () => {
  const { grid, put } = scene(gardenSheet, 5, 4);
  const names = grid.tileset.tileset_names;
  names[0] = 'Outside_A1';
  names[1] = 'A2_おばけ改編①';
  names[4] = 'A5_おばけ改変③';
  grid.flags[3824] = grid.flags[3844] = grid.flags[1656] = grid.flags[1641] = 15;
  grid.data[20 + 3] = grid.data[20 + 5] = 3824;
  grid.data[20 + 4] = 3844;
  grid.data[18] = 1656;
  grid.data[17] = 1641;
  assert.deepEqual([...gardenBasins(grid)], [[3, 0], [4, 0], [5, 0]]);
  put(3, 0, 201);
  put(3, 3, 192);
  const original = grid.data.slice();
  const beds = gardenBasins(grid);
  assert.deepEqual([...beds].sort(([a], [b]) => a - b), [[3, 2048], [4, 2068], [5, 0], [17, 0], [18, 1656]]);
  assert.equal(grid.anyPassable(4, 0), false);
  assert.deepEqual(grid.data, original);
  names[0] = 'Dungeon_A1';
  assert.equal(gardenBasins(grid).has(4), false);
});

test('garden lights ignore their walkable tops, floating flowers keep the water and a cask row fits three cells', () => {
  const { grid, put } = scene(gardenSheet);
  for (let j = 0; j < 3; j++) {
    put(2, j, 104 + 8 * j, j === 2 ? 15 : 16);
    put(3, j, 7 + 8 * j);
  }
  put(4, 0, 177, 16);
  put(4, 1, 185);
  put(5, 0, 201);
  put(6, 0, 176);
  grid.data[5] = 2048;
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['amethystLamp', 'gardenCask', 'fungusLog', 'pondBloom', 'hydrangea']);
  assert.deepEqual(props[0].feet, [[2, 2]]);
  assert.equal(props[1].depth, 3);
  assert.deepEqual(props[2].feet, [[4, 1]]);
  assert.ok(props[3].overheadOnly && !view.grid.anyPassable(5, 0));
  assert.equal(view.grid.tile(5, 0, 0), 2048);
});

test('crypt drawings share a damage owner in all four orientations and leave partial lids alone', () => {
  const { grid, put } = scene('Dungeon_C');
  for (const [x, y, k] of [[1, 1, 86], [2, 1, 87], [3, 1, 78], [3, 2, 102]]) {
    put(x, y, k);
    if (x === 3) put(x + 1, y, k + 1);
    else put(x, y + 1, k + 8);
  }
  put(6, 1, 86);
  const { view, props, models } = draw(grid);
  assert.equal(props.length, 4);
  assert.equal(view.grid.tile(6, 1, 2), 342);
  for (const [i, p] of props.entries()) {
    assert.equal(models[i].look.style, 'cryptCoffin');
    assert.equal(p.depth * p.w, 2);
    assert.equal(p.targets.length, 2);
    assert.deepEqual(p.feet, p.cells);
    for (const [x, y] of p.cells) assert.ok(!grid.anyPassable(x, y) && view.grid.anyPassable(x, y));
  }
});

test('golden arch has separate feet, an overhead keystone and no ownership of the doorway', () => {
  const { grid, put } = scene('Dungeon_C');
  for (const [j, row] of [[59, 60, 61], [67, null, 67], [75, null, 75]].entries())
    row.forEach((k, i) => { if (k) put(1 + i, 1 + j, k, j === 2 ? 15 : 16); });
  put(2, 3, 184, 0);
  const { view, props: [p] } = draw(grid);
  assert.deepEqual(p.feet, [[1, 3], [3, 3]]);
  assert.equal(p.cells.length, 7);
  assert.ok(p.targets.find(([x, , lo]) => x === 2 && lo > 3));
  assert.equal(view.grid.tile(2, 3, 2), 440);
  assert.ok(view.grid.anyPassable(2, 3));
  put(1, 3, 14);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'vaultArch'));
});

test('treasure heaps respect inverted footprints, raised coins and unblocked ore scatter', () => {
  const { grid, put } = scene('Dungeon_B');
  for (const k of [204, 205]) {
    put(k - 203, 1, k);
    put(k - 203, 2, k + 8, 0);
  }
  put(4, 1, 235);
  grid.data[4 + grid.w] = 2048;
  put(5, 1, 48, 0);
  const { view, props: [heap, coins, ore] } = draw(grid);
  assert.deepEqual(heap.feet, [[1, 1], [2, 1]]);
  assert.equal(heap.cells.length, 4);
  assert.equal(heap.y, 1);
  assert.ok(view.grid.anyPassable(2, 2));
  assert.ok(coins.overheadOnly && !view.grid.anyPassable(4, 1));
  assert.ok(ore.overheadOnly && view.grid.anyPassable(5, 1));
});

test('osseous mounds keep their empty passage corners and adjacent floor art', () => {
  const { grid, put } = scene(ossuarySheet);
  for (const [i, k] of [24, 25, 26, 32, 33, 34].entries())
    put(i % 3, Math.floor(i / 3), k, k === 34 ? 0 : 15);
  put(4, 3, 15, 0);
  const { props, view } = draw(grid);
  assert.equal(props.length, 5);
  assert.equal(view.grid.tile(2, 1, 2), 290);
  assert.equal(view.grid.tile(4, 3, 2), 271);
  assert.ok(view.grid.anyPassable(2, 1) && view.grid.anyPassable(4, 3));
});

test('hall inlays and sprouts keep both lanes clear while court grilles have solid feet', () => {
  const { grid, put } = scene('Dungeon_B');
  put(1, 2, 86, 0);
  put(1, 3, 94, 0);
  put(2, 3, 52, 0);
  put(3, 3, 246);
  put(4, 3, 88);
  const { models, props, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['inlaidColumn', 'caveSprout', 'bars', 'vaultPillar']);
  assert.deepEqual(props[0].targets.map(t => t[1]), [3, 2]);
  assert.ok(props[0].overheadOnly && props[1].overheadOnly && !props[2].overheadOnly);
  assert.ok(view.grid.anyPassable(1, 2) && view.grid.anyPassable(1, 3));
  put(1, 3, 94);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'inlaidColumn'));
});

test('vault tools, minerals, broken vessels and guardian statues have finite solid and wreck geometry', () => {
  const { grid, put } = scene('Dungeon_B');
  const ids = [57, 58, 60, 61, 62, 63, 99, 222, 223, 232, 233, 234, 236, 239, 250];
  ids.forEach((k, i) => put(i % 5, Math.floor(i / 5), k));
  for (const [i, k] of [64, 68, 83, 186, 188, 189].entries()) {
    put(i, 6, k, 16);
    put(i, 7, k + 8);
  }
  const { props } = draw(grid);
  assert.equal(props.length, ids.length + 6);
  assert.equal(new Set(props.map(p => p.stands)).size, props.length);
});

test('webs and vine trellises leave their middle lane open and reject incomplete spans', () => {
  for (const [sheet, start, width, style] of [['名無しの森 (2)', 232, 5, 'webArc'], ['名無しの森 (3)', 221, 3, 'vineArc']]) {
    const { grid, put } = scene(sheet), middle = 2 + (width - 1) / 2;
    for (let i = 0; i < width; i++) for (let j = 0; j < 3; j++)
      put(2 + i, 4 + j, start + i + j * 8, j < 2 ? 16 : i + 2 === middle ? 0 : 15);
    const { props, view, models } = draw(grid);
    assert.equal(props.length, 1);
    assert.equal(models[0].look.style, style);
    assert.equal(props[0].feet.length, width - 1);
    assert.ok(props[0].targets.every(([x, , low]) => x !== middle || low > 2));
    assert.ok(grid.anyPassable(middle, 6) && view.grid.anyPassable(middle, 6));
    put(2, 4, 19, 16);
    assert.equal(draw(grid).props.length, 0);
  }
});

test('forest root piles leave the pickup column open and never replace nearby event tiles', () => {
  const { grid, put } = scene('名無しの森 (3)');
  for (let i = 0; i < 3; i++) {
    put(4 + i, 5, 5 + i, 0);
    put(4 + i, 6, 13 + i, i === 2 ? 0 : 15);
  }
  const { view, props } = draw(grid);
  assert.deepEqual(props[0].feet, [[4, 6], [5, 6]]);
  assert.equal(props[0].x, 4.5);
  assert.equal(props[0].w, 2);
  assert.ok(view.grid.anyPassable(6, 5) && view.grid.anyPassable(6, 6));
  put(6, 5, 33);
  assert.equal(draw(grid).props.length, 0);
});

test('the gun deck, mess and aft cabin replace whole drawings and leave clipped or passable art alone', () => {
  const { grid, put } = scene('PirateShipInsideC_set');
  grid.tileset.tileset_names[5] = 'PirateShipInsideB_set';
  grid.tileset.tileset_names[4] = 'PirateShip-A5';
  grid.tileset.tileset_names[7] = 'PirateShipInsideD_set';
  for (const [x, y, k, w, d] of [[0, 0, 209, 2, 1], [5, 0, 242, 2, 1], [2, 2, 210, 1, 1],
    [3, 4, 180, 2, 2], [1, 8, 130, 2, 2], [3, 7, 256 + 81, 3, 1], [1, 10, 256 + 109, 2, 1]]) {
    for (let u = 0; u < w; u++) for (let v = 0; v < d; v++) {
      put(x + u, y + v, k + u + v * 8);
      grid.data[x + u + grid.w * (y + v)] = v ? 1585 : 0;
    }
  }
  put(9, 0, 209);
  put(8, 3, 182);
  put(9, 3, 183);
  put(8, 4, 190);
  put(9, 4, 191, 0);
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style),
    ['cannon', 'cannon', 'roundShot', 'messTable', 'chartDesk', 'wineHutch', 'shipBunk']);
  assert.deepEqual(models.slice(0, 2).map(m => m.look.pose), [Math.PI, 0]);
  assert.equal(props[0].material, 'metal');
  assert.equal(props[3].targets.length, 4);
  for (const p of props) for (const [x, y] of p.cells) {
    assert.equal(view.grid.tile(x, y, 0), 1596);
    assert.equal(view.grid.tile(x, y, 2), 0);
    assert.equal(grid.anyPassable(x, y), false);
  }
  assert.equal(view.grid.tile(9, 0, 2), 465);
  assert.equal(view.grid.tile(8, 3, 2), 438);
  assert.ok(view.grid.anyPassable(9, 4));
  grid.flags[1596] = 15;
  assert.equal(draw(grid).props.length, 0);
});

test('a hold ladder has one solid head and retains its two directional approach cells', () => {
  const { grid, put } = scene('PirateShipInsideC_set');
  grid.tileset.tileset_names[5] = 'PirateShipInsideB_set';
  grid.tileset.tileset_names[4] = 'PirateShip-A5';
  for (let i = 0; i < 4; i++) put(3, 4 + i, 31 + i * 8, [15, 6, 6, 0][i]);
  const { view, props } = draw(grid);
  assert.deepEqual(props[0].feet, [[3, 4]]);
  for (const y of [5, 6, 7]) for (const bit of [1, 2, 4, 8])
    assert.equal(view.grid.passage(3, y, bit), grid.passage(3, y, bit));
  put(3, 6, 47, 0);
  assert.equal(draw(grid).props.length, 0);
});

test('hold cargo needs an open wooden bed and keeps an overhead rope tile walkable', () => {
  const { grid, put } = scene('PirateShipInsideD_set');
  grid.tileset.tileset_names[5] = 'PirateShipInsideE';
  grid.tileset.tileset_names[7] = 'PirateShipInsideAlt';
  grid.tileset.tileset_names[8] = 'PirateShipInv-Cove';
  grid.data.fill(4016, 0, grid.w * grid.h);
  put(3, 3, 256 + 194, 16);
  put(3, 4, 256 + 202);
  put(5, 7, 512 + 53);
  put(6, 7, 512 + 54);
  const { view, props } = draw(grid);
  assert.deepEqual(props[0].feet, [[3, 4]]);
  assert.equal(props[0].cells.length, 2);
  assert.ok(view.grid.anyPassable(3, 3));
  assert.equal(view.grid.tile(5, 7, 0), 4016);
  assert.equal(props.length, 2);
  grid.data[5 + grid.w * 7] = 2048;
  assert.equal(draw(grid).props.length, 1);
  assert.equal(districtCourse('PirateShipInsideAlt', 88), null);
  for (const k of [10, 17, 32]) assert.equal(districtCourse('PirateShipInsideE', k), null);
  assert.equal(districtCourse('PirateShipInsideD_set', 216), 'hull');
});

test('ship furnishings reveal a deck only on the ship sheet and leave the original floor and pages alone', () => {
  const { grid, put } = scene('PirateShipInsideB_set');
  grid.tileset.tileset_names[4] = 'PirateShip-A5';
  put(3, 3, 89);
  put(4, 3, 90);
  put(5, 3, 93);
  put(6, 3, 95);
  put(6, 4, 103);
  for (const x of [3, 4, 6]) grid.data[x + grid.w * 3] = 0;
  grid.data[5 + grid.w * 3] = 1585;
  grid.data[6 + grid.w * 4] = 1596;
  const { view, props } = draw(grid);
  assert.equal(props.length, 3);
  for (const x of [3, 4, 5, 6]) {
    assert.equal(view.grid.tile(x, 3, 0), 1596);
    assert.equal(view.grid.tile(x, 3, 2), 0);
    assert.equal(grid.anyPassable(x, 3), false);
  }
  assert.equal(grid.tile(3, 3, 0), 0);
  assert.equal(grid.tile(5, 3, 0), 1585);
  grid.flags[1596] = 15;
  assert.equal(draw(grid).props.length, 0);
});

test('district materials distinguish deck and gate openings from walls and only face real plaster ornaments forward', () => {
  for (const [sheet, wall, hole, kind] of [
    ['オックス・ウォード (2)', 25, 249, 'college'], ['オックス・ウォード (2)', 43, 193, 'pier'],
    ['地中海Tile_C', 176, 200, 'plaster'], ['地中海Tile_D', 20, 30, 'plasterReturn'],
    ['地中海Tile_C', 20, 24, 'plaster'], ['地中海Tile_C', 49, 249, 'plaster'],
    ['PirateShipInsideB_set', 40, 37, 'hull'],
    ['PirateShipInsideB_set', 112, 201, 'bulkhead'],
  ]) {
    assert.equal(districtCourse(sheet, wall + 256), kind);
    assert.equal(districtCourse(sheet, hole), null);
    assert.equal(districtCourse('other', wall), null);
    const material = districtMaterials((slot, key) => key, () => 'color', (slot, k) => k)(kind, 6);
    assert.equal(material.face(0), material.base);
    assert.equal(material.face(164), material.base);
    assert.equal(material.face(256 + 164), kind === 'plaster' ? 164 : material.base);
    assert.equal(material.face(256 + 49), kind === 'plaster' ? 49 : material.base);
    const cr = [[0, 3, 1], [0, 1.5, 1], [1.5, 1.5, 1], [1.5, 3, 1]], quads = [];
    material.detail((mat, pts, normalShade, normal) => {
      assert.ok(pts.flat().every(Number.isFinite));
      assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-6);
      assert.ok(pts.every(([x, y]) => x >= 0 && x <= 1.5 && y >= 1.5 && y <= 3));
      quads.push(mat);
    }, cr, [0, 0, 1], 2, 2, 3, 256 + (kind === 'plasterReturn' ? 11 : 164));
    assert.ok(quads.length);
  }
});

test('terrace coping candidates need a continuous strip and a matching blocked foot', () => {
  const { grid, put } = scene('地中海Tile_C');
  const audit = auditScenery();
  for (const x of [1, 3, 5]) {
    grid.data[x + 5 * grid.w] = 1588;
    put(x, 3, 4, 16);
    if (x !== 3) put(x, 4, 12, 16);
    put(x, 5, x === 5 ? 21 : 20, x === 5 ? 0 : 15);
  }
  audit.add(353, grid);
  const strips = audit.report().rows.filter(r => r.treatment === 'plaster strip candidate');
  assert.deepEqual(strips.map(r => [r.frame, r.count, r.example[1]]), [[4, 1, 1], [12, 1, 1]]);
});

test('per-map scenery reports retain local examples, counts and rooms without drawings', () => {
  const audit = auditScenery({ byMap: true });
  const a = scene('do8'), b = scene('do8');
  audit.add(10, a.grid);
  a.put(1, 2, 195);
  b.put(4, 3, 195);
  b.put(8, 5, 195);
  audit.add(7, a.grid);
  const before = audit.report();
  audit.add(8, b.grid);
  const { rows, mapIds } = audit.report();
  assert.deepEqual(mapIds, [7, 8, 10]);
  assert.equal(before.rows[0].count, 1);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].count, 3);
  assert.equal(rows[0].maps, 2);
  assert.deepEqual(rows[0].locations, { 7: { count: 1, x: 1, y: 2 }, 8: { count: 2, x: 4, y: 3 } });
});

test('the A4 survey counts canopy and bark separately from overlaid objects', () => {
  const audit = auditScenery({ byMap: true });
  const { grid, put } = scene('VXTileB');
  grid.tileset.tileset_names[3] = 'VXTileA4';
  grid.data[0] = 5984;
  grid.data[1] = 6415;
  grid.data[2] = 6416;
  put(0, 0, 41);
  audit.add(1, grid);
  grid.tileset.tileset_names[3] = 'Inside_A4';
  audit.add(2, grid);
  const { rows, forestCandidates } = audit.report();
  assert.deepEqual(forestCandidates, { 1: 2 });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].count, 2);
});

test('timber crossing leaves three planks open and binds each rail to its own deck edge', () => {
  const { grid, put } = scene('VXTileEkaidan');
  for (let x = 2; x <= 4; x++) {
    const k = x === 2 ? 218 : 220;
    if (x === 2) put(x, 4, 210, 16);
    put(x, 5, k);
    put(x, 8, k + 8, 16);
    put(x, 9, k + 16);
    if (x !== 2) for (let y = 6; y <= 8; y++) grid.data[x + y * grid.w] = 1612;
  }
  const { view, props } = draw(grid);
  assert.equal(props.length, 6);
  assert.equal(view.boards.size, 6);
  assert.equal(view.pieces.filter(p => p.style === 'tetherPost').length, 2);
  for (const p of props) {
    const [[x, y]] = p.feet;
    assert.deepEqual(p.supports, [[x, y === 5 ? 6 : 8]]);
    assert.equal(view.grid.anyPassable(x, y), false);
    for (let row = 6; row <= 8; row++) assert.ok(view.grid.anyPassable(x, row));
  }
  put(4, 9, 12);
  assert.equal(draw(grid).props.length, 4);
  put(2, 4, 12);
  assert.equal(draw(grid).view.pieces.some(p => p.style === 'tetherPost'), false);
});

test('only complete cloud drawings over the lake disperse, retaining the underlying water and horizon', () => {
  const { grid, put } = scene('World_B');
  grid.tileset.tileset_names[0] = 'World_A1';
  const n = grid.w * grid.h;
  for (let j = 0; j < 4; j++) {
    const x = 3 + j % 2, y = 2 + (j >> 1);
    grid.data[x + grid.w * y] = j ? 2048 : 6272;
    if (j) grid.data[n + x + grid.w * y] = 2096;
    put(x, y, 238 + j % 2 + 8 * (j >> 1), 16);
  }
  const { props, view } = draw(grid);
  assert.equal(props.length, 1);
  assert.ok(props[0].disperses && props[0].overheadOnly && props[0].clearBelow);
  assert.equal(props[0].feet.length, 3);
  assert.equal(view.grid.tile(3, 2, 0), 6272);
  assert.equal(view.grid.tile(4, 3, 1), 2096);
  assert.equal(view.grid.anyPassable(4, 3), grid.anyPassable(4, 3));
  put(4, 3, 247, 15);
  assert.equal(draw(grid).props.length, 0);
  put(4, 3, 247, 16);
  grid.tileset.tileset_names[0] = 'Other_A1';
  assert.equal(draw(grid).props.length, 0);
});

test('open checkerboard carries loose sweets while wall decorations stay attached', () => {
  const { grid, put } = scene('食肉園 (7)');
  grid.tileset.tileset_names[3] = '食肉園 (3)';
  grid.data[2 + 2 * grid.w] = 7952;
  put(2, 2, 225);
  grid.data[3 + 2 * grid.w] = 4882;
  grid.flags[4882] = 15;
  put(3, 2, 195);
  put(4, 2, 198);
  const { view } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['jellyBean']);
  assert.equal(view.grid.tile(3, 2, 2), 451);
  assert.equal(view.grid.tile(4, 2, 2), 454);
  grid.flags[7952] = 15;
  assert.equal(draw(grid).props.length, 0);
});

test('miniature terrain is only demoted on a walkable board and keeps need all four quadrants', () => {
  const { grid, put } = scene('クイーン・ランド4');
  grid.data.fill(6800, 0, grid.w * grid.h);
  for (let i = 0; i < 24; i++) put(i % 8, Math.floor(i / 8), 64 + i);
  put(9, 4, 171);
  put(10, 4, 172);
  put(9, 5, 179);
  assert.equal(draw(grid).props.length, 24);
  put(10, 5, 180);
  const { view, props } = draw(grid);
  assert.equal(props.length, 25);
  assert.equal(props.at(-1).feet.length, 4);
  assert.ok(view.pieces.every(p => p.boardFloor && !p.onLedge));
  assert.equal(view.grid.tile(10, 5, 2), 0);
  grid.flags[6800] = 15;
  assert.ok(draw(grid).view.pieces.every(p => !p.boardFloor && p.onLedge));
  grid.data.fill(1537, 0, grid.w * grid.h);
  assert.equal(draw(grid).props.length, 0);
});

test('reef picks need their handle except at the edge, while a pier under a lintel stays structural', () => {
  const { grid, put } = scene('VXTileE');
  grid.data.fill(2816, 0, grid.w * grid.h);
  put(1, 0, 112);
  put(2, 2, 112);
  put(4, 2, 104, 16);
  put(4, 3, 112);
  for (const x of [6, 8]) for (let j = 0; j < 3; j++) {
    grid.data[x + grid.w * (4 + j)] = 1571;
    put(x, 4 + j, 185 + j * 8);
  }
  put(8, 3, 177);
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['reefPick', 'reefPick', 'arcadePier', 'mossWall']);
  assert.equal(view.grid.tile(2, 2, 2), 368);
  assert.equal(props.at(-1).cells.length, 4);
  assert.deepEqual(props.slice(0, 3).map(p => p.targets.length), [2, 2, 3]);
  assert.equal(props[2].material, 'stone');
  assert.equal(props[1].material, 'metal');
});

test('isolated ridge pairs stay below the ankle on an open arcade floor and leave actual roofs alone', () => {
  const { grid, put } = scene('VXTileC');
  grid.data.fill(1571, 0, grid.w * grid.h);
  for (const x of [1, 4, 7]) {
    put(x, 2, 2, 16);
    put(x, 3, 10, 16);
  }
  put(4, 4, 18, 16);
  put(8, 3, 11, 16);
  const { props, models, view } = draw(grid);
  const at = view.pieces.findIndex(p => p.style === 'slateInlay');
  assert.equal(view.pieces.filter(p => p.style === 'slateInlay').length, 1);
  assert.ok(props[at].overheadOnly && props[at].clearBelow);
  assert.deepEqual(props[at].supports, [[1, 2], [1, 3]]);
  assert.ok(view.grid.anyPassable(1, 3));
  const { wood } = propModel(models[at].look);
  wood.computeBoundingBox();
  assert.ok(wood.boundingBox.max.y < 0.064);
  wood.dispose();
});

test('ride seats and crown have elevated targets, leaving projected lanes and a wall clear', () => {
  const { grid, put } = scene('クイーン・ランド５');
  for (let i = 0; i < 96; i++) if (i !== 55) {
    put(i % 8, Math.floor(i / 8), 160 + i, [43, 44, 51, 52].includes(i) ? 15 : 16);
  }
  grid.data[3 * grid.w + 6] = 6466;
  grid.flags[6466] = 15;
  const { view, props } = draw(grid);
  assert.equal(props.length, 1);
  assert.equal(props[0].feet.length, 4);
  assert.equal(props[0].cells.length, 95);
  assert.equal(props[0].targets.length, 10);
  assert.ok(props[0].targets.slice(1).every(t => t[2] > 1.8));
  assert.ok(view.grid.anyPassable(3, 9));
  assert.equal(view.grid.tile(6, 3, 0), 6466);
  put(0, 4, 35);
  assert.equal(draw(grid).props.length, 0);
});

test('the fair tent leaves a walkable entrance and the shop keeps its original counter flags', () => {
  const { grid, put } = scene('クイーン・ランド６');
  for (let j = 0; j < 6; j++) for (let i = 0; i < 5; i++) {
    const k = 128 + j * 8 + i;
    put(i, j, k, j < 2 ? 16 : k === 170 ? 0 : 15);
  }
  put(7, 9, 242);
  const { view, props } = draw(grid);
  const tent = props.find(p => p.cells.length === 30);
  assert.ok(view.grid.anyPassable(2, 5));
  assert.ok(!tent.feet.some(([x, y]) => x === 2 && y === 5));
  assert.ok(tent.targets.at(-1)[2] > 3);
  const shop = scene('クイーン・ランド4');
  for (let i = 0; i < 6; i++) shop.put(i, 5, 35 + i, 143);
  shop.put(6, 4, 219);
  shop.put(7, 4, 225);
  assert.equal(draw(shop.grid).props.length, 8);
  assert.ok(shop.grid.isCounter(3, 5));
  shop.put(3, 5, 38);
  assert.equal(draw(shop.grid).props.length, 7);
});

function outward([a, b, c, d], n) {
  const [i, j, k] = b.map((v, t) => v - a[t]);
  const [l, m, r] = c.map((v, t) => v - a[t]);
  assert.ok(d.every(Number.isFinite) && Math.abs(Math.hypot(...n) - 1) < 1e-6);
  assert.ok((j * r - k * m) * n[0] + (k * l - i * r) * n[1] + (i * m - j * l) * n[2] > 0);
}

test('a coastal mill can lose an outer column at the map edge but needs its whole window', () => {
  for (const left of [-1, 3, 8]) {
    const { grid, put } = scene('地中海Tile_E');
    put(left + 1, 0, 146, 16);
    put(left + 2, 0, 147, 16);
    for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) {
      if (!grid.valid(left + i, j + 1)) continue;
      put(left + i, j + 1, 153 + i + j * 8, j < 5 ? 16 : i === 0 || i === 3 ? 0 : 15);
    }
    assert.equal(draw(grid).props.length, 0);
    for (const i of [0, 3]) if (grid.valid(left + i, 6)) put(left + i, 6, 193 + i);
    const { props, models, view } = draw(grid);
    assert.equal(props.length, 1);
    const p = props[0];
    assert.equal(models[0].look.style, 'millTower');
    assert.deepEqual(p.rotor, [left + 2, 5]);
    assert.equal(p.feet.length, p.w + 2);
    assert.equal(view.grid.anyPassable(left + 1, 6), false);
    assert.equal(view.grid.anyPassable(left + 1, 4), true);
    const n = p.targets.length;
    attachSails(p);
    assert.equal(p.targets.length, n + 5);
    assert.ok(p.targets.slice(n).every(([, z, lo, hi]) => z > p.y && lo >= 2.19 && hi > 5.74));
    const sails = propModel({ ...models[0].look, style: 'millSails' });
    assert.ok(sails.wood.attributes.position.array.every(Number.isFinite));
    sails.wood.dispose();
    put(left + 1, 3, 43, 16);
    assert.equal(draw(grid).props.length, 0);
  }
});

test('plaster bays, their windows and bell mounts share one blocked foot while raised terraces keep the wall', () => {
  const { grid, put } = scene('地中海Tile_C');
  const columns = [[33, 41, 49], [211, 219, 227], [212, 220, 228], [213, 221, 229], [160, 168, 176]];
  columns.forEach((column, i) => column.forEach((k, j) => put(i, j, k, j === 2 ? 15 : 16)));
  put(7, 4, 27);
  put(8, 4, 29);
  const { view, models, props } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), [...Array(5).fill('plasterWall'), 'cloisterSide', 'cloisterSide']);
  for (let x = 0; x < 5; x++) {
    assert.deepEqual(props[x].feet, [[x, 2]]);
    assert.deepEqual(props[x].bellMount, [x, 1]);
    assert.equal(props[x].targets.length, 1);
    assert.ok(view.grid.anyPassable(x, 1) && !view.grid.anyPassable(x, 2));
  }
  assert.ok(props[5].targets[0][0] < 7 && props[6].targets[0][0] > 8);
  grid.data[2 * grid.w] = 1588;
  put(1, 1, 0, 16);
  assert.equal(marketView(grid).pieces.length, 5);
});

test('a coastal flower bed keeps a separate damage target per shrub', () => {
  const { grid, put } = scene('地中海Tile_D');
  for (let y = 0; y < 4; y++) put(3, y, 130);
  const { props, models } = draw(grid);
  assert.equal(props.length, 4);
  assert.equal(new Set(props.map(p => p.stands)).size, 4);
  assert.ok(models.every(m => m.look.pose === 2 && m.look.style === 'citrusHedge'));
});

test('coastal arches leave the passage and any picture in it alone', () => {
  const { grid, put } = scene('地中海Tile_C');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++)
    put(i, j, 184 + i + j * 8, j < 2 ? 16 : i === 1 ? 0 : 15);
  const { view, props } = draw(grid);
  assert.deepEqual(props[0].feet, [[0, 2], [2, 2]]);
  assert.equal(view.grid.tile(1, 2, 2), 457);
  assert.equal(view.grid.anyPassable(1, 2), true);
  assert.ok(props[0].targets[2][2] > 2);
  put(1, 2, 201);
  assert.equal(draw(grid).props.length, 0);
});

test('jetty planks bridge water only in a complete row with an open centre', () => {
  const { grid, put } = scene('地中海Tile_E');
  for (let i = 0; i < 3; i++) {
    grid.data[i] = 2528;
    put(i, 0, 32 + i, i === 1 ? 0 : 15);
  }
  const { props, view } = draw(grid);
  assert.equal(props.length, 2);
  assert.equal(view.boards.get(1), 6);
  assert.equal(view.grid.tile(1, 0, 2), 289);
  assert.equal(view.grid.anyPassable(1, 0), true);
  assert.equal(view.grid.anyPassable(2, 0), false);
  assert.ok(props[0].targets[0][0] > 0 && props[1].targets[0][0] < 2);
  put(2, 0, 36);
  assert.equal(draw(grid).props.length, 0);
});

test('garden rails join returns to their own corner and leave gate thresholds alone', () => {
  const { grid, put } = scene('VXTileC');
  put(2, 1, 184);
  put(2, 2, 192);
  put(2, 3, 200);
  for (const [x, top, foot] of [[3, 208, 201], [4, 210, 218], [6, 228, 220], [7, 193, 201]]) {
    put(x, 2, top, 16);
    put(x, 3, foot);
  }
  put(5, 3, 219, 0);
  put(8, 2, 169, 16);
  put(8, 3, 201);
  const { props, models, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style),
    ['gardenReturn', 'gardenRail', 'flowerRail', 'gateRail', 'gateRail', 'gardenRail']);
  assert.deepEqual(props[1].feet, [[2, 3], [2, 2]]);
  assert.ok(props[1].targets.some(([x, y]) => x < 2 && y < 2));
  assert.equal(view.grid.tile(5, 3, 2), 475);
  assert.equal(view.grid.tile(8, 3, 2), 457);
  for (let x = 2; x <= 8; x++) for (const y of [2, 3])
    assert.equal(grid.anyPassable(x, y), view.grid.anyPassable(x, y));
});

test('a full shaft blocks three rows in the throne room, a free column blocks only the base', () => {
  for (const extended of [true, false]) {
    const { grid, put } = scene('tilec_interior');
    put(3, 0, extended ? 168 : 160, extended ? 15 : 16);
    put(3, 1, 168, extended ? 15 : 16);
    put(3, 2, 176);
    const { models, props, view } = draw(grid);
    assert.equal(models[0].look.style, 'courtColumn');
    assert.equal(props[0].feet.length, extended ? 3 : 1);
    assert.equal(view.grid.anyPassable(3, 1), !extended);
    assert.equal(view.grid.anyPassable(3, 2), false);
    put(3, 1, 170, 16);
    assert.equal(draw(grid).props.length, 0);
  }
});

test('the two-bay case is grounded on the study floor without taking the wall behind it', () => {
  const { grid, put } = scene('tilec_interior');
  for (let x = 0; x < 2; x++) for (let y = 0; y < 3; y++) {
    put(x, y, 109 + x + 8 * y);
    if (y < 2) grid.data[x + grid.w * y] = 6368;
  }
  const { models, props, view } = draw(grid);
  assert.equal(models[0].look.style, 'scholarCase');
  assert.deepEqual(props[0].feet, [[0, 2], [1, 2]]);
  assert.equal(view.grid.tile(0, 1, 0), 6368);
  assert.equal(view.grid.tile(0, 1, 2), 0);
  put(1, 0, 111);
  assert.equal(draw(grid).props.length, 0);
});

test('the same snow bridge distinguishes a street below from a deck crossing', () => {
  for (const overhead of [true, false]) {
    const { grid, put } = scene('ウィンターベル (7)');
    for (let y = 0; y < 3; y++) for (let x = 0; x < 5; x++) {
      const middle = x > 0 && x < 4;
      if (!middle && overhead) grid.data[x + grid.w * y] = 2048;
      put(x, y, (middle ? 1 : x / 2) + 8 * y, overhead ? 16 : middle && y !== 1 ? 15 : 0);
    }
    const { props, view, models } = draw(grid);
    assert.equal(props.length, overhead ? 1 : 6);
    assert.equal(models[0].look.style, overhead ? 'snowOverpass' : 'snowParapet');
    assert.equal(view.grid.anyPassable(2, 1), true);
    if (overhead) {
      assert.equal(props[0].supports.length, 6);
      assert.ok(props[0].clearBelow);
      assert.equal(view.grid.anyPassable(0, 1), false);
      assert.equal(view.grid.tile(2, 1, 2), 0);
    } else {
      assert.equal(view.boards.size, 5);
      assert.equal(view.grid.tile(2, 1, 2), 265);
      assert.equal(grid.anyPassable(2, 2), false);
      assert.equal(props.filter(p => !p.overheadOnly).length, 6);
    }
    put(4, 2, 123);
    assert.equal(draw(grid).props.length, 0);
  }
});

test('the ice corridor keeps a clear stone path and separate grounded mineral drawings', () => {
  const sheet = 'ウィンターベル (8)';
  for (const k of [184, 185, 196, 200, 209, 218]) {
    assert.equal(cavernFace(sheet, k + 768), 'ice');
    assert.ok(reliefProfile(sheet, k));
    assert.equal(cavernFace('Inside_B', k), null);
  }
  for (const k of [43, 44, 89, 98, 106]) assert.equal(cavernFace(sheet, k), 'basalt');
  for (const k of [137, 191, 193, 199, 207, 215, 222]) assert.equal(cavernFace(sheet, k), null);
  const { grid, put } = scene(sheet);
  for (const [x, k] of [[0, 236], [3, 238], [6, 222]])
    for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) put(x + u, v, k + u + v * 8);
  put(9, 0, 191, 16);
  put(9, 1, 199);
  put(9, 2, 137, 0);
  const { props, models, view } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['iceLean', 'iceLean', 'iceShelf', 'iceSpike']);
  assert.equal(props[0].feet.length, 4);
  assert.equal(props[3].feet.length, 1);
  assert.ok(view.grid.anyPassable(9, 2));
  put(0, 0, 137, 0);
  assert.equal(draw(grid).props.length, 3);
});

test('a complete snow awning sits on two posts and leaves the high street behind it alone', () => {
  const { grid, put } = scene('ウィンターベル (7)');
  for (let i = 0; i < 2; i++) {
    put(2 + i, 2, 177 + i, 0);
    put(2 + i, 3, 185 + i);
    put(2 + i, 4, 193 + i);
    grid.data[2 * grid.w + 2 + i] = 4739;
    grid.data[3 * grid.w + 2 + i] = 4745;
  }
  grid.flags[4739] = grid.flags[4745] = 15;
  const { view, props } = draw(grid);
  assert.deepEqual(props[0].feet, [[2, 4], [3, 4]]);
  assert.equal(props[0].cells.length, 6);
  assert.equal(view.grid.tile(2, 3, 0), 4745);
  assert.ok(view.grid.anyPassable(2, 2));
  put(3, 2, 175);
  assert.equal(draw(grid).props.length, 0);
});

test('the valley chips leave matching wall scars in their original masonry', () => {
  const { grid, put } = scene('ウィンターベル (10)');
  put(1, 1, 220);
  put(2, 1, 220);
  grid.data[grid.w + 2] = 4743;
  const { view, props } = draw(grid);
  assert.equal(props.length, 1);
  assert.equal(view.grid.tile(2, 1, 2), 476);
  assert.equal(view.grid.tile(1, 1, 2), 0);
});

test('frozen columns have a single owner and the kelp preserves the ford over blocked water', () => {
  const { grid, put } = scene('ウィンターベル (10)');
  grid.flags[2624] = 2063;
  grid.data.fill(2624, 0, grid.w * grid.h);
  for (let i = 0; i < 2; i++) {
    put(1 + i, 2, 70 + i);
    put(1 + i, 3, 78 + i);
    put(5 + i, 3, 62 + i, 0);
  }
  const { view, props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style), ['icePost', 'glacialKelp']);
  assert.deepEqual(props.map(p => p.supports.length), [4, 2]);
  assert.ok(props.every(p => p.overheadOnly));
  assert.equal(view.grid.tile(1, 2, 0), 2624);
  assert.equal(view.grid.tile(5, 3, 2), 0);
  assert.equal(view.grid.anyPassable(1, 3), false);
  assert.equal(view.grid.anyPassable(5, 3), true);
  put(2, 3, 89, 0);
  put(6, 3, 63, 15);
  assert.equal(draw(grid).props.length, 0);
});

test('the White Gate booth leaves the recess open and requires both original jambs', () => {
  const { grid, put } = scene('ウィンターベル (7)');
  grid.tileset.tileset_names[5] = 'ウィンターベル (1)';
  for (let v = 0; v < 3; v++) for (let u = 0; u < 3; u++)
    put(2 + u, 2 + v, 128 + u + 8 * v, v === 2 && u === 1 ? 0 : 15);
  const panels = new Map();
  snowHouses(grid, panels, () => true);
  assert.equal(panels.size, 8);
  assert.equal(panels.has(3 + 4 * grid.w), false);
  assert.equal(panels.get(2 + 3 * grid.w).rise(1), panels.get(3 + 3 * grid.w).rise(0));
  panels.clear();
  snowHouses(grid, panels, i => i !== 2 + 4 * grid.w);
  assert.equal(panels.size, 0);
  put(3, 4, 145);
  snowHouses(grid, panels, () => true);
  assert.equal(panels.size, 0);
  assert.equal(rampartBlock('雪国 (1)', 768 + 184), true);
  assert.equal(rampartBlock('雪国 (1)', 768 + 133), false);
  assert.equal(rampartBlock('Outside_B', 184), false);
});

test('only directional snow ledges get stone edges, with matching end caps on both axes', () => {
  const sheet = 'ウィンターベル (6)';
  for (const flag of [0, 15, 18]) assert.equal(driftEdge(sheet, 904, flag), false);
  assert.equal(driftEdge('Outside_B', 904, 2), false);
  assert.equal(driftEdge(sheet, 909, 2), false);
  assert.equal(driftEdge(sheet, 904, 2), true);
  for (const east of [true, false]) {
    const strip = (x, y, start, end) => {
      const faces = [];
      snowBank((mat, points, shades, n) => {
        outward(points, n);
        assert.ok(shades.every(Number.isFinite));
        faces.push(points);
      }, x, y, east, start, end, T, 'rock', 'snow', 'ice');
      assert.equal(faces.length, 48);
      return faces.flat();
    };
    const seam = pts => [...new Set(pts.filter(v => v[east ? 2 : 0] === (east ? 4 : 5) * T).map(String))].sort();
    const a = seam(strip(4, 4, 0, 0.25)), b = seam(strip(east ? 4 : 5, east ? 3 : 4, 0.25, 0));
    assert.equal(a.length, 10);
    assert.deepEqual(a, b);
  }
});

test('only a complete steel leg over void folds into a breakable railing', () => {
  const { grid, put } = scene('InsideDhai2'), i = 5 + grid.w * 6;
  for (const [row, k] of [5, 13, 21, 29, 45, 53, 61, 53].entries()) {
    put(5, row + 2, k, k === 5 ? 15 : row < 4 ? 0 : 16);
    if (row !== 3) grid.data[5 + grid.w * (row + 2)] = 0;
  }
  grid.data[5 + grid.w * 10] = 0;
  assert.deepEqual([...gratingCells(grid)], [3, 4, 5].map(y => 5 + grid.w * y));
  const sides = bridgeSides(grid), view = parapetView(grid, sides);
  assert.equal(sides.get(i).leg, 3);
  assert.equal(view.tile(5, 6, 2), 256 + 37);
  assert.equal(view.tile(5, 7, 2), 0);
  assert.equal(grid.tile(5, 7, 2), 256 + 53);
  assert.equal(view.anyPassable(5, 7), false);
  grid.data[i + grid.w] = 1537;
  assert.ok(!bridgeSides(grid).has(i));
  for (const bent of [false, true]) {
    let count = 0;
    steelGrate((points, n) => { outward(points, n); count++; }, (u, v, h) => [u, h, v], bent);
    assert.equal(count, bent ? 120 : 60);
  }
});

test('fairground arches leave the lane open and join the high span to the two posts', () => {
  for (const [sheet, start, w] of [['クイーン・ランド (5)', 80, 5], ['クイーン・ランド (3)', 100, 4]]) {
    const { grid, put } = scene(sheet);
    for (let j = 0; j < 3; j++) for (let d = 0; d < w; d++)
      put(2 + d, 3 + j, start + 8 * j + d, j < 2 ? 16 : d && d < w - 1 ? 0 : 15);
    const { props: [gate] } = draw(grid);
    assert.deepEqual(gate.feet, [[2, 5], [1 + w, 5]]);
    assert.equal(gate.targets.length, w);
    assert.ok(gate.targets.slice(2).every(t => t[2] > 2 && t[3] > t[2]));
    assert.ok(grid.anyPassable(3, 5));
    put(3, 5, start + 17, 15);
    assert.ok(!marketView(grid).pieces.some(p => p.gate));
  }
});

test('festival turrets and parasols keep the original footprint and animated balloons stay sprites', () => {
  const { grid, put } = scene('クイーン・ランド (5)');
  for (const [j, start] of [160, 168, 176, 184, 192].entries())
    for (let d = 0; d < 3; d++) put(2 + d, 1 + j, start + d, j === 4 && d === 1 ? 15 : 16);
  for (const [j, start] of [197, 205, 221].entries())
    for (let d = 0; d < 3; d++) put(2 + d, 8 + j, start + d, j === 2 ? 15 : 16);
  const { view } = draw(grid);
  assert.deepEqual(view.pieces.find(p => p.style === 'whiteTurret').feet, [[3, 5]]);
  assert.equal(view.pieces.find(p => p.style === 'pinkParasol').feet.length, 3);
  for (const name of ['揺れる風船', '!$揺れる風船']) assert.equal(originalEventRole(name), 'swaying balloons');
});

test('a carousel has one damage owner for all 56 frames and rejects incomplete layouts', () => {
  const { grid, put } = scene('クイーン・ランド');
  for (let j = 0; j < 8; j++) for (let d = 0; d < 7; d++)
    put(2 + d, 2 + j, 48 + 8 * j + d, j < 3 ? 16 : d === 0 || d === 6 ? 0 : 15);
  const { props, models } = draw(grid);
  assert.equal(props.length, 1);
  assert.equal(models[0].look.style, 'roundabout');
  assert.equal(props[0].cells.length, 56);
  assert.equal(props[0].feet.length, 25);
  put(4, 6, 241);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'roundabout'));
});

test('court rails follow blocked corners and keep separate wall faces', () => {
  const { grid, put } = scene('TileD_exterior1');
  for (const [x, y, k] of [[3, 4, 203], [4, 4, 204], [3, 5, 211], [8, 8, 220]]) {
    put(x, y, k);
    grid.data[x + y * grid.w] = 0;
  }
  const rails = courtRails(grid);
  assert.equal(rails.size, 3);
  assert.equal(rails.get(47).run, 'ES');
  assert.equal(grid.anyPassable(3, 4), false);
  for (const rail of rails.values()) {
    let count = 0;
    drawCourtRail((mat, points, light, n) => {
      outward(points, n);
      count++;
    }, 3, 4, T, 0, 0.68, rail);
    assert.equal(count, 90);
  }
  put(3, 4, 203, 16);
  assert.ok(!courtRails(grid).has(47));
});

test('stone spans require the landings, bare middle and a passable route throughout', () => {
  const { grid, put } = scene('TileD_exterior1');
  for (const [y, frame] of [[3, 227], [4, 235], [5, 235], [6, 243], [7, 251]]) {
    for (let i = 0; i < 3; i++) {
      grid.data[4 + i + y * grid.w] = y === 3 ? 3276 : 0;
      put(4 + i, y, frame + i, 5632);
    }
  }
  const span = stoneCrossings(grid);
  assert.equal(span.size, 15);
  for (const i of [0, 1, 2]) {
    let count = 0;
    coping({ quad(points, uv, light, n) {
      outward(points, n);
      assert.ok(uv.every(v => v >= 0 && v <= 1));
      count++;
    } }, [0, 0, 1, 1], 0, 0, T, 0, span.get(4 + i + 5 * grid.w));
    assert.equal(count, i === 1 ? 0 : 4);
  }
  put(5, 4, 236, 15);
  assert.equal(stoneCrossings(grid).size, 0);
  put(5, 4, 236, 0);
  put(6, 7, 250, 0);
  assert.equal(stoneCrossings(grid).size, 0);
});

test('snow houses preserve wall openings and share a continuous ridge only on complete slopes', () => {
  const { grid, put } = scene('ウィンターベル (1)');
  grid.flags[5024] = 15;
  for (let y = 3; y <= 8; y++) for (let d = -2; d <= 2; d++) {
    if (y === 3 && Math.abs(d) > 1 || y > 6 && !d) continue;
    const k = 2 + (y - 3) * 8 + d;
    put(5 + d, y, k, y === 3 || k === 8 || k === 12 ? 16 : 15);
    if (y > 6) grid.data[5 + d + y * grid.w] = 5024;
  }
  const panels = new Map();
  assert.equal(snowHouses(grid, panels, () => true).size, 5);
  const center = 5 + 6 * grid.w;
  assert.equal(panels.get(center).rise(0), panels.get(center - 1).rise(1));
  assert.ok(panels.get(center).rise(0.5) > 2);
  assert.ok(!panels.has(center + grid.w));
  assert.equal(snowHouses(grid, new Map(), i => i !== center).size, 0);
  put(3, 6, 23);
  assert.equal(snowHouses(grid, new Map(), () => true).size, 0);
});

test('green and snow-covered planters have intact and broken geometry on the original footing', () => {
  for (const [name, styles] of [['TileD_exterior1', ['boxLeaf', 'goldBloom']], ['ウィンターベル (1)', ['snowShrub', 'snowBloom']]]) {
    const { grid, put } = scene(name);
    put(4, 4, 126);
    put(5, 4, 127);
    const { models, props } = draw(grid);
    assert.deepEqual(models.map(m => m.look.style).sort(), styles.sort());
    assert.ok(props.every(p => p.base === 1.25));
  }
});

test('winter boardwalk preserves passable tips, blocked rails and missing rows', () => {
  const { grid, put } = scene('ウィンターベル (7)');
  grid.flags[4736] = 15;
  for (const [y, k] of [[3, 4], [4, 12], [6, 20]]) {
    for (const dx of [-1, 0, 1]) {
      grid.data[5 + dx + y * grid.w] = 4736;
      put(5 + dx, y, k + dx, k === 12 && dx ? 15 : 0);
    }
  }
  put(5, 10, 12, 0);
  const { view, props, models } = draw(grid);
  assert.deepEqual([...view.boards.keys()], [3, 4, 6].map(y => 5 + grid.w * y));
  assert.equal(props.length, 6);
  for (const [i, p] of props.entries()) {
    assert.equal(models[i].look.style, 'frostRail');
    assert.equal(p.base, 1.25);
    assert.equal(p.targets.length, 2);
    const [x, y] = p.feet[0];
    assert.equal(p.overheadOnly, y !== 4);
    assert.equal(view.grid.anyPassable(x, y), grid.anyPassable(x, y));
    assert.equal(view.grid.tile(x, y, 2), 0);
    assert.ok(view.grid.anyPassable(5, y));
  }
  const raised = [];
  addMarketProps(view.pieces, [], raised, () => 0, T, () => 3, () => false);
  for (const p of raised) {
    assert.ok(p.hung && p.overheadOnly);
    assert.deepEqual(p.supports, [[5, p.y]]);
  }
});

test('the graveyard fence needs its cap and a path underneath, with one owner per section', () => {
  const { grid, put } = scene('クリミア (5)');
  grid.flags[3330] = 15;
  for (const [x, t] of [[1, 64], [2, 89], [3, 66], [4, 65], [5, 88]]) {
    grid.data[x + 5 * grid.w] = x === 5 ? 6610 : 3330;
    if (x !== 4) put(x, 4, t - 8, 16);
    put(x, 5, t);
  }
  const { view, props } = draw(grid);
  assert.deepEqual(props.map(p => p.material), ['stone', 'metal', 'stone']);
  for (const p of props) {
    assert.equal(p.feet.length, 1);
    assert.equal(p.cells.length, 2);
    assert.equal(view.grid.tile(p.x, 4, 2), 0);
    assert.equal(view.grid.tile(p.x, 5, 0), 3330);
  }
  assert.ok(view.grid.tile(4, 5, 2) && view.grid.tile(5, 5, 2));
});

test('clinic fence bays stand on the floor and keep the damaged bay independent', () => {
  const { grid, put } = scene('クリミア (5)');
  for (let j = 0; j < 3; j++) {
    put(2 + j, 4, 61 + j);
    put(2 + j, 5, 69 + j);
    put(2 + j, 7, 44 + j);
    put(2 + j, 8, 52 + j);
    grid.data[grid.w * 7 + 2 + j] = 0;
    grid.data[grid.w * 8 + 2 + j] = 6257;
  }
  put(5, 4, 61);
  put(6, 17, 78, 16);
  const { props, view } = draw(grid);
  assert.equal(props.length, 7);
  assert.equal(view.grid.tile(5, 4, 2), 317);
  assert.ok(view.grid.anyPassable(6, 17));
  assert.ok(props.at(-1).overheadOnly);
  for (let i = 0; i < 3; i++) {
    assert.equal(view.pieces[i].style, 'wireBay');
    assert.equal(props[i].cells.length, 2);
    assert.equal(props[i].targets.length, 2);
    assert.equal(view.pieces[i + 3].style, 'wireCrest');
    assert.deepEqual(props[i + 3].supports, [[i + 2, 8]]);
    assert.equal(view.grid.tile(i + 2, 8, 0), 6257);
  }
  grid.map.scroll_type = 1;
  assert.equal(marketView(grid).grid.tile(6, 17, 2), 334);
});

test('a clinic planter keeps the fallen petals and passable pot margin out of the trunk', () => {
  const { grid, put } = scene('クリミア (5)');
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) {
    const k = 2 + i + 8 * j;
    if (k !== 26) put(2 + i, 1 + j, k, j < 2 ? 16 : j === 3 || !i ? 0 : 15);
  }
  put(1, 4, 17, 0);
  const { view, props } = draw(grid);
  assert.equal(view.pieces[0].style, 'courtPlanter');
  assert.equal(props[0].cells.length, 10);
  assert.deepEqual(props[0].feet, [[3, 3], [4, 3]]);
  assert.ok(view.grid.anyPassable(3, 4) && view.grid.anyPassable(2, 3));
  assert.equal(view.grid.tile(1, 4, 2), 273);
  assert.equal(view.grid.tile(2, 3, 2), 274);
  assert.equal(props[0].targets.length, 3);
  put(3, 2, 32);
  assert.ok(!marketView(grid).pieces.some(p => p.style === 'courtPlanter'));
});

test('clinic storage keeps a standing desk, mounted shelf and crossed divider separate', () => {
  const { grid, put } = scene('クリミア (5)', 14, 16);
  for (const [x, y, k] of [[1, 3, 236], [6, 2, 214], [10, 2, 214]]) {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
      put(x + i, y + j, k + i + 8 * j);
      if (x === 6) grid.data[(y + j) * grid.w + i + x] = 6616;
    }
  }
  for (const [j, row] of [[5, 6], [13, 21, 22], [null, 29, 30]].entries()) {
    for (const [i, k] of row.entries()) if (k) put(2 + i, 8 + j, k);
  }
  put(8, 9, 126);
  put(9, 9, 127);
  const { props, view } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['supplyRack', 'supplyRack', 'recordsDesk',
    'refuseSkip', 'waitingBench', 'partition']);
  assert.equal(props[0].base, 1.25 - 1.65 / T);
  assert.ok(props[0].overheadOnly && props[0].targets.every(t => t[1] === 4.665 && t[3] === 1.65));
  assert.equal(props[1].base, 1.25);
  assert.equal(props[1].targets[0][3], 2.84);
  assert.ok(!props[1].overheadOnly);
  assert.equal(props[2].feet.length, 6);
  assert.equal(props[3].cells.length, 3);
  assert.equal(props[3].w, 1);
  assert.equal(props[4].seatHeight, 0.57);
  assert.ok(props[5].cells.every(([x]) => x >= 3));
});

test('paired ward pallets and floor lockers have a single owner per complete drawing', () => {
  const { grid, put } = scene('クリミア (5)');
  for (const [i, k] of [201, 202, 205, 148, 150].entries()) {
    put(i + 2, 4, k);
    put(i + 2, 5, k + 8);
    grid.data[grid.w * 4 + i + 2] = 6616;
  }
  const { props, view } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['doublePallet', 'loosePallet', 'openCarton', 'wardLocker', 'wardLocker']);
  assert.ok(props.every(p => p.feet.length === 1 && p.cells.length === 2));
  assert.equal(view.grid.tile(3, 4, 0), 6616);
});

test('ward furniture and complete column drawings have distinct grounded models', () => {
  const { grid, put } = scene('クリミア (5)');
  for (const [x, frame] of [202, 203, 204, 205, 209, 210].entries()) put(x, 6, frame);
  for (let j = 0; j < 4; j++) {
    if (j) grid.data[8 + (7 - j) * grid.w] = 2048;
    put(8, 7 - j, 120 - j * 8);
  }
  const { props, models } = draw(grid);
  assert.deepEqual(models.map(m => m.look.style),
    ['pallet', 'foldLeft', 'foldRight', 'openCarton', 'doublePallet', 'loosePallet', 'marbleColumn']);
  assert.deepEqual(props.at(-1).feet, [[8, 7]]);
  assert.equal(props.at(-1).cells.length, 4);
  assert.equal(props.at(-1).material, 'stone');
  for (const k of [200, 208, 216, 224]) {
    assert.ok(isGrille('クリミア (5)', 512 + k));
    assert.ok(!isGrille('クリミア (5)', 513 + k));
    assert.ok(!isGrille('other', 512 + k));
  }
});

test('both snowy trestles, individual cable sections and walkable planks have disjoint ownership', () => {
  const { grid, put } = scene('雪仕様吊橋タイル');
  for (let y = 0; y < 18; y++) for (let x = 0; x < 9; x++) {
    const head = y < 6, span = y >= 6 && y < 10;
    const k = (span ? 56 : head ? 8 * (y + 1) : 64 + (y - 10) * 8) + (x === 8 ? 128 : x);
    if (span && (x === 0 || x === 8) || [10, 11, 12, 13, 14, 37, 43, 44, 45, 51, 52, 53, 64].includes(k)) continue;
    const blocked = head ? [40, 41, 47, 160, 168, 49, 55].includes(k) :
      x === 0 || x === 8 || (x === 1 || x === 7) && y !== 15 && y !== 16;
    if (span) grid.data[x + 1 + y * grid.w] = 2048;
    put(x + 1, y, k, blocked ? 15 : 0);
  }
  const { view, props } = draw(grid);
  assert.equal(view.boards.size, 65);
  assert.equal(view.pieces.filter(p => p.style === 'ropeSpan').length, 18);
  assert.equal(view.pieces.filter(p => p.style === 'snowTrestle').length, 2);
  for (const p of props) {
    assert.equal(p.material, 'wood');
    assert.ok(p.feet.every(([x, y]) => !grid.anyPassable(x, y)));
    if (p.w > 1) assert.ok(p.targets.some(([x, , low]) => x === 5 && low > 4));
  }
  put(3, 1, 200);
  const partial = marketView(grid);
  assert.equal(partial.pieces.filter(p => p.style === 'snowTrestle').length, 1);
  assert.equal(partial.grid.tile(3, 1, 2), 456);
  put(4, 7, 201);
  assert.ok(!marketView(grid).boards?.has(4 + grid.w * 7));
});

test('paired pond rails leave isolated iron posts and unrelated sheets alone', () => {
  const { grid, put } = scene('VXTileE');
  for (const side of [0, 1]) [120, 128, 128, 136].forEach((k, y) => put(2 + side * 4, y, k + side));
  put(8, 6, 128);
  put(8, 7, 136);
  const { view, props } = draw(grid);
  assert.equal(view.pieces.filter(p => p.style === 'pondRail').length, 8);
  assert.equal(view.pieces.filter(p => p.style === 'ironPost').length, 1);
  assert.ok(props.filter(p => p.targets).every(p => p.material === 'metal'));
  grid.tileset.tileset_names[6] = 'other';
  assert.deepEqual(marketView(grid).pieces, []);
});

test('balcony corners cover both edges but leave the walking lane and original flags intact', () => {
  const { grid, put } = scene('地中海Tile_C');
  put(1, 1, 154, 16);
  put(2, 1, 155, 16);
  put(3, 1, 156, 16);
  put(4, 1, 146);
  const { props } = draw(grid);
  assert.deepEqual(props.map(p => p.targets.length), [6, 3, 6]);
  assert.ok(props.every(p => p.overheadOnly && p.hung && p.material === 'metal'));
  assert.equal(grid.anyPassable(1, 1), true);
  assert.equal(grid.anyPassable(4, 1), false);
});

test('fallen blocks retain the underlying reef and an incomplete drawing stays untouched', () => {
  const { grid, put } = scene('VXTileE');
  const n = grid.w * grid.h;
  grid.flags[3392] = 15;
  for (let i = 0; i < 2; i++) {
    put(1 + i, 1, 182 + i);
    put(1 + i, 2, 190 + i);
    grid.data[n + grid.w * 2 + 1 + i] = 3392;
  }
  put(4, 1, 182);
  put(4, 2, 190);
  const { view, props } = draw(grid);
  assert.equal(props.length, 1);
  assert.equal(props[0].material, 'stone');
  assert.ok(props[0].overheadOnly);
  assert.equal(props[0].base, 1.25);
  assert.equal(view.grid.tile(4, 2, 2), 446);
  assert.equal(view.grid.tile(1, 2, 1), 3392);
  assert.equal(view.grid.anyPassable(1, 2), false);
});

test('cropped heaps require a map edge or the matching crypt ledge, and borrow no passage', () => {
  const { grid, put } = scene('VXTileE');
  put(10, 2, 182);
  put(10, 3, 190);
  put(2, 0, 190);
  put(3, 0, 191);
  put(4, 5, 182, 16);
  put(5, 5, 183, 16);
  assert.equal(marketView(grid).pieces.length, 2);
  grid.data.fill(6100, 6 * grid.w + 4, 6 * grid.w + 6);
  const { view, props } = draw(grid);
  assert.deepEqual(view.pieces.map(p => p.style), ['fallenMasonry', 'brokenBlocks', 'looseBlocks']);
  assert.ok(props[2].overheadOnly);
  assert.equal(view.grid.anyPassable(4, 5), true);
});
