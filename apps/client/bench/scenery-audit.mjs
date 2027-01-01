// Count drawings, not promises of visual correctness. A fallback may be
// intentional. Group by sheet and frame so a review can start at a real cell.
import { loadMarshal } from '../src/data/marshal.js';
import { MapGrid } from '../src/world/mapmesh.js';
import { furnitureFloor, tileFurniture } from '../src/entities/furniture.js';
import { isLyingTile } from '../src/entities/lying.js';
import { characterPropProfile, doorSheet, originalEventRole, originalFrameRole, preserveEventArt, remainsOnFloor, tilePropProfile } from '../src/entities/event-scenery.js';
import { fourSides } from '../src/world/face-list.js';
import { eventPieces, movedEvents } from '../src/world/mapbuild.js';
import { encounterTile, eventStructures, structureFrame } from '../src/world/event-structures.js';
import { isGrille } from '../src/world/timber-walls.js';
import { cityFort, cityLandmarks, cityMaterials, cityRoofs } from '../src/world/townhouses.js';
import { cityFronts, cityMask } from '../src/world/city-fronts.js';
import { rampartBlock, snowHouses, winterTowers } from '../src/world/winter-gate.js';
import { galleryCourse, quadRoofs } from '../src/world/quad.js';
import { districtCourse, plasterFrame } from '../src/world/district-walls.js';
import { seasideCourse } from '../src/world/seaside.js';
import { autumnSurface } from '../src/world/autumn.js';
import { forestKind } from '../src/world/forest-walls.js';
import { courtRails, stoneCrossings } from '../src/world/court-rails.js';
import { carved } from '../src/world/memorials.js';
import { cavernFace, columnCourse, maskRole, nightmareEye, reliefProfile, snowRim } from '../src/world/wall-relief.js';
import { castleRoofs } from '../src/world/castle-roofs.js';
import { winterFragments } from '../src/world/winter-fragments.js';
import { goldRoofs } from '../src/world/gold-roofs.js';
import { groundStain, pondSurface } from '../src/world/breakables.js';
import { bridgeSides, deckBoards, gratingCells, isBridgeDeckTile } from '../src/world/bridges.js';
import { marketView } from '../src/world/market.js';
import { silkSheet, gardenSheet, silkStain } from '../src/world/silk.js';
import { LIBRARY_ART } from '../src/world/scenery-catalog.js';
import { azureSurface } from '../src/world/azure.js';
import { boroughSurface } from '../src/world/borough.js';
import { treatsSurface, treatsMargin } from '../src/world/treats.js';
import { pageantSurface } from '../src/world/pageant.js';
import { depthsSurface } from '../src/world/depths.js';
import { nurserySurface, nurseryMargin } from '../src/world/nursery.js';
import { marinaCrest, marinaSurface } from '../src/world/marina.js';
import { frostlineSurface } from '../src/world/frostline.js';
import { entertainSurface } from '../src/world/entertain.js';
import { heartwaySurface } from '../src/world/heartway.js';
import { academyMargin } from '../src/world/academy.js';
import { wildwoodSurface } from '../src/world/wildwood.js';
import { thicketSurface } from '../src/world/thicket.js';
import { expressSurface } from '../src/world/express.js';
import { gourdSurface, gourdMargin } from '../src/world/gourd.js';
import { lodgingSurface } from '../src/world/lodging.js';
import { ropeBridge } from '../src/world/walkways.js';
import { roofView } from '../src/world/roof-lines.js';
import { villageRoofs } from '../src/world/village.js';
import { isTreeCell } from '../src/world/tree-list.js';
import { isFoliageTile } from '../src/world/foliage.js';
import { shapeOfTile } from '../src/world/shape-list.js';
import { F, isWallSide, isWallType } from '../src/world/tiles.js';
import { wallFixture } from '../src/world/wall-fixtures.js';
import { fixtureSheet, millSurface } from '../src/world/mill.js';
import { botanicMargin } from '../src/world/botanics.js';
import { officeRug } from '../src/world/office.js';
import { courtSurface } from '../src/world/royal-court.js';
import { railwaySurface } from '../src/world/railway.js';
import { lamentMargin } from '../src/world/lament.js';
import { carnivalMargin } from '../src/world/carnival.js';
import { streetSurface } from '../src/world/bell-street.js';
import { outskirtsArt } from '../src/world/outskirts.js';
import { wardFloor, wardArt } from '../src/world/ward-fittings.js';
import { hallFrieze } from '../src/world/frost-hall.js';
import { queenStep, queenMargin } from '../src/world/queen.js';
import { stairFloors } from '../src/world/maphints.js';
import { fieldBank } from '../src/world/field.js';
import { webTread } from '../src/world/nightmare.js';
import { ladderFoot, ladderStyle } from '../src/world/stairs.js';
import { driftEdge } from '../src/world/railings.js';
import { gardenTile } from '../src/world/garden.js';
import { pathToFileURL } from 'node:url';

// These drawings lie on the original floor or water surface. Do not
// confuse them with the basket, a full-size anchor or a blocked crate.
function dockSurface(grid, x, y, sheet, tile) {
  if (sheet !== 'ビリングズゲート' || !grid.anyPassable(x, y)) return null;
  switch (tile & 255) {
    case 6: return 'loose fish';
    case 55: return 'shell scatter';
    case 166: return 'fish bones';
    case 67: case 68: case 76: return 'rope on deck';
    case 118: case 119: case 120: case 121: case 122: case 126: return 'dock boards';
    default: return null;
  }
}

// Only count consecutive painted upper courses over a matching solid foot.
// Final mass classification also depends on reach and the visible face.
function plasterStrip(grid, x, y, sheet, t) {
  const end = sheet === '地中海Tile_D';
  if (!end && sheet !== '地中海Tile_C' || !(grid.flag(t) & F.STAR)) return null;
  for (let j = 0; j <= 2 && y + j < grid.h; j++) {
    const tile = grid.tile(x, y + j, 2);
    if (!tile || (tile >> 8) !== (t >> 8) || !plasterFrame(tile & 255, end)) return null;
    if (!(grid.flag(tile) & F.STAR))
      return (grid.flag(tile) & F.ALL) === F.ALL && districtCourse(sheet, tile) && 'plaster strip candidate';
  }
  return null;
}

// Reviewed against both decks. The same local number can be transparent
// in the hold and a real floor or fixture in the furnished cabin.
const shipSurfaces = new Map([
  ['PirateShipInsideB_set', [
    [1, 2, 3, 8, 9, 10, 16, 17, 24, 32, 118, 126, 130, 131, 132, 133, 134, 135, 140, 141, 142, 143, 149, 150, 151, 158, 159, 167, 175],
    [25, 29, 37, 43, 45, 51, 53, 58, 61, 66, 67, 68, 69, 91, 139, 161, 162, 166, 170, 171, 179, 180, 183,
      188, 194, 195, 196, 197, 201, 202, 203, 204, 205, 224, 225, 228, 232, 234],
  ]],
  ['PirateShipInsideC_set', [
    [6, 7, 56, 64, 65, 66, 67, 219, 220, 223, 231, 239],
    [3, 10, 11, 15, 19, 30, 38, 42, 54, 77, 81, 83, 105, 113, 114, 121, 129, 132, 133, 134, 145, 147, 150, 158,
      162, 163, 164, 165, 169, 170, 171, 172, 173, 179, 187, 195, 199, 202, 203, 207, 211, 212, 214, 215, 222, 227, 230, 234, 238],
  ]],
  ['PirateShipInsideD_set', [
    [112, 120, 121, 122, 123],
    [43, 74, 75, 77, 84, 85, 91, 92, 93, 98, 99, 163, 170, 171, 172, 175, 176, 184, 218, 221, 226, 229, 234, 237, 242, 245, 250, 253],
  ]],
  ['PirateShipInsideE', [
    [1, 2, 3, 8, 9, 10, 16, 17, 24, 32, 53, 83, 91, 92, 98, 107, 115, 116, 132, 133, 134, 135, 141, 142, 143, 150,
      151, 159, 167, 178, 187, 210, 218, 219, 227, 228, 229, 236, 243, 244],
    [59, 67, 82, 90, 106, 114, 131, 149, 158, 175, 179, 188, 196, 205, 213, 221, 237, 245],
  ]],
  ['PirateShipInsideAlt', [[16, 17, 18, 43, 44, 81, 89, 105, 232], [2, 3, 8, 12, 26, 27, 33]]],
]);

// These exceptions describe source art only. Never use them to clear a
// collision bit. In particular the transparent ward tiles close a perimeter.
function surfaceRole(id, grid, x, y, sheet, t) {
  if (sheet === 'Outside_C' && (t & 255) === 119 && isWallType(grid.tile(x, y, 0)) &&
      grid.tile(x, y + 1, 2) === t + 8 && grid.anyPassable(x, y + 1)) return 'recessed entrance lintel';
  if (sheet === 'Outside_C' && (t & 255) === 127 && grid.anyPassable(x, y) &&
      y && grid.tile(x, y - 1, 2) === t - 8 && isWallType(grid.tile(x, y - 1, 0))) return 'open entrance threshold';
  if (sheet === 'evilcastle_B' && (t & 255) === 204 && isWallType(grid.tile(x, y, 0)))
    return 'transparent banner margin';
  if (sheet === 'クリミア (5)' && [17, 18].includes(t & 255) &&
      grid.anyPassable(x, y) && !isWallType(grid.tile(x, y, 0))) return 'fallen petals';
  if (sheet === 'ウィンターベル (1)') {
    const k = t & 255;
    // The three transfer lights face the clipped lower rail at the map boundary.
    if (id === 351 && x >= 11 && x <= 13 && (!y && k === 169 || y === 1 && k === 74))
      return 'dueling portal backing';
    if (k === 60 && isWallType(grid.tile(x, y, 0))) return 'rampart candidate';
  }
  if (sheet === 'do2') return autumnSurface(grid, x, y, t);
  const k = t & 255;
  if (sheet === 'mapc_01' && id === 217 && grid.anyPassable(x, y) && isWallType(grid.tile(x, y, 0))) {
    // The dungeon already slopes down through this painted flight.
    // Its four steps and the one-pixel bow margin have no separate hits.
    if (k === 135) return 'empty ship margin';
    if ([45, 53, 61].includes(k) && grid.tile(x - 1, y, 2) === t - 1 &&
        grid.tile(x + 1, y, 2) === t + 1) return 'deck stair surface';
  }
  const ship = shipSurfaces.get(sheet);
  if (ship && (id === 14 || id === 15)) {
    if (ship[0].includes(k)) return 'transparent ship mask';
    if (ship[1].includes(k) && !(grid.flag(t) & (F.ALL | F.STAR)) && grid.anyPassable(x, y))
      return sheet === 'PirateShipInsideC_set' && k >= 145 && k <= 215 ? 'mess carpet and trim' : 'deck and hull edge';
  }
  // Liddell's 320 × 256 sheet stops at column 9. The references
  // outside its bounds carry passage flags without a drawing.
  if (sheet === carved && id === 33) {
    if ((k === 180 || k === 188) && grid.tile(x, y, 0) === 6512) return 'cemetery wall mask';
    if (k === 255 && (grid.flag(t) & F.ALL) === 4) return 'directional cemetery mask';
  }
  if (nightmareEye(sheet, t, grid.tile(x, y, 0)) && !grid.anyPassable(x, y)) return 'eye relief candidate';
  if (sheet === '少女の悪夢') {
    const bed = grid.tile(x, y, 0);
    if (id === 49 && bed === 1545 && [1, 2, 8, 9, 16, 72, 80].includes(k) ||
        id === 373 && bed === 1561 && [18, 25, 32, 34, 43, 51, 58].includes(k)) return 'nightmare lettering';
    if (id === 49 && bed === 1561 && (k === 4 || k === 5)) return 'painted tally';
    if (k === 186 && bed === 1561) return 'wall fixture candidate';
    if (k >= 112 && k <= 115 || k >= 120 && k <= 123 || k === 117 || k === 125 ||
        [134, 135, 142, 143].includes(k) && (bed === 1561 || bed === 1569) ||
        (k === 119 || k === 127) && bed === 1585 && grid.anyPassable(x, y))
      return 'painted stain';
    if (k === 83 || [76, 77, 84, 85, 91, 92, 93, 99, 100, 101, 107, 108, 109].includes(k))
      return 'surface cobweb';
  }
  // The original frames have zero alpha throughout. The flags are
  // meaningful to the map even when there is no object to render.
  if (id === 13 && sheet === 'PirateShipB' && [209, 211, 217, 219].includes(k) &&
      grid.flag(t) & F.STAR && grid.tile(x, y, 0) === 2528) return 'transparent sea overlay';
  if (id === 137 && sheet === 'RoyalTileset-TileE' && k === 59 && grid.anyPassable(x, y) ||
      (id === 44 || id === 161) && sheet === 'do8' && k === 240 && grid.anyPassable(x, y))
    return 'transparent floor mask';
  if (sheet === '名無しの森 (2)' && (k === 4 || k === 5) && grid.anyPassable(x, y)) return 'leaf litter';
  if (sheet === '名無しの森 (3)' && [21, 29, 37].includes(k) && grid.anyPassable(x, y)) return 'autumn leaf litter';
  if (sheet === '名無しの森' && k === 166 && grid.anyPassable(x, y)) return 'scattered pebbles';
  if (sheet === '食肉園 (7)' && k === 42 && grid.anyPassable(x, y)) return 'scattered wrappers';
  if (sheet === 'ウィンターベル (8)') {
    const dy = k === 77 || k === 78 ? 1 : k === 85 || k === 86 ? -1 : 0;
    if (dy && grid.tile(x, y + dy, 2) === t + dy * 8 &&
        grid.anyPassable(x, y) === (dy < 0) && grid.anyPassable(x, y + dy) === (dy > 0))
      return 'paired cave entrance';
    if (k === 137 && grid.tile(x, y, 0) === 1592 && grid.anyPassable(x, y)) return 'basalt tunnel floor';
    if (k === 87 && grid.tile(x, y, 1) === 3430 && grid.anyPassable(x, y)) return 'shore pebble';
  }
  if (sheet === 'ウィンターベル (10)' && id === 344 && k === 89 && y === 15 && x < 2 &&
      grid.anyPassable(x, y) && !grid.tile(x, y, 0)) return 'snow path edge';
  if (sheet === 'VXTileB' && k === 18) return 'transparent passage mask';
  if (id === 56 && sheet === 'VXTileD' && k === 16 && !(grid.flag(t) & (F.STAR | F.ALL)))
    return 'transparent passage mask';
  // The lip above the wall belongs to the shelf on the course below.
  if (id === 222 && sheet === 'きのこTile03' && [238, 239, 243, 244].includes(k) &&
      grid.tile(x, y + 1, 2) === t + 8 && isWallSide(grid.tile(x, y + 1, 0))) return 'shelf top margin';
  if (id === 71 && sheet === 'きのこTile02' && (k === 116 || k === 119)) return 'transparent cap margin';
  if (sheet === 'きのこTile03' && (id === 73 || id === 393) && y === 20 &&
      (k === 149 && x === 22 || k === 150 && x === 23)) return 'unrooted cap over ledge';
  if (id === 71 && sheet === 'きのこTile02' && x >= 31 && x <= 34 && y >= grid.h - 3 &&
      k === 44 + x - 31 + 8 * (y - grid.h + 3) ||
      id === 231 && sheet === 'きのこTile01' && x >= grid.w - 2 && y < 4 &&
      k === 202 + x - grid.w + 2 + y * 8) return 'cropped boundary cap';
  if (id === 68 && sheet === 'VXTileD' && k === 8 && (grid.flag(t) & F.ALL) === F.ALL) return 'ward perimeter mask';
  if (id === 10 && sheet === 'オイスターＣ' && (k === 181 || k === 182) &&
      grid.tile(x, y, 1) >= 3552 && grid.tile(x, y, 1) < 3600) return 'lift floor grating';
  if ([178, 191, 192, 373].includes(id) && sheet === '少女の悪夢' && [41, 48, 59, 26].includes(k) &&
      grid.tile(x, y, 0) === 1561) return 'nightmare lettering';
  if (sheet === silkSheet) {
    if ([187, 194, 195].includes(k)) return 'transparent web margin';
    if (k === 231) return 'single strand end';
    const stain = silkStain(grid, x, y, t);
    if (stain) return stain;
    if ([186, 236, 238, 244, 246, 248].includes(k)) return 'transparent margin';
    if ([232, 233, 234, 237, 239, 240, 241, 242, 245, 247].includes(k) &&
        isWallType(grid.tile(x, y, 0))) return 'wall stain';
  }
  if (sheet === gardenSheet && k === 67 && grid.tile(x, y - 1, 2) === t - 8) return 'portal light spill';
  if (sheet === 'do5') {
    if (k >= 125 && k <= 127 && grid.tile(x, y, 0) === 1545) return 'transparent ceiling margin';
    if (id === 194 && k >= 45 && k <= 63 && k % 8 >= 5) return 'portal backing';
    if ([41, 49, 46, 54].includes(k)) {
      const left = grid.tile(x - 1, y, 2) === t ? x - 2 : x - 1;
      const right = grid.tile(x + 1, y, 2) === t ? x + 2 : x + 1;
      if (grid.tile(left, y, 2) === t - 1 && grid.tile(right, y, 2) === t + 1) return 'arch centre';
    }
  }
  if (!grid.anyPassable(x, y) || grid.flag(t) & (F.ALL | F.STAR)) return null;
  if (sheet === '心臓の庭園2' && (k === 240 || k === 241)) return 'mushrooms on path';
  if (sheet === 'オイスターＢ') {
    if (k >= 1 && k <= 5) return 'shell scatter';
    if (k >= 11 && k <= 15) return 'starfish on sand';
    if (k === 16 || k === 17) return 'seabed pebbles';
  }
  if (sheet === 'オイスターＣ' && (k === 142 || k === 150 || k === 152)) return 'scattered coins';
  if (sheet === 'きのこTile03' && id === 71 && [191, 198, 199].includes(k)) return 'forest floor stones';
  if (sheet === 'do5' && grid.tile(x, y, 0) === 1585 && [83, 84, 88, 89, 96, 97, 104, 105].includes(k))
    return 'veined floor';
  if (sheet === 'do5') {
    if (webTread(grid, x, y, t)) return 'webbed crossing';
    if ([3, 4, 11, 12].includes(k)) return 'pit edge';
    if (k === 30 || k === 38 || k === 83 || k === 84) return 'opening threshold';
    if (k >= 61 && k <= 63) return 'arch threshold';
    if (k >= 128 && k <= 164 && k % 8 < 5 && grid.tile(x, y, 0) === 1585) return 'ritual floor inlay';
  }
  if (id === 291 && t === 768 && !sheet) return 'empty drawing slot';
  if (id === 34 && sheet === '天界 (2)' && k === 208 ||
      (id === 34 || id === 56) && sheet === 'VXTileD' && k === 8 ||
      id === 159 && sheet === 'TileE_exterior' && k === 120 ||
      id === 171 && sheet === 'VXTileB' && k === 0) return 'transparent floor mask';
  if (sheet === 'Outside_B' && k === 188) return 'fallen leaves';
  if (sheet === 'Outside_B' && k === 212 && grid.tile(x, y, 0) === 1556 && grid.anyPassable(x, y))
    return 'floor inlay';
  if (sheet === 'Outside_B' && k === 107 || sheet === 'Dungeon_B' && k === 50) return 'loose gravel';
  return null;
}

// Inspect the paired replacement drawings too. This is a layout check
// against the last page of each event, not a simulation of quest progress.
function alternatePieces(grid, events) {
  const names = grid.tileset.tileset_names;
  if (!events.some(e => structureFrame(names, e.pages.at(-1)?.graphic?.tile_id))) return [];
  const pieces = [];
  eventStructures(grid, eventPieces(grid, events, e => e.pages.at(-1)), [], new Set(), pieces);
  return pieces;
}

function reviewedPage(sheet, frame, ev, page, grid) {
  // These drawings carry floor clues, route markers or an original sequence
  // of page changes. A new frame or priority still needs inspection.
  const here = grid.tile(ev.x, ev.y, 2), priority = page.priority_type;
  const fixed = (name, local) => (here & 255) === local && grid.tileset.tileset_names[5 + (here >> 8)] === name;
  if (sheet === '名無しの森' && (frame === 163 && priority === 1 && page.list?.some(c => c.code === 102) ||
      frame === 155 && priority === 2 && ev.pages.length === 2)) return 'tree choice';
  if (sheet === '名無しの森 (2)' && (frame === 183 && priority === 1 && page.list?.some(c => c.code === 101) ||
      frame === 175 && priority === 2 && fixed(sheet, 154))) return 'speaking tree';
  if (sheet === 'VXTileE' && ev.pages.length === 2 && priority === 1 &&
      (frame === 168 && page.list?.some(c => c.code === 301) || frame === 160 && grid.map.events &&
      [...grid.map.events.values()].some(e => e.x === ev.x && e.y === ev.y + 1 && e.pages.some(p =>
        p.graphic?.tile_id === page.graphic.tile_id + 8 && p.list?.some(c => c.code === 301))))) return 'battle statue';
  if (priority === 1) {
    if (sheet === 'VXTileB' && frame === 41 && ev.pages.length > 1 && page.list?.some(c => c.code === 101))
      return 'scene notice';
    if (sheet === 'Inside_C' && frame === 36 && page.through && ev.pages.length === 2) return 'meal sequence';
    if (sheet === 'City_TileE-2 (2)' && [88, 221].includes(frame) && fixed('City_TileE', 172))
      return 'castle facade inset';
    if (sheet === 'TileE_exterior' && frame === 234 && grid.tile(ev.x, ev.y + 1, 2) === page.graphic.tile_id + 8)
      return 'tower column cap';
    if (sheet === 'ウィンターベル (10)' && frame === 72 && ev.x === grid.w - 1 && fixed('雪国 (1)', 81))
      return 'snow edge';
  }
  if (sheet === '6896940' && [48, 55, 56, 63, 85, 86, 87, 89, 90, 93, 94, 95,
    96, 97, 105, 106, 107, 112, 113, 120, 121].includes(frame)) return 'tableau figures';
  if (sheet === 'FW_Horror_Tile-C' && [231, 247].includes(frame) && page.list?.some(c => c.code === 101))
    return 'talking doll';
  if (sheet === 'FW_Horror_Tile-C' && frame === 207 && page.list?.some(c => c.code === 101)) return 'stain clue';
  if (sheet === 'Inside_B' && frame === 252 && page.list?.some(c => c.code === 102)) return 'interactive lock';
  if (sheet === 'Inside_B' && frame === 244 && grid.map.events && [...grid.map.events.values()].some(e =>
    e.x === ev.x && e.y === ev.y + 1 && e.pages.some(p => p.graphic?.tile_id === page.graphic.tile_id + 8 &&
    p.list?.some(c => c.code === 102)))) return 'interactive lock';
  if (sheet === 'VXTileE' && frame === 8 && page.list?.some(c => c.code === 201)) return 'floor entrance';
  if (page.priority_type === 0) {
    if (sheet === 'evilcastle_C' && frame === 33 && !here) return 'floor detail';
    if (sheet === 'VXTileB' && [56, 57].includes(frame) && fixed('Rural_TileB', 177)) return 'branch overlay';
    if (sheet === 'TileE_exterior' && frame === 99 && fixed(sheet, 149)) return 'stair landing';
    if (sheet === 'クリミア (3)' && [1, 19].includes(frame) ||
        sheet === 'VXTileB' && frame === 5 && page.through) return 'floor entrance';
    if (sheet === '少女の悪夢' && [18, 24, 26, 34, 41].includes(frame)) return 'puzzle letters';
    if (sheet === '少女の悪夢' && frame >= 224 && frame <= 251) return 'floor remains';
    if (sheet === 'do5' && frame >= 45 && frame <= 87 && frame % 8 >= 5) return 'portal sequence';
    if (sheet === 'do8' && [169, 170, 177, 178].includes(frame) ||
        sheet === 'Outside_B' && [153, 154].includes(frame) ||
        sheet === 'RoyalTileset-TileB' && frame === 218 ||
        sheet === '名無しの森 (2)' && [2, 3].includes(frame)) return 'floor detail';
    if (sheet === 'ビリングズゲート' && frame === 54 && page.move_type) return 'moving tableware';
  }
  if (sheet === 'World_B' && (page.priority_type === 0 && [11, 16, 63, 94, 95, 102, 103, 231].includes(frame) ||
      frame === 63 && page.list?.some(c => c.code === 102))) return 'world marker';
  if (page.priority_type === 2) {
    if (sheet === '名無しの森 (3)' && frame === 3 && fixed(sheet, 50)) return 'tree expression';
    if (sheet === 'PirateShipB' && frame === 116 && fixed(sheet, frame)) return 'deck chain overlay';
    if (sheet === 'City_TileB' && frame === 9 && page.through && grid.tile(ev.x, ev.y + 1, 2) === page.graphic.tile_id + 8)
      return 'facade inset';
    if (sheet === 'ウィンターベル (1)' && frame === 58 &&
        [3, 4].includes(grid.tile(ev.x, ev.y + 1, 2) - page.graphic.tile_id))
      return 'snow cornice';
    if (sheet === 'フリッセル (4)' && [67, 68].includes(frame) && fixed(sheet, frame === 67 ? 42 : 46))
      return 'arch ornament';
    if (sheet === 'RoyalTileset-TileE' && frame === 67 && ev.pages.some(p => p.priority_type === 0))
      return 'changing relief';
    if (sheet === '地中海Tile_C' && (frame === 130 && fixed('地中海Tile_D', 44) ||
        frame === 193 && grid.tile(ev.x - 1, ev.y, 2) === page.graphic.tile_id - 1 &&
        grid.tile(ev.x + 1, ev.y, 2) === page.graphic.tile_id + 1)) return 'balcony trim';
    if (sheet === '6896940' && frame === 98 && page.through) return 'tableau weapon';
    if (page.through && (sheet === 'オイスターＢ' && [72, 74, 88].includes(frame) ||
        sheet === 'オイスターＣ' && [41, 49].includes(frame) || sheet === 'do3' && frame === 16)) return 'reef overlay';
    if (sheet === 'クイーン・ランド' && page.through && [184, 185, 186, 192, 193, 194].includes(frame)) return 'altar mural';
    if (sheet === '地中海Tile_E' && [146, 147].includes(frame)) return 'window reflection';
    if (sheet === '名無しの森 (2)' && [60, 61].includes(frame)) return 'web overlay';
  }
  if (sheet === 'FW_Horror_Tile-C' && frame === 157 && page.move_type) return 'moving stain';
  if (sheet === 'Inside_B' && [146, 147, 154, 155].includes(frame) && page.priority_type === 1) return 'curtain sequence';
  if (sheet === 'Inside_C' && [37, 50, 51].includes(frame) &&
      ev.pages.some(p => p.list?.some(c => c.code === 301))) return 'battle prop';
  if (sheet === 'Inside_C' && [8, 9, 10, 11, 25, 26, 27].includes(frame) && page.move_type) return 'moving tableware';
  const upper = grid.tile(ev.x, ev.y - 1, 2);
  if ((sheet === '本棚' && [8, 24, 40, 56].includes(frame) || sheet === 'Inside_B' && frame === 77) &&
      page.list?.some(c => c.code === 101) && upper &&
      ['Inside_B', '本棚'].includes(grid.tileset.tileset_names[5 + (upper >> 8)])) return 'interactive shelf';
  if (sheet === '天界 (2)' && page.priority_type === 0) {
    if ([9, 121, 122, 123].includes(frame) || frame >= 128 && frame <= 164 && frame % 8 <= 4) return 'cathedral window';
    if (frame >= 176 && frame <= 203 && frame % 8 <= 4) return 'window reflection';
  }
  return null;
}

// Non-prefixed character sheets can look like loose props in a name
// inventory. Annotate only the fallback, after actor, movement and model
// checks. These labels never change page selection or collision.
function characterRole(ch, id) {
  const { characterName: name, characterIndex: i } = ch;
  if (name === '死体・血・サイン') return ['body pose', 'blood decal', 'floor message'][i];
  if (name === 'Hexagram') return i === 5 ? 'inscribed message' : 'sigil';
  if (name === 'フロア') return 'floor number';
  if (name === '目02') return 'eye overlay';
  if (name === '$ギロチン' || name === '$ギロチン_2') return 'execution tableau';
  if (name === '$チェス') return 'battle piece';
  if (name === '$プレゼント' && id === 323) return 'present sequence';
  if (name === '$時計２') return 'clock interaction';
  if (name === '$蓄音機') return 'phonograph state';
  if (name === '$雪だる') return 'speaking snowman';
  if (name === 'くるまいす') return 'wheelchair scene';
  if (name === 'ホテル２' || name === 'ホテル') return 'hotel actor';
  if (name === 'fountain2') return 'fountain frame';
  return null;
}

export function auditScenery({ byMap = false } = {}) {
  const rows = new Map();
  const mapIds = new Set();
  const forestCandidates = new Map();
  let maps = 0;
  function record(source, sheet, frame, treatment, map, x, y) {
    const key = JSON.stringify([source, sheet, frame, treatment]);
    if (!rows.has(key)) rows.set(key, { source, sheet, frame, treatment, example: [map, x, y], count: 0, maps: new Map() });
    const row = rows.get(key);
    // A global example can point to a different room with the same
    // drawing. Keep a local example for each map, including alternate pages.
    if (!row.maps.has(map)) row.maps.set(map, byMap ? { count: 0, x, y } : null);
    if (byMap) row.maps.get(map).count++;
    row.count++;
  }
  function add(id, grid) {
    maps++;
    if (byMap) mapIds.add(id);
    const { w, h, tileset: { tileset_names: names } } = grid;
    const events = [...grid.map.events?.values() || []];
    const moved = movedEvents(events);
    const furniture = furnitureFloor(grid), market = marketView(furniture.grid, eventPieces(grid, events));
    const alternate = alternatePieces(furniture.grid, events);
    const roofs = roofView(market.grid);
    const city = new Map();
    const overhangs = cityLandmarks(roofs.grid, city, cityMaterials(names), () => true);
    cityRoofs(roofs.grid, city, cityMaterials(names), () => true, overhangs);
    const skyline = cityFronts(roofs.grid, city, () => true);
    winterTowers(roofs.grid, city, () => true);
    const tips = castleRoofs(roofs.grid, city, () => true);
    for (const tip of winterFragments(roofs.grid, city, () => true)) tips.add(tip);
    const edges = bridgeSides(roofs.grid), assigned = new Map();
    for (const i of roofs.covered || []) if (!roofs.panels.has(i)) assigned.set(i, 'projected gable');
    const snow = new Map();
    const rural = new Map();
    for (const i of villageRoofs(roofs.grid, rural, () => true)) assigned.set(i, 'village roof candidate');
    for (const i of rural.keys()) assigned.set(i, 'village roof candidate');
    const roofTips = snowHouses(roofs.grid, snow, (i, support) =>
      !support || isWallType(roofs.grid.tile(i % w, Math.floor(i / w), 0)));
    for (const i of roofTips) assigned.set(i, 'snow roof candidate');
    for (const [i, p] of snow) if (p.run.art.has(i)) assigned.set(i, 'snow roof candidate');
    const quad = new Map();
    for (const i of quadRoofs(roofs.grid, quad, () => true)) assigned.set(i, 'oak roof candidate');
    for (const [i, p] of quad) if (p.run.art.has(i)) assigned.set(i, 'oak roof candidate');
    const gold = new Map();
    for (const i of goldRoofs(roofs.grid, gold, () => true)) assigned.set(i, 'gold roof candidate');
    for (const i of gold.keys()) assigned.set(i, 'gold roof candidate');
    for (const i of courtRails(roofs.grid).keys()) assigned.set(i, 'court railing candidate');
    for (const i of stoneCrossings(roofs.grid).keys()) assigned.set(i, 'stone span candidate');
    for (const i of gratingCells(roofs.grid)) assigned.set(i, 'iron grate candidate');
    for (const side of edges.values()) if (side.gap != null) assigned.set(side.gap, 'catwalk gap');
    for (const [i, side] of edges) if (side.leg) {
      for (let j = 0; j <= side.leg; j++) assigned.set(i + w * j, 'catwalk support');
    }
    for (const [i, side] of edges) if (side.stone) {
      assigned.set(i, 'stone parapet');
      if (side.dy) assigned.set(side.floor, 'parapet detail');
    }
    for (const [i, t] of market.portraitArt || []) if (!t) assigned.set(i, 'gallery projection');
    for (const [i, label] of market.ward?.hidden || []) assigned.set(i, label);
    for (const [i, panel] of market.panels || []) if (panel[3]) assigned.set(i - 3 * w, 'altarpiece finial');
    for (const i of market.projection || []) {
      const sheet = names[5 + (grid.tile(i % w, Math.floor(i / w), 2) >> 8)];
      assigned.set(i, sheet === 'mapc_01' ? 'empty ship margin' :
        sheet === 'Inside_B' ? 'interior projection' :
        sheet === 'do10' ? 'empty marker over existing terrain' :
        ['食肉園 (8)', 'ラドウィッジ下層 (4)', 'クリミア (4)', 'tileb_interior', 'RoyalTileset-TileE', '廃駅３'].includes(sheet) ?
          'mounted wall art' :
        sheet === 'オイスターＣ' ? 'oyster wall art' :
        sheet === 'TileE_interior2' || sheet === 'フリッセル' ? 'window projection' :
        sheet === 'PirateShipD' || sheet === 'PirateShipC' || sheet === 'PirateShipB' ? 'ship sail projection' :
        'mounted wall art');
    }
    for (const [i, sheet] of market.boards || [])
      assigned.set(i, names[sheet] === 'ウィンターベル (1)' ? 'winter paving' :
        names[sheet] === 'ウィンターベル (7)' ? 'winter boardwalk' :
        names[sheet] === 'PirateShipD' || names[sheet] === 'mapc_01' ? 'ship deck' :
        names[sheet] === ropeBridge ? 'timber bridge deck' :
          names[sheet] === '地中海Tile_E' ? 'jetty deck' : 'suspension deck');
    for (const { x, y, profile } of furniture.cells) assigned.set(x + y * w, profile.kind);
    for (const p of market.pieces) {
      // Only the fixed corners of an arch or the fixed upper rail
      // belong to the map layer. Events can cover independent props.
      // An archive case has a fixed upper tile and a separate lower event.
      if (p.pages && !p.compound && p.style !== 'academyCase') continue;
      // This compound's event occupies the very same cell as its fixed countertop.
      if (p.style === 'writingDesk' && p.fixedFeet) for (const [x, y] of p.feet)
        assigned.set(x + y * w, 'writing desk base');
      if (p.style === 'castleGrate') for (const [x, y] of p.supports)
        assigned.set(x + y * w, 'gate pier candidate');
      const pages = new Set(p.pages?.map(q => q.x + q.y * w));
      for (const [x, y] of p.cells) if (!pages.has(x + y * w))
        assigned.set(x + y * w, p.spore ? 'forest mushroom' : p.style);
    }
    // A4 is a separate layer. Counting its candidates in rows would
    // double count props painted on the canopy. Reach sets solidity later.
    const trees = byMap && forestKind(names[3], 90);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (trees) {
        const upper = grid.tile(x, y, 1);
        const tile = upper >= 5888 ? upper : grid.tile(x, y, 0);
        if (tile >= 5984 && tile < 6032 || tile >= 6368 && tile < 6416)
          forestCandidates.set(id, (forestCandidates.get(id) || 0) + 1);
      }
      const t = grid.tile(x, y, 2);
      if (!t || t >= 1024) continue;
      const k = x + y * w, sheet = names[5 + (t >> 8)];
      const treatment = assigned.get(k) || (roofs.panels.has(k) && 'roof') ||
        (!city.has(k) && cityMask(sheet, t)) || skyline.get(k) || maskRole(id, sheet, t) || (snowRim(sheet, t) && 'snow rim candidate') ||
        (tips.has(k) && 'castle tip candidate') ||
        (overhangs.has(k) && 'town overhang candidate') || city.get(k)?.run.landmark ||
        (city.get(k)?.run.castle && 'castle roof candidate') ||
        (city.get(k)?.run.winter && 'gate tower candidate') || (city.has(k) && 'town roof candidate') ||
        (cityFort(names, t) && !grid.anyPassable(x, y) && 'curtain wall candidate') ||
        (rampartBlock(sheet, t) && !grid.anyPassable(x, y) && 'rampart candidate') ||
        (districtCourse(sheet, t) && !grid.anyPassable(x, y) && 'district wall candidate') ||
        plasterStrip(grid, x, y, sheet, t) ||
        seasideCourse(grid, x, y, sheet, t) ||
        dockSurface(grid, x, y, sheet, t) ||
        (queenStep(sheet, t) && stairFloors(id).some(([x0, y0, x1, y1, , , axis]) =>
          axis === 'x' && x >= x0 && x <= x1 && y >= y0 && y <= y1) && 'palace stair candidate') ||
        (queenMargin(sheet, t) && 'side stair margin') ||
        botanicMargin(grid, x, y, t) || officeRug(grid, x, y, t) ||
        courtSurface(grid, x, y, t) || railwaySurface(grid, x, y, t) ||
        lamentMargin(grid, x, y, t) ||
        carnivalMargin(grid, x, y, t) ||
        streetSurface(grid, x, y, sheet, t) || outskirtsArt(grid, x, y, t) ||
        wardFloor(grid, x, y, t) || wardArt(grid, x, y, t) ||
        millSurface(grid, x, y, t) ||
        boroughSurface(grid, x, y, t) ||
        treatsSurface(grid, x, y, t) || treatsMargin(grid, x, y, t) ||
        pageantSurface(grid, x, y, t) ||
        depthsSurface(grid, x, y, t) ||
        nurserySurface(grid, x, y, t) || nurseryMargin(grid, x, y, t) ||
        marinaSurface(grid, x, y, t) || marinaCrest(grid, x, y, t) ||
        frostlineSurface(grid, x, y, t) ||
        entertainSurface(grid, x, y, t) ||
        heartwaySurface(grid, x, y, t) ||
        academyMargin(grid, x, y, t) ||
        wildwoodSurface(grid, x, y, t) ||
        thicketSurface(grid, x, y, t) ||
        expressSurface(grid, x, y, t) ||
        gourdSurface(grid, x, y, t) || gourdMargin(grid, x, y, t) ||
        lodgingSurface(grid, x, y, t) ||
        (sheet === LIBRARY_ART && [162, 163, 167, 254, 255].includes(t & 255) &&
          grid.anyPassable(x, y) && 'transparent margin') ||
        azureSurface(grid, x, y, t) ||
        (sheet === 'オイスターＣ' && (t & 255) === 255 && grid.anyPassable(x, y) && 'transparent passage marker') ||
        (sheet === 'オイスターＣ' && (t & 255) === 108 && grid.anyPassable(x, y) && 'portal opening') ||
        (sheet === 'フリッセル' && (t & 255) === 53 && grid.flag(t) & F.STAR &&
          grid.anyPassable(x, y) && 'window floor light') ||
        surfaceRole(id, grid, x, y, sheet, t) ||
        (deckBoards(sheet, t) && grid.anyPassable(x, y) && 'wood deck candidate') ||
        (columnCourse(sheet, t) && (!grid.anyPassable(x, y) || isWallSide(grid.tile(x, y, 0))) && 'column relief candidate') ||
        (groundStain(t, names) && 'ground stain') || (pondSurface(grid, x, y, t) && 'pond surface') ||
        (driftEdge(sheet, t, grid.flag(t)) && grid.anyPassable(x, y) && 'snow bank edge candidate') ||
        ((edges.has(k) || isBridgeDeckTile(t, names)) && 'bridge') ||
        ((isTreeCell(t, names) || isFoliageTile(t, names)) && 'foliage') ||
        (isGrille(sheet, t) && 'grille candidate') ||
        (ladderFoot(grid, x, y, t) && 'ladder landing') ||
        (grid.isLadder(x, y) && ladderStyle(sheet, t) && 'ladder candidate') ||
        (gardenTile(grid, x, y, t) && 'garden candidate') ||
        (galleryCourse(grid, x, y, t) && 'balcony course candidate') ||
        ((isWallSide(grid.tile(x, y, 0)) || isWallSide(grid.tile(x, y, 1)) ||
          hallFrieze(sheet, t, grid.tile(x, y, 0)) ||
          sheet === 'do5' && !grid.anyPassable(x, y) ||
          (sheet === '少女の悪夢' || sheet === 'mapc_01' || fixtureSheet(sheet)) &&
          (isWallType(grid.tile(x, y, 0)) || !grid.tile(x, y, 0) && !grid.anyPassable(x, y) &&
            wallFixture(sheet, t) === 'ribbed duct')) &&
          wallFixture(sheet, t) && 'wall fixture candidate') ||
        (sheet === 'Outside_B' && fieldBank(grid, x, y, t) && 'bank plant or wall fixture') ||
        (sheet === 'ウィンターベル (8)' && (t & 255) === 193 && !grid.tile(x, y, 0) && 'cave fill') ||
        (cavernFace(sheet, t) && !grid.anyPassable(x, y) && 'cavern wall candidate') ||
        (reliefProfile(sheet, t) && !grid.anyPassable(x, y) && 'wall relief candidate') ||
        shapeOfTile(t, names) || (isLyingTile(t, names) && 'flat') ||
        (grid.flag(t) & F.STAR ? 'overlay' : grid.flag(t) & F.ALL ? 'blocking' : 'passable');
      record('tile', sheet, t & 255, treatment, id, x, y);
    }
    for (const ev of events) for (const [pageIndex, page] of ev.pages.entries()) {
      const g = page.graphic, t = g?.tile_id;
      if (t) {
        const match = p => p.id === ev.id && p.tile === t && (!p.structure || p.pageIndex === pageIndex);
        const part = market.overlays?.find(match);
        const sheet = names[5 + (t >> 8)];
        const replacement = !part && alternate.find(match);
        const single = !moved.has(ev.id) && tilePropProfile({ isEvent: true, tileId: t, page,
          priorityType: page.priority_type, through: page.through, moveType: page.move_type,
          stepAnime: page.step_anime, list: page.list }, names);
        const style = encounterTile(page) ? 'enemy event' :
          part && sheet === '本棚' ? 'interactive shelf' :
          part ? part.style || (part.snow ? 'snow figure' : sheet === '雪国 (1)' ? 'gateBell' : 'shade') :
          replacement ? replacement.style + ' alternate candidate' : single?.style || reviewedPage(sheet, t & 255, ev, page, grid);
        record('tile event', sheet, t & 255, style || tileFurniture(t, names)?.kind ||
          shapeOfTile(t, names) || (isLyingTile(t, names) ? 'flat' : 'event'), id, ev.x, ev.y);
      } else if (g?.character_name) {
        const name = g.character_name;
        const ch = { isEvent: true, page, characterName: name,
          characterIndex: g.character_index, direction: g.direction, pattern: g.pattern,
          priorityType: page.priority_type, through: page.through, moveType: page.move_type,
          stepAnime: page.step_anime, list: page.list };
        const profile = characterPropProfile(ch);
        // A floor pose takes precedence over generic grounding. Keep door
        // candidates separate since their final projection depends on walls.
        const treatment = originalEventRole(name) || originalFrameRole(ch) || (preserveEventArt(name) ? 'original effect' :
          remainsOnFloor(ch) ? 'floor remains' : profile?.style || profile?.kind ||
          (page.move_type ? 'moving' : page.step_anime ? 'animated' : fourSides(name, ch.characterIndex) ? 'directional actor' :
            doorSheet(name) ? 'door candidate' : name.startsWith('!') ? 'object sheet' : characterRole(ch, id) || 'character sheet'));
        record('page', name, [g.character_index, g.direction, g.pattern].join('/'), treatment, id, ev.x, ev.y);
      }
    }
  }
  function report() {
    const result = { maps, rows: [...rows.values()].map(row => {
      const item = { ...row, maps: row.maps.size };
      if (byMap) item.locations = Object.fromEntries([...row.maps].map(([id, site]) => [id, { ...site }]));
      return item;
    }).sort((a, b) => b.count - a.count) };
    if (byMap) result.mapIds = [...mapIds].sort((a, b) => a - b);
    if (byMap) result.forestCandidates = Object.fromEntries(forestCandidates);
    return result;
  }
  return { add, report };
}

// Use only the running launcher's local read service. No saves or source
// pictures are needed. stdout contains counts and references, never map data.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.argv[2]);
  if (!(Number.isInteger(port) && port > 0 && port <= 65535)) throw Error('Pass the local game service port');
  const base = 'http://localhost:' + port;
  const get = async path => {
    const r = await fetch(base + path, { headers: { Origin: base, Referer: base + '/' } });
    if (!r.ok) throw Error(path + ' ' + r.status);
    return r;
  };
  const read = async path => loadMarshal(new Uint8Array(await (await get('/game/' + path.split('/').map(encodeURIComponent).join('/'))).arrayBuffer()));
  const { files } = await (await get('/api/manifest')).json();
  const sets = await read(files.find(n => /^Data\/Tilesets\.rvdata2$/i.test(n)));
  const audit = auditScenery({ byMap: process.argv.includes('--by-map') });
  for (const path of files) {
    const match = /^Data\/Map(\d+)\.rvdata2$/i.exec(path);
    if (!match) continue;
    const map = await read(path), set = sets[map.tileset_id];
    if (set) audit.add(Number(match[1]), new MapGrid(map, set));
  }
  const report = audit.report();
  if (!report.maps) throw Error('No maps found');
  console.log(JSON.stringify(report));
}
