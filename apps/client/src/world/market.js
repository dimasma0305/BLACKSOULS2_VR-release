import * as THREE from 'three';
import { F, isA3, isRoof, isWallSide, isWallTop, isWater } from './tiles.js';
import { buildBoat } from './boats.js';
import { isAuthoredFloorAutotile } from './floor-autotiles.js';
import { snowEvents, winterBells } from './winter-gate.js';
import { walkways, walkwaySheet } from './walkways.js';
import { eventStructures } from './event-structures.js';
import { fairPieces, fairSheet, fairTargets } from './fairground.js';
import { forestPieces, sporeSheet } from './spore-forest.js';
import { heartPieces, heartSheet } from './heart-garden.js';
import { dioramaPieces } from './diorama.js';
import { palacePieces } from './palace.js';
import { wardPieces, wardSheet } from './ward.js';
import { memorialPieces, memorialSheet } from './memorials.js';
import { rigTargets, wreckDrawing } from './shipwreck.js';
import { villageMarket, beachParasols } from './village.js';
import { ossuarySheet, vaultPieces } from './vault.js';
import { silkArt, silkPieces, silkTargets } from './silk.js';
import { autumnPieces } from './autumn.js';
import { cabinPieces } from './cabins.js';
import { quayPieces } from './quays.js';
import { commonPieces, commonTargets } from './commons.js';
import { cryptPieces, cryptTargets } from './crypt.js';
import { interiorPieces, storagePieces, storageLook } from './interiors.js';
import { millPieces, works } from './mill.js';
import { fieldPieces } from './field.js';
import { nightmarePieces } from './nightmare.js';
import { castletownPieces } from './castletown.js';
import { clinicPieces } from './clinic.js';
import { infirmaryPieces } from './infirmary.js';
import { queenPieces, queenSheet } from './queen.js';
import { snowfield, snowfieldPieces } from './snowfield.js';
import { manor, manorPieces } from './manor.js';
import { insidePieces } from './inside.js';
import { regalPieces, regalTargets, studyPieces, studySheet } from './regal.js';
import { fitStocks, quadPieces, quadSheet, quadTargets } from './quad.js';
import { foundrySheet, foundryPieces, foundryTargets } from './foundry.js';
import { botanicPieces, botanicSheet, botanicTargets } from './botanics.js';
import { officePieces, officeSheet, officeTargets } from './office.js';
import { fittingSheet, wardProjections } from './ward-fittings.js';
import { seaSheet, seasidePieces, seasideTargets } from './seaside.js';
import { courtSheet, courtPieces, courtTargets } from './royal-court.js';
import { streetSheet, streetPieces, streetTargets } from './bell-street.js';
import { stationSheet, railwayPieces, railwayTargets } from './railway.js';
import { outsideSmallPieces } from './outside-smalls.js';
import { rampartPieces } from './ramparts.js';
import { boroughPieces, boroughTargets, boroughSheets } from './borough.js';
import { treatsPieces, treatsTargets, treatsSheet } from './treats.js';
import { phantomPieces, phantomTargets } from './phantom.js';
import { pageantPieces, pageantTargets, pageantSheets } from './pageant.js';
import { depthsPieces, depthsTargets } from './depths.js';
import { nurseryPieces, nurseryTargets, nurserySheet } from './nursery.js';
import { marinaPieces, marinaTargets, marinaMounts, marinaSheets } from './marina.js';
import { spirePieces, spireTargets } from './spire.js';
import { frostlinePieces, frostlineTargets, frostlineMounts, frostlineSheets } from './frostline.js';
import { entertainPieces, entertainTargets, entertainSheets } from './entertain.js';
import { cavernsPieces, cavernsTargets } from './caverns.js';
import { heartwayPieces, heartwayTargets } from './heartway.js';
import { giantPieces, giantTargets, giantSheets } from './giant.js';
import { academyPieces, academyTargets, academySheet } from './academy.js';
import { wildwoodPieces, wildwoodTargets, wildwoodSheets, wildwoodMounts } from './wildwood.js';
import { sweetPieces, sweetTargets } from './sweet.js';
import { tavernPieces, tavernTargets } from './tavern.js';
import { thicketPieces, thicketTargets } from './thicket.js';
import { expressPieces, expressTargets } from './express.js';
import { gourdPieces, gourdTargets } from './gourd.js';
import { lodgingPieces, lodgingTargets, lodgingSheets, lodgingMounts } from './lodging.js';
import { coveSheet, covePieces, coveTargets } from './cove.js';
import { folioPieces, folioTargets } from './folio.js';
import { bowerSheet, bowerPieces, bowerTargets } from './bower.js';
import { azureSheet, azurePieces, azureTargets } from './azure.js';
import { oysterSheet, oysterPieces, oysterTargets } from './oyster.js';
import { hearthPieces, hearthTargets } from './hearth.js';
import { districtPieces, districtTargets } from './district-pieces.js';
import { houseMounts } from './house-mounts.js';
import { oysterMounts } from './oyster-fixtures.js';
import { boroughMounts } from './borough-fixtures.js';
import { pageantMounts } from './pageant-fixtures.js';
import { depthsMounts } from './depths-fixtures.js';
import { nurseryMounts } from './nursery-fixtures.js';
import { spireMounts } from './spire-fixtures.js';
import { entertainMounts } from './entertain-fixtures.js';
import { giantMounts } from './giant-fixtures.js';
import { sweetMounts } from './sweet-fixtures.js';
import { tavernMounts } from './tavern-fixtures.js';
import { expressMounts } from './express-fixtures.js';
import { riponSheet, riponPieces, riponTargets } from './ripon.js';
import { starlightSheet, starlightPieces, starlightTargets, starlightMounts } from './starlight.js';
import { naveSheet, naveMounts } from './nave.js';
import { loggiaPieces, loggiaTargets, fitQuay } from './loggia.js';
import { terracePieces, terraceTargets, fitTerrace } from './terrace-parapet.js';
import { cobaltPieces, cobaltTargets } from './cobalt.js';
import { giftSheet, giftPieces, giftTargets } from './gift-market.js';
import { carnivalPieces, carnivalTargets } from './carnival.js';
import { seaTemplePieces, seaTempleTargets } from './sea-temple.js';
import { lamentSheet, lamentPieces, lamentTargets } from './lament.js';
import { outskirtsSheet, outskirtsPieces, outskirtsTargets } from './outskirts.js';
import { parishPieces, parishTargets } from './parish.js';
import { frostHallPieces, hallSheet, hallTargets } from './frost-hall.js';
import { cityPassages } from './city-fronts.js';
import { coastalPieces, coastalSheet, coastTargets } from './coastal-town.js';
import { LIBRARY_ART, scenerySheets, sceneryLook, scenerySurface } from './scenery-catalog.js';

// A stall is a single drawing, including the cargo painted behind its canopy.
// Check every source tile before removing anything from the render grid.
const SHEET = 'ビリングズゲート';
const patterns = [
  [168, 4, 3, 'linen'], [172, 4, 3, 'blue'], [192, 4, 4, 'white'],
  [196, 4, 4, 'gold'], [224, 4, 4, 'red'],
  [193, 3, 4, 'white'], // cropped at the western map edge
  [198, 2, 4, 'gold'],  // small anchor booth
  [80, 2, 2, 'crate'], [82, 2, 2, 'barrels'], [84, 2, 2, 'barrels'], [86, 2, 2, 'sacks'],
  [96, 1, 2, 'crate'], [97, 1, 2, 'crate'], [98, 2, 2, 'crate'], [100, 2, 2, 'barrels'],
  [102, 1, 2, 'sacks'], [103, 1, 2, 'sacks'], [167, 1, 1, 'barrels'], [159, 1, 1, 'sacks'],
  [129, 3, 2, 'boat'], [132, 2, 3, 'skiff'], [244, 3, 2, 'boat'], [228, 4, 2, 'cart'],
  [144, 2, 2, 'capsized'], [146, 2, 2, 'capsized'],
  [142, 2, 2, 'coveredBoat'], [128, 1, 2, 'statue'],
  [66, 1, 2, 'trap'], [69, 3, 2, 'sacks'], [101, 1, 1, 'sacks'],
  [14, 1, 1, 'fishBasket'], [15, 1, 1, 'buoy'], [22, 1, 2, 'anchor'], [23, 1, 2, 'lantern'],
  [38, 1, 2, 'lantern'], [39, 1, 2, 'hookPost'],
  [158, 1, 1, 'waterBarrel'], [247, 1, 2, 'oarChest'],
  [109, 1, 1, 'crate'], [183, 1, 1, 'crate'], [134, 1, 1, 'bucket'],
  [135, 1, 1, 'oars'], [165, 1, 1, 'propeller'],
  [3, 3, 2, 'catch'], [19, 3, 2, 'catch'], [35, 3, 2, 'net'],
  [16, 1, 2, 'rope'], [17, 1, 2, 'rope'], [18, 1, 2, 'rope'],
  [32, 1, 2, 'laundryPost'],
];

// Index by sheet AND lower left tile. These local ids are reused by
// unrelated buildings, floor decorations and NPCs on other sheets.
const singles = (style, ...tiles) => tiles.map(t => [t, 1, 1, style]);
const sheets = new Map([
  ['evilcastle_C', [[111, 1, 2, 'cloakedSentinel']]],
  ['Outside_C', [[80, 1, 2, 'marbleSentinel'], [81, 1, 2, 'leftAngel'], [82, 1, 2, 'rightAngel'],
    [96, 1, 2, 'winterSentinel'], [98, 1, 2, 'winterAngel']]],
  ['地中海Tile_D', []],
  ['PirateShipInsideD_set', []],
  [SHEET, patterns],
  ['mapc_01', [[29, 3, 2, 'boat'], [112, 2, 2, 'crate'], [4, 1, 2, 'jars'], [19, 1, 1, 'coil'],
    [162, 2, 3, 'mast'], [172, 2, 2, 'boundMast'], [206, 1, 2, 'crate'],
    [47, 1, 3, 'gangway'], [18, 1, 1, 'buoy'], [14, 1, 1, 'barrels'],
    ...singles('logs', 16, 17, 116),
    ...singles('gunwale', 122, 123, 124, 125, 129, 130, 131, 132, 133, 134, 136, 137, 142, 143, 144, 151),
    ...singles('timber', 24, 25, 26, 27, 28, 32, 33, 34, 40, 41, 42, 48, 49, 50, 56, 57, 58),
    ...singles('hull', 234, 235, 236, 242, 243, 244),
    ...singles('bulwark', 152, 159, 208)]],
  ['VXTileC', []],
  ['City_TileE', []],
  // 224 can form continuous panels. Leave those to the connected fence pass.
  ['Outside_B', singles('barrels', 149)],
  ['Inside_B', [...singles('crate', 225, 243, 251), ...singles('barrels', 209)]],
  ['Dungeon_B', [...singles('crate', 220, 243, 251), ...singles('barrels', 238)]],
  ['オイスターＢ', [[132, 4, 3, 'wreckRight'], [156, 4, 3, 'wreckLeft']]],
  ['VXTileB', [[128, 2, 2, 'crate'], [130, 2, 2, 'crate'], [132, 2, 2, 'barrels'],
    [114, 1, 2, 'logs'], ...singles('logs', 85, 87, 121), ...singles('stakes', 86),
    ...singles('barrels', 142, 143), ...singles('crate', 146, 152, 153)]],
  ['TileC_exterior', [[25, 2, 1, 'rail'], [42, 2, 1, 'crate'], [120, 2, 1, 'stakes'],
    ...singles('crate', 27, 28, 29), ...singles('barrels', 32, 33, 34)]],
].map(([name, entries]) => [name, new Map(entries.map(p => [p[0] + 8 * (p[2] - 1), p]))]));
for (const [name, entries] of scenerySheets) {
  const index = sheets.get(name) || new Map();
  for (const entry of entries) index.set(entry[0] + 8 * (entry[2] - 1), [...entry, 'scenery']);
  sheets.set(name, index);
}
const hulls = new Set(['boat', 'skiff', 'capsized', 'coveredBoat', 'wreckRight', 'wreckLeft', 'sail', 'dinghy', 'keel']);

// Some ship drawings have a different width at their top and foot.
// Match all rows before claiming the drawing, including its star overlays.
function shipParts(grid, offset, pieces, occupied, hold = false) {
  const at = (x, y) => grid.valid(x, y) ? grid.tile(x, y, 2) - offset : -1;
  const blocked = k => (grid.flag(offset + k) & (F.STAR | F.ALL)) === F.ALL;
  function claim(x, y, rows, style, deck = false) {
    const w = Math.max(...rows.map(row => row.length)), cells = [], feet = [];
    const cols = Array.from({ length: w }, () => []);
    for (let j = 0; j < rows.length; j++) for (let k = 0; k < rows[j].length; k++) {
      const t = rows[j][k], a = x + k, b = y + j;
      cols[k].unshift(t ? offset + t : 0);
      if (!t) continue;
      if (!grid.valid(a, b) || at(a, b) !== t || occupied.has(a + b * grid.w)) return;
      if (deck) {
        const floor = grid.tile(a, b, 0);
        if (grid.tile(a, b, 1) || floor && !isWater(floor) && (grid.flag(floor) & F.ALL)) return;
      }
      cells.push([a, b]);
      const solid = !grid.anyPassable(a, b) && !(grid.flag(offset + t) & F.STAR);
      if (hold && solid !== (j >= 3 && j < 8)) return;
      if (solid) feet.push([a, b]);
    }
    if (!feet.length) return;
    if (style === 'deckLookout') {
      // The foot of this short variant is the last basket row, level
      // with adjacent deck rails. Never move a solid onto a walking lane.
      if (cells.some(([a, b]) => grid.tile(a, b, 0) || grid.anyPassable(a, b))) return;
      feet.length = 0;
      feet.push(...cells.filter(([, b]) => b === y + rows.length - 1));
    }
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    const top = Math.min(...feet.map(p => p[1])), end = Math.max(...feet.map(p => p[1]));
    const guard = deck && feet.every(([a, b]) => {
      const floor = grid.tile(a, b, 0);
      return !floor || (grid.flag(floor) & F.ALL) === F.ALL;
    });
    pieces.push({ style, model: hold ? 'scenery' : undefined, guard,
      x: x + (w - 1) / 2, y: (top + end) / 2, w, depth: end - top + 1, feet, cells, cols });
  }
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const t = at(x, y);
    if (hold) {
      // The top three rows hang over the aisle. The last row is deck
      // paint. Only the blocking base and the short rear brace own hits.
      if (t === 141) claim(x - 1, y, [
        [0, 141, 142, 0], [0, 149, 150, 0], [0, 157, 158, 0],
        [0, 165, 166, 0], [0, 173, 174, 0], [180, 181, 182, 183],
        [188, 189, 190, 191], [196, 197, 198, 199], [204, 205, 206, 207],
      ], 'holdMast');
      continue;
    }
    // A ship's stern is painted from above in four courses. A single
    // vertical bay may repeat the plank row or be cropped at the edge.
    // Keep every bay independent and leave the walkable aft rail open.
    if (t >= 224 && t <= 228 && at(x, y + 1) === t + 8 || t >= 232 && t <= 236) {
      const lip = t < 232, top = lip ? y + 1 : y;
      const rows = lip ? [[t], [t + 8]] : [[t]];
      let end = top + 1;
      while (at(x, end) >= 241 && at(x, end) <= 244) rows.push([at(x, end++)]);
      const toe = at(x, end);
      if (toe >= 249 && toe <= 252) rows.push([toe]);
      if (end > top + 1 && (toe >= 249 && toe <= 252 || end === grid.h) &&
          rows.slice(lip ? 1 : 0).every(([k]) => blocked(k)) &&
          rows.every((_, i) => !grid.tile(x, y + i, 1) && !isA3(grid.tile(x, y + i, 0)))) {
        claim(x, y, rows, 'wreckRail', true);
      }
    }
    // The same spar alternates bare and bound timber. Require the iron
    // shoe at the foot, or a complete spar down to the lower map edge.
    if ((t === 162 || t === 172 && y === 0) && at(x + 1, y) === t + 1) {
      const rows = [[t, t + 1]];
      let end = y + 1;
      while ([170, 172].includes(at(x, end)) && at(x + 1, end) === at(x, end) + 1) {
        rows.push([at(x, end), at(x + 1, end)]);
        end++;
      }
      const foot = at(x, end);
      if (foot === 180 && at(x + 1, end) === 181) rows.push([180, 181]);
      else if (end !== grid.h || rows.length < 4) continue;
      if (rows.length < 3 || rows.some((_, j) => [x, x + 1].some(a => occupied.has(a + (y + j) * grid.w)))) continue;
      const cells = [], feet = [], cols = [[], []];
      for (const [j, row] of rows.entries()) for (const [i, k] of row.entries()) {
        const a = x + i, b = y + j;
        cells.push([a, b]);
        cols[i].unshift(offset + k);
        if (blocked(k) && !grid.anyPassable(a, b)) feet.push([a, b]);
      }
      if (!feet.length) continue;
      const anchor = feet.at(-1), hanging = !grid.tile(...anchor, 0) || isA3(grid.tile(...anchor, 0));
      for (const [a, b] of cells) occupied.add(a + b * grid.w);
      pieces.push({ style: 'deckMast', x: x + 0.5, y: anchor[1], w: 2, depth: 1, cells, feet, cols, anchor,
        pose: rows.length, onLedge: hanging, preserveLane: true });
      continue;
    }
    // A cropped crow's nest retains just the centre of the mast. The
    // lower basket is drawn over the void, behind the walkable deck.
    if (t === 69 && at(x - 1, y) !== 68 && at(x, y + 2) === 85) {
      // 79 is transparent padding, never a second mast. At the western
      // edge only three columns survive, mounted on a solid rooftop.
      const pad = at(x + 2, y + 1) === 79 ? 79 : 0;
      if (x === 0 && pad && isA3(grid.tile(x, y + 5, 0))) {
        const rows = [[69, 70], [77, 78, 79], [85, 86, 87], [93, 94, 95], [101, 102, 103], [109, 110, 111]];
        if (rows.every((row, j) => row.every((_, i) => !grid.anyPassable(i, y + j)))) {
          const count = pieces.length;
          claim(x, y, rows, 'lookout');
          if (pieces.length > count) {
            const p = pieces.at(-1);
            p.feet = p.cells.filter(([, b]) => b === y + 5);
            p.y = y + 5;
            p.depth = 1;
            p.onLedge = true;
          }
        }
      } else claim(x - 1, y, [[0, 69, 70], [0, 77, 78, pad], [84, 85, 86, 87], [92, 93, 94, 95]], 'deckLookout', true);
    }
    // The barred sections are also used on water and at the map edge.
    // Never unwrap an underlying wall or replace a walkable ladder.
    if (t === 156 && blocked(t)) {
      const base = at(x, y + 1) === 164 && blocked(164);
      claim(x, y, base ? [[156], [164]] : [[156]], 'deckWall', true);
    }
    if (t === 166 && blocked(t)) claim(x, y, [[166]], 'deckWall', true);
    if (t === 161 && at(x, y - 1) === 153 && blocked(161) && blocked(169))
      claim(x, y, [[161], [169]], 'deckLadder', true);
    if (t === 129 && blocked(129) && blocked(137) && isWater(grid.tile(x, y, 0)) &&
        isWater(grid.tile(x, y + 1, 0))) claim(x, y, [[129], [137]], 'portRail', true);
    if (t === 226 && blocked(t)) claim(x, y, [[226]], 'sternRail', true);
    // A solid row under the sail is a partition, unlike the open swag
    // below. Give it a solid timber base and preserve all its blockers.
    if (t === 184 && blocked(187) && Array.from({ length: 8 }, (_, i) => blocked(192 + i)).every(Boolean))
      claim(x, y, [[184, 185, 186, 187, 188, 189, 190, 191],
        [192, 193, 194, 195, 196, 197, 198, 199]], 'sailScreen', true);
    // The iron strap at the end is painted over the walkable deck.
    if (t === 47 && at(x, y + 3) === 71 && (grid.flag(offset + 71) & F.STAR)) {
      claim(x, y, [[47], [55], [63], [71]], 'gangway');
    }
    // Furled sails have two overlay rows and no blocking foot. Only
    // coalesce consecutive pairs over an open deck.
    if (t >= 184 && t <= 191 && y + 1 < grid.h && !occupied.has(x + y * grid.w)) {
      const cells = [], cols = [];
      for (let a = x; a < grid.w && t + a - x <= 191; a++) {
        const upper = t + a - x;
        if (at(a, y) !== upper || at(a, y + 1) !== upper + 8 ||
            !(grid.flag(offset + upper) & grid.flag(offset + upper + 8) & F.STAR) ||
            !grid.anyPassable(a, y) || !grid.anyPassable(a, y + 1)) break;
        cells.push([a, y], [a, y + 1]);
        cols.push([offset + upper + 8, offset + upper]);
      }
      const w = cols.length;
      if (w >= 2) {
        for (const [a, b] of cells) occupied.add(a + b * grid.w);
        pieces.push({ style: 'deckDrape', x: x + (w - 1) / 2, y: y + 1, w, depth: 1,
          feet: [[x, y + 1], [x + w - 1, y + 1]], cells, cols });
      }
    }
    if (t === 65) claim(x - 1, y, [[0, 65, 66, 0], [0, 73, 74, 0], [0, 81, 82, 0],
      [0, 89, 90, 0], [96, 97, 98, 99], [104, 105, 106, 107]], 'rigging');
    if (t === 68) {
      const width = at(x + 3, y + 1) === 79 ? 4 : 3;
      const rows = Array.from({ length: 6 }, (_, j) => Array.from({ length: j ? width : 3 }, (_, k) => 68 + k + j * 8));
      claim(x, y, rows, 'lookout');
    }
  }
}

const bookTops = new Set([0, 1, 11, 12, 13, 14, 15, 19, 20, 21, 22, 23, 32, 33, 43, 44, 45, 46, 47, 51, 52, 53, 54, 55]);

// The valance can span any number of open tiles. Only the posts stop
// movement. The shop behind a canopy retains its wall, counter and events.
function awnings(grid, offset, pieces, occupied) {
  const id = (x, y) => grid.tile(x, y, 2) - offset;
  for (let y = 3; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    if (id(x, y) !== 222 || ![213, 214].includes(id(x, y - 1))) continue;
    let end = x + 1;
    while (end < grid.w && id(end, y) !== 222 &&
      [197, 198, 229, 230].includes(id(end, y - 3))) end++;
    if (end < x + 2 || end >= grid.w || id(end, y) !== 222 || ![213, 214].includes(id(end, y - 1))) continue;
    const w = end - x + 1, cells = [], feet = [], cols = [];
    let valid = true;
    for (let u = x; u <= end; u++) {
      const side = u === x || u === end, col = [];
      const cap = id(u, y - 3);
      const short = !side && (cap === 229 || cap === 230);
      if (!short && (![197, 198].includes(cap) || id(u, y - 2) !== cap + 8 ||
          id(u, y - 1) !== cap + (side ? 16 : 32))) valid = false;
      for (let j = short ? 3 : side ? 0 : 1; j <= 3; j++) {
        const key = u + (y - j) * grid.w;
        if (occupied.has(key)) valid = false;
        col.push(grid.tile(u, y - j, 2));
        cells.push([u, y - j]);
        if (side && j <= 1 && !grid.anyPassable(u, y - j) &&
            !(grid.flag(grid.tile(u, y - j, 0)) & F.ALL)) feet.push([u, y - j]);
      }
      cols.push(col);
    }
    if (!valid || ![x, end].every(u => feet.some(([a, b]) => a === u && b === y))) continue;
    for (const [a, b] of cells) occupied.add(a + b * grid.w);
    const depth = feet.length === 4 ? 2 : 1;
    pieces.push({ style: id(x, y - 3) === 198 ? 'stripedCanopy' : 'linenCanopy',
      depth, w, x: (x + end) / 2, y: y - (depth - 1) / 2, cells, feet, cols });
  }
}

// The two sides of a lane use mirrored, variable-length runs. Only the
// canvas is owned here. Keep any actual wall or balcony below it intact.
function shades(grid, offset, pieces, occupied, events, overlays) {
  const key = (x, y) => x + y * grid.w;
  const tile = (x, y) => {
    if (!grid.valid(x, y) || occupied.has(key(x, y))) return 0;
    const p = events?.get(key(x, y));
    const t = p?.overhead ? p.tile : grid.tile(x, y, 2);
    return grid.flag(t) & F.STAR ? t - offset : 0;
  };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const first = tile(x, y);
    if (![37, 39, 69, 85, 87].includes(first)) continue;
    const front = first === 69;
    let w = first === 39 || first === 87 ? 1 : 2, depth = 2;
    if (front) {
      while (tile(x + w - 1, y) === 70) w++;
      if (tile(x + w - 1, y) !== 71) continue;
    } else {
      while (tile(x, y + depth - 1) === first + 8) depth++;
    }
    const cells = [], cols = [], feet = [];
    for (let i = 0; i < w; i++) {
      const col = [];
      for (let j = depth - 1; j >= 0; j--) {
        const a = x + i, b = y + j, t = tile(a, b);
        const expected = front ? (i === 0 ? 69 : i === w - 1 ? 71 : 70) + j * 8 :
          first + i + (j === 0 ? 0 : j === depth - 1 ? 16 : 8);
        if (t !== expected) break;
        cells.push([a, b]);
        col.push(t + offset);
        if (grid.anyPassable(a, b)) feet.push([a, b]);
      }
      cols.push(col);
    }
    if (cells.length !== w * depth) continue;
    // Some closed shop fronts repeat the scalloped lower edge one row
    // farther down. A narrower row may start after a wall ornament.
    if (front) {
      let i = 0;
      while (i < w && tile(x + i, y + depth) !== 77) i++;
      if (i + 1 < w && tile(x + w - 1, y + depth) === 79 &&
          cols.slice(i + 1, -1).every((_, k) => tile(x + i + k + 1, y + depth) === 78)) {
        for (; i < w; i++) {
          cells.push([x + i, y + depth]);
          cols[i].unshift(offset + tile(x + i, y + depth));
        }
        depth++;
      }
    }
    for (const [a, b] of cells) {
      const k = key(a, b), p = events?.get(k);
      if (p?.overhead) overlays.push(p);
      else occupied.add(k);
    }
    const style = front ? 'shadeFront' : first < 69 ? 'shadeLeft' : 'shadeRight';
    const row = y + depth - 1;
    pieces.push({ style, x: x + (w - 1) / 2, y: front ? row + 1 : y + (depth - 1) / 2,
      w, depth: front ? 1 : depth, cells, cols, feet: [front && grid.valid(x, row + 1) ? [x, row + 1] : feet[0] || cells[0]] });
  }
}

export function marketView(grid, events) {
  const pieces = [], names = grid.tileset.tileset_names;
  if (!names?.some(name => fairSheet(name) || name === heartSheet || name === works || sheets.has(name) ||
      coastalSheet(name) || walkwaySheet(name) || sporeSheet(name) || name === wardSheet || memorialSheet(name) ||
      name === 'Dungeon_C' || name === queenSheet || name === snowfield || name === manor || name === hallSheet || name === ossuarySheet ||
      silkArt(name) || name === 'do2' || name === 'PirateShipD' || name === studySheet ||
      name === botanicSheet || name === officeSheet || name === fittingSheet || name === seaSheet ||
      name === courtSheet || name === streetSheet || name === outskirtsSheet || name === stationSheet ||
      name === 'Outside_C' ||
      boroughSheets.includes(name) ||
      treatsSheet(name) ||
      name === 'B_おばけ改編③' || name === 'B_おばけ改変①' ||
      pageantSheets.includes(name) ||
      name === '海底' || name === '廃駅 (2)' ||
      nurserySheet(name) ||
      marinaSheets.includes(name) ||
      name === 'City_TileE-2 (2)' || name === '時計塔' || name === 'evilcastle_C' ||
      frostlineSheets.includes(name) ||
      entertainSheets.includes(name) ||
      name === 'Dungeon_B' ||
      name === '心臓の庭園' || name === '心臓の庭園3' ||
      giantSheets.includes(name) ||
      academySheet(name) ||
      wildwoodSheets.includes(name) ||
      name === '食肉園 (8)' ||
      name === 'tileb_interior' ||
      name === 'do8' || name === '雪国 (10)' ||
      name === 'RoyalTileset-TileE' || name === '廃駅３' ||
      name === 'かぼちゃの家Ｂ' || name === 'オイスターＢ' ||
      name === 'ラドウィッジ下層 (4)' || name === 'クリミア (4)' ||
      name === coveSheet ||
      name === LIBRARY_ART ||
      name === bowerSheet ||
      name === azureSheet ||
      name === oysterSheet ||
      name === riponSheet ||
      name === starlightSheet ||
      name === naveSheet ||
      name === giftSheet ||
      name === 'do3' ||
      name === lamentSheet ||
      name === quadSheet || foundrySheet(name) || name?.startsWith('Rural_Tile')) && !events?.size) return { grid, pieces };
  const occupied = new Set(), apron = new Map(), counters = new Set(), at = (x, y) => x + grid.w * y;
  const overlays = [], shade = names.indexOf('地中海Tile_D', 5);
  const winter = names.indexOf('雪国 (1)', 5);
  eventStructures(grid, events, pieces, occupied, overlays);
  districtPieces(grid, pieces, occupied);
  villageMarket(grid, pieces, occupied);
  vaultPieces(grid, pieces, occupied);
  silkPieces(grid, pieces, occupied);
  autumnPieces(grid, pieces, occupied);
  cabinPieces(grid, pieces, occupied, apron);
  if (shade >= 5) beachParasols(grid, (shade - 5) * 256, pieces, occupied);
  palacePieces(grid, pieces, occupied);
  if (names.includes(wardSheet)) wardPieces(grid, pieces, occupied);
  memorialPieces(grid, pieces, occupied);
  dioramaPieces(grid, pieces, occupied);
  if (names.some(sporeSheet)) forestPieces(grid, pieces, occupied);
  if (names.includes(heartSheet)) heartPieces(grid, pieces, occupied);
  fairPieces(grid, pieces, occupied);
  pageantPieces(grid, pieces, occupied);
  carnivalPieces(grid, pieces, occupied);
  const boards = walkways(grid, pieces, occupied);
  clinicPieces(grid, pieces, occupied);
  infirmaryPieces(grid, pieces, occupied);
  queenPieces(grid, pieces, occupied);
  snowfieldPieces(grid, pieces, occupied);
  manorPieces(grid, pieces, occupied);
  insidePieces(grid, pieces, occupied);
  const { panels, portraitArt } = regalPieces(grid, pieces, occupied) || {};
  studyPieces(grid, pieces, occupied);
  quadPieces(grid, pieces, occupied);
  foundryPieces(grid, pieces, occupied);
  officePieces(grid, pieces, occupied);
  botanicPieces(grid, pieces, occupied);
  lamentPieces(grid, pieces, occupied);
  railwayPieces(grid, pieces, occupied);
  courtPieces(grid, pieces, occupied);
  parishPieces(grid, pieces, occupied);
  frostHallPieces(grid, pieces, occupied);
  cityPassages(grid, pieces, occupied);
  let projection = wreckDrawing(grid, pieces, occupied, boards, events, overlays);
  if (names.some(coastalSheet)) coastalPieces(grid, pieces, occupied, boards);
  if (winter >= 5) winterBells(grid, (winter - 5) * 256, events, pieces, occupied, overlays);
  if (names.includes('雪国 (4)')) snowEvents(grid, events, pieces, overlays);
  if (shade >= 5) shades(grid, (shade - 5) * 256, pieces, occupied, events, overlays);
  seasidePieces(grid, pieces, occupied);
  loggiaPieces(grid, pieces, occupied, boards);
  terracePieces(grid, pieces, occupied);
  cobaltPieces(grid, pieces, occupied);
  const canopySheet = names.indexOf('VXTileC', 5);
  if (canopySheet >= 5) awnings(grid, (canopySheet - 5) * 256, pieces, occupied);
  const ship = names.indexOf('mapc_01', 5);
  if (ship >= 5) shipParts(grid, (ship - 5) * 256, pieces, occupied);
  const hold = names.indexOf('PirateShipInsideD_set', 5);
  if (hold >= 5) shipParts(grid, (hold - 5) * 256, pieces, occupied, true);
  const floor = (x, y, bit, extra) => {
    for (const id of [...(extra || []), counters.has(at(x, y)) ? 0 : grid.tile(x, y, 1), apron.get(at(x, y)) ?? grid.tile(x, y, 0)]) {
      const flag = grid.flag(id);
      if (!(flag & F.STAR)) return !(flag & bit);
    }
    return false;
  };
  interiorPieces(grid, pieces, occupied);
  storagePieces(grid, pieces, occupied);
  millPieces(grid, pieces, occupied);
  fieldPieces(grid, pieces, occupied);
  nightmarePieces(grid, pieces, occupied);
  castletownPieces(grid, pieces, occupied, boards);
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    let source = grid.tile(x, y, 2);
    // Some winches omit the shadow below the basket. Match from the
    // first support in that case and keep the missing cell empty.
    if (!source && y >= 3 && x + 2 < grid.w) {
      const leg = grid.tile(x + 1, y, 2);
      if ((leg & 255) === 214 && names[5 + (leg >> 8)] === 'ウィンターベル (7)') source = leg - 1;
    }
    if (!source || source >= 1024 || occupied.has(at(x, y))) continue;
    const sheet = names[5 + (source >> 8)], catalog = sheets.get(sheet);
    if (!catalog) continue;
    // A single star rail in front of a wall is the lip of that wall.
    // Leave the approach open. A full gate has a second painted row.
    const ironEdge = sheet === 'オイスターＣ' && (source & 255) >= 180 && (source & 255) <= 183;
    if ((ironEdge || sheet === 'mapc_01' && (source & 255) === 226) &&
        (grid.flag(source) & F.STAR) && grid.anyPassable(x, y) && y + 1 < grid.h &&
        isWallSide(grid.tile(x, y + 1, 0)) && !grid.anyPassable(x, y + 1) &&
        grid.tile(x, y + 1, 2) !== source + 8) {
      occupied.add(at(x, y));
      pieces.push({ style: ironEdge ? 'reefEdge' : 'deckEdge', model: ironEdge ? 'scenery' : undefined,
        x, y: y + 0.6, anchor: [x, y + 1], w: 1, depth: 1, cells: [[x, y]], feet: [[x, y]],
        cols: [[source]], preserveLane: true });
      continue;
    }
    // A repeated run of shingled boards bridges a lane in Lutwidge.
    // The stars cover the road from above. End brackets sit on the
    // adjacent walls, so cutting a bracket cannot open a wall cell.
    if (sheet === 'City_TileB' && (source & 255) === 106 && x && y + 2 < grid.h) {
      let end = x + 1;
      while (end < grid.w && [source + 1, source + 2].includes(grid.tile(end, y, 2))) end++;
      if (end < x + 2 || end + 1 >= grid.w || grid.tile(end, y, 2) !== source + 3) continue;
      const w = end - x + 1, cols = [], cells = [], feet = [], supports = [];
      for (let a = x; a <= end; a++) {
        const head = grid.tile(a, y, 2);
        const col = [head + 16, head + 8, head];
        if (!col.every((t, j) => {
          const b = y + 2 - j;
          return grid.tile(a, b, 2) === t && (grid.flag(t) & F.STAR) && grid.anyPassable(a, b) &&
            grid.tile(a, b, 0) && !isWallSide(grid.tile(a, b, 0)) && !occupied.has(at(a, b));
        })) break;
        cols.push(col);
        for (let b = y; b <= y + 2; b++) cells.push([a, b]);
        feet.push([a, y + 1], [a, y + 2]);
      }
      if (cols.length !== w) continue;
      for (const a of [x - 1, end + 1]) for (const b of [y + 1, y + 2])
        if (!grid.anyPassable(a, b) && !occupied.has(at(a, b)) &&
            (grid.tile(a, b, 2) || isWallSide(grid.tile(a, b, 0)))) supports.push([a, b]);
      if (supports.length < 4) continue;
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style: 'coveredWalk', model: 'scenery', w, depth: 2, x: (x + end) / 2,
        y: y + 1.5, cells, cols, feet, supports });
      continue;
    }
    // A covered passage has the same roof as a flower balcony. Require
    // the empty lane and both supporting walls before spanning the gap.
    if (sheet === 'City_TileE' && (source & 255) === 179 && x >= 2 && x + 5 < grid.w && y + 5 < grid.h) {
      const cells = [], cols = [], feet = [], supports = [];
      for (let i = 0; i < 5; i++) {
        const col = [];
        for (let j = i === 4 ? 5 : 3; j >= 0; j--) {
          const t = source + j * 8 + i;
          if (grid.tile(x + i, y + j, 2) !== t || !(grid.flag(t) & F.STAR) ||
              !grid.anyPassable(x + i, y + j) || occupied.has(at(x + i, y + j))) break;
          cells.push([x + i, y + j]);
          col.push(t);
        }
        cols.push(col);
      }
      if (cells.length !== 22) continue;
      for (const b of [y + 2, y + 3]) {
        for (const a of [x - 2, x + 5]) supports.push([a, b]);
        for (let a = x - 1; a <= x + 4; a++) feet.push([a, b]);
      }
      if (supports.some(([a, b]) => grid.anyPassable(a, b) || occupied.has(at(a, b))) ||
          feet.some(([a, b]) => !grid.anyPassable(a, b) || occupied.has(at(a, b)))) continue;
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style: 'townGallery', model: 'scenery', w: 6, depth: 2, x: x + 1.5, y: y + 2.5,
        cells, cols, feet, supports });
      continue;
    }
    // Two solid piers under an overhead arch. Its centre and the shingled
    // rows above it are still walkable. A shorter variant meets a house.
    if (sheet === 'City_TileD' && (source & 255) === 221 && x + 2 < grid.w && y >= 2) {
      const row = j => [0, 1, 2].every(i => grid.tile(x + i, y - j, 2) === source + i - j * 8 &&
        grid.anyPassable(x + i, y - j) === (i === 1 || j >= 2) && !occupied.has(at(x + i, y - j)));
      if (!row(0) || !row(1) || !row(2)) continue;
      const h = y >= 3 && row(3) ? 4 : 3;
      const cells = [], feet = [], cols = [];
      for (let i = 0; i < 3; i++) {
        const col = [];
        for (let j = 0; j < h; j++) {
          cells.push([x + i, y - j]);
          if (i !== 1 && j < 2) feet.push([x + i, y - j]);
          col.push(source + i - j * 8);
        }
        cols.push(col);
      }
      // The jamb to the west can share the drawing's first roof strip.
      for (let j = 2; j < h; j++) if (x && grid.tile(x - 1, y - j, 2) === source - j * 8 &&
          !occupied.has(at(x - 1, y - j)) && grid.anyPassable(x - 1, y - j)) cells.push([x - 1, y - j]);
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style: 'townArch', model: 'scenery', w: 3, depth: 2, x: x + 1, y: y - 0.5,
        cells, cols, feet, anchor: [x + 1, y] });
      continue;
    }
    if (sheet === 'ウィンターベル (7)' && [47, 55].includes(source & 255) &&
        isWallSide(grid.tile(x, y, 0)) && !grid.tile(x, y, 1)) {
      const pair = (source & 255) === 47 && grid.tile(x, y + 1, 2) === source + 8 &&
        isWallSide(grid.tile(x, y + 1, 0)) && !grid.tile(x, y + 1, 1);
      const end = y + (pair ? 1 : 0);
      // Only replace a vine with an identifiable exposed front. Keep
      // the wall itself, even when the vine has been sliced away.
      if (end + 1 < grid.h && !isWallSide(grid.tile(x, end + 1, 0))) {
        const cells = pair ? [[x, end], [x, y]] : [[x, y]];
        for (const cell of cells) occupied.add(at(...cell));
        pieces.push({ style: 'frostVine', model: 'scenery', depth: 1, w: 1, x, y: end + 0.5,
          pose: cells.length, wall: end, feet: [[x, end]], cols: [cells.map(([a, b]) => grid.tile(a, b, 2))], cells });
      }
      continue;
    }
    // One boat overlaps a fish decal on its lower left corner.
    const fish = sheet === SHEET && (source & 255) === 6 && y > 0 && grid.tile(x, y - 1, 2) === source + 123;
    const tile = fish ? (source & ~255) + 137 : source;
    let pattern = catalog.get(tile & 255);
    // Ordinary tackle is fitted to the vertical wall. The split version
    // crosses the roof seam, so it needs its own freestanding trestle.
    if (sheet === SHEET && (tile & 255) === 72 && y > 0 && x + 1 < grid.w &&
        [x, x + 1].every(a => isRoof(grid.tile(a, y, 0)) && isWallSide(grid.tile(a, y - 1, 0)) &&
          !grid.tile(a, y, 1) && !grid.tile(a, y - 1, 1) && !grid.anyPassable(a, y - 1)))
      pattern = [64, 2, 2, 'tackleStand', 'scenery'];
    // At the sea map's boundaries the other half is outside the grid.
    // At the crypt ledge only the loose top stones were painted.
    const loose = sheet === 'VXTileE' && (tile & 255) === 182 && grid.tile(x + 1, y, 2) === tile + 1 &&
      grid.tile(x, y + 1, 0) === 6100 && grid.tile(x + 1, y + 1, 0) === 6100 &&
      !grid.tile(x, y + 1, 2) && !grid.tile(x + 1, y + 1, 2) && grid.anyPassable(x, y) && grid.anyPassable(x + 1, y);
    if (loose) pattern = [182, 2, 1, 'looseBlocks', 'scenery'];
    if (sheet === 'VXTileE' && (tile & 255) === 190) {
      if (!y) pattern = [190, 2, 1, 'fallenMasonry', 'scenery'];
      else if (x === grid.w - 1) pattern = [182, 1, 2, 'brokenBlocks', 'scenery'];
    }
    if (sheet === SHEET && (tile & 255) === 104 && grid.tile(x, y - 1, 2) !== tile - 8)
      pattern = [104, 1, 1, 'crate'];
    // The last column of a blue awning includes the same two fish
    // crates as freestanding cargo. Give the full stall first refusal.
    if (sheet === SHEET && (tile & 255) === 183 && x >= 3 && y &&
        grid.tile(x - 3, y - 1, 2) === tile - 11 && grid.tile(x - 3, y + 1, 2) === tile + 5) continue;
    // A repeated lid on a wall above a complete crate is a stack.
    // Keep the crates on the same footing when the lower box is cut.
    const wallLid = (a, b, lid) => grid.tile(a, b, 2) === lid && grid.tile(a + 1, b, 2) === lid + 1 &&
      [0, 1].every(i => isWallSide(grid.tile(a + i, b, 0)) && !grid.tile(a + i, b, 1));
    if (sheet === SHEET && (tile & 255) === 88 && y >= 2 && wallLid(x, y - 2, tile - 8) &&
        grid.tile(x, y - 1, 2) === tile - 8 && grid.tile(x + 1, y - 1, 2) === tile - 7 &&
        grid.tile(x + 1, y, 2) === tile + 1 && floor(x, y, F.ALL) && floor(x + 1, y, F.ALL))
      pattern = [80, 2, 3, 'crateStack'];
    if (sheet === SHEET && (tile & 255) === 80 && grid.tile(x + 1, y, 2) === tile + 1 &&
        (grid.tile(x, y + 1, 2) !== tile + 8 || grid.tile(x + 1, y + 1, 2) !== tile + 9))
      pattern = [80, 2, 1, 'crate'];
    if (sheet === SHEET && y === grid.h - 1 && (tile & 255) === 129 && isRoof(grid.tile(x, y, 0)))
      pattern = [129, 3, 1, 'boat'];
    if (sheet === SHEET && !y && (tile & 255) === 150 && isRoof(grid.tile(x, y, 0)))
      pattern = [150, 2, 1, 'coveredBoat'];
    if (sheet === 'mapc_01' && (tile & 255) === 206 && (grid.flag(tile) & (F.STAR | F.ALL)) === F.ALL &&
        grid.tile(x, y + 1, 2) === tile) pattern = [206, 1, 1, 'crate'];
    if (!pattern) continue;
    const [first, width, height, style, model] = pattern;
    // The hoist reuses the small snowy post at its upper right.
    // Its two neighbours and leg establish the larger drawing.
    if (style === 'frostStump' && grid.tile(x - 1, y, 2) === tile - 1 &&
        grid.tile(x - 2, y, 2) === tile - 2 && grid.tile(x, y + 1, 2) === tile + 8) continue;
    // The seafood and its painted counter form a single breakable.
    // Only consume the exact table over an independently walkable floor.
    const lower = grid.tile(x, y, 0), desk = grid.tile(x, y, 1);
    if (sheet === SHEET && names[1] === 'VXTileA2' && desk >= 4304 && desk < 4352 &&
        lower && !(grid.flag(lower) & (F.ALL | F.STAR)) &&
        ['fishBasket', 'fishBin', 'lobsterTray', 'shellTray', 'fishPlatter'].includes(style) &&
        (grid.flag(tile) & F.ALL) === F.ALL && !grid.region(x, y)) {
      counters.add(at(x, y));
      occupied.add(at(x, y));
      const foot = grid.tile(x, y + 1, 1);
      const apronBelow = (foot === 4344 || foot === 4342) && grid.tile(x, y + 1, 0) === lower &&
        !grid.tile(x, y + 1, 2) && !grid.region(x, y + 1) && !grid.anyPassable(x, y + 1);
      const cells = [[x, y]];
      if (apronBelow) {
        cells.push([x, y + 1]);
        counters.add(at(x, y + 1));
        occupied.add(at(x, y + 1));
      }
      pieces.push({ style: style === 'fishBasket' ? 'fishBin' : style, model: 'scenery',
        depth: cells.length, w: 1, x, y: y + (apronBelow ? 0.5 : 0), feet: cells, cells, cols: [[tile]] });
      continue;
    }
    if (sheet === SHEET && first === 101 && grid.tile(x - 1, y, 2) === tile - 1 &&
        grid.tile(x, y + 1, 2) === tile + 8 && grid.tile(x - 1, y + 1, 2) === tile + 7) continue;
    // Some beds end at the blanket. Others include a third row at the foot.
    if ((sheet === 'VXTileD' && height === 2 && style.endsWith('Bed') ||
        style === 'seaBed' && first === 20 && height === 3) && grid.tile(x, y + 1, 2) === tile + 8) continue;
    let h = height;
    // The clock tower repeats the middle course. Require both crown
    // and foot so wall-mounted shafts remain part of the architecture.
    if (style === 'towerPillar' && grid.tile(x, y - 2, 2) === tile - 8) h++;
    // Book piles vary in height. Their upper rows are star overlays, and
    // another independently blocked pile can sit immediately behind one.
    if (sheet === LIBRARY_ART) {
      while (h <= y && h < 5) {
        const upper = grid.tile(x, y - h, 2);
        if (upper >> 8 !== tile >> 8 || !(grid.flag(upper) & F.STAR) || !bookTops.has(upper & 255)) break;
        h++;
      }
    }
    if (style === 'picket' && y >= 2 && grid.tile(x, y - 2, 2) === tile - 16 && (grid.flag(tile - 16) & F.STAR)) h++;
    if (style === 'candyCane' && y >= 2 && grid.tile(x, y - 2, 2) === tile - 16 &&
        grid.tile(x + 1, y - 2, 2) === tile - 15) h++;
    // One damage owner per upright shipyard bay, even with repeated or
    // cropped rows. A cut must not leave the plank above it suspended.
    if (style === 'timber' && first >= 40) {
      const start = 40;
      if (first < start + 16 && grid.tile(x, y + 1, 2) === tile + 8) continue;
      while (first - h * 8 >= start && grid.tile(x, y - h, 2) === tile - h * 8) h++;
    }
    if (style === 'skiff' && y === 1) h = 2;
    const w = sheet === SHEET && first === 129 && x + 2 === grid.w ? 2 : width;
    if (x + w > grid.w || y < h - 1 || (sheet === SHEET && first === 193 && x !== 0)) continue;
    // Don't turn half of a damaged full drawing into a smaller booth.
    if (sheet === SHEET && first === 198 && x > 0 && grid.tile(x - 1, y, 2) === tile - 1) continue;
    const cols = Array.from({ length: w }, (_, i) => Array.from({ length: h }, (_, j) => grid.tile(x + i, y - j, 2)));
    // One red canopy runs behind a separate hanging tile. Keep that tile intact.
    const overlap = sheet === SHEET && first === 224 && cols[0][3] === (tile & ~255) + 75;
    // Another drawing can occupy the empty sky over the winch.
    const hiddenTip = style === 'snowHoist' && [0, (tile & ~255) + 110].includes(cols[2][3]) ||
      style === 'lostMast' && cols[2][5] === (tile & ~255) + 79;
    if (hiddenTip) cols[2][h - 1] = 0;
    // The intact and cracked shells also share an alternate pair of
    // upper rows. Require both complete rows before accepting that mix.
    const pod = (style === 'pod' || style === 'brokenPod') &&
      cols.every((col, i) => col[2] === (tile & ~255) + 172 + i && col[1] === col[2] + 8);
    // The unpainted outside corners are sometimes absent. Never take
    // an unrelated picture that fills one of those spaces.
    const blank = (i, j) => style === 'snowHoist' && !i && !j ||
      style === 'iceStag' && i === 2 && j === 0 ||
      style === 'festiveFir' && (j === 7 && (i < 2 || i === 4) || j === 6 && !i);
    const pier = style === 'courtColumn' && cols[0][2] === tile - 8;
    const course = j => (style === 'towerPillar' && h > height || style === 'crateStack' || pier) && j > 1 ? j - 1 : j;
    if (!cols.every((col, i) => col.every((t, j) => hiddenTip && i === 2 && j === h - 1 || !occupied.has(at(x + i, y - j)) &&
      (sheet === LIBRARY_ART || t === tile + i - 8 * course(j) || (!t && blank(i, j)) || (pod && j > 0) ||
        (overlap && !i && j === 3) || (fish && !i && !j))))) continue;
    if (overlap) cols[0][3] = 0;
    if (fish) cols[0][0] = 0;
    // On Erebus the furniture includes the floor in its own artwork.
    // Replace only its missing deck in the render grid. The original
    // map still owns all room, event and action checks.
    if (sheet === 'PirateShipInsideB_set') {
      const cells = [], cabin = style === 'shipBunk' || style === 'shipDesk';
      if (!cols.every((col, i) => col.every((t, j) => {
        const a = x + i, b = y - j, ground = grid.tile(a, b, 0);
        if (grid.tile(a, b, 1) || (grid.flag(t) & (F.ALL | F.STAR)) !== F.ALL) return false;
        if (!ground && !cabin || ground && !floor(a, b, F.ALL)) return false;
        if ((!ground || ground === 1585) && (names[4] !== 'PirateShip-A5' || grid.flag(1596) & (F.ALL | F.STAR))) return false;
        cells.push([a, b]);
        return true;
      }))) continue;
      for (const [a, b] of cells) {
        occupied.add(at(a, b));
        const ground = grid.tile(a, b, 0);
        if (!ground || ground === 1585) apron.set(at(a, b), 1596);
      }
      pieces.push({ style, model, depth: h, w, x: x + (w - 1) / 2, y: y - (h - 1) / 2, feet: cells, cells, cols, pose: first });
      continue;
    }
    // Food and plants may be painted onto a cabinet or the side of a
    // tree. Only match freestanding drawings when the feet have a floor.
    if (sheet === 'do8' || sheet === '食肉園 (7)' || sheet === 'World_B' || style === 'strawWatcher' ||
        sheet === '名無しの森 (2)' || sheet === '名無しの森 (3)') {
      const cells = [], feet = [];
      const depth = ['ribbonCasket', 'hayWain', 'splitTrunk', 'shelfLog', 'ivyStump'].includes(style) ? 2 : 1;
      const arch = style === 'webArc' || style === 'vineArc';
      // The checkerboard shop floor uses a wall autotile with all
      // directions open. Only the bean blocks that square.
      const checker = style === 'jellyBean' && isAuthoredFloorAutotile(grid.tile(x, y, 0), names) &&
        !grid.tile(x, y, 1) && floor(x, y, F.ALL);
      const complete = cols.every((col, i) => col.every((t, j) => {
        const a = x + i, b = y - j, flag = grid.flag(t) & (F.ALL | F.STAR);
        const lane = style === 'fanPalm' && i !== 1 || arch && i === (w - 1) / 2;
        // The pile's foliage is painted on four walkable squares.
        // Two lower cells carry the wood. Leave the pickup lane free.
        const required = style === 'rootHeap' ? (j || i === 2 ? 0 : F.ALL) : j >= depth ? F.STAR : lane ? 0 : F.ALL;
        if (flag !== required) return false;
        cells.push([a, b]);
        if (flag === F.ALL) {
          const lower = grid.tile(a, b, 1) || grid.tile(a, b, 0);
          if (!lower || isWallSide(lower) && !checker || isWallTop(lower) || isRoof(lower) ||
              !floor(a, b, F.ALL) && style !== 'cinderCone') return false;
          feet.push([a, b]);
        }
        return true;
      }));
      if (!complete || !feet.length) continue;
      for (const cell of cells) occupied.add(at(...cell));
      const span = style === 'rootHeap' ? 2 : w;
      pieces.push({ style, model, depth, w: span, x: x + (span - 1) / 2, y: y - (depth - 1) / 2,
        anchor: feet[0], feet, cells, cols, pose: first, preserveLane: true, keepBed: !checker, foundation: true });
      continue;
    }
    // The dungeon's angels stand on a roof or a raised stone cap. Their
    // wings can project over water. Only the plinth supports the statue.
    const angel = sheet === 'Outside_C' && (style === 'leftAngel' || style === 'rightAngel') &&
      (isRoof(lower) || isWallTop(lower)) && (grid.flag(lower) & F.ALL);
    // In the Fairy Tale Archive the painted piles end one course above
    // the bookcase. Mount each shelf on the masonry behind the changing
    // bookcase event, never taking its picture or its interaction square.
    const caseTop = sheet === LIBRARY_ART && y + 2 < grid.h && grid.tile(x, y + 1, 2);
    const archive = caseTop && names[5 + (caseTop >> 8)] === '本棚' &&
      [0, 4, 5, 16, 48].includes(caseTop & 255) && (first === 59 || first === 60) && h === 2 &&
      cols[0][1] === tile - 8 && isWallSide(lower) && grid.tile(x, y - 1, 0) === lower &&
      isWallSide(grid.tile(x, y + 1, 0)) && !grid.anyPassable(x, y + 1);
    if ((angel || archive) && !desk && (grid.flag(tile) & (F.ALL | F.STAR)) === F.ALL &&
        (grid.flag(cols[0][1]) & F.STAR) && !grid.anyPassable(x, y)) {
      const cells = [[x, y], [x, y - 1]];
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style, model, x, y: archive ? y + 2 : y, w, depth: 1, cols, cells,
        feet: [[x, y]], anchor: [x, archive ? y + 1 : y], onLedge: true, keepBed: true,
        standKey: 'raised:' + cells[0], preserveLane: true, pose: archive ? 1 : 0, archive, raisedPair: true });
      continue;
    }
    const shelf = style === 'scholarCase' || style === 'wardBooks' || style === 'medicineCase';
    if (style === 'courtColumn' || shelf) {
      // Only the bookcase's bottom row stands on the floor. Two
      // courses are painted on the wall, which keeps its full height.
      // Repeated shafts in the throne room occupy all three rows.
      const depth = pier ? 3 : 1;
      const cells = [], feet = [];
      for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
        const a = x + i, b = y - j, flags = grid.flag(cols[i][j]) & (F.ALL | F.STAR);
        if (j < depth) {
          if (flags !== F.ALL || !floor(a, b, F.ALL) || shelf && isWallSide(grid.tile(a, b, 0))) continue;
          feet.push([a, b]);
        } else if (shelf ? !isWallSide(grid.tile(a, b, 0)) ||
          grid.tile(a, b, 1) || flags !== F.ALL : !(flags & F.STAR)) continue;
        cells.push([a, b]);
      }
      if (cells.length !== w * h) continue;
      // The Dean's Room has a pair of ornaments above the cornice.
      // Keep a single painting or an unrelated upper wall untouched.
      const crown = style === 'scholarCase' && y >= 3 && [39, 38].every((frame, i) => {
        const t = grid.tile(x + i, y - 3, 2);
        return names[5 + (t >> 8)] === 'tileb_interior' && (t & 255) === frame &&
          isWallSide(grid.tile(x + i, y - 3, 0)) && !occupied.has(at(x + i, y - 3));
      });
      if (crown) for (let i = 0; i < w; i++) {
        cols[i].push(grid.tile(x + i, y - 3, 2));
        cells.push([x + i, y - 3]);
      }
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style, model, x: x + (w - 1) / 2, y: y - (depth - 1) / 2,
        w, depth, cols, cells, feet, anchor: feet[0], pose: pier ? 3 : crown ? 2 : 1,
        preserveLane: true, keepBed: true, foundation: true, shelf });
      continue;
    }
    // A wreck can sit on an impassable bed, mast art can cross a lane
    // and a cargo bay can rest on an intact roof. Only own the overlay.
    const mounted = sheet === SHEET && (style === 'crate' && h === 2 || style === 'laundryPost' ||
      style === 'hookPost' || style === 'lobsterTray' || style === 'tackleStand') && isA3(lower);
    const tidal = sheet === 'オイスターＢ' && ['coralSprig', 'coralFan', 'reefPool', 'driftLogs'].includes(style) ||
      sheet === 'オイスターＣ' && ['reefPot', 'reefPlinth', 'pearlDish', 'reefBars'].includes(style);
    if (style === 'lostMast' || mounted || tidal && !floor(x, y, F.ALL)) {
      const feet = cols.map((_, i) => [x + i, y]);
      if (feet.some(([a, b]) => grid.anyPassable(a, b))) continue;
      const hanging = feet.some(([a, b]) => !floor(a, b, F.ALL));
      if (hanging && feet.some(([a, b]) => floor(a, b, F.ALL))) continue;
      const cells = [];
      cols.forEach((col, i) => col.forEach((t, j) => { if (t) cells.push([x + i, y - j]); }));
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style, model, w, depth: 1, x: x + (w - 1) / 2, y, cells, feet, cols,
        onLedge: hanging, pose: tidal ? first : 0, preserveLane: true });
      continue;
    }
    const figure = sheet === 'FW_Horror_Tile-C' && (style.endsWith('Maiden') || style.endsWith('Armour') ||
      style === 'wardFigure' || style === 'paleFigure' || style === 'fallenDoll');
    const marker = sheet === 'Outside_B' && ['snowCross', 'snowGrave', 'tripleLamp', 'winterLamp', 'cactus', 'rushes'].includes(style) ||
      sheet === 'VXTileB' && (style === 'timberCross' || style === 'washTub' || style === 'farmPail');
    const well = style === 'openWell';
    const winterProp = sheet === 'ウィンターベル (10)' ||
      sheet === 'ウィンターベル (8)' && style !== 'icePillar' ||
      sheet === 'ウィンターベル (7)' && (style === 'snowAwning' || style === 'snowBaluster' ||
        style === 'snowFence' || first === 42 || first === 27 || first === 32 || first === 34 ||
        first >= 36 && first <= 39 || first === 133 || first === 174 || first === 191);
    if (winterProp) {
      // Black chips on the valley floor share a tile with scorch marks
      // on the town walls. Those stay on their masonry.
      if (style === 'basaltChips' && (isA3(lower) || isRoof(lower) || desk)) continue;
      // A snowy ledge or an ice floe can run under a drawing. Keep its
      // lower layer and do not claim a path, cliff face or missing floor.
      const feet = cols.map((_, i) => [x + i, y]);
      // The same submerged rocks and plants also mark a ford. A
      // walkable copy must never turn into a rock blocking the crossing.
      const ford = sheet === 'ウィンターベル (10)' && first < 70 && feet.every(([a, b]) =>
        grid.anyPassable(a, b) && grid.tile(a, b, 0) >= 2624 && grid.tile(a, b, 0) < 2672);
      if (!ford && feet.some(([a, b]) => (grid.flag(grid.tile(a, b, 2)) & (F.ALL | F.STAR)) !== F.ALL ||
        !(grid.tile(a, b, 0) || grid.tile(a, b, 1)) || isWallSide(grid.tile(a, b, 0)))) continue;
      const cells = cols.flatMap((col, i) => col.map((_, j) => [x + i, y - j]));
      // Only the two front posts touch the street. The canopy is
      // painted over masonry, including a walkable upper route.
      const pad = ford || style === 'snowAwning' ? feet : cells.filter(([a, b]) => (grid.flag(grid.tile(a, b, 2)) & (F.ALL | F.STAR)) === F.ALL &&
        !isWallSide(grid.tile(a, b, 0)));
      const ledge = ford || feet.every(([a, b]) => !floor(a, b, F.ALL) || isRoof(grid.tile(a, b, 0)) ||
        style === 'snowBaluster' && isWallTop(grid.tile(a, b, 0)));
      for (const cell of cells) occupied.add(at(...cell));
      const depth = pad.length === w * h ? h : 1;
      pieces.push({ style, model, depth, w, x: x + (w - 1) / 2, y: y - (depth - 1) / 2, cells, cols,
        feet: pad, anchor: feet[0], onLedge: ledge, keepBed: ledge, preserveLane: true, pose: first });
      continue;
    }
    if (well && cols.some(([foot], i) => (grid.flag(foot) & (F.STAR | F.ALL)) !== F.ALL ||
        !grid.tile(x + i, y, 0) || isWallSide(grid.tile(x + i, y, 0)) || grid.tile(x + i, y, 1))) continue;
    if ((figure || marker) && ((grid.flag(tile) & (F.ALL | F.STAR)) !== F.ALL || isWallSide(lower))) continue;
    if (style === 'fallenMasonry' || style === 'brokenBlocks' || loose || figure || marker || well) {
      // The heap is drawn in perspective. Only its front row rests on
      // the floor. The back may cover a wall, or sit on top of a reef.
      const feet = cols.map((_, i) => [x + i, y]);
      const empty = feet.every(([a, b]) => !grid.tile(a, b, 0) && !grid.tile(a, b, 1));
      if (empty) {
        if (marker || figure && !isWallSide(grid.tile(x, y - 1, 0))) continue;
        // A contiguous group of cabinets may replace an entire row of
        // flagstones. Only bridge the missing art between two real ends.
        const stone = (i, j) => grid.valid(i, j) && grid.tile(i, j, 0) === 1544 &&
          !grid.tile(i, j, 1) && grid.anyPassable(i, j);
        const bounded = figure && style.endsWith('Maiden') && [-1, 1].every(dir => {
          for (let i = x + dir; grid.valid(i, y); i += dir) {
            if (stone(i, y)) return true;
            const t = grid.tile(i, y, 2);
            if (grid.tile(i, y, 0) || grid.tile(i, y, 1) || t >> 8 !== tile >> 8 ||
                (t & 255) < 235 || (t & 255) > 238 || grid.tile(i, y - 1, 2) !== t - 8 ||
                !isWallSide(grid.tile(i, y - 1, 0)) || grid.anyPassable(i, y)) return false;
          }
          return false;
        });
        // In the chambers these drawings replace the flagstones, even
        // with STAR set. Only borrow a matching exposed neighbour here.
        if (y + 1 >= grid.h || !feet.every(([a, b]) => !grid.anyPassable(a, b) &&
            (bounded || stone(a, b + 1) || stone(a - 1, b) || stone(a + 1, b)))) continue;
        for (const [a, b] of feet) apron.set(at(a, b), 1544);
      } else if (!loose && feet.some(([a, b]) => grid.anyPassable(a, b) ||
          !grid.tile(a, b, 0) && !grid.tile(a, b, 1))) continue;
      const cells = cols.flatMap((col, i) => col.map((_, j) => [x + i, y - j]));
      for (const cell of cells) occupied.add(at(...cell));
      pieces.push({ style, model, depth: 1, w, x: x + (w - 1) / 2, y, feet, cells, cols,
        pose: style === 'timberCross' || style === 'farmPail' ? first :
          style === 'fallenDoll' ? ((x * 13 + y * 7 + x * y) % 17 % 5 - 2) * 0.26 : 0,
        onLedge: loose || feet.some(([a, b]) => !floor(a, b, F.ALL)) });
      continue;
    }
    // On ward walls the full two-row drawing represents a stored cot.
    // Follow the wall to its face. Never replace the cabinet below it
    // or give the stored cot any ownership of the wall's passage.
    if (sheet === 'FW_Horror_Tile-C' && style === 'hospitalBed' && isWallSide(grid.tile(x, y, 0)) &&
        !grid.tile(x, y, 1) && !grid.tile(x, y - 1, 1)) {
      let end = y;
      while (end + 1 < grid.h && end < y + 4 && isWallSide(grid.tile(x, end + 1, 0))) end++;
      if (end + 1 < grid.h && !isWallSide(grid.tile(x, end + 1, 0))) {
        const cells = [[x, y], [x, y - 1]];
        for (const cell of cells) occupied.add(at(...cell));
        pieces.push({ style: 'foldedCot', model, depth: 1, w, x, y: end + 0.5, cells,
          feet: [[x, end]], cols, wall: end });
        continue;
      }
    }
    // The old boathouse drawing occupies the bottom of a painted facade.
    // Recess the hull into its blocked footprint, never into the street.
    const recess = style === 'coveredBoat' && y + 1 < grid.h && cols.every((_, i) =>
      isWallSide(grid.tile(x + i, y, 0)) && !grid.tile(x + i, y, 1) &&
      isWater(grid.tile(x + i, y + 1, 0)) && !(grid.flag(grid.tile(x + i, y + 1, 0)) & F.ALL));
    // A bath in the Torture Chambers replaces the floor beneath it. Fill
    // only a completely enclosed hole with the identical surrounding tile.
    const border = style === 'stainedBath' && x > 0 && y > 0 && x + w < grid.w && y + 1 < grid.h &&
      grid.tile(x - 1, y, 0);
    const inset = border && grid.tile(x + w, y, 0) === border && !(grid.flag(border) & (F.ALL | F.STAR)) &&
      cols.every((_, i) => !grid.tile(x + i, y, 0) && !grid.tile(x + i, y, 1) &&
        grid.tile(x + i, y - 1, 0) === border && grid.tile(x + i, y + 1, 0) === border);
    // The upper part may be painted on a building. Anchor on the clear
    // rows at the foot, leaving the underlying wall and its collision alone.
    const support = (a, b) => {
      if (floor(a, b, F.ALL)) return true;
      // The graveyard's isolated beds have no floor tile. Preserve the
      // empty space below the frame, including after it is destroyed.
      if (sheet === 'FW_Horror_Tile-C' && style === 'hospitalBed' && !grid.tile(a, b, 0) && !grid.tile(a, b, 1)) return true;
      // The alternate Castletown tileset marks the same snow as blocked.
      // It still supports markers and rails. Retain the lower layer and
      // its original passage flags, including the raised street edge.
      if (sheet === 'ウィンターベル (1)' && b === y) {
        const snow = grid.tile(a, b, 1);
        if ((style === 'winterArch' || style === 'winterLamp') &&
            (snow >= 3008 && snow < 3056 || !snow && grid.tile(a, b, 0) >= 2960 && grid.tile(a, b, 0) < 3008)) return true;
        if (snow >= 3008 && snow < 3056 && ['snowRail', 'snowGrave', 'snowCross', 'snowBloom', 'snowShrub'].includes(style)) return true;
        if (!snow && grid.tile(a, b, 0) && (style === 'snowRail' || style === 'snowPier')) return true;
      }
      if ((recess || inset) && b === y) return true;
      if (sheet === LIBRARY_ART && grid.isTableTop(a, b)) return true;
      const ground = grid.tile(a, b, 0);
      // The seabed's edge blocks only the direction facing the cliff.
      // Claim the prop alone, preserving that edge in the render grid.
      if ((sheet === 'オイスターＢ' || sheet === 'オイスターＣ') && names[3] === 'オイスターＡ４' &&
          ground >= 7568 && ground < 7616 && !grid.tile(a, b, 1) && (grid.flag(ground) & F.ALL) !== F.ALL) return true;
      if (sheet === 'PirateShipInv-Cove' && !ground && !grid.tile(a, b, 1)) return true;
      if (style === 'snowHoist' && b === y && (isWallSide(ground) || isA3(ground)) && !grid.tile(a, b, 1)) return true;
      if (sheet === 'ウィンターベル (7)' && (style === 'ridgeTent' || style === 'spire') &&
          grid.tile(a, b, 1) >= 3008 && grid.tile(a, b, 1) < 3056) return true;
      if (grid.tile(a, b, 1)) return false;
      if (style === 'snowBank') return isWater(ground);
      if (sheet === 'mapc_01' && isA3(ground) && ['mast', 'boundMast', 'cannon'].includes(style)) return true;
      if (hulls.has(style)) return !ground || isWater(ground) || isA3(ground) ||
        (grid.flag(ground) & F.ALL) !== F.ALL;
      return !ground && (sheet === 'mapc_01' || sheet === 'TileC_exterior');
    };
    // The perspective feet of the blue furniture are painted across
    // passable tiles. Own the drawing down to the shadow but centre the
    // solid on the blocked rows, leaving the player's aisle open.
    let tail = 0;
    if (sheet === '地中海Tile_B' && (style === 'seaBed' || style === 'seaTable')) {
      while (tail < h && cols.every(col => !(grid.flag(col[tail]) & (F.ALL | F.STAR)))) tail++;
    }
    let depth = 0;
    while (depth + tail < (recess ? 1 : h) && cols.every((col, i) => support(x + i, y - depth - tail) &&
      (fish && !i && !depth || blank(i, depth + tail) || col[depth + tail] && !(grid.flag(col[depth + tail]) & F.STAR)))) depth++;
    if (!depth) continue;
    const cells = [], feet = [];
    cols.forEach((col, i) => col.forEach((t, j) => {
      if (!t) return;
      const cell = [x + i, y - j];
      cells.push(cell);
      if (j >= tail && j < depth + tail && (grid.flag(t) & F.ALL)) feet.push(cell);
    }));
    if (!feet.length) continue;
    // Each winter handcart has a single projecting shaft on the lower
    // row. Claim it only when present and supported by the street.
    let shaft = style === 'waterLily' || style.startsWith('sofa') || style === 'stakeReturn' ||
      sheet === 'オイスターＢ' || sheet === 'オイスターＣ' ? first : 0;
    if (style === 'potteryCart' || style === 'snowCart') {
      const dir = style === 'potteryCart' ? 1 : -1;
      const a = x + (dir > 0 ? w : -1), t = grid.tile(a, y, 2);
      if (t === tile + (dir > 0 ? w : -1) && !occupied.has(at(a, y)) && floor(a, y, F.ALL)) {
        shaft = dir;
        cells.push([a, y]);
        if (grid.flag(t) & F.ALL) feet.push([a, y]);
      }
    }
    if (recess) for (let i = 0; i < w; i++) apron.set(at(x + i, y), grid.tile(x + i, y + 1, 0));
    if (inset) for (let i = 0; i < w; i++) apron.set(at(x + i, y), border);
    for (const cell of cells) occupied.add(at(...cell));
    pieces.push({ style, model, depth, w, x: x + (w - 1) / 2, y: y - tail - (depth - 1) / 2, feet, cells, cols,
      pose: style === 'seaChair' ? ({ 18: Math.PI / 2, 19: 0, 34: -Math.PI / 2, 35: Math.PI })[first] :
        sheet === 'mapc_01' && first === 176 ? Math.PI : shaft });
  }
  if (ship >= 5) quayPieces(grid, ship, pieces, occupied, boards, apron, projection ??= new Set(), counters);
  commonPieces(grid, pieces, occupied, apron);
  cryptPieces(grid, pieces, occupied);
  streetPieces(grid, pieces, occupied);
  outskirtsPieces(grid, pieces, occupied, apron);
  outsideSmallPieces(grid, pieces, occupied);
  rampartPieces(grid, pieces, occupied);
  giftPieces(grid, pieces, occupied);
  treatsPieces(grid, pieces, occupied);
  phantomPieces(grid, pieces, occupied);
  depthsPieces(grid, pieces, occupied);
  nurseryPieces(grid, pieces, occupied);
  marinaPieces(grid, pieces, occupied);
  spirePieces(grid, pieces, occupied);
  frostlinePieces(grid, pieces, occupied);
  entertainPieces(grid, pieces, occupied);
  cavernsPieces(grid, pieces, occupied);
  heartwayPieces(grid, pieces, occupied);
  giantPieces(grid, pieces, occupied);
  academyPieces(grid, pieces, occupied, events, overlays, apron);
  wildwoodPieces(grid, pieces, occupied);
  sweetPieces(grid, pieces, occupied);
  tavernPieces(grid, pieces, occupied);
  thicketPieces(grid, pieces, occupied);
  expressPieces(grid, pieces, occupied);
  gourdPieces(grid, pieces, occupied);
  lodgingPieces(grid, pieces, occupied);
  covePieces(grid, pieces, occupied);
  folioPieces(grid, pieces, occupied);
  bowerPieces(grid, pieces, occupied);
  azurePieces(grid, pieces, occupied);
  oysterPieces(grid, pieces, occupied);
  hearthPieces(grid, pieces, occupied);
  riponPieces(grid, pieces, occupied);
  starlightPieces(grid, pieces, occupied);
  boroughPieces(grid, pieces, occupied);
  let starlight = names.includes(starlightSheet) ? starlightMounts(grid, occupied, projection ??= new Set()) : null;
  if (names.includes(naveSheet)) naveMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('Inside_B')) houseMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (lodgingSheets.some(s => names.includes(s))) lodgingMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('RoyalTileset-TileE') || names.includes('廃駅３')) expressMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes(oysterSheet)) oysterMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (pageantSheets.some(s => names.includes(s))) pageantMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('海底')) depthsMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('B_おばけ改変②')) nurseryMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (marinaSheets.some(s => names.includes(s))) marinaMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('時計塔')) spireMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (frostlineSheets.some(s => names.includes(s))) frostlineMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('クインランド (2)')) entertainMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('巨大部屋-4')) giantMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (wildwoodSheets.some(s => names.includes(s))) wildwoodMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('食肉園 (8)')) sweetMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('tileb_interior')) tavernMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  if (names.includes('InsideChai1') || names.includes('RoyalTileset-TileC')) boroughMounts(grid, occupied, projection ??= new Set(), starlight ??= new Map());
  seaTemplePieces(grid, pieces, occupied);
  const ward = wardProjections(grid, occupied);
  if (!pieces.length && !projection?.size && !panels && !portraitArt && !ward?.hidden.size) return { grid, pieces, boards };
  const openEnds = new Set(pieces.filter(p => p.openEnd).map(p => at(...p.feet[0])));
  // Some cap margins and tiny shoots are the walkable layer above a
  // blocked planting bed. Only a blocked stem can expose another floor.
  for (const p of pieces) if (p.spore || p.preserveLane || p.style === 'mast' || p.style === 'wreckRail') for (const [x, y] of p.cells)
    if (p.keepBed || grid.anyPassable(x, y)) openEnds.add(at(x, y));
  const covered = (x, y) => grid.valid(x, y) && occupied.has(at(x, y));
  return { pieces, overlays, boards, projection, panels, portraitArt, ward, starlight, grid: Object.assign(Object.create(grid), {
    tile: (x, y, z) => {
      if (z === 2 && (covered(x, y) || projection?.has(at(x, y)))) return 0;
      if (z === 2 && ward && grid.valid(x, y) && ward.hidden.has(at(x, y))) return 0;
      if (z === 2 && portraitArt && grid.valid(x, y) && portraitArt.has(at(x, y))) return portraitArt.get(at(x, y));
      if (z === 1 && grid.valid(x, y) && counters.has(at(x, y))) return 0;
      if (z === 0 && grid.valid(x, y) && apron.has(at(x, y))) return apron.get(at(x, y));
      return grid.tile(x, y, z);
    },
    // The walkable rope foot still carries the map's original ladder flag.
    isLadder: (x, y) => grid.isLadder(x, y),
    passage: (x, y, bit, extra) => covered(x, y) && !openEnds.has(at(x, y)) ?
      floor(x, y, bit, extra) : grid.passage(x, y, bit, extra),
  }) };
}

// Determine the street edge after the mesh has decided which tiles are
// walls. Sampling floorAt inside a thick wall otherwise gives sea level.
function shadeSite({ style, x, y, w, depth }, exposed, supportAt) {
  const front = style === 'shadeFront', dx = front ? 0 : style === 'shadeLeft' ? 1 : -1;
  const left = x - (w - 1) / 2, top = y - (depth - 1) / 2;
  let terrace = Infinity;
  for (let away = 0; away <= (front ? 2 : 1); away++) {
    const u = dx * away, v = front ? away : 0;
    for (let j = depth - 1; j >= 0; j--) for (let i = 0; i < w; i++) {
      const a = left + i + u, b = top + j + v;
      if (exposed(a, b)) return { x: x + u, y: y + v, base: supportAt(a, b) };
      if (!away) terrace = Math.min(terrace, supportAt(a, b));
    }
  }
  return { x, y, base: terrace };
}

export function addMarketProps(pieces, models, props, floorAt, T, supportAt = floorAt, exposed = () => true, pondAt = () => false) {
  for (const source of pieces) {
    const piece = source.terrace ? fitTerrace(source, floorAt, supportAt, T) :
      source.style === 'quayArch' ? fitQuay(source, supportAt, T) :
      source.style === 'quadStocks' ? fitStocks(source, supportAt, T) : source;
    const { style, model: custom, depth, w, feet, cells, cols, pose } = piece;
    // A passable roof tile may become the top of a solid cliff when
    // the map mesh is built. Use its walking surface, not a neighbour below.
    const raised = custom || piece.onLedge || hulls.has(style) || ['mast', 'boundMast', 'deckMast', 'deckEdge', 'lookout', 'rigging'].includes(style);
    const portrait = style === 'familyPortrait' || style === 'changedPortrait';
    const left = piece.feet[0][0];
    const bridge = style === 'snowSpan' || style === 'snowWalk';
    const site = piece.archive ?
      { x: piece.x, y: piece.y, base: Math.max(floorAt(piece.x, piece.y) + 2, supportAt(piece.x, piece.y)) } :
      style === 'parishAwning' ?
      { x: piece.x, y: piece.y, base: floorAt(...piece.anchor) + 2.58 / T } :
      style === 'supplyRack' && pose ?
      { x: piece.x, y: piece.y, base: Math.max(floorAt(...piece.anchor), supportAt(...feet[0]) - piece.high / T) } :
      style === 'dropChain' ? { x: piece.x, y: piece.y + 1, base: supportAt(left, piece.y) - piece.high / T } :
      piece.courtMount != null ? { x: piece.x, y: piece.y, base: floorAt(...piece.anchor) + piece.courtMount / T } :
      piece.mount ? { x: piece.x, y: piece.y, base: floorAt(...piece.anchor) + 2.1 / T } :
      style === 'snowOverpass' ?
      { x: piece.x, y: piece.y, base: Math.max(...piece.supports.map(([a, b]) => supportAt(a, b))) - 0.23 } :
      (style === 'fieldLily' || style === 'pondBloom' && pondAt(...piece.anchor)) && exposed(...piece.anchor) ?
      { x: piece.x, y: piece.y, base: floorAt(...piece.anchor) - 0.06 } :
      style === 'castleGrate' || style === 'tiledAwning' || style === 'cityPorch' ?
      { x: piece.x, y: piece.y, base: floorAt(...piece.anchor) + 1.64 } :
      style === 'townGallery' || style === 'coveredWalk' ?
      { x: piece.x, y: piece.y, base: Math.max(...feet.map(([a, b]) => floorAt(a, b))) + 1.8 } :
      style === 'shutter' ? { x: piece.x, y: piece.y + 0.5, base: floorAt(left, piece.y + 1) } :
      piece.landing ? { x: piece.x, y: piece.y + 0.78, base: floorAt(left, piece.y + 1) } :
      piece.lane ? { x: piece.x, y: piece.y, base: floorAt(left, piece.y + piece.lane) } :
      style === 'frostVine' ?
      { x: piece.x, y: piece.y, base: floorAt(left, piece.wall + 1) } : style === 'boardCrest' ?
      { x: piece.x, y: piece.y + 1, base: floorAt(left, piece.y + 1) } : bridge ?
      { x: piece.x, y: piece.y, base: Math.max(supportAt(left, feet[0][1] + 1) - 0.24,
        floorAt(left, feet[0][1]) + 1.85) } : style === 'foldedCot' ?
      { x: piece.x, y: piece.y, base: Math.max(floorAt(left, piece.wall + 1), supportAt(left, piece.wall) - 1.64) } :
      (portrait || style === 'altarBook') && !exposed(left, piece.y) && exposed(left, piece.y + 1) ?
      { x: piece.x, y: piece.y + (portrait ? 0.56 : 1), base: supportAt(left, piece.y + 1) } :
      style.startsWith('shade') && shadeSite(piece, exposed, supportAt);
    const { x, y } = site || piece;
    const base = site ? site.base : (raised ? supportAt : floorAt)(...(piece.anchor || feet[0])), cx = (x + 0.5) * T, cz = (y + 0.5) * T;
    const model = custom || (Object.hasOwn(colors, style) ? 'stall' : 'cargo');
    const look = custom ? piece.interior && storageLook(style) || sceneryLook(style, w * T / 2, depth * T / 2, pose) :
      { kind: 'prop', model, style, fixed: true, wide: w * T / 2, deep: depth * T / 2, pose,
      dark: [67, 39, 22], mid: [133, 85, 43], light: [190, 143, 78] };
    // An edge rail and a tree can share a cell without sharing their
    // instance matrices (the west corner of the terrace on map 236).
    const standKey = piece.pages?.length ? 'page:' + piece.pages[0].id : piece.spore ? 'fungus:' + feet[0] :
      piece.standKey ?? `${cx},${cz}`;
    models.push({ id: `${model}/${style}/${w}/${depth}${pose ? '/' + pose : ''}`, x: cx, z: cz, y: base * T, look, standKey });
    const prop = { kind: 'stand', x, y, w, base, feet, cells, cols, material: custom ? scenerySurface(style) : undefined,
      stands: standKey, parts: [] };
    if (piece.standKey) prop.damageKey = standKey;
    if (piece.vault || piece.silk || piece.autumn || piece.cabin || piece.quay || piece.common || piece.crypt || piece.interior) {
      prop.depth = depth;
      if (piece.onLedge || !exposed(...piece.anchor)) {
        prop.hung = prop.overheadOnly = true;
        prop.supports = feet;
        if (piece.autumn || piece.interior || style === 'deckCoil' || style === 'quaySteps' || style === 'fishBank') prop.clearBelow = true;
        if (style === 'floorWeb') {
          prop.clearBelow = true;
          prop.supports = feet.filter(([a, b]) => Math.abs(a - x) === (w - 1) / 2 && Math.abs(b - y) === (depth - 1) / 2);
        }
      }
      prop.targets = feet.map(([a, b]) => [a, b, 0, piece.high, piece.radius]);
      if (piece.hall) hallTargets(prop, piece);
      if (piece.district) districtTargets(prop, piece);
      if (piece.regal) regalTargets(prop, piece);
      if (piece.quad) quadTargets(prop, piece);
      if (piece.foundry) foundryTargets(prop, piece);
      if (piece.botanic) botanicTargets(prop, piece);
      if (piece.borough) boroughTargets(prop, piece);
      if (piece.treats) treatsTargets(prop, piece);
      if (piece.phantom) phantomTargets(prop, piece);
      if (piece.pageant) pageantTargets(prop, piece);
      if (piece.depths) depthsTargets(prop, piece);
      if (piece.nursery) nurseryTargets(prop, piece);
      if (piece.marina) marinaTargets(prop, piece);
      if (piece.spire) spireTargets(prop, piece);
      if (piece.frostline) frostlineTargets(prop, piece);
      if (piece.entertain) entertainTargets(prop, piece);
      if (piece.caverns) cavernsTargets(prop, piece);
      if (piece.heartway) heartwayTargets(prop, piece);
      if (piece.giant) giantTargets(prop, piece);
      if (piece.academy) academyTargets(prop, piece);
      if (piece.wildwood) wildwoodTargets(prop, piece);
      if (piece.sweet) sweetTargets(prop, piece);
      if (piece.tavern) tavernTargets(prop, piece);
      if (piece.thicket) thicketTargets(prop, piece);
      if (piece.express) expressTargets(prop, piece);
      if (piece.gourd) gourdTargets(prop, piece);
      if (piece.lodging) lodgingTargets(prop, piece);
      if (piece.cove) coveTargets(prop, piece);
      if (piece.folio) folioTargets(prop, piece);
      if (piece.bower) bowerTargets(prop, piece);
      if (piece.azure) azureTargets(prop, piece);
      if (piece.oyster) oysterTargets(prop, piece);
      if (piece.silk) silkTargets(prop, piece);
      if (piece.hearth) hearthTargets(prop, piece);
      if (piece.ripon) riponTargets(prop, piece);
      if (piece.starlight) starlightTargets(prop, piece);
      if (piece.loggia) loggiaTargets(prop, piece);
      if (piece.terrace) terraceTargets(prop, piece);
      if (piece.cobalt) cobaltTargets(prop, piece);
      if (piece.gift) giftTargets(prop, piece);
      if (piece.carnival) carnivalTargets(prop, piece);
      if (piece.seaTemple) seaTempleTargets(prop, piece);
      if (piece.lament) lamentTargets(prop, piece);
      if (piece.office) officeTargets(prop, piece);
      if (piece.seaside) seasideTargets(prop, piece);
      if (piece.court) courtTargets(prop, piece);
      if (piece.street) streetTargets(prop, piece);
      if (piece.outskirts) outskirtsTargets(prop, piece);
      if (piece.parish) parishTargets(prop, piece);
      if (style === 'gallerySpindles') prop.targets = [[x, y + 0.39, 0, piece.high, 0.72]];
      if (style === 'balconyReturn') prop.targets = [[x + (pose % 2 ? 0.39 : -0.39), y, 0, piece.high, 0.72]];
      if (style === 'gallerySpindles' || style === 'balconyReturn') prop.edgeRail = true;
      if (style === 'ironCage' && !piece.pages) prop.targets = [[x, y, 0, 2.75, 0.99], [x, y, 2.75, piece.high, 0.13]];
      if (style === 'ironMaiden') prop.targets = [[x, y, 0, piece.high, 0.92]];
      if (style === 'dropChain') prop.targets = [[x, y, 0.11, piece.high, 0.15]];
      if (style === 'floorLinks') prop.targets = [[x, y, 0, piece.high, 0.115]];
      if (style === 'waitingBench') prop.seatHeight = 0.57;
      if (style === 'wardStool') prop.seatHeight = 0.52;
      if (style === 'clubChair' || style === 'clubSofa') prop.seatHeight = 0.56;
      if (style === 'courtPortal') prop.targets = [[x, y, 2.41, piece.high, 1.45],
        [x - 0.91, y, 0, 2.41, 0.19], [x + 0.91, y, 0, 2.41, 0.19]];
      if (style === 'galleryBaluster') prop.targets = [[x + (pose < 128 ? 0.44 : -0.44), y, 0, piece.high, 0.35]];
      if (style === 'iceCave') prop.targets.push([x, y, 2.64, piece.high, 0.94]);
      if (style === 'glacierArch') {
        for (const z of [y - 1, y, y + 1]) for (const dx of [-1, 0, 1])
          prop.targets.push([x + dx, z, 3.64, piece.high, 0.86]);
      }
      if (style === 'rockWindow') prop.targets = [[x, y, 0, 0.74, 1.96],
        [x - 1, y, 0, 2.51, 0.61], [x + 1, y, 0, 3.45, 0.62], [x, y, 2.8, piece.high, 1.17]];
      if (style === 'velvetSeat' || style === 'restraintSeat') prop.seatHeight = 0.62;
      if (style === 'courtPlanter') prop.targets.push([x + 0.5, y, 1.2, piece.high, 1.19]);
      if (style === 'supplyRack' && pose) prop.targets = feet.map(([a]) => [a, y, 0, piece.high, 0.54]);
      if (style === 'sideStores' || style === 'sideDivider')
        prop.targets = feet.map(([, b]) => [x, b, 0, piece.high, 0.45]);
      if (style === 'winterGibbet')
        prop.targets = [[x - 0.5, y, 0, piece.high, 0.31], [x + 0.5, y, 1.96, piece.high, 0.72]];
      if (style === 'pineArch') prop.targets.push([x, y, 3.27, piece.high, 0.76]);
      if (style === 'raisedGrille') {
        prop.targets = feet.map(([a, b]) => [a, b, 2.2, piece.high, 0.81]);
        if (pose === 57) for (let j = 1; j <= 3; j++)
          for (const [a, b] of feet) prop.targets.push([a, b - j, 3.2, 3.61, 0.8]);
        for (const side of [-1, 1]) prop.targets.push([x + side * 0.96, y, 0, 2.75, 0.19]);
        prop.supports = [[x - 1.5, y], [x + 1.5, y]];
      }
      if (style === 'campTent') {
        prop.targets = feet.map(([a, b]) => [a, b, 0, a === x ? 3.24 : 2.35, 0.69]);
        prop.targets.push([x, y + 0.5, 1.86, 3.24, 0.68]);
      }
      if (piece.mount) {
        prop.supports = [piece.mount];
        prop.targets = [[x + (pose === 213 ? 0.185 : -0.185), y, 0, piece.high, 0.43]];
      }
      if (piece.railway) railwayTargets(prop, piece);
      if (piece.common) commonTargets(piece, prop, T);
      if (piece.crypt) cryptTargets(piece, prop);
      if (style === 'oakBench') prop.seatHeight = 0.509;
      if (style === 'furledSail') {
        prop.targets = feet.map(([a, b]) => [a, b, 2.02, piece.high, 0.68]);
        for (const sign of [-1, 1]) prop.targets.push([x + sign * (w / 2 - 0.142 / T), y, 0, 3.5, 0.24]);
      } else if (style === 'foreRig' && pose === 2) {
        prop.targets = feet.map(([a, b]) => [a, b, 0, 1.01, 0.75]);
        prop.targets.push([x, y, 1, piece.high, 0.26], [x, y, 3.33, 4.7, 1.35]);
      } else if (style === 'watchBasket') {
        prop.targets = feet.map(([a, b]) => [a, b, 0, 0.76, 0.72]);
        prop.targets.push([x, y, 0, 4.38, 0.27], [x, y, 3.78, piece.high, 1.36]);
      } else if (style === 'sternTip') {
        prop.targets = feet.map(([a, b]) => [a - 0.4, b, 0, piece.high, 0.23]);
      }
      if (style === 'vaultArch') prop.targets.push([x, y, 3.47, 4.4, 0.79]);
    } else if (piece.wreck) {
      prop.depth = depth;
      if (style === 'squareRig') rigTargets(prop);
    } else if (piece.village) {
      prop.depth = depth;
      const high = style === 'pastureRail' ? 1.09 : style === 'holdCask' ? 1.3 : custom ? 2.22 : 3.44;
      prop.targets = feet.map(([a, b]) => [a, b, 0, high, 0.74]);
    } else if (style === 'waysideCross') {
      prop.hung = prop.overheadOnly = true;
      prop.supports = feet;
      prop.targets = [[x, y, 0, 3.36, 0.17], [x, y, 1.92, 2.19, 1.16]];
    } else if (style === 'beachParasol') {
      prop.depth = depth;
      prop.targets = [[x, y, 0, 1.03, 1.1], [x, y, 1.03, 2.55, 0.12], [x, y, 2.55, 3.56, 2.1]];
      if (pose !== 147) for (const u of [-1, 1]) prop.targets.push([x + u, y, 0, 1.51, 0.55]);
      if (piece.onLedge || piece.openEnd || !exposed(...piece.anchor)) {
        prop.hung = prop.overheadOnly = true;
        prop.supports = [piece.anchor];
      }
    } else if (piece.ward) {
      prop.depth = depth;
      prop.targets = style === 'ivMonitor' ? [[x, y, 0, 1.39, 0.56], [x, y, 1.39, 2.4, 0.32]] :
        feet.map(([a, b]) => [a, b, 0, 0.86, 0.674]);
    } else if (piece.memorial) {
      prop.depth = depth;
      if (piece.onLedge) {
        prop.overheadOnly = prop.hung = true;
        prop.supports = feet;
        prop.targets = [[x, y, 0, style === 'boundBook' ? 0.276 : 2.75, 0.711]];
      } else if (style === 'rootNest' || style === 'rootMat') {
        prop.targets = feet.map(([a, b]) => [a, b, 0, style === 'rootNest' ?
          Math.abs(a - x) < 1 ? 3.42 : 2.24 : 1.12, 0.746]);
      } else if (depth > 1) prop.targets = [[x, y]];
    } else if (piece.palace) prop.depth = depth;
    else if (piece.coastal) coastTargets(prop, piece);
    else if (piece.diorama) {
      prop.depth = depth;
      if (!exposed(...piece.anchor)) {
        prop.hung = prop.overheadOnly = true;
        prop.supports = feet;
      }
      if (style === 'reefPick') prop.targets = [[x, y, 0, 0.38, 0.632], [x, y, 0.38, 1.74, 0.313]];
      if (style === 'arcadePier') prop.targets = feet.map(([a, b]) => [a, b, 0, b === y ? 4.42 : 1.05]);
      if (style === 'slateInlay') {
        prop.hung = prop.overheadOnly = prop.clearBelow = true;
        prop.supports = feet;
        prop.targets = feet.map(([a, b]) => [a, b, 0, 0.063, 0.602]);
      }
    }
    else if (style === 'courtColumn' || piece.shelf || style === 'shipDesk' || style === 'shelfLog' || style === 'ivyStump') prop.depth = depth;
    else if (piece.gardenRail) {
      prop.depth = depth;
      const [a, b] = feet[0], side = style === 'gardenReturn';
      const dir = [176, 184, 200].includes(pose) ? -1 : 1;
      prop.targets = [];
      for (const u of [-0.32, 0, 0.32]) {
        if (!side) prop.targets.push([a + u, b, 0, 1.72, 0.257]);
        if (side || depth === 2) prop.targets.push([a + dir * 0.25, b + 1 - depth + u, 0, 1.72, 0.257]);
      }
      if (depth === 2) prop.targets.push([a + dir * 0.25, b - 0.39, 0, 1.72, 0.257]);
    }
    else if (piece.spore) {
      const { form } = piece.spore;
      const { spore } = piece, r = spore.r * pose, lip = spore.lip * pose;
      const stem = spore.stem * pose, rise = spore.rise * pose;
      look.wide = Math.min(look.wide, r);
      prop.depth = Math.max(1, 2 * r / T);
      // The gills overhang a clear lane. Give wide caps a high hit
      // volume, separate from the narrow stem on the planting bed.
      const low = lip - 0.25 * rise;
      prop.targets = form === 'lattice' || form === 'cluster' ? [[x, y, 0, lip + rise, r]] :
        [[x, y, 0, lip, stem], [x, y, low, lip + rise * 0.58, r], [x, y, lip + rise * 0.58, lip + rise, r * 0.65]];
      if (piece.onLedge) {
        prop.overheadOnly = prop.hung = true;
        prop.supports = feet;
      }
    } else if (piece.tree || style === 'gardenCard' || style === 'capBorder') {
      if (piece.onLedge) {
        prop.hung = prop.overheadOnly = true;
        prop.supports = [piece.anchor];
      }
      prop.targets = piece.tree ? [[x, y, 0, 1.55, 0.45], [x, y, 1.15, 3.74, 1.74], [x, y, 3.74, 4.85, 1.03]] :
        [[x, y, 0, style === 'gardenCard' ? 2.1 : 1.08, 0.72]];
    } else if (style === 'deckMast') {
      prop.targets = [[x, y, 0, mastHeight(pose), 0.424]];
      if (piece.onLedge) {
        prop.overheadOnly = prop.hung = true;
        prop.supports = [piece.anchor];
      }
    } else if (style === 'lostMast') {
      prop.targets = [[x, y, 0, 2.58, 0.52], [x - 0.25, y, 2.53, 5.04, 0.37], [x - 0.47, y, 5, 7.4, 0.36]];
      for (const side of [-1, 1]) {
        prop.targets.push([x - 0.27 + side * 0.69, y, 3.11 + side * 0.23, 3.94 + side * 0.23, 0.71],
          [x - 0.46 + side * 0.52, y, 5.58 + side * 0.2, 6.35 + side * 0.2, 0.58]);
      }
      if (piece.onLedge) {
        prop.overheadOnly = prop.hung = true;
        prop.supports = feet;
      }
    } else if (piece.guard) {
      prop.hung = prop.overheadOnly = true;
      prop.targets = feet.slice();
      prop.depth = depth;
    } else if (piece.fair) fairTargets(prop, piece, exposed);
    else if (piece.pages) {
      prop.eventTiles = piece.pages;
      prop.overheadOnly = !piece.fixedFeet || !!site;
      prop.depth = depth;
      prop.targets = feet.map(([a]) => [a, y]);
      if (piece.compound) {
        prop.eventKey = 'structure:' + piece.pages.map(p => [p.id, p.tile, p.pageIndex].join('/')).join(',');
        prop.targets = piece.pages.filter(p => p.priority === 1).map(p => [p.x, p.y]);
        if (portrait || style === 'throne' || style === 'fallenTrunk' || style === 'lostKnife')
          prop.targets = feet.map(([a]) => [a, y]);
        if (piece.fixedFeet) prop.targets = feet.slice();
        if (piece.lane) prop.targets = [[x, y + piece.lane * 0.47]];
        if (style === 'rockLedge') prop.targets = feet.slice();
        if (style === 'shutter') {
          prop.hung = true;
          prop.targets = [[x, y, 0.92, 2.87]];
        }
        if (style === 'boardCrest') {
          prop.hung = true;
          prop.targets = feet.map(([a]) => [a, y, 1.77, 2.29]);
        }
        if (style === 'ridgeTent') prop.targets.push(...piece.pages.map(p => [p.x, p.y]));
        if (bridge) {
          prop.hung = true;
          prop.supports = feet.flatMap(([a, b]) => [[a, b - depth], [a, b + 1]]);
          prop.targets = cells.map(([a, b]) => [a, b, 0, 0.43]);
        }
        if (style === 'winterArch') prop.targets.push([x, y, 2.69, 3.85]);
      }
    } else if (style === 'snowOverpass') {
      prop.clearBelow = true;
      prop.hung = prop.overheadOnly = true;
      prop.supports = piece.supports;
      prop.targets = feet.filter(([, b]) => b === y).map(([a, b]) => [a, b, 0, 0.345]);
      for (const side of [-1, 1]) for (let i = -1; i <= 1; i++)
        prop.targets.push([x + i, y + side * 0.57, 0.34, 1.44, 0.41]);
    } else if (style === 'snowParapet') {
      prop.targets = [[x, y, 0, 1.08, 0.72]];
    } else if (style === 'coveredWalk') {
      prop.clearBelow = true;
      prop.hung = prop.overheadOnly = true;
      prop.supports = piece.supports;
      prop.targets = feet.map(([a, b]) => [a, b, Math.abs(a - x) === (w - 1) / 2 ? 0 : 0.88, 3.14]);
    } else if (style === 'townGallery') {
      prop.hung = prop.overheadOnly = true;
      prop.supports = piece.supports;
      prop.targets = feet.map(([a, b]) => [a, b, Math.abs(a - x) > 2 ? 0 : 0.83, 4.01]);
    } else if (style === 'castleGrate' || style === 'tiledAwning' || style === 'cityPorch') {
      prop.hung = prop.overheadOnly = prop.clearBelow = true;
      prop.supports = piece.supports;
      prop.depth = depth;
      prop.targets = feet.map(([a, b]) => style === 'cityPorch' ? [a, b, b < y ? 0 : 0.3, b < y ? 1.88 : 1.52, 0.55] :
        style === 'castleGrate' ? [a, b, 0, 1.98, 0.52] :
        [a, b, a < x ? 0 : 0.86, a < x ? 2.41 : 1.82, 0.55]);
    } else if (style === 'townArch') {
      prop.targets = [...feet, [x, y - 0.5, 2.65, 4.32], [x, y + 0.5, 2.65, 4.32]];
    } else if (style === 'gallows') {
      prop.targets = feet.map(([a, b]) => [a, b, 0, 0.97]);
      prop.targets.push([x - 0.58, y - 0.34, 0.93, 4.29, 0.29], [x + 0.36, y - 0.34, 2.05, 4.31, 0.43]);
    } else if (style === 'mistBank') {
      prop.disperses = true;
      prop.hung = prop.overheadOnly = prop.clearBelow = true;
      prop.targets = [[x, y, 0.06, 1.23, 1.38]];
      prop.depth = depth;
    } else if (piece.raisedPair) {
      prop.hung = prop.overheadOnly = prop.clearBelow = true;
      prop.supports = [piece.anchor];
      prop.targets = [[x, y]];
    } else if (piece.onLedge) {
      prop.hung = prop.overheadOnly = true;
      prop.supports = feet;
      prop.targets = feet.slice();
    } else if (style === 'deckEdge' || style === 'reefEdge') {
      prop.hung = prop.overheadOnly = true;
      prop.supports = [piece.anchor];
      prop.targets = [-0.32, 0, 0.32].map(u => [x + u, y, 0, 1.08, 0.25]);
    } else if (style === 'balconyRail') {
      // The original edge or drop owns passage. A thin rail must not
      // promote the terrace square to a fully blocked tile.
      prop.hung = prop.overheadOnly = true;
      prop.supports = cells;
      prop.targets = [];
      for (const u of [-0.32, 0, 0.32]) {
        if (piece.front) prop.targets.push([x + u, y + 0.46, 0, 1.08, 0.25]);
        if (piece.side) prop.targets.push([x + piece.side * 0.46, y + u, 0, 1.08, 0.25]);
      }
    } else if (style === 'frostRail') {
      prop.overheadOnly = !!piece.openEnd;
      if (!exposed(...piece.anchor)) {
        prop.hung = prop.overheadOnly = true;
        prop.supports = [piece.anchor];
      }
      prop.targets = [[x, y - 0.24, 0, 1.05, 0.39], [x, y + 0.24, 0, 1.05, 0.39]];
    } else if (style === 'fanPalm') {
      prop.targets = [[x, y, 0, 3.83, 0.42], [x, y, 2.45, 5.03, 1.91]];
    } else if (style === 'webArc' || style === 'vineArc') {
      prop.targets = [...feet, [x, y, 2.26, style === 'webArc' ? 4.32 : 3.89]];
    } else if (style === 'splitTrunk') {
      prop.depth = depth;
      prop.targets = [[x, y, 0, 3.74, 0.59], ...feet.map(([a, b]) => [a, b, 0, 0.7])];
    } else if (style === 'hayWain') {
      prop.depth = depth;
      prop.targets = feet.map(([a, b]) => [a, b, 0, 3.02]);
    } else if (style === 'tetherRail' || style === 'tetherPost') {
      prop.targets = [-0.32, 0, 0.32].map(u => [x + u, y, 0, 1.22, 0.27]);
      if (style === 'tetherPost') prop.targets.push([x, y, 1.22, 2.41, 0.26]);
      prop.supports = [piece.anchor];
    } else if (style === 'ropeSpan' || style === 'pondRail') {
      prop.targets = [[x, y - 0.23, 0, undefined, 0.42], [x, y + 0.23, 0, undefined, 0.42]];
    } else if (style === 'snowTrestle') {
      prop.targets = [];
      for (const side of [-1, 1]) prop.targets.push([x + side * 2.64, y, 0, 5.24, 0.38]);
      for (let i = -2; i <= 2; i++) prop.targets.push([x + i, y, 4.33, 4.93, 0.75]);
    } else if (style === 'foldedCot' || style === 'frostVine') {
      prop.hung = prop.overheadOnly = true;
      prop.supports = feet;
      prop.depth = 1;
      prop.targets = [[x, y + 0.12]];
    } else if (style === 'snowHoist') {
      prop.targets = [[x, y], [x + 1, y], [x - 1, y, 1.92, 4.14]];
    } else if (style === 'gateBell') {
      prop.hung = prop.overheadOnly = true;
      prop.supports = piece.supports;
      prop.depth = depth;
      prop.targets = feet.map(([a, b], i) => [a, b, i === 1 || i === 2 ? 4.42 : 6.18, 8.02]);
    } else if (style === 'winterArch') {
      prop.targets = [[x - 1, y, 0, 3.36], [x + 1, y, 0, 3.36], [x, y, 2.69, 3.85]];
    } else if (site) {
      prop.hung = prop.overheadOnly = true;
      prop.depth = depth;
      prop.targets = style === 'shadeFront' ? cols.map((_, i) => [x - (w - 1) / 2 + i, y, 2.4, 3.54]) :
        cells.map(([a, b]) => [a + x - piece.x, b, 2.4, 3.54]);
      // Only the slender outer supports take a low hit. They are not
      // collision cells and must never grant a route through the house.
      for (const end of [-1, 1]) {
        const dx = style === 'shadeFront' ? end * (w / 2 - 0.55 / T) :
          (style === 'shadeLeft' ? -1 : 1) * (w / 2 - 0.12 / T);
        const dz = style === 'shadeFront' ? 0.5 - 0.4 / T : end * (depth / 2 - 0.12 / T);
        prop.targets.push([x + dx, y + dz, 0, 2.45, 0.12]);
      }
    } else if (style === 'deckDrape') {
      prop.targets = cols.map((_, i) => [x - (w - 1) / 2 + i, y, 2.36, 3.2]);
    } else if (style.endsWith('Canopy')) {
      // The cloth takes hits above the passage, without making any
      // additional floor cells solid or eligible for a clearing.
      prop.targets = feet.slice();
      for (let i = 1; i < w - 1; i++) for (let j = 0; j < depth; j++) {
        const low = j ? 3.05 : 2.42;
        prop.targets.push([x - (w - 1) / 2 + i, y + (depth - 1) / 2 - j, low, j || depth === 1 ? 3.54 : 3.16]);
      }
    }
    props.push(prop);
  }
}

const colors = { linen: 0xe6dfc7, blue: 0x6796b2, white: 0xbdbccf, gold: 0xdba343, red: 0xb83932,
  smithStand: 0x284351, bakerStand: 0xc79155, fruitStand: 0x888525 };
const tilt = a => new THREE.Matrix4().makeRotationZ(a);

// Local profile around a vertical axis, with closed ends for cuts.
function vessel(s, x, z, rows, sides = 12) {
  const start = s.pos.length / 3;
  s.lathe(rows, { sides });
  for (let k = start * 3; k < s.pos.length; k += 3) { s.pos[k] += x; s.pos[k + 2] += z; }
  const end = start + (rows.length - 1) * (sides + 1);
  for (let i = 1; i < sides - 1; i++) s.idx.push(start, start + i, start + i + 1, end, end + i + 1, end + i);
}

// Shift each ring separately so sleeves can bend toward the clasped
// hands, and the feather tips can sweep back behind the shoulders.
function carving(s, rows) {
  const first = s.pos.length, sides = 8, stride = (sides + 1) * 3;
  vessel(s, 0, 0, rows, sides);
  for (const [i, [, , , x, z]] of rows.entries()) {
    const a = rows[Math.max(0, i - 1)], b = rows[Math.min(i + 1, rows.length - 1)];
    const dx = (b[3] - a[3]) / (b[1] - a[1]), dz = (b[4] - a[4]) / (b[1] - a[1]);
    for (let k = first + i * stride; k < first + (i + 1) * stride; k += 3) {
      s.pos[k] += x;
      s.pos[k + 2] += z;
      s.nor[k + 1] -= dx * s.nor[k] + dz * s.nor[k + 2];
      const length = Math.hypot(s.nor[k], s.nor[k + 1], s.nor[k + 2]) || 1;
      for (let c = k; c < k + 3; c++) s.nor[c] /= length;
    }
  }
}

const mastHeight = rows => Math.min(9.5, 0.42 + rows * 1.04);

export function buildCargo(s, { style, wide, deep, pose }, [dark, wood, trim]) {
  const X = wide - 0.12, Z = deep - 0.12, iron = new THREE.Color(0x484144);
  if (style === 'crateStack') {
    buildCargo(s, { style: 'crate', wide, deep }, [dark, wood, trim]);
    const start = s.pos.length;
    buildCargo(s, { style: 'crate', wide: wide - 0.131, deep: deep - 0.091 }, [dark, wood, trim]);
    for (let j = start + 1; j < s.pos.length; j += 3) s.pos[j] += 1.72;
  } else if (style === 'crate') {
    const H = Math.min(0.86, X), grain = wood.clone().lerp(dark, 0.29);
    for (let i = 0; i < 6; i++) s.beam([0, H * (2 * i + 1) / 6, 0], [X, H / 6 - 0.006, Z], i % 2 ? wood : grain);
    for (const side of [-1, 1]) {
      for (const h of [0.085, H * 2 - 0.085]) {
        s.beam([0, h, side * Z], [X + 0.04, 0.08, 0.045], trim);
        s.beam([side * X, h, 0], [0.045, 0.08, Z + 0.04], trim);
      }
      for (const d of [-1, 1]) {
        s.beam([d * X, H, side * Z], [0.06, H, 0.06], trim);
        s.beam([0, H, side * (Z + 0.03)], [Math.hypot(X, H) - 0.12, 0.066, 0.024], trim, tilt(d * Math.atan2(H, X)));
      }
    }
  } else if (hulls.has(style)) {
    return buildBoat(s, { style, wide, deep }, [dark, wood, trim]);
  } else if (style === 'deckEdge') {
    for (const h of [0.12, 0.48, 0.94]) s.beam([0, h, 0], [wide, 0.081, 0.067], h > 0.9 ? trim : wood);
    for (const x of [-wide + 0.125, wide - 0.125]) {
      s.beam([x, 0.54, 0], [0.071, 0.54, 0.083], dark);
      s.beam([x, 0.88, 0], [0.079, 0.046, 0.092], iron);
    }
  } else if (style === 'deckWall' || style === 'deckLadder' || style === 'portRail' || style === 'sternRail') {
    const slant = style === 'portRail', stern = style === 'sternRail';
    const turn = slant ? new THREE.Matrix4().makeRotationY(Math.PI / 4) : undefined;
    const edge = slant ? Math.SQRT2 * wide : wide;
    const h = style === 'deckLadder' || deep > 1 && !slant ? 1.79 : 1.07;
    const d = slant ? 0.229 : Z - 0.053;
    function spar(x, y, z, u, v, w, tint) {
      const point = slant ? [(x + z) * Math.SQRT1_2, y, (z - x) * Math.SQRT1_2] : [x, y, z];
      s.beam(point, [u, v, w], tint, turn);
    }
    for (let i = 0; i < 6; i++) {
      const tint = wood.clone().multiplyScalar((stern ? 0.54 : 0.84) + (i % 3) * 0.084);
      spar(0, (i + 0.5) * h / 6, 0, edge, h / 12 - 0.004, d, tint);
    }
    for (const side of [-1, 1]) {
      const x = side * (edge - 0.085);
      spar(x, h / 2, 0, 0.076, h / 2, d + 0.032, dark);
      for (const y of [0.15, h - 0.13]) spar(x, y, 0, 0.082, 0.054, d + 0.046, iron);
    }
    spar(0, h, 0, edge, 0.062, d + 0.065, trim);
    if (stern) {
      for (const side of [-1, 1]) {
        const x = side * 0.48;
        spar(x, h + 0.244, 0, 0.085, 0.237, 0.085, dark);
        spar(x, h + 0.38, 0, 0.09, 0.04, 0.09, iron);
      }
      spar(0, h + 0.49, 0, edge, 0.067, 0.11, trim);
    }
    if (style === 'deckLadder') {
      for (const side of [-1, 1]) spar(side * 0.435, 0.98, d + 0.098, 0.053, 0.98, 0.072, wood);
      for (let i = 0; i < 6; i++) spar(0, 0.182 + i * 0.317, d + 0.119, 0.432, 0.044, 0.058, trim);
    }
  } else if (style === 'gunwale' && pose) {
    s.beam([0, 0.54, 0], [0.13, 0.54, 0.13], dark);
    for (const y of [0.18, 0.88]) s.beam([0, y, 0], [0.142, 0.052, 0.142], iron);
    for (const [bit, u, v] of [[1, -1, 0], [2, 1, 0], [4, 0, -1], [8, 0, 1]]) {
      if (!(pose & bit)) continue;
      for (const y of [0.12, 0.38, 0.64, 0.96]) {
        s.beam([u * wide / 2, y, v * deep / 2], [u ? wide / 2 : 0.1, 0.105, v ? deep / 2 : 0.1], y > 0.9 ? trim : wood);
      }
    }
  } else if (style === 'gunwale') {
    for (const side of [-1, 1]) {
      s.beam([side * (X - 0.08), 0.48, 0], [0.09, 0.48, 0.155], dark);
      s.beam([side * (X - 0.08), 0.87, 0], [0.1, 0.057, 0.166], iron);
    }
    for (const h of [0.12, 0.38, 0.64, 0.96]) s.beam([0, h, 0], [wide - 0.004, 0.105, 0.1], h > 0.9 ? trim : wood);
  } else if (style === 'gangway') {
    for (let i = -2; i <= 2; i++) s.beam([i * X * 0.4, 0.084, 0], [0.19 * X, 0.083, Z], trim);
    for (const end of [-1, 1]) s.beam([0, 0.17, end * (Z - 0.25)], [X, 0.05, 0.1], iron);
  } else if (style === 'lookout' || style === 'deckLookout' || style === 'rigging') {
    const high = style === 'rigging' ? 4.5 : 3.45;
    if (style === 'deckLookout') {
      for (let i = 0; i < 6; i++)
        s.beam([0, i * 0.178 + 0.089, 0], [wide, 0.087, 0.58], i % 2 ? wood : dark);
      for (const x of [-2.88, -1.53, 1.53, 2.88])
        s.beam([x, 0.535, 0], [0.081, 0.535, 0.619], dark);
      s.beam([0, 1.07, 0], [wide, 0.062, 0.642], trim);
    }
    vessel(s, 0, 0, [[0.48, 0, dark], [0.43, 0.42, iron], [0.34, 0.43, wood],
      [0.215, high, trim], [0.212, high + 0.35, wood]]);
    if (style !== 'rigging') {
      vessel(s, 0, 0, [[0.38, high - 1, dark], [1.22, high - 0.63, wood], [1.24, high - 0.52, trim]]);
      for (let i = 0; i < 14; i++) {
        const a = Math.PI * i / 7, r = new THREE.Matrix4().makeRotationY(a);
        const at = (radius, h) => [radius * Math.sin(a), high + h, radius * Math.cos(a)];
        s.beam(at(1.12, -0.27), [0.043, 0.34, 0.044], dark, r);
        s.beam(at(1.12, 0.05), [0.266, 0.055, 0.064], trim, r);
      }
    } else {
      s.beam([0, high - 0.24, 0], [X, 0.11, 0.113], dark);
      for (const side of [-1, 1]) {
        const span = X - 0.14;
        s.beam([side * span / 2, high / 2, 0], [0.041, Math.hypot(span, high) / 2, 0.043], trim, tilt(side * Math.atan2(span, high)));
        s.beam([side * 0.84, high - 0.8, 0.08], [0.76, 0.53, 0.092], new THREE.Color(0xc5c2af), tilt(side * 0.11));
      }
    }
  } else if (style === 'deckMast') {
    const high = mastHeight(pose || 3);
    vessel(s, 0, 0, [[0, 0, iron], [0.442, 0, iron], [0.442, 0.475, iron], [0.342, 0.52, wood],
      [0.283, high - 0.18, wood], [0.29, high, trim], [0, high, trim]]);
    for (let j = 0; j < high - 1.07; j += 2.37) for (let k = 0; k < 5; k++) {
      const y = 0.58 + j + k * 0.096, r = 0.379 - 0.055 * y / high;
      vessel(s, 0, 0, [[r - 0.046, y, dark], [r, y + 0.038, trim], [r - 0.046, y + 0.096, wood]]);
    }
  } else if (style === 'mast' || style === 'boundMast') {
    const high = style === 'mast' ? 3.4 : 2.1;
    vessel(s, 0, 0, [[0.45, 0, iron], [0.45, 0.29, iron], [0.33, 0.3, wood], [0.26, high, wood]]);
    for (let i = 0; i < 5; i++) {
      const h = 0.43 + i * 0.095;
      vessel(s, 0, 0, [[0.36, h, trim], [0.38, h + 0.038, trim], [0.36, h + 0.089, wood]]);
    }
    if (style === 'mast') s.beam([0, high - 0.32, 0], [X, 0.1, 0.11], dark);
  } else if (style.endsWith('Sentinel') || style.endsWith('Angel')) {
    const marble = style !== 'cloakedSentinel', snowy = style.startsWith('winter');
    const slate = new THREE.Color(marble ? 0xa8a5a3 : 0x636374), edge = new THREE.Color(marble ? 0xd3d3ce : 0x9293a3);
    const cloak = new THREE.Color(marble ? 0x787481 : 0x43434d), hollow = new THREE.Color(0x0c0b14);
    for (const [h, r, tint] of [[0.09, 0.66, slate], [0.23, 0.59, cloak], [0.36, 0.64, edge]])
      s.beam([0, h, 0], [r, 0.08, r], tint);
    vessel(s, 0, 0, [[0.53, 0.44, slate], [0.48, 0.56, cloak], [0.3, 1.35, slate],
      [0.47, 1.87, slate], [0.39, 1.98, edge], [0.3, 2.05, cloak]], 10);
    vessel(s, 0, 0.04, [[0.32, 1.94, slate], [0.315, 2.3, cloak], [0.24, 2.5, slate], [0.04, 2.73, edge]], 10);
    if (style.endsWith('Angel')) {
      const sign = style === 'leftAngel' ? -1 : 1;
      vessel(s, -sign * 0.075, 0.25, [[0.052, 2.02, slate], [0.17, 2.21, edge], [0.115, 2.39, slate]], 8);
      for (let i = 0; i < 7; i++) {
        const x = sign * (0.26 + 0.055 * i), y = 1.56 + 0.11 * i;
        carving(s, [[0.025, y - 0.48, cloak, x, -0.43], [0.099, y, slate, x, -0.37],
          [0.103, y + 0.35, edge, x - sign * 0.1, -0.26],
          [0.021, y + 0.7, edge, x + sign * 0.063, -0.41]]);
      }
    } else {
      vessel(s, 0, 0.308, [[0.08, 2.015, cloak], [0.174, 2.13, hollow],
        [0.173, 2.26, hollow], [0.09, 2.372, cloak], [0.02, 2.416, slate]], 10);
      for (const side of [-1, 1]) carving(s, [
        [0.044, 1.88, slate, side * 0.31, 0.32], [0.082, 2.15, edge, side * 0.207, 0.344],
        [0.067, 2.32, slate, side * 0.156, 0.336], [0.025, 2.46, edge, 0, 0.3],
      ]);
    }
    if (snowy) {
      const snow = new THREE.Color(0xdfecfa);
      vessel(s, 0, 0.04, [[0.34, 2.41, edge], [0.27, 2.56, snow], [0.06, 2.76, snow]]);
      s.beam([0, 0.453, 0], [0.63, 0.034, 0.63], snow);
    }
    for (const sign of [-1, 1]) {
      carving(s, [[0.1, 1.26, cloak, 0.23 * sign, 0.31], [0.179, 1.48, slate, 0.29 * sign, 0.352],
        [0.149, 1.68, cloak, 0.37 * sign, 0.225], [0.164, 1.86, slate, 0.34 * sign, 0.14],
        [0.078, 1.984, edge, 0.265 * sign, 0.08]]);
      carving(s, [[0.07, 1.46, slate, 0.18 * sign, 0.42], [0.101, 1.582, edge, 0.081 * sign, 0.509],
        [0.045, 1.766, edge, 0.037 * sign, 0.474]]);
      for (const k of [1, 2]) carving(s, [[0.051, 0.468, cloak, 0.145 * k * sign, 0.46 - k * 0.05],
        [0.074, 0.78, slate, 0.12 * k * sign, 0.423 - k * 0.04], [0.04, 1.38, slate, 0.093 * k * sign, 0.29 - k * 0.037]]);
    }
    return 'stone';
  } else if (style === 'statue') {
    const stone = new THREE.Color(0x777d78), pale = new THREE.Color(0xb3bab6);
    vessel(s, 0, 0, [[0.57, 0, iron], [0.57, 0.2, stone], [0.42, 0.27, pale],
      [0.38, 0.41, stone], [0.49, 0.59, stone], [0.26, 1.23, pale], [0.37, 1.57, stone],
      [0.16, 1.73, pale], [0.24, 1.92, pale], [0.04, 2.23, stone]]);
    for (const side of [-1, 1]) s.beam([0.38 * side, 1.59, 0], [0.115, 0.585, 0.14], pale, tilt(-0.32 * side));
    return 'stone';
  } else if (style === 'deckDrape' || style === 'sailScreen') {
    if (style === 'sailScreen') {
      for (let i = 0; i < 5; i++)
        s.beam([0, 0.11 + i * 0.22, deep - 0.69], [wide, 0.105, 0.26], i % 2 ? wood : dark);
      s.beam([0, 1.12, deep - 0.69], [wide, 0.063, 0.29], trim);
      s.beam([-0.75, 1.52, -deep + 0.75], [0.15, 1.52, 0.15], dark);
      s.beam([-0.75, 3.01, -0.37], [0.11, 0.08, 0.48], wood);
    }
    for (const side of [-1, 1]) {
      const x = side * (wide - 0.09);
      s.beam([x, 1.55, 0], [0.075, 1.55, 0.085], wood);
      for (const y of [0.2, 2.85]) s.beam([x, y, 0], [0.09, 0.06, 0.1], iron);
    }
    s.beam([0, 3.08, 0], [wide, 0.1, 0.1], trim);
    const count = Math.round(wide / 0.75), half = wide / count;
    for (let i = 0; i < count; i++) for (let j = -3; j <= 3; j++) {
      const sag = style === 'sailScreen' ? 0.12 + 0.46 * Math.sin(Math.PI * (i + 0.5) / count) : 0;
      const drop = (0.3 + sag) * (1 - 0.047 * j * j), x = (2 * i + 1 - count + j / 3.5) * half;
      s.beam([x, 3 - drop, 0], [half / 7, drop, 0.1 + 0.025 * (j & 1)], new THREE.Color(j & 1 ? 0xd0ccc1 : 0xe3dfd3));
    }
  } else if (style === 'shadeLeft' || style === 'shadeRight') {
    const side = style === 'shadeLeft' ? 1 : -1;
    const angle = tilt(-side * Math.atan2(0.36, wide));
    const count = Math.round(deep * 4), dz = deep / count;
    const blue = new THREE.Color(0x55759c), ivory = new THREE.Color(0xe6e3d8);
    for (const end of [-Z, Z]) {
      s.beam([-side * X, 1.68, end], [0.065, 1.68, 0.065], wood);
      s.beam([0, 3, end], [Math.hypot(wide, 0.36), 0.06, 0.055], trim, angle);
      s.beam([-side * X * 0.56, 2.83, end], [Math.hypot(X * 0.45, 0.2), 0.045, 0.05], wood, tilt(side * Math.atan2(0.2, X * 0.45)));
    }
    const uv = s.uv.length;
    for (let i = 0; i < count; i++) {
      const z = (2 * i + 1 - count) * dz, color = i % 2 ? blue : ivory;
      s.beam([0, 3.11, z], [Math.hypot(wide, 0.36), 0.045, dz], color, angle);
      s.beam([wide * side, 2.62, z], [0.03, 0.16, dz], color);
    }
    for (let i = uv; i < s.uv.length; i++) s.uv[i] *= 0.08;
  } else if (style === 'stripedCanopy' || style === 'linenCanopy' || style === 'shadeFront') {
    const canvas = new THREE.Color(0xe7dac1), stripe = new THREE.Color(style === 'stripedCanopy' ? 0x9f3331 :
      style === 'shadeFront' ? 0x55759c : 0xc09a67);
    const height = 2.75, rise = 0.73, count = Math.round(wide * 4), dx = wide / count;
    for (const side of [-1, 1]) {
      const x = side * (wide - 0.55);
      s.beam([x, height / 2, Z - 0.28], [0.11, height / 2, 0.11], wood);
      s.beam([x, 0.16, Z - 0.28], [0.18, 0.16, 0.18], iron);
      s.beam([x - side * 0.35, height - 0.42, Z - 0.28], [0.55, 0.066, 0.063], trim, tilt(side * Math.PI / 4));
      s.beam([0, height + (side < 0 ? rise : 0) - 0.09, side * (Z - 0.18)], [X, 0.082, 0.08], dark);
    }
    const angle = new THREE.Matrix4().makeRotationX(Math.atan2(rise, deep * 2));
    const uv = s.uv.length;
    for (let j = 0; j < count; j++) {
      const x = (2 * j + 1 - count) * dx, fabric = j % 2 ? canvas : stripe;
      s.beam([x, height + rise / 2, 0], [dx, 0.045, Math.hypot(deep, rise / 2)], fabric, angle);
      s.beam([x, height - 0.11, deep], [dx, 0.14, 0.032], fabric);
      s.beam([x, height - 0.28, deep], [dx * 0.76, 0.034, 0.031], fabric);
    }
    for (let i = uv; i < s.uv.length; i++) s.uv[i] *= 0.08;
  } else if (style === 'coil' || style === 'buoy') {
    const rope = style === 'coil', radius = 0.46;
    for (let j = 0; j < (rope ? 4 : 1); j++) for (let i = 0; i < 16; i++) {
      const a = (i + j * 0.2) * Math.PI / 8;
      const color = rope ? trim : i % 4 < 2 ? new THREE.Color(0xd9d1b9) : new THREE.Color(0x8e342b);
      s.beam([radius * Math.cos(a), rope ? 0.06 + j * 0.109 : 0.13, radius * Math.sin(a)],
        [rope ? 0.065 : 0.14, rope ? 0.058 : 0.128, 0.105], color, new THREE.Matrix4().makeRotationY(-a));
    }
  } else if (style === 'anchor') {
    s.beam([0, 0.88, 0], [0.064, 0.86, 0.071], iron);
    s.beam([0, 1.42, 0], [0.42, 0.05, 0.063], trim);
    for (const side of [-1, 1]) {
      s.beam([0.27 * side, 0.21, 0], [0.36, 0.068, 0.071], iron, tilt(side * 0.49));
      s.beam([0.54 * side, 0.42, 0], [0.08, 0.16, 0.074], iron, tilt(-side * 0.32));
    }
  } else if (style === 'trap') {
    for (const side of [-1, 1]) {
      for (const h of [0.08, 0.82]) {
        s.beam([0, h, side * Z], [X, 0.06, 0.05], wood);
        s.beam([side * X, h, 0], [0.05, 0.06, Z], trim);
      }
      for (let i = -4; i <= 4; i++) {
        s.beam([i * X / 4, 0.45, side * Z], [0.022, 0.35, 0.032], iron);
        s.beam([side * X, 0.45, i * Z / 4], [0.032, 0.35, 0.022], iron);
      }
    }
  } else if (style === 'fishBasket' || style === 'waterBarrel' || style === 'bucket') {
    const basket = style === 'fishBasket', bucket = style === 'bucket';
    const h = basket ? 0.59 : bucket ? 0.74 : 1.14, r = bucket ? 0.4 : 0.58;
    const band = basket ? trim : iron;
    vessel(s, 0, 0, [[r * 0.77, 0, dark], [r * 0.87, h * 0.14, wood], [r, h * 0.55, trim],
      [r * 0.94, h, wood], [r * 0.82, h, trim], [r * 0.8, h - 0.1, dark],
      [r * 0.78, h - 0.1, bucket || basket ? dark : new THREE.Color(0x648594)]]);
    for (const y of [0.19, 0.8]) vessel(s, 0, 0, [[r * 0.99, y * h, band], [r, y * h + 0.045, band]]);
    if (basket) for (let i = -1; i <= 1; i++) {
      const x = 0.21 * i, colour = new THREE.Color(i ? 0x59718a : 0xafc3cd);
      s.beam([x, h, 0], [0.083, 0.092, 0.26], colour);
      s.beam([x, h, -0.31], [0.051, 0.112, 0.072], colour);
      s.beam([x, h + 0.096, 0.17], [0.022, 0.012, 0.022], iron);
    }
  } else if (style === 'oarChest') {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        s.beam([0, 0.11 + i * 0.225, side * 0.43], [0.62, 0.105, 0.065], i % 2 ? dark : wood);
        s.beam([side * 0.56, 0.11 + i * 0.225, 0], [0.055, 0.105, 0.39], wood);
      }
    }
    for (let i = -2; i <= 2; i++) {
      const z = i % 2 * 0.22, a = -i * 0.09;
      s.beam([i * 0.18, 1.17, z], [0.04, 1.1, 0.038], trim, tilt(a));
      s.beam([i * 0.27, 2.29, z], [0.101, 0.31, 0.044], i % 2 ? wood : iron, tilt(a));
    }
  } else if (style === 'oars') {
    for (const side of [-1, 1]) {
      s.beam([0, 0.046, side * 0.14], [0.61, 0.044, 0.038], wood);
      s.beam([0.43 * side, 0.052, side * 0.14], [0.195, 0.045, 0.09], trim);
    }
  } else if (style === 'propeller') {
    for (let i = 0; i < 3; i++) {
      const a = Math.PI * i * 2 / 3;
      s.beam([0.32 * Math.cos(a), 0.1, -0.32 * Math.sin(a)], [0.28, 0.075, 0.115], iron,
        new THREE.Matrix4().makeRotationY(a + 0.16));
    }
    vessel(s, 0, 0, [[0.18, 0, iron], [0.18, 0.2, iron], [0.12, 0.3, trim]]);
    return 'metal';
  } else if (style === 'laundryPost') {
    for (const d of [-1, 1]) s.beam([d * 0.642, 1.22, 0], [0.065, 1.22, 0.068], wood);
    s.beam([0, 2.197, 0], [0.694, 0.028, 0.04], trim);
    for (const d of [-1, 1]) {
      const dye = new THREE.Color(d < 0 ? 0xbad9d7 : 0x506b32);
      s.beam([d * 0.303, 1.81, 0], [0.179, 0.405, 0.054], dye);
      for (const a of [-1, 1]) s.beam([d * 0.303 + a * 0.196, 2.072, 0], [0.088, 0.128, 0.064], dye, tilt(0.23 * a));
    }
  } else if (style === 'hookPost') {
    s.beam([-0.4, 1.29, 0], [0.104, 1.29, 0.107], wood);
    s.beam([0, 2.49, 0], [0.62, 0.09, 0.11], trim);
    s.beam([-0.16, 2.18, 0], [0.065, 0.36, 0.067], wood, tilt(-0.73));
    s.beam([0.42, 2.26, 0], [0.033, 0.21, 0.033], iron);
    for (let i = 0; i <= 7; i++) {
      const a = i * Math.PI / 7;
      s.beam([0.303 + 0.117 * Math.cos(a), 2.05 - 0.117 * Math.sin(a), 0],
        [0.031, 0.04, 0.031], iron, tilt(-a));
    }
  } else if (style === 'lantern') {
    s.beam([-0.34, 1.25, 0], [0.08, 1.25, 0.08], wood);
    s.beam([0, 2.39, 0], [0.58, 0.071, 0.08], trim);
    s.beam([0.23, 2.18, 0], [0.025, 0.18, 0.025], iron);
    s.beam([0.23, 1.83, 0], [0.16, 0.21, 0.16], new THREE.Color(0xe0ae6c));
    for (const h of [1.6, 2.06]) s.beam([0.23, h, 0], [0.2, 0.03, 0.2], iron);
  } else if (['timber', 'hull', 'bulwark', 'wreckRail'].includes(style)) {
    const bay = style === 'wreckRail';
    const length = wide - 0.004, height = bay || style === 'hull' ? 1.76 : style === 'bulwark' ? 1.08 : 2.65;
    // Individually capped planks and through-posts stay solid from above
    // and at the newly exposed ends when a neighbouring bay is removed.
    for (let i = 0; i < 9; i++) {
      const tint = wood.clone().multiplyScalar((bay || style === 'hull' ? 0.48 : 0.81) + i % 4 * 0.075);
      s.beam([0, (i + 0.5) * height / 9, 0], [length, height / 18 - 0.004, Z - 0.054], tint);
    }
    for (const side of [-1, 1]) {
      const x = side * (length - 0.087);
      s.beam([x, height / 2, 0], [0.086, height / 2 + 0.02, Z + 0.025], dark);
      for (const y of [0.27, height - 0.27]) {
        s.beam([x, y, 0], [0.09, 0.066, Z + 0.036], iron);
        s.beam([x, y, 0], [0.026, 0.025, Z + 0.049], trim);
      }
    }
    s.beam([0, height, 0], [length, 0.062, Z + 0.045], trim);
    if (bay) {
      for (const x of [-0.46, 0.46]) s.beam([x, height + 0.258, -Z], [0.061, 0.26, 0.068], wood);
      s.beam([0, height + 0.516, -Z], [length, 0.062, 0.082], trim);
    }
    if (style === 'bulwark') for (const a of [s.pos, s.nor]) {
      for (let i = 0; i < a.length; i += 3) [a[i], a[i + 2]] = [a[i + 2], -a[i]];
    }
  } else if (style === 'stakes' || style === 'logs' || style === 'rail') {
    const posts = style === 'stakes', count = Math.round(X * 6);
    if (posts) for (let i = 0; i < count; i++) {
      const x = X * ((2 * i + 1) / count - 1), h = 0.97 + i % 3 * 0.11;
      vessel(s, x, 0, [[0.127, 0, dark], [0.124, h, wood], [0.009, h + 0.24, trim]], 7);
    }
    for (const side of [-1, 1]) {
      if (!posts) s.beam([side * (X - 0.088), 0.53, 0], [0.092, 0.53, 0.103], dark);
      if (style === 'logs') {
        for (let i = 0; i < 3; i++) s.beam([0, 0.14 + i * 0.273, side * 0.24], [X, 0.13, 0.18], i % 2 ? wood : dark);
      } else s.beam([0, 0.58 + side * 0.27, -0.136], [wide, 0.081, 0.053], wood);
    }
  } else if (['net', 'catch', 'rope'].includes(style)) {
    for (const x of [-X, X]) {
      s.beam([x, 0.98, 0], [0.083, 0.98, 0.083], wood);
      for (const y of [0.58, 1.69]) s.beam([x, y, 0], [0.096, 0.061, 0.096], trim);
    }
    const line = u => 1.48 + 0.21 * u * u;
    const count = Math.round(wide * 6);
    for (let i = 0; i < count; i++) {
      const u = (2 * i + 1) / count - 1, x = X * u, y = line(u);
      for (let j = 0; j < (style === 'net' ? 8 : 2); j++) {
        const dy = style === 'net' ? 0.139 : 1.11;
        s.beam([x, y - j * dy, 0], [X / count + 0.029, 0.022, 0.022], trim, tilt(Math.atan(0.42 * u / X)));
      }
      if (style === 'net') s.beam([x, y - 0.49, 0], [0.018, 0.5, 0.018], wood);
      if (style === 'catch' && i % 2) {
        const scales = new THREE.Color(i % 3 ? 0x858694 : 0xb28268);
        vessel(s, x, 0, [[0.047, y - 0.83, iron], [0.143, y - 0.6, scales], [0.032, y - 0.22, scales],
          [0.129, y - 0.12, iron], [0.016, y, trim]], 7);
      }
    }
  } else if (style === 'jars') {
    const glaze = new THREE.Color(0x485286);
    for (const x of [-0.3, 0.3]) vessel(s, x, x, [[0.19, 0, dark], [0.34, 0.45, glaze],
      [0.17, 0.72, glaze], [0.19, 0.79, iron]]);
    return 'clay';
  } else if (style === 'cart') {
    s.beam([0, 0.69, 0], [X, 0.1, Z - 0.21], dark);
    for (const side of [-1, 1]) {
      s.beam([0, 0.95, side * (Z - 0.21)], [X, 0.23, 0.05], wood);
      s.beam([side * (X - 0.05), 0.95, 0], [0.05, 0.23, Z - 0.2], trim);
      for (const x of [-X * 0.7, X * 0.7]) for (let i = 0; i < 12; i++) {
        const a = i * Math.PI / 6;
        s.beam([x + 0.5 * Math.cos(a), 0.55 + 0.5 * Math.sin(a), side * Z], [0.053, 0.14, 0.066], iron, tilt(a));
        if (i < 6) s.beam([x, 0.55, side * Z], [0.47, 0.034, 0.045], trim, tilt(a));
      }
    }
    for (let i = -2; i <= 2; i++) vessel(s, i, 0, [[0.39, 0.79, wood], [0.43, 1.15, trim], [0.38, 1.54, wood], [0.38, 1.61, iron]]);
  } else {
    const count = wide > 1 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const x = (2 * i + 1 - count) * wide / count;
      if (style === 'barrels') vessel(s, x, 0, [[0.51, 0, dark], [0.56, 0.14, wood], [0.59, 0.16, iron],
        [0.6, 0.24, iron], [0.59, 0.26, wood], [0.64, 0.67, trim], [0.59, 1.02, wood], [0.6, 1.04, iron],
        [0.59, 1.12, iron], [0.55, 1.14, wood], [0.52, 1.28, dark], [0.47, 1.3, trim]]);
      else vessel(s, x, 0, [[0.45, 0, wood], [0.61, 0.32, trim], [0.53, 0.86, trim], [0.2, 1.06, wood],
        [0.15, 1.11, dark], [0.23, 1.18, trim]]);
    }
  }
  return 'wood';
}

// The same indexed geometry supplies the intact mesh, slice faces and debris.
export function buildStall(s, look, [dark, wood, trim]) {
  const rural = look.style.endsWith('Stand');
  const { style, wide, deep } = look, narrow = wide < 2, peaked = style === 'white' || style === 'red';
  const X = wide - 0.32, Z = deep - 0.31, eave = 2.58, rise = peaked ? 1.42 : 0.83;
  const canvas = new THREE.Color(colors[style]), ivory = new THREE.Color(0xf4e8ca), iron = new THREE.Color(0x43474c);
  const beam = (x, y, z, a, b, c, color = wood, turn) => s.beam([x, y, z], [a, b, c], color, turn);
  const boards = Math.round(wide * 5), pitch = (wide - 0.05) / boards;
  for (let i = 0; i < boards; i++) beam((2 * i + 1 - boards) * pitch, 0, 0, pitch - 0.006, 0.091, deep - 0.045,
    wood.clone().multiplyScalar(0.76 + i % 3 * 0.12));
  for (const side of [-1, 1]) {
    const x = X * side, z = Z * side;
    for (const end of [-Z, Z]) {
      beam(x, eave / 2, end, 0.105, eave / 2, 0.105);
      for (const h of [0.23, 2.38]) beam(x, h, end, 0.128, 0.085, 0.128, iron);
      beam(x - side * 0.37, 2.16, end, 0.46, 0.063, 0.07, trim, tilt(-side * Math.PI / 4));
    }
    beam(x, eave, 0, 0.12, 0.105, deep - 0.09);
    beam(0, eave, z, X + 0.15, 0.1, 0.11, dark);
    const angle = Math.atan2(rise, wide), length = Math.hypot(wide, rise) / 2;
    const slope = tilt(-side * angle);
    for (const end of [-Z, Z]) beam(side * X / 2, eave + rise / 2, end, length - 0.09, 0.08, 0.078, trim, slope);
    const strips = Math.max(3, Math.round(deep * 3)), span = (deep - 0.02) / strips;
    const clothStart = s.uv.length;
    for (let i = 0; i < strips; i++) {
      const fabric = style !== 'white' && style !== 'linen' && i % 2 ? ivory : canvas;
      const center = (2 * i + 1 - strips) * span;
      beam(side * wide / 2, eave + rise / 2 + 0.14, center, length + 0.012, 0.046, span, fabric, slope);
      beam(side * (wide - 0.04), eave + 0.02, center, 0.035, 0.14, span, fabric);
      s.tri([side * wide, eave - 0.12, center - span], [side * wide, eave - 0.12, center + span],
        [side * wide, eave - 0.27, center], fabric);
    }
    // Soften the grain on the canvas while sharing the timber material.
    for (let i = clothStart; i < s.uv.length; i++) s.uv[i] *= 0.12;
    if (style === 'gold') {
      const front = z + side * 0.09;
      s.tri([-X, eave, front], [X, eave, front], [0, eave + rise, front], canvas);
      beam(0, eave + 0.33, front + side * 0.01, 0.029, 0.29, 0.027, iron);
      beam(0, eave + 0.47, front + side * 0.01, 0.15, 0.026, 0.028, iron);
      for (const d of [-1, 1]) beam(d * 0.12, eave + 0.14, front + side * 0.01, 0.16, 0.034, 0.027, iron, tilt(d * 0.54));
    }
    // Fish strung by their tails beneath the eaves. Leave the sightline
    // through the middle clear for merchants and action prompts.
    if (!rural && !narrow) for (let i = 0; i < 3; i++) {
      const u = side * (X - 0.88 - i * 0.32), v = 1.69 + (i === 1 ? 0 : 0.15);
      const scales = new THREE.Color([0x829aad, 0xba7561, 0x738798][i]);
      beam(u, (eave + v + 0.38) / 2, z, 0.012, (eave - v - 0.38) / 2, 0.012, trim);
      vessel(s, u, z, [[0.035, v, iron], [0.1, v + 0.09, ivory], [0.113, v + 0.21, scales],
        [0.026, v + 0.45, scales], [0.094, v + 0.56, iron]], 6);
      beam(u, v + 0.085, z, 0.022, 0.022, 0.096, iron);
    }
  }
  beam(0, eave + rise, 0, 0.09, 0.1, deep, dark);
  // Keep the aisle open between counters, and the load on the deck.
  const counter = Z - 0.29;
  const counters = deep < 1 ? [0] : style === 'gold' && deep <= 1.5 ? [counter] : [-counter, counter];
  for (const z of counters) {
    const length = X - 0.14;
    for (let i = 0; i < 4; i++) beam(0, 0.2 + i * 0.207, z, length, 0.1, 0.316, i % 2 ? wood : dark);
    beam(0, 0.96, z, length + 0.04, 0.062, 0.37, trim);
    for (const x of [-length + 0.06, 0, length - 0.06]) beam(x, 0.51, z, 0.055, 0.41, 0.33, trim);
    for (const d of [-1, 1]) {
      const x = d * length * 0.5;
      for (const edge of [-1, 1]) beam(x, 1.079, z + edge * 0.28, length * 0.45, 0.06, 0.022, wood);
      if (rural) {
        if (style === 'smithStand') {
          beam(x, 1.115, z, 0.512, 0.041, 0.051, iron);
          beam(x - 0.214, 1.15, z, 0.034, 0.05, 0.19, trim);
          beam(x + 0.144, 1.13, z, 0.338, 0.032, 0.074, new THREE.Color(0xb3c5cd));
        } else for (let i = -1; i <= 1; i++) {
          const u = x + i * length * 0.271, bread = style === 'bakerStand';
          const fruit = new THREE.Color(bread ? 0xcf8333 : d > 0 ? 0xaf2820 : 0x779136);
          for (const v of [-0.113, 0.113]) vessel(s, u, z + v,
            [[0.084, 1.02, fruit], [0.124, 1.13, fruit], [0.081, 1.211, bread ? ivory : fruit]], 7);
        }
        continue;
      }
      for (let i = 0; i < (narrow ? 4 : 9); i++) {
        const fish = new THREE.Color([0x7e9bb4, 0xb7b7ad, 0x964b3b][(i + (d > 0 ? 1 : 0)) % 3]);
        const u = x + ((i + 0.5) / (narrow ? 4 : 9) - 0.5) * length * 0.82;
        beam(u, 1.09, z, 0.074, 0.067, 0.164, fish);
        beam(u, 1.09, z + 0.182, 0.043, 0.037, 0.047, fish);
        beam(u, 1.09, z - 0.19, 0.057, 0.041, 0.045, fish);
      }
    }
  }
  if (!narrow && Z > 0.8) {
    for (const sign of style === 'gold' ? [-1] : [-1, 1]) {
      const x = sign * (X - 0.33);
      const count = sign < 0 || style === 'gold' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const y = 0.515 + i * 0.85;
        beam(x, y, 0, 0.41, 0.425, 0.41, wood);
        for (const side of [-1, 1]) {
          for (const h of [-0.37, 0.37]) beam(x, y + h, side * 0.42, 0.41, 0.055, 0.024, trim);
          for (const a of [-1, 1]) beam(x, y, side * 0.43, 0.51, 0.045, 0.024, trim, tilt(a * 0.74));
          for (const h of [-0.37, 0.37]) beam(x + side * 0.42, y + h, 0, 0.024, 0.055, 0.422, trim);
          for (const a of [-1, 1]) beam(x + side * 0.43, y, 0, 0.024, 0.045, 0.51, trim, new THREE.Matrix4().makeRotationX(a * 0.74));
        }
      }
    }
  }
  return 'wood';
}
