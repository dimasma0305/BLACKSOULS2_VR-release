// Converts an RPG Maker VX Ace tile map into 3D geometry.
//  - A3/A4 wall-type tiles (impassable)  -> solid blocks; the south face reuses the 2D wall art
//  - other large impassable areas         -> solid "mass" blocks (buildings, cliffs, void) whose
//                                            faces show the 2D art bottom-up
//  - ground tiles + passable decorations -> textured floor
//  - small impassable / star B-E tiles   -> upright pictures: long ones fixed see-through boxes with the
//                                            picture on all four sides, low wide ones (2-4 across) standing
//                                            still with some thickness, the rest turning to the viewer
import * as THREE from 'three';
import {
  TileDrawer, TS, F, DIR_BIT, TILE, isWallType, isWallSide, isWallTop, isRoof, isA1, isA2,
  isVisible, autotileKind, isWater, isWaterfall,
} from './tiles.js';
import { loadImage, pixelTexture } from '../data/assets.js';
import { PLAYER_BLOCK_REGIONS } from './mapanalysis.js';
import { isLyingTile } from '../entities/lying.js';
import { furnitureFloor, furnitureGeometry, isUprightFurnitureTile } from '../entities/furniture.js';
import { voxelGeometryOf, SLAB_THICKNESS } from '../combat/weapons.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FoliageTileDrawer, isFoliageTile } from './foliage.js';
import { findTrees, isTreeCell, woodFloor } from './tree-list.js';
import { bridgeSides, brokenDeck, deckBoards, deckFloor, gratingCells, isBridgeDeckTile, logFloor, parapet, parapetView, PARAPET_HEIGHT, steelGrate } from './bridges.js';
import { isAuthoredFloorAutotile } from './floor-autotiles.js';
import { completePassagePockets, gradePassageChains } from './passage-grades.js';
import { billboardGeometryChunks, ordinaryGeometryChunks } from './map-geometry.js';
import { worldFx } from './worldfx.js';
import { richSurface } from './surface.js';
import { plant } from './trees.js';
import { solidPictures } from './picture-bodies.js';
import { shapeOfPicture, shapeOfTile } from './shape-list.js';
import { marketView, addMarketProps } from './market.js';
import { gardenBasins, silkStain } from './silk.js';
import { autumnPool } from './autumn.js';
import { portraitMaps } from './interior-models.js';
import { roofView, pairedRoofs, drawRoof } from './roof-lines.js';
import { villageRoofs } from './village.js';
import { castleRoofs, drawCastleRoof } from './castle-roofs.js';
import { winterCliffTowers, winterFragments, winterMasonry, winterWindows } from './winter-fragments.js';
import { drawStarlight } from './starlight.js';
import { goldRoofs } from './gold-roofs.js';
import { cityFort, cityLandmarks, cityMaterials, cityRelief, cityRoofs, cityTile, merlon, MERLON_HEIGHT, riverHouse, shopRoof, terraceFace } from './townhouses.js';
import { chapelFinial, cityFronts, cityMargin } from './city-fronts.js';
import { ropeBridge, winterBoards } from './walkways.js';
import { castleSheetName } from './castletown.js';
import { coping, courtRails, drawCourtRail, stoneCrossings } from './court-rails.js';
import { rampartBlock, snowHouses, winterTowers } from './winter-gate.js';
import { galleryCourse, quadRoofs } from './quad.js';
import { cabinetToe } from './foundry.js';
import { cavernFace, cliffTexture, columnCourse, glacial, iceBlocks, lensCap, maskRole, nightmareEye, reliefProfile, snowCourse, snowRim, wallRelief } from './wall-relief.js';
import { groundStain, pondSurface, uprightBreaks, quadRuns } from './breakables.js';
import { isGrille, plankFace, wallBoards, wallTrim } from './timber-walls.js';
import { districtCourse, districtMaterials } from './district-walls.js';
import { seaSheet, seasideCourse } from './seaside.js';
import { forestEdge, forestKind, forestPalette, forestSeed, levelWoods, rootCourse } from './forest-walls.js';
import { wallFixture, fitWall } from './wall-fixtures.js';
import { fixtureSheet, millSurface } from './mill.js';
import { botanicMargin } from './botanics.js';
import { officeRug } from './office.js';
import { azureSurface } from './azure.js';
import { treatsMargin, treatsSurface } from './treats.js';
import { pageantSurface } from './pageant.js';
import { depthsSurface } from './depths.js';
import { nurserySurface, nurseryMargin } from './nursery.js';
import { marinaSurface } from './marina.js';
import { frostlineSurface } from './frostline.js';
import { heartwaySurface } from './heartway.js';
import { wildwoodSurface } from './wildwood.js';
import { thicketSurface } from './thicket.js';
import { expressSurface } from './express.js';
import { gourdSurface } from './gourd.js';
import { courtSurface } from './royal-court.js';
import { railwaySurface } from './railway.js';
import { lamentMargin } from './lament.js';
import { carnivalMargin } from './carnival.js';
import { outskirtsArt } from './outskirts.js';
import { wardFloor, wardArt, wardProjection } from './ward-fittings.js';
import { hallSheet, hallFrieze } from './frost-hall.js';
import { bankPlant, fieldBank } from './field.js';
import { ladderFlight, ladderFoot, ladderStyle, stairFlight } from './stairs.js';
import { queenMargin, queenStep, stairBanister } from './queen.js';
import { snowfield } from './snowfield.js';
import { webFloor, webTread } from './nightmare.js';
import { gardenTile } from './garden.js';
import { driftEdge, frostStone, paintRail, railing, railFinish, snowBank, timberTone } from './railings.js';
import { waterCell } from './water.js';
import { borders } from './borders.js';
import { groundBacking, backedBorders } from './ground-backing.js';

export const T = 1.5; // meters per tile
// (a stage set laid over the map takes the map's part of its circle - worldfx.js)
const ofMap = mat => worldFx(mat, 'map');

// ---------------------------------------------------------------------------
// Map grid: tile data + passability (VX Ace rules)
// ---------------------------------------------------------------------------
// A2 table autotiles a tileset left without the counter flag - drawn as a table seen from above like the flagged
// ones, but the 3D view took them for a building: kinds per A2 sheet. 끝나지 않는 다과회's long tea table
// (VXTileA2 #23; the other table kinds of that sheet, 7 / 15 / 31, carry the flag). Only the 3D view reads this
// (isTableTop): talking across a counter keeps to the flag, as in the original
const UNFLAGGED_TABLES = { VXTileA2: [23], TileA2_interior: [15] };

export class MapGrid {
  constructor(map, tileset) {
    this.map = map;
    this.tileset = tileset;
    this.w = map.width;
    this.h = map.height;
    this.data = map.data.data;
    this.flags = tileset.flags.data;
  }
  valid(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; }
  tile(x, y, z) {
    if (!this.valid(x, y)) return 0;
    return this.data[x + y * this.w + z * this.w * this.h] & 0xffff;
  }
  region(x, y) { return this.tile(x, y, 3) >> 8; }
  shadow(x, y) { return this.tile(x, y, 3) & 0x0f; }
  flag(id) { return id >= 0 && id < 8192 ? this.flags[id] & 0xffff : 0; }
  layered(x, y) { return [this.tile(x, y, 2), this.tile(x, y, 1), this.tile(x, y, 0)]; }

  // Game_Map#check_passage (extra: the tiles of events that count as map tiles there, checked first)
  passage(x, y, bit, extra = null) {
    if (!this.valid(x, y)) return false;
    const layers = this.layered(x, y);
    // Ignore only the painted spill on ordinary dry ground. A separate
    // event on that square, a marked region or a lower barrier still wins.
    if (groundStain(layers[0], this.tileset.tileset_names) && !this.region(x, y) &&
        !isWater(layers[2]) && !isWater(layers[1]) && !isWallType(layers[2]) && !isWallType(layers[1]) &&
        (layers[1] || layers[2]) && (this.flag(layers[0]) & F.ALL) === F.ALL) layers.shift();
    for (const id of extra ? extra.concat(layers) : layers) {
      const f = this.flag(id);
      if (f & F.STAR) continue;
      if ((f & bit) === 0) return true;
      if ((f & bit) === bit) return false;
    }
    return false;
  }
  passable(x, y, d, extra = null) { return this.passage(x, y, DIR_BIT[d], extra); }
  anyPassable(x, y) { return this.passable(x, y, 2) || this.passable(x, y, 4) || this.passable(x, y, 6) || this.passable(x, y, 8); }
  checkFlag(x, y, bit) {
    for (const id of this.layered(x, y)) if (this.flag(id) & bit) return true;
    return false;
  }
  isLadder(x, y) { return this.valid(x, y) && this.checkFlag(x, y, F.LADDER); }
  isBush(x, y) { return this.valid(x, y) && this.checkFlag(x, y, F.BUSH); }
  isCounter(x, y) { return this.valid(x, y) && this.checkFlag(x, y, F.COUNTER); }
  // the counter flag only on ground one walks on (a floor the map lets one talk across - 공작 부인의 저택 ６ BOSS's kitchen, 무한음식 ３,
  // 퀸・랜드 ７'s garden): no table there - what blocks the cell is a thing standing on that floor
  counterOnFloorOnly(x, y) {
    if (!this.valid(x, y)) return false;
    const ids = this.layered(x, y).filter(id => id && (this.flag(id) & F.COUNTER));
    return ids.length > 0 && ids.every(id => id >= TILE.A1 && (this.flag(id) & 0xf) === 0);
  }
  // a table or counter for the 3D view: the counter flag, or a table autotile left unflagged (UNFLAGGED_TABLES)
  isTableTop(x, y) {
    if (this.isCounter(x, y)) return true;
    const kinds = UNFLAGGED_TABLES[this.tileset?.tileset_names?.[1]];
    if (!kinds || !this.valid(x, y)) return false;
    for (const z of [0, 1]) {
      const t = this.tile(x, y, z);
      if (t >= 2816 && t < 4352 && kinds.includes(((t - 2816) / 48) | 0)) return true;
    }
    return false;
  }
  isDamage(x, y) { return this.valid(x, y) && this.checkFlag(x, y, F.DAMAGE); }
  terrainTag(x, y) {
    if (!this.valid(x, y)) return 0;
    for (const id of this.layered(x, y)) { const t = this.flag(id) >> 12; if (t > 0) return t; }
    return 0;
  }
}

// ---------------------------------------------------------------------------
// Texture atlas of composited 32x32 tiles (with extruded padding for mipmaps)
// ---------------------------------------------------------------------------
const PAD = 8;
const SLOT = TS + PAD * 2;

class Atlas {
  constructor(frames = 1) {
    this.frames = frames;
    this.index = new Map();
    this.draws = [];
  }
  request(key, drawFn) {
    let i = this.index.get(key);
    if (i === undefined) {
      i = this.draws.length;
      this.index.set(key, i);
      this.draws.push(drawFn);
    }
    return i;
  }
  build() {
    const n = Math.max(1, this.draws.length);
    this.cols = Math.ceil(Math.sqrt(n));
    this.rows = Math.ceil(n / this.cols);
    this.regionW = this.cols * SLOT;
    const c = document.createElement('canvas');
    c.width = this.regionW * this.frames;
    c.height = this.rows * SLOT;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    // each tile is drawn and its edges extruded into the padding on a small canvas, then copied in once
    // (copying a big canvas onto itself is slow, and the atlas of a large map is big)
    const slot = document.createElement('canvas');
    slot.width = SLOT; slot.height = SLOT;
    const sctx = slot.getContext('2d');
    sctx.imageSmoothingEnabled = false;
    for (let f = 0; f < this.frames; f++) {
      this.draws.forEach((fn, i) => {
        sctx.clearRect(0, 0, SLOT, SLOT);
        fn(sctx, PAD, PAD, f);
        sctx.drawImage(slot, PAD, PAD, 1, TS, 0, PAD, PAD, TS);
        sctx.drawImage(slot, PAD + TS - 1, PAD, 1, TS, PAD + TS, PAD, PAD, TS);
        sctx.drawImage(slot, 0, PAD, SLOT, 1, 0, 0, SLOT, PAD);
        sctx.drawImage(slot, 0, PAD + TS - 1, SLOT, 1, 0, PAD + TS, SLOT, PAD);
        ctx.drawImage(slot, f * this.regionW + (i % this.cols) * SLOT, Math.floor(i / this.cols) * SLOT);
      });
    }
    this.canvas = c;
    this.W = c.width; this.H = c.height;
    return c;
  }
  // [u0, vTop, u1, vBottom] (flipY texture coordinates) for frame 0
  uv(i, x0 = 0, y0 = 0, x1 = TS, y1 = TS) {
    const px = (i % this.cols) * SLOT + PAD;
    const py = Math.floor(i / this.cols) * SLOT + PAD;
    return [(px + x0) / this.W, 1 - (py + y0) / this.H, (px + x1) / this.W, 1 - (py + y1) / this.H];
  }
}

// ---------------------------------------------------------------------------
// Geometry accumulator
// ---------------------------------------------------------------------------
class GeoBuf {
  constructor(billboard = false) {
    this.pos = []; this.uv = []; this.col = []; this.nrm = []; this.idx = [];
    this.center = billboard ? [] : null;
    this.n = 0;
  }
  // corners: [[x,y,z] x4] in order TL, BL, BR, TR as seen from the front
  quad(c, uv, shade = [1, 1, 1, 1], normal = [0, 1, 0], center = null) {
    const [u0, vt, u1, vb] = uv;
    const uvs = [[u0, vt], [u0, vb], [u1, vb], [u1, vt]];
    for (let k = 0; k < 4; k++) {
      this.pos.push(c[k][0], c[k][1], c[k][2]);
      this.uv.push(uvs[k][0], uvs[k][1]);
      const s = shade[k];
      this.col.push(s, s, s);
      this.nrm.push(normal[0], normal[1], normal[2]);
      if (this.center) this.center.push(center[0], center[1], center[2]);
    }
    const n = this.n;
    this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    this.n += 4;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nrm, 3));
    if (this.center) g.setAttribute('center', new THREE.Float32BufferAttribute(this.center, 3));
    g.setIndex(this.idx);
    g.computeBoundingSphere();
    return g;
  }
  geometries() {
    if (!this.center && this.n < 2048 * 4) return [this.geometry()];
    const attributes = {
      position: { array: this.pos, itemSize: 3 }, uv: { array: this.uv, itemSize: 2 },
      color: { array: this.col, itemSize: 3 }, normal: { array: this.nrm, itemSize: 3 },
    };
    if (!this.center) return ordinaryGeometryChunks(attributes, this.idx, 32 * T, 2048, true);
    attributes.center = { array: this.center, itemSize: 3 };
    return billboardGeometryChunks(attributes, this.idx, 32 * T, 2048, true);
  }
}

// Shared uniform: viewer (head) position for cylindrical billboards
export const billboardUniforms = { uViewer: { value: new THREE.Vector3() } };

export function makeBillboardMaterial(params) {
  const mat = new THREE.MeshLambertMaterial(params);
  mat.onBeforeCompile = shader => {
    shader.uniforms.uViewer = billboardUniforms.uViewer;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 center;
        uniform vec3 uViewer;`)
      .replace('#include <beginnormal_vertex>', `
        vec2 bbDir = uViewer.xz - (modelMatrix * vec4(center, 1.0)).xz;   // (where the map stands: a looping map moves it)
        float bbLen = length(bbDir);
        bbDir = bbLen > 0.0001 ? bbDir / bbLen : vec2(0.0, 1.0);
        // (told in the map's own axes: a map laid turned - a stage set, stageset.js - still shows its pictures to the viewer)
        bbDir = normalize((vec3(bbDir.x, 0.0, bbDir.y) * mat3(modelMatrix)).xz);
        vec3 objectNormal = vec3(bbDir.x, 0.0, bbDir.y);`)
      .replace('#include <begin_vertex>', `
        vec3 bbRight = vec3(bbDir.y, 0.0, -bbDir.x);
        vec3 transformed = center + bbRight * position.x + vec3(0.0, position.y, 0.0);`);
  };
  mat.customProgramCacheKey = () => 'billboard';
  mat.userData.billboard = true;
  return mat;
}

// ---------------------------------------------------------------------------
// Map building
// ---------------------------------------------------------------------------
const DIRS = { S: [0, 1], N: [0, -1], E: [1, 0], W: [-1, 0] };

export async function loadTilesetImages(tileset) {
  return Promise.all(tileset.tileset_names.map(n => (n ? loadImage('Graphics/Tilesets', n) : null)));
}

export async function buildMapMesh(grid, opts = {}) {
  const furniture = furnitureFloor(grid);
  const market = opts.solidArt ? marketView(furniture.grid, opts.eventPieces) : null;
  const roofs = market ? roofView(market.grid) : null;
  grid = market ? woodFloor(roofs.grid) : furniture.grid;
  const bridgeRails = opts.solidArt ? bridgeSides(grid) : new Map();
  const grates = opts.solidArt ? gratingCells(grid) : new Set();
  if (bridgeRails.size) grid = parapetView(grid, bridgeRails);
  const images = await loadTilesetImages(grid.tileset);
  // The ship maps still use animated water IDs but omit their A1 sheet.
  if (!images[0] && grid.tileset.tileset_names[3] === 'PirateShip-A4') images[0] = await loadImage('Graphics/Tilesets', 'Outside_A1');
  const parWallImg = opts.parallaxWalls && grid.map.parallax_name ? await loadImage('Graphics/Parallaxes', grid.map.parallax_name) : null;
  const drawer = new FoliageTileDrawer(images, grid.flags, grid.tileset.tileset_names);
  // Art connectivity is authored before the forest matte is removed. Using
  // its rendered alpha here splits a crown into separately pivoting fragments.
  const sourceDrawer = new TileDrawer(images, grid.flags);
  const { w, h } = grid;
  const iceWall = opts.solidArt && maskRole(opts.sceneryMapId, grid.tileset.tileset_names[6], 264) === 'igloo wall'
    && grid.tileset.tileset_names[5] === 'World_B';
  // whether the drawing of one tile goes on into the one under it (their touching edges both drawn)
  const scratch = document.createElement('canvas');
  scratch.width = TS; scratch.height = TS * 2;
  const sctx = scratch.getContext('2d', { willReadFrequently: true });
  const connCache = new Map();
  function connected(upperId, lowerId) {
    const key = upperId + ':' + lowerId;
    if (connCache.has(key)) return connCache.get(key);
    sctx.clearRect(0, 0, TS, TS * 2);
    sourceDrawer.draw(sctx, upperId, 0, 0);
    sourceDrawer.draw(sctx, lowerId, 0, TS);
    const a = sctx.getImageData(0, TS - 1, TS, 2).data;
    let both = 0, any = 0;
    for (let i = 0; i < TS; i++) {
      const au = a[i * 4 + 3] > 100, al = a[(TS + i) * 4 + 3] > 100;
      if (au && al) both++;
      if (au || al) any++;
    }
    const res = both >= 6 && both >= any * 0.45;
    connCache.set(key, res);
    return res;
  }
  // an event's tile picture that is the rest of a thing the map draws above it (opts.eventPieces - mapbuild.js: 동화 창고's
  // bookshelves, their tops map tiles, their bottoms events; 퀸・랜드 １'s notice board on its legs): built as the map's own
  // upper-layer piece there - blocking, as the event stands there as characters do - so the thing stands whole, its drawing
  // joined as the 2D draws it (the event's own picture is left out: sprites.js)
  const pieceAt = new Map();
  const joinedEvents = new Map(market?.overlays?.filter(p => p.structure || p.snow).map(p => [p.id, p.tile]));
  for (const [i, p] of opts.eventPieces || []) {
    // An incomplete structure keeps its event graphics. An unrelated
    // tile above a missing piece must not consume the remaining page.
    if (p.overhead || p.snow || p.shadow || p.structure) continue;
    const x = i % w, y = (i / w) | 0;
    if (grid.valid(x, y - 1) && grid.tile(x, y - 1, 2) > 0 && connected(grid.tile(x, y - 1, 2), p.tile)) pieceAt.set(i, p);
  }
  if (pieceAt.size) {
    const under = grid;
    grid = Object.assign(Object.create(under), {
      tile: (x, y, z) => (z === 2 && under.valid(x, y) && pieceAt.has(x + y * w) ? pieceAt.get(x + y * w).tile : under.tile(x, y, z)),
      passage: (x, y, bit, extra) => !(under.valid(x, y) && pieceAt.has(x + y * w)) && under.passage(x, y, bit, extra),
    });
  }
  const flatTiles = opts.flatPictures ? new Set(opts.flatPictures) : null;   // maphints: pictures kept facing south
  // maphints terraces: a terraced town's stairs drawn as floor tiles (their edge pieces too)
  const sideStairTiles = new Set((opts.terraces?.sideStairs || []).map(n => TILE.A5 + n));
  const stairTiles = opts.terraces ? new Set([...opts.terraces.stairs.map(n => TILE.A5 + n), ...sideStairTiles]) : null;
  const onStairTile = (x, y) => !!stairTiles && (stairTiles.has(grid.tile(x, y, 0)) || stairTiles.has(grid.tile(x, y, 1)));

  const staticAtlas = new Atlas(1);
  // a piece of a room's background picture (maphints parallaxWalls), as a tile: [cx, cy] its corner in the picture's pixels, ch
  // how many of its rows (stretched to a tile)
  const parCrop = parWallImg ? (cx, cy, ch = TS) => {
    const i = staticAtlas.request(`PW${cx},${cy.toFixed(2)},${ch.toFixed(2)}`, (ctx, ax, ay) => ctx.drawImage(parWallImg, cx, cy, TS, ch, ax, ay, TS, TS));
    return { atlas: staticAtlas, i };
  } : null;
  const animAtlas = new Atlas(3);
  const anyA1 = ids => ids.some(id => isA1(id));
  const atlasFor = ids => (anyA1(ids) ? animAtlas : staticAtlas);

  // composite request: list of tile ids drawn in order (+ optional shadow bits)
  // opaque: walls get a dark backing, so art with see-through pixels never leaves holes in a wall
  function requestComposite(ids, shadowBits = 0, opaque = false) {
    const vis = ids.filter(isVisible);
    if (!vis.length && !shadowBits) return null;
    const key = (opaque ? 'O' : '') + vis.join(',') + '|' + shadowBits;
    const atlas = atlasFor(vis);
    const i = atlas.request(key, (ctx, x, y, f) => {
      if (opaque) { ctx.fillStyle = 'rgb(24,22,27)'; ctx.fillRect(x, y, TS, TS); }
      for (const id of vis) drawer.draw(ctx, id, x, y, f);
      if (shadowBits) drawer.drawShadow(ctx, shadowBits, x, y);
    });
    return { atlas, i };
  }
  // floor composite draws shadow between lower layers and upper decal (and the shadow drawn under a thing
  // standing on the cell: its foot tile's shadow pixels)
  // edge: what of the ground beside it goes over this one (borders.js)
  function requestFloor(t0, t1, t2, shadowBits, footShadow = 0, edge = null) {
    const lower = [t0, t1].filter(isVisible);
    const upper = isVisible(t2) ? [t2] : [];
    if (!lower.length && !upper.length && !edge) return null;
    const key = 'F' + lower.join(',') + '|' + shadowBits + '|' + upper.join(',') + (footShadow ? '|S' + footShadow : '') + (edge ? '|E' + edge.key : '');
    const atlas = atlasFor(lower.concat(upper));
    const i = atlas.request(key, (ctx, x, y, f) => {
      for (const id of lower) drawer.draw(ctx, id, x, y, f);
      if (edge) ctx.drawImage(edge.canvas, x, y);
      if (shadowBits) drawer.drawShadow(ctx, shadowBits, x, y);
      if (footShadow) ctx.drawImage(shadowPart(footShadow, true), x, y);
      for (const id of upper) drawer.draw(ctx, id, x, y, f);
    });
    return { atlas, i };
  }
  // a shadow drawn on the ground in a tile (RTP style: black, half clear - under a parasol, a tree, a post):
  // with keep, only those pixels; without, the tile without them. Upright, the half-clear black stood up
  // as a solid black board under the thing
  const shadowParts = new Map();
  const isShadowPx = (a, k) => a[k + 3] >= 24 && a[k + 3] <= 200 && a[k] + a[k + 1] + a[k + 2] <= 120;
  function shadowPart(t, keep) {
    const key = t + (keep ? 'k' : 'd');
    if (shadowParts.has(key)) return shadowParts.get(key);
    const c = document.createElement('canvas');
    c.width = c.height = TS;
    const cx = c.getContext('2d', { willReadFrequently: true });
    drawer.draw(cx, t, 0, 0);
    const im = cx.getImageData(0, 0, TS, TS), a = im.data;
    // (on the floor the shadow goes on under the thing's foot: what the foot covers within the shadow's
    // span in each row is shadow too, not a light print of the foot)
    const under = new Uint8Array(TS * TS);
    if (keep) {
      for (let y = 0; y < TS; y++) {
        let x0 = TS, x1 = -1;
        for (let x = 0; x < TS; x++) if (isShadowPx(a, (y * TS + x) * 4)) { x0 = Math.min(x0, x); x1 = x; }
        for (let x = x0 + 1; x < x1; x++) if (a[(y * TS + x) * 4 + 3] > 0 && !isShadowPx(a, (y * TS + x) * 4)) under[y * TS + x] = 1;
      }
    }
    for (let k = 0; k < a.length; k += 4) {
      if (under[k >> 2]) { a[k] = a[k + 1] = a[k + 2] = 0; a[k + 3] = 128; } else if (isShadowPx(a, k) !== keep) a[k + 3] = 0;
    }
    cx.putImageData(im, 0, 0);
    shadowParts.set(key, c);
    return c;
  }
  const shadowCount = new Map();
  const shadowPx = t => {
    if (!isVisible(t) || t >= 1024) return 0;              // B-E tiles only
    if (!shadowCount.has(t)) {
      const c = document.createElement('canvas');
      c.width = c.height = TS;
      const cx = c.getContext('2d', { willReadFrequently: true });
      drawer.draw(cx, t, 0, 0);
      const a = cx.getImageData(0, 0, TS, TS).data;
      let n = 0;
      for (let k = 0; k < a.length; k += 4) if (isShadowPx(a, k)) n++;
      shadowCount.set(t, n);
    }
    return shadowCount.get(t);
  };
  const hasShadow = t => shadowPx(t) >= 48;
  // a tile without the shadow drawn on the ground round what it shows
  function requestBare(t) {
    const i = staticAtlas.request('U' + t, (ctx, x, y) => ctx.drawImage(shadowPart(t, false), x, y));
    return { atlas: staticAtlas, i };
  }
  // an upright picture's tile; its foot on the ground leaves the shadow drawn there to the floor
  function requestUpright(st, tid, r) {
    if (r !== 0 || st.elev || st.onTable || !hasShadow(tid)) return requestComposite([tid]);
    return requestBare(tid);
  }
  // the rows of a tile with something drawn on them (a drawn shadow not counted): [first, after the last]; [0, TS] if none
  const drawnSpanOf = new Map();
  const drawnSpan = t => {
    if (!drawnSpanOf.has(t)) {
      const c = document.createElement('canvas');
      c.width = c.height = TS;
      const cx = c.getContext('2d', { willReadFrequently: true });
      drawer.draw(cx, t, 0, 0);
      const a = cx.getImageData(0, 0, TS, TS).data;
      let first = -1, n = 0;
      for (let k = 0; k < a.length; k += 4) {
        if (a[k + 3] <= 40 || isShadowPx(a, k)) continue;
        const row = (k >> 2) / TS | 0;
        if (first < 0) first = row;
        n = row + 1;
      }
      drawnSpanOf.set(t, first < 0 ? [0, TS] : [first, n]);
    }
    return drawnSpanOf.get(t);
  };
  // the face of lying furniture whose front piece ends part way down its cell: the drawing's last rows - of that piece, and of
  // the piece behind it when the front one is short - moved down to the bottom of the tile, the drawn shadow left out
  function requestFootFace(foot, behind, end) {
    const i = staticAtlas.request('LF' + foot + ',' + behind + ',' + end, (ctx, x, y) => {
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, TS, TS); ctx.clip();
      if (behind) ctx.drawImage(shadowPart(behind, false), x, y - end);
      ctx.drawImage(shadowPart(foot, false), x, y + TS - end);
      ctx.restore();
    });
    return { atlas: staticAtlas, i };
  }
  // plain dark stone tile (used where no wall art exists at all)
  function requestColor(r, g, b) {
    const key = `C${r},${g},${b}`;
    const i = staticAtlas.request(key, (ctx, x, y) => {
      ctx.fillStyle = `rgb(${r},${g},${b})`;
      ctx.fillRect(x, y, TS, TS);
      let seed = r * 31 + g * 17 + b;
      for (let k = 0; k < 90; k++) {
        seed = (seed * 9301 + 49297) % 233280;
        const px = seed % TS; seed = (seed * 9301 + 49297) % 233280;
        const py = seed % TS;
        const d = (seed % 3) - 1;
        ctx.fillStyle = `rgba(${d > 0 ? 255 : 0},${d > 0 ? 255 : 0},${d > 0 ? 255 : 0},0.07)`;
        ctx.fillRect(x + px, y + py, 2, 2);
      }
    });
    return { atlas: staticAtlas, i };
  }

  // a tile's average colour (opaque pixels), brightness and how much of it is drawn
  const tileAvgs = new Map();
  const tileAvg = id => {
    if (tileAvgs.has(id)) return tileAvgs.get(id);
    const c = document.createElement('canvas');
    c.width = c.height = TS;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    drawer.draw(ctx, id, 0, 0, 0);
    const d = ctx.getImageData(0, 0, TS, TS).data;
    let r = 0, g = 0, b = 0, n = 0, maxAlpha = 0;
    for (let k = 0; k < d.length; k += 4) {
      maxAlpha = Math.max(maxAlpha, d[k + 3]);
      if (d[k + 3] > 128) { r += d[k]; g += d[k + 1]; b += d[k + 2]; n++; }
    }
    const avg = n ? { rgb: [r / n, g / n, b / n], lum: (0.299 * r + 0.587 * g + 0.114 * b) / n, cover: n / (TS * TS) } : { rgb: [72, 64, 56], lum: 64, cover: 0 };
    avg.empty = maxAlpha === 0;
    tileAvgs.set(id, avg);
    return avg;
  };

  const idx = (x, y) => x + y * w;
  const valid = (x, y) => grid.valid(x, y);
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const pits = opts.pits || new Set();          // fall zones / jump gaps: rendered as holes
  const gaps = opts.gaps || new Set();          // (the jump gaps among them)

  // ---- upper layer objects: 0 none, 1 flat decal, 2 solid (blocks some direction), 3 star
  const objType = new Uint8Array(w * h);
  const flatCell = new Uint8Array(w * h);
  const basins = opts.solidArt ? gardenBasins(furniture.grid) : new Map();
  for (const i of basins.keys()) flatCell[i] = 1;
  const foliageCell = new Uint8Array(w * h);
  const wardWalk = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const t2 = grid.tile(x, y, 2);
    if (!isVisible(t2)) continue;
    if (opts.solidArt && cabinetToe(grid, x, y, t2)) continue;
    const tread = opts.solidArt && (wardFloor(grid, x, y, t2) || railwaySurface(grid, x, y, t2));
    if (tread === 'transparent train margin') continue;
    if (tread) wardWalk.set(idx(x, y), tread);
    if (opts.solidArt && botanicMargin(grid, x, y, t2)) continue;
    if (opts.solidArt && nurseryMargin(grid, x, y, t2)) continue;
    if (opts.solidArt && treatsMargin(grid, x, y, t2)) continue;
    if (opts.solidArt && lamentMargin(grid, x, y, t2)) continue;
    if (opts.solidArt && carnivalMargin(grid, x, y, t2)) continue;
    if (opts.solidArt && outskirtsArt(grid, x, y, t2)?.startsWith('transparent')) continue;
    if (opts.solidArt && cityMargin(grid, x, y, t2)) {
      flatCell[idx(x, y)] = 1;
      objType[idx(x, y)] = 2; // It is a blocked margin, never overhead door art.
      continue;
    }
    // Paint spills into the floor quad so they disappear and return with it.
    if (groundStain(t2, grid.tileset.tileset_names) || pondSurface(furniture.grid, x, y, t2) ||
        tread || opts.solidArt && (azureSurface(grid, x, y, t2) || silkStain(grid, x, y, t2) === 'blood pool decal' ||
          treatsSurface(grid, x, y, t2) ||
          pageantSurface(grid, x, y, t2) ||
          depthsSurface(grid, x, y, t2) ||
          nurserySurface(grid, x, y, t2) ||
          marinaSurface(grid, x, y, t2) ||
          frostlineSurface(grid, x, y, t2) ||
          heartwaySurface(grid, x, y, t2) ||
          wildwoodSurface(grid, x, y, t2) ||
          thicketSurface(grid, x, y, t2) ||
          expressSurface(grid, x, y, t2) ||
          gourdSurface(grid, x, y, t2) ||
          officeRug(grid, x, y, t2) || courtSurface(grid, x, y, t2) ||
          wardArt(grid, x, y, t2) === 'street litter') ||
        opts.solidArt && millSurface(grid, x, y, t2) && !isWallType(grid.tile(x, y, 0))) {
      flatCell[idx(x, y)] = objType[idx(x, y)] = 1;
      continue;
    }
    foliageCell[idx(x, y)] = isFoliageTile(t2, grid.tileset.tileset_names) || grid.tileset.trees?.has(t2) || (opts.solidArt && isTreeCell(t2, grid.tileset.tileset_names)) ? 1 : 0;   // (trees: a tileset of the mod's own names them - sandbox-map.js)
    const f = grid.flag(t2);
    if (f & F.STAR) objType[idx(x, y)] = 3;
    else if ((f & F.ALL) !== 0) objType[idx(x, y)] = 2;
    else objType[idx(x, y)] = 1;
  }

  // ---- solid cells ----------------------------------------------------------------
  //  1 = A3/A4 wall autotile block
  //  2 = "mass": other sizeable impassable areas (buildings drawn with B-E tiles, cliffs, shelves)
  //  3 = "void": untiled black cells next to walkable floor (RPG Maker's black ceiling)
  const SOLID_WALL = 1, SOLID_MASS = 2, SOLID_VOID = 3, SOLID_RAIL = 4, SOLID_LOW = 5, MAX_MASS = 6;
  // a shown water / sky parallax is what the empty cells are (a river under a bridge, sky under
  // floating ground): those cells stay open and the parallax lies below as water or sky
  const pname0 = grid.map.parallax_name || '';
  const parShown = !!(pname0 && grid.map.parallax_show && !/^yuka/i.test(pname0));
  // (異次元 'ijigen' - the void round 병든 시계탑 1's walkways - is open below like a sky: its railings stay railings,
  // not tall walls that made the walkways deep corridors)
  // (maphints.js openSky: a background named otherwise that is the sky round the map and the land far below - 병든 시계탑 3's
  // town at night)
  const parKind = !parShown ? '' : opts.openSky ? 'sky' : /water|sea|river|lake|海|水|川|湖/i.test(pname0) ? 'water' : /sky|cloud|空|雲|ijigen|異次元/i.test(pname0) ? 'sky' : '';
  const openVoid = !!parKind;
  // an "Ocean" backdrop (RTP Ocean1-3: a sky over the sea, seen past the edge of a seaside map): the untiled
  // cells are that view, not the black ceiling - they are not walled in; its sea lies under them
  // The wrecks use bare map space between hulls, without an ocean
  // panorama. Recognize their cropped masts and original water sheet.
  const wreckSea = !pname0 && grid.tileset.tileset_names[0] === 'VXTileA1' &&
    market?.pieces.some(p => p.style === 'deckLookout');
  const oceanView = wreckSea || parShown && /ocean/i.test(pname0);
  let OPEN_LEVEL = parKind === 'water' ? -0.45 : -8;     // tiles (re-based on the lowest shore below)
  const PARAPET = 0.5;                                  // cliff walls rise this far above the upper floor
  const empty = new Uint8Array(w * h);
  const solid = new Uint8Array(w * h);
  const pit = new Uint8Array(w * h);
  const wallKind = new Int16Array(w * h).fill(-1);
  const isSide = new Uint8Array(w * h);
  for (const i of pits) if (i >= 0 && i < w * h) pit[i] = 1;
  // a wall top / roof is "passable" in RPG Maker when its edges only stop you walking off it, a wall
  // face when a decoration drawn on it is: when the player can never get there (opts.reach: the cells
  // they can walk to), it is a solid wall
  const reach = opts.reach || null;
  const offLimits = i => !!reach && !reach[i] && !pit[i];
  // cells drawn with wall tiles that are a floor (maphints.js wallFloors: 리델 묘지 １'s long stairs, drawn with building tiles,
  // the way down their middle): built as floor - their heights from the floors hint - not walls
  const wallFloor = new Uint8Array(w * h);
  for (const [x0, y0, x1, y1] of opts.wallFloors || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (valid(x, y)) wallFloor[idx(x, y)] = 1;
  // Original lifts carry the player through a blocked rock shaft. Open only
  // its presentation; MapGrid's native passage remains unchanged.
  const liftCell = new Uint8Array(w * h);
  const lifts = (opts.lifts || []).filter(lift => Number.isInteger(lift.x) && Number.isInteger(lift.yTop) && Number.isInteger(lift.yBottom)
    && lift.yTop < lift.yBottom && valid(lift.x, lift.yTop) && valid(lift.x, lift.yBottom));
  for (const lift of lifts) {
    const topOpen = grid.anyPassable(lift.x, lift.yTop);
    for (let y = lift.yTop; y <= lift.yBottom; y++) for (let x = lift.x - 2; x <= lift.x + 2; x++) {
      if (!valid(x, y)) continue;
      const end = y === lift.yBottom || y === lift.yTop && topOpen, open = grid.anyPassable(x, y);
      if (end ? open : !open) { liftCell[idx(x, y)] = end ? 2 : 1; wallFloor[idx(x, y)] = 1; }
    }
  }
  // a slide down the screen at the player's own pace (mapanalysis.js falls: slide - 피눈물 웅덩이's blood stream down its
  // cliff): the cells it is carried through, from its own down to the floor it comes onto, are a chute - floor sloping from
  // the floor it is left from (the cell above) down to that one (its heights once the floors' heights are known: below),
  // never a hole to drop into; the cliff on either side of it stays
  const chuteCell = new Uint8Array(w * h);
  const chutes = [];
  for (const f of opts.falls || []) {
    if (!f.slide || f.dir !== 1 || !valid(f.x, f.y - 1)) continue;
    const cells = [];
    for (let k = 0; k < f.n && valid(f.x, f.y + k) && !(k > 0 && grid.anyPassable(f.x, f.y + k)); k++) cells.push(idx(f.x, f.y + k));
    if (!cells.length || !valid(f.x, f.y + cells.length)) continue;
    for (const j of cells) { chuteCell[j] = 1; wallFloor[j] = 1; }
    chutes.push({ top: idx(f.x, f.y - 1), cells, bottom: idx(f.x, f.y + cells.length) });
  }
  const raisedTop = new Uint8Array(w * h);
  // the top half of a door drawn two rows tall (maphints.js doorTops): a cell of the wall beside it, drawn as itself
  const doorTop = new Set((opts.doorTops || []).filter(([x, y]) => valid(x, y)).map(([x, y]) => idx(x, y)));
  // The walkable stair art overrides wall autotiles even when the player
  // entered on a different landing. The source grid still owns passage.
  for (const i of wardWalk.keys()) if (!doorTop.has(i) && !pit[i]) wallFloor[i] = 1;
  // An event bridge crosses a playable street. Follow its painted ends
  // only as far as the contiguous boards run, keeping the masonry below.
  const abutments = new Set(), winterSpans = [], winterDeck = new Set(), rims = new Map();
  const parapetSupports = new Set(), modelFeet = new Set(), boardFloor = new Set(), parallaxFeet = new Set();
  const lookoutDeck = new Set();
  const pondDrops = new Set(), quayFeet = new Set();
  for (const p of market?.pieces || []) {
    // The vertical pond lip belongs to the upper terrace. Removing the
    // painted barrier must not join its elevation to the lower pool.
    if (p.style === 'pondCurb' && p.pose === 245) pondDrops.add(idx(...p.anchor));
    if (p.style === 'quayArch') for (const cell of p.feet) quayFeet.add(idx(...cell));
    // The crow's nest sits on a black cutaway drawn above the cabin.
    // Follow just its connected roof, retaining the solid deck height
    // and the wall faces (including portholes) underneath each section.
    if (p.style === 'watchBasket' && grid.tileset.tileset_names[3] === 'VXTileA4') {
      const pendingDeck = [p.anchor];
      while (pendingDeck.length) {
        const [a, b] = pendingDeck.pop();
        if (!valid(a, b) || lookoutDeck.has(idx(a, b))) continue;
        const kind = autotileKind(grid.tile(a, b, 0));
        if (kind !== 97 && kind !== 105) continue;
        lookoutDeck.add(idx(a, b));
        for (const [dx, dy] of N4) pendingDeck.push([a + dx, b + dy]);
      }
    }
    if (p.foundation && !p.onLedge) for (const foot of p.feet) {
      const i = idx(...foot);
      modelFeet.add(i);
      // The board is still a floor after the only visible drawing
      // is consumed. The shop's blocked sweet supplies its own volume.
      if (p.style === 'jellyBean' && isAuthoredFloorAutotile(grid.tile(...foot, 0), grid.tileset.tileset_names) &&
          !grid.tile(...foot, 1) && !doorTop.has(i)) wallFloor[i] = 1;
    }
    if (p.boardFloor) for (const cell of p.cells) boardFloor.add(idx(...cell));
    if (p.parallaxFloor) for (const foot of p.feet) parallaxFeet.add(idx(...foot));
    if (p.foundation && !p.fieldProp) {
      // A star tile can span a real wall, including a raised doorway.
      for (const cell of p.cells) parapetSupports.add(idx(...cell));
    } else if (p.onLedge && p.style === 'snowBaluster')
      for (const foot of p.feet) parapetSupports.add(idx(...foot));
    if (p.style === 'frostRail') {
      const i = idx(...p.anchor);
      if (!rims.has(i)) rims.set(i, []);
      rims.get(i).push(idx(...p.feet[0]));
    }
  }
  for (const p of market?.pieces || []) {
    if (p.style !== 'snowSpan' && p.style !== 'snowWalk') continue;
    const ends = [];
    const south = p.feet[0][1] + 1;
    for (const d of [-1, 1]) {
      const start = d === 1 ? south : south - p.depth - 1;
      for (let y = start; valid(p.x, y) && market.boards.has(idx(p.x, y)); y += d) {
        const i = idx(p.x, y);
        // A reachable end is a floor even when the other end is on a roof.
        if (!offLimits(i)) break;
        abutments.add(i);
        ends.push(i, ...(rims.get(i) || []));
      }
    }
    if (ends.length) winterSpans.push({ ends, support: idx(p.feet[0][0], south),
      overlap: p.cells.map(([x, y]) => idx(x, y)) });
  }
  for (const [i, sheet] of market?.boards || []) {
    if (![winterBoards, castleSheetName].includes(grid.tileset.tileset_names[sheet]) || doorTop.has(i)) continue;
    if (offLimits(i) && !rims.has(i)) abutments.add(i);
    if (abutments.has(i)) continue;
    for (const k of [i, ...(rims.get(i) || [])]) {
      winterDeck.add(k);
      wallFloor[k] = 1;
    }
  }
  const wallBeside = (x, y) => {
    for (const dx of [-1, 1]) {
      if (!valid(x + dx, y)) continue;
      const a = grid.tile(x + dx, y, 1), b = grid.tile(x + dx, y, 0);
      if (isWallType(a)) return a;
      if (isWallType(b)) return b;
    }
    return 0;
  };
  // a floor drawn with wall-side tiles the map lets one walk on (무한음식 ２●'s shop: checkered, all of it): a cell of it only
  // a thing drawn over it stops one on - a candy lying there - is that floor with the thing on it, not a pillar of the floor's
  // checks with the candy on its top. (its own tile passable every way, the thing drawn - not a clear tile that only stops one -
  // and two or more cells round it walked on of such tiles - got to: a wall's face the map lets one through, out of reach, with
  // a barred window drawn on it, is a wall - 정신병원 ３; a thing by itself: no cell beside it stopped by more of a drawing -
  // 퀸・랜드's dark doorway, three cells wide, stays whole)
  const sideFloor = (x, y, wt) => {
    if (!isWallSide(wt) || (grid.flag(wt) & (F.ALL | F.STAR)) || objType[idx(x, y)] !== 2 || !(tileAvg(grid.tile(x, y, 2)).cover > 0)) return false;
    let n = 0;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (!valid(nx, ny)) continue;
      if (!grid.anyPassable(nx, ny) && objType[idx(nx, ny)] === 2) return false;      // (a piece of something bigger drawn there)
      if (grid.anyPassable(nx, ny) && !offLimits(idx(nx, ny)) && (isWallSide(grid.tile(nx, ny, 0)) || isWallSide(grid.tile(nx, ny, 1)))) n++;
    }
    return n >= 2;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    const t0 = grid.tile(x, y, 0), t1 = grid.tile(x, y, 1), t2 = grid.tile(x, y, 2);
    if (!isVisible(t0) && !isVisible(t1) && !isVisible(t2)) {
      // These pebbles and shale were the only visible tiles over the
      // painted floor. Keep their support without filling nearby voids.
      if (!parallaxFeet.has(i)) empty[i] = 1;
      continue;
    }
    const wt = isWallType(t1) ? t1 : isWallType(t0) ? t0 : doorTop.has(i) ? wallBeside(x, y) : 0;
    // A blocking tree on an otherwise walkable riverbank isn't a cliff.
    const bankProp = opts.solidArt && !t1 && isWallTop(t0) && !(grid.flag(t0) & (F.STAR | F.ALL)) &&
      !doorTop.has(i) && (isTreeCell(t2, grid.tileset.tileset_names) ||
        // A parapet needs the full wall beneath it even after the
        // painting has been replaced by an independently cuttable rail.
        (!t2 && !parapetSupports.has(i) && furniture.grid.tile(x, y, 2) && !market.grid.tile(x, y, 2)));
    if (wt && !bankProp && !wallFloor[i] && (!grid.anyPassable(x, y) || offLimits(i) || doorTop.has(i)) && !(!grid.anyPassable(x, y) && sideFloor(x, y, wt))) {
      if (grid.anyPassable(x, y)) raisedTop[i] = 1;
      solid[i] = SOLID_WALL;
      const k = autotileKind(wt);
      if (isWallSide(wt)) { isSide[i] = 1; wallKind[i] = k; } else wallKind[i] = k + 8;
    }
  }
  for (const [i, panel] of roofs?.panels || []) {
    if (panel.wall && !empty[i] && !pit[i] && !solid[i]) solid[i] = SOLID_WALL;
  }
  // under an open sky (maphints.js openSky) a cell drawn with nothing but a clear tile is air like the untiled ones: walked on
  // where the original lets you (병든 시계탑 3's bridge nobody can see), fallen through where it drops - nothing is drawn there
  // or under it
  const clear = new Uint8Array(w * h);
  if (opts.openSky) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ids = [0, 1, 2].map(z => grid.tile(x, y, z)).filter(isVisible);
    if (ids.length && ids.every(t => tileAvg(t).cover === 0)) clear[idx(x, y)] = 1;
  }
  // A fully transparent, blocked marker over a river still shows the water in
  // 2D. It is not a building with opaque backing. Keep original passage flags;
  // only remove invented geometry after successfully reading the source art.
  const readableTile = t => !!images[t >= TILE.A4 ? 3 : t >= TILE.A3 ? 2 : t >= TILE.A2 ? 1 : t >= TILE.A1 ? 0 : t >= TILE.A5 ? 4 : 5 + Math.floor(t / 256)];
  if (parKind === 'water') for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (pit[i] || grid.anyPassable(x, y)) continue;
    const ids = [0, 1, 2].map(z => grid.tile(x, y, z)).filter(isVisible);
    // An animated frame may be blank before its later frames appear. Only
    // nonanimated, completely clear source tiles establish an empty marker.
    if (!ids.length || !ids.every(t => !isA1(t) && readableTile(t) && tileAvg(t).empty)) continue;
    empty[i] = 1; solid[i] = 0; isSide[i] = 0; wallKind[i] = -1; raisedTop[i] = 0;
  }
  // over an open void, impassable upper-layer tiles with nothing under them are railings / bridge edges
  if (openVoid) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (solid[i] || empty[i] || grid.anyPassable(x, y)) continue;
    if (isVisible(grid.tile(x, y, 0)) || isVisible(grid.tile(x, y, 1)) || !isVisible(grid.tile(x, y, 2))) continue;
    solid[i] = SOLID_RAIL;
  }
  // ... and so are those drawn on a walkway's edge over its floor, the void (or such a railing) right beyond and
  // the way on the other side: the upper tile blocks, the floor under it would not - in runs of 3 or more (one or two
  // such cells are a post or a sign by the water, left as they were). (병든 시계탑 1: its walkways' south railings
  // stood as tall walls)
  if (openVoid) {
    const edgeRail = new Set();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = idx(x, y);
      if (solid[i] || empty[i]) continue;
      const t2 = grid.tile(x, y, 2), t1 = grid.tile(x, y, 1), low = isVisible(t1) ? t1 : grid.tile(x, y, 0);
      if (!isVisible(t2) || !isVisible(low) || (grid.flag(t2) & 0xf) !== 0xf || (grid.flag(low) & 0xf) === 0xf) continue;
      const beyond = ([dx, dy]) => valid(x + dx, y + dy) && (empty[idx(x + dx, y + dy)] || solid[idx(x + dx, y + dy)] === SOLID_RAIL) && valid(x - dx, y - dy) && grid.anyPassable(x - dx, y - dy);
      if (N4.some(beyond)) edgeRail.add(i);
    }
    const seen = new Set();
    for (const i0 of edgeRail) {
      if (seen.has(i0)) continue;
      const run = [i0];
      seen.add(i0);
      for (let k = 0; k < run.length; k++) {
        const x = run[k] % w, y = (run[k] / w) | 0;
        for (const [dx, dy] of N4) {
          const j = valid(x + dx, y + dy) ? idx(x + dx, y + dy) : -1;
          if (j >= 0 && edgeRail.has(j) && !seen.has(j)) { seen.add(j); run.push(j); }
        }
      }
      if (run.length >= 3) for (const j of run) solid[j] = SOLID_RAIL;
    }
  }
  const balustrades = opts.solidArt ? courtRails(grid) : new Map();
  const crossings = opts.solidArt ? stoneCrossings(grid) : new Map();
  const mineDecks = new Set();
  if (opts.solidArt && (grid.tileset.tileset_names.includes('Dungeon_B') || grid.tileset.tileset_names.includes('evilcastle_C'))) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t = grid.tile(x, y, 2), names = grid.tileset.tileset_names;
      if (!isBridgeDeckTile(t, names) || !grid.anyPassable(x, y)) continue;
      const sheet = names[5 + (t >> 8)];
      if (sheet === 'Dungeon_B' && (t & 255) === 33) mineDecks.add(idx(x, y));
      if (sheet === 'evilcastle_C') crossings.set(idx(x, y), 1);
    }
  }
  for (const [i, rail] of balustrades) {
    if (bridgeRails.has(i) || pit[i] || empty[i] || doorTop.has(i) || wallFloor[i] ||
        (rail.raised ? solid[i] !== SOLID_WALL : solid[i] && solid[i] !== SOLID_RAIL)) {
      balustrades.delete(i);
      continue;
    }
    if (!rail.raised) {
      rail.low = solid[i] === SOLID_RAIL;
      solid[i] = SOLID_RAIL;
    }
  }
  for (const i of bridgeRails.keys()) {
    if (pit[i] || empty[i]) { bridgeRails.delete(i); continue; }
    solid[i] = SOLID_RAIL;
    isSide[i] = 0;
    wallKind[i] = -1;
  }
  // a drop the map draws black beside a walkway (maphints.js abyss): kept open, not walled in like the black
  // ceiling. Wall faces drawn in it right under a floor (that floor's foundation, seen from the front) leave the
  // floor plan and hang below the floor's edge (hangArt: the cell whose drawing they show)
  const abyss = new Uint8Array(w * h), abyssLo = new Float32Array(w * h), hangArt = new Uint8Array(w * h);
  let anyAbyss = false;
  // ('hang' after the depth: a chasm drawn from the side - H루트 탈출２'s pillars, jumped from top to top: every cell nobody walks on
  // is the drop - the clear tiles that show only the background, and what is drawn in the gaps - but what the drawing shows under
  // a walkable top, its foundation seen from the front (a pillar under each top, an island's rock under its top), hangs below
  // that top as deep as it is drawn, on every side of it: hangTop, the top it hangs from)
  const hangMode = new Uint8Array(w * h), hangTop = new Int32Array(w * h).fill(-1), gapTop = new Int32Array(w * h).fill(-1);
  const drawnAt = (x, y) => [0, 1, 2].some(z => { const t = grid.tile(x, y, z); return isVisible(t) && tileAvg(t).cover > 0; });
  const topOver = (x, y) => {
    for (let yy = y - 1; yy >= 0; yy--) {
      if (grid.anyPassable(x, yy)) return yy;
      if (!drawnAt(x, yy)) return -1;
    }
    return -1;
  };
  // ('all' after the depth: whatever else is there that nobody can reach too - 퀸・랜드's approach: the black round the bridge to
  // the castle, drawn with wall-top tiles, stood as walls along it with the balloons on their tops)
  for (const [x0, y0, x1, y1, depth = 6, all] of opts.abyss || []) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!valid(x, y)) continue;
      const i = idx(x, y);
      if (all === 'hang') {
        if (grid.anyPassable(x, y)) continue;
        const top = drawnAt(x, y) ? topOver(x, y) : -1;
        if (top >= 0) { hangArt[i] = 1; hangTop[i] = idx(x, top); }
        hangMode[i] = 1;
        objType[i] = 0;                                  // (what is drawn there hangs with the foundation, never stands up)
      } else if (all === 'all' && offLimits(i) && !pit[i]) { /* taken below */ }
      else if (solid[i] === SOLID_WALL && isSide[i] && !grid.anyPassable(x, y)) { hangArt[i] = 1; }
      else if (!empty[i]) continue;
      solid[i] = 0; empty[i] = 1; isSide[i] = 0; wallKind[i] = -1; raisedTop[i] = 0;
      abyss[i] = 1; abyssLo[i] = -depth; anyAbyss = true;
    }
  }
  // (what is drawn in a gap between two foundations at the same depth - a rock drawn across a gap, in front of the pillars either
  // side of it - hangs there with them, on their front)
  for (let i = 0; i < w * h; i++) {
    if (!hangMode[i] || hangArt[i]) continue;
    const x = i % w, y = (i / w) | 0;
    if (!drawnAt(x, y)) continue;
    for (const dx of [-1, 1]) {
      const j = valid(x + dx, y) ? idx(x + dx, y) : -1;
      if (j >= 0 && hangArt[j] && hangTop[j] >= 0) { gapTop[i] = hangTop[j]; break; }
    }
  }
  // water (lava, swamp) is what shows: ground drawn over a water base (a fence, a hedge, rocks) is not
  // water, unless it is dark (a moat, an abyss painted over the water)
  const isWaterTop = (x, y) => {
    const t0 = grid.tile(x, y, 0), t1 = grid.tile(x, y, 1);
    if (!isVisible(t1) || isA1(t1)) return isA1(isVisible(t1) ? t1 : t0);
    return isA1(t0) && tileAvg(t1).lum < 50;
  };
  // hand-made ledges (maphints.js lips): kept out of the masses, low blocks below
  const lipH = new Float32Array(w * h).fill(NaN);
  for (const [x0, y0, x1, y1, hh] of opts.lips || []) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (valid(x, y) && !empty[idx(x, y)] && !solid[idx(x, y)] && !grid.anyPassable(x, y)) lipH[idx(x, y)] = hh;
  }
  // things in a row along a wall's foot (maphints.js props): each its own picture, never part of a block
  const propCell = new Uint8Array(w * h);
  // Do not extrude another solid behind a freestanding timber model.
  // Keep real roofs and the original movement grid independent of its art.
  const exposed = new Set();
  for (const piece of market?.pieces || []) for (const [x, y] of piece.feet) {
    if (piece.flatBase) propCell[idx(x, y)] = 1;
    if (!grid.tile(x, y, 0) && !grid.tile(x, y, 1)) exposed.add(idx(x, y));
  }
  for (const [x0, y0, x1, y1] of opts.props || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (valid(x, y)) propCell[idx(x, y)] = 1;
  // (and what blocks a floor carrying the counter flag - grid.counterOnFloorOnly: the cauldrons and bottles stood on blocks of
  // floor as on tables)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!grid.anyPassable(x, y) && grid.counterOnFloorOnly(x, y)) propCell[idx(x, y)] = 1;
  // a flight drawn side-on (maphints floors with 'x'): steps a cell at a time, its drawing (the steps, the banister, the side
  // under it) lying on them - standing up, its pieces stood about the steps as boards; the cells nobody walks on are steps
  // too (the stair's side), never a block
  for (const [x0, y0, x1, y1, , , axis] of opts.floorHints || []) {
    if (axis === 'x') for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (valid(x, y)) flatCell[idx(x, y)] = 1;
  }
  for (let i = 0; i < w * h; i++) if (wallFloor[i]) flatCell[i] = 1;
  // ground nobody walks on, drawn as ground (maphints.js mounds: { a2: [A2 kinds], height } - 포자의 숲's thickets round its paths,
  // the mushrooms growing on them): a low bed of that ground, what grows on it standing on its top - not a block of the
  // ground's own art with the mushrooms painted on its faces
  const moundCell = new Uint8Array(w * h);
  const moundH = opts.mounds?.height ?? 0.35;
  if (opts.mounds?.a2?.length) {
    const kinds = new Set(opts.mounds.a2.map(k => 16 + k));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const t0 = grid.tile(x, y, 0), t1 = grid.tile(x, y, 1);
      const ground = isA2(t1) ? t1 : isA2(t0) ? t0 : 0;
      if (ground && kinds.has(autotileKind(ground)) && !grid.anyPassable(x, y)) moundCell[idx(x, y)] = 1;
    }
  }
  // furniture drawn from above (lying.js: beds, tables, coffins, bathtubs): lies as a low block (below), never part of a
  // mass - beds side by side along a wall, a bed maze (혼돈 던전 １), beds in the void round 크리미아 간호 묘지 ３－１ stood as
  // walls with the blankets on their faces
  const lyingTile = new Set();
  for (let t = 0; t < 1024; t++) {
    if (isLyingTile(t, grid.tileset.tileset_names)) lyingTile.add(t);
  }
  const cand = new Uint8Array(w * h);
  // (maphints solids: cells the map leaves walkable or draws as water that are part of a block - a facade's columns drawn
  // with an animated tile, a garland down it - kept in the block, not a slit in it)
  const forcedSolid = new Uint8Array(w * h);
  for (const [x0, y0, x1, y1] of opts.solids || []) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (valid(x, y)) forcedSolid[idx(x, y)] = 1;
  // cliffs painted on ground all at one level (maphints.js highGround { from: [x, y], height } - 하얀 성시 ３－１ BOSS: snow
  // plateaus round a canyon, their rock faces B-E tiles on the same ground): the ground a walk from (x, y) never gets to is
  // the plateaus' top, `height` tiles up, and a run of cells nobody walks through drawn straight down from its edge to lower
  // ground is a cliff's face - a block up to that top, its drawing on its front (the faces stood about as boards, the
  // plateaus as flat as the canyon). What nobody walks on elsewhere (a tree, a rock) goes with the ground round it
  const highG = new Uint8Array(w * h), cliffFace = new Uint8Array(w * h), faceUp = new Int32Array(w * h).fill(-1);
  const hg = opts.highGround?.from && opts.highGround.height > 0 ? opts.highGround : null;
  let faceArt = null;
  if (hg) {
    const lowG = new Uint8Array(w * h);
    const [fx, fy] = hg.from;
    const q = valid(fx, fy) ? [idx(fx, fy)] : [];
    for (const k of q) lowG[k] = 1;
    while (q.length) {
      const k = q.pop(), x = k % w, y = (k / w) | 0;
      for (const [d, dx, dy] of [[2, 0, 1], [4, -1, 0], [6, 1, 0], [8, 0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (!valid(nx, ny) || lowG[idx(nx, ny)] || !grid.passable(x, y, d) || !grid.passable(nx, ny, 10 - d)) continue;
        lowG[idx(nx, ny)] = 1;
        q.push(idx(nx, ny));
      }
    }
    const ground = i => !solid[i] && !empty[i] && !pit[i];
    const walked = i => grid.anyPassable(i % w, (i / w) | 0);
    for (let i = 0; i < w * h; i++) if (ground(i) && !lowG[i] && walked(i)) highG[i] = 1;
    for (let x = 0; x < w; x++) for (let y = 1; y < h; y++) {
      const up = idx(x, y - 1);
      if (!highG[up]) continue;
      let y1 = y;
      while (y1 < h && y1 - y < 4 && ground(idx(x, y1)) && !walked(idx(x, y1)) && !isWaterTop(x, y1)) y1++;
      if (y1 === y || y1 >= h || !ground(idx(x, y1)) || highG[idx(x, y1)] || (!walked(idx(x, y1)) && !isWaterTop(x, y1))) continue;
      for (let yy = y; yy < y1; yy++) { cliffFace[idx(x, yy)] = 1; faceUp[idx(x, yy)] = up; solid[idx(x, yy)] = SOLID_MASS; }
    }
    const side = new Int8Array(w * h);                    // 1 up, -1 down
    for (let i = 0; i < w * h; i++) if (ground(i) && walked(i)) side[i] = highG[i] ? 1 : -1;
    for (let pass = 0; pass < 12; pass++) {
      const next = [];
      for (let i = 0; i < w * h; i++) {
        if (side[i] || !ground(i)) continue;
        let up = 0, down = 0;
        for (const [dx, dy] of N4) {
          const x = (i % w) + dx, y = ((i / w) | 0) + dy;
          if (valid(x, y)) { const s = side[idx(x, y)]; if (s > 0) up++; else if (s < 0) down++; }
        }
        if (up || down) next.push([i, down ? -1 : 1]);
      }
      if (!next.length) break;
      for (const [i, s] of next) side[i] = s;
    }
    for (let i = 0; i < w * h; i++) if (side[i] > 0) highG[i] = 1;
    // the face as the map draws it most (its tiles from the foot up): the plateau's other sides, where the map draws none,
    // are that rock too
    const runs = new Map();
    for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
      if (!cliffFace[idx(x, y)] || (y > 0 && cliffFace[idx(x, y - 1)])) continue;
      const ids = [];
      for (let yy = y; valid(x, yy) && cliffFace[idx(x, yy)]; yy++) ids.unshift(grid.tile(x, yy, 2));
      const key = ids.join(',');
      runs.set(key, (runs.get(key) || 0) + 1);
    }
    let most = 0;
    for (const [key, n] of runs) if (n > most) { most = n; faceArt = key.split(',').map(Number); }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (forcedSolid[i] && !solid[i] && !empty[i]) { pit[i] = 0; cand[i] = 1; continue; }
    // Touching tree crowns form large blocked components too. Their original
    // alpha silhouettes remain upright pictures, even over impassable grass;
    // the component's size must not turn them into backed cubic wall faces.
    if (solid[i] || empty[i] || pit[i] || propCell[i] || flatCell[i] || moundCell[i] || foliageCell[i] || grid.anyPassable(x, y)) continue;
    if (lyingTile.has(grid.tile(x, y, 2))) continue;
    // A paired castle wall over a moat still has solid masonry. Keep the
    // water classification underneath it for the exposed bank after damage.
    if (isWaterTop(x, y)) {
      const t = grid.tile(x, y, 2), names = grid.tileset.tileset_names;
      const sheet = names[5 + (t >> 8)];
      const hull = t && names[5] === 'PirateShipInsideE' && districtCourse(sheet, t) === 'hull';
      if (!opts.solidArt || !(hull || cityFort(names, t) || riverHouse(grid, x, y, t) ||
          winterMasonry(sheet, t) || cavernFace(sheet, t))) continue;
    }
    if (grid.isTableTop(x, y) && !(opts.solidArt && shopRoof(grid, x, y)) || !Number.isNaN(lipH[i])) continue;
    if (onStairTile(x, y)) continue;                     // (a stair's edge piece goes with its stairs)
    cand[i] = 1;
  }
  const compSize = new Int32Array(w * h);
  {
    const seen = new Uint8Array(w * h);
    for (let s = 0; s < w * h; s++) {
      if (!cand[s] || seen[s]) continue;
      const cells = [];
      const q = [s];
      seen[s] = 1;
      let minx = w, maxx = -1, hasObj = false, touches = false;
      while (q.length) {
        const j = q.pop();
        cells.push(j);
        const x = j % w, y = (j / w) | 0;
        if (x < minx) minx = x;
        if (x > maxx) maxx = x;
        if (objType[j] === 2 || objType[j] === 3 || modelFeet.has(j)) hasObj = true;
        for (const [dx, dy] of N4) {
          const nx = x + dx, ny = y + dy;
          if (!valid(nx, ny)) { touches = true; continue; }
          const k = idx(nx, ny);
          if (solid[k] === SOLID_WALL || empty[k]) touches = true;
          // The quay drawing originally joined the narrow cloister wall
          // beside it. Count its blocked feet for terrace fitting only.
          // Otherwise the upper street height floods across the beach.
          if (quayFeet.has(k)) {
            minx = Math.min(minx, nx);
            maxx = Math.max(maxx, nx);
          }
          if (cand[k] && !seen[k]) { seen[k] = 1; q.push(k); }
        }
      }
      const n = cells.length, bw = maxx - minx + 1;
      // small free-standing props (tables, barrels, statues) stay as standees
      const isMass = !hasObj || n >= 16 || (n >= 4 && touches && bw >= 2);
      if (isMass) for (const j of cells) { solid[j] = SOLID_MASS; compSize[j] = n; }
    }
  }
  const town = roofs && cityMaterials(grid.tileset.tileset_names);
  const fitRoofs = roofs && !opts.sideView && !opts.terraces && !opts.highGround && !opts.caps && !opts.tops && !opts.parallaxWalls;
  if (fitRoofs) {
    // Small blocked tower bases sometimes look like a single prop or
    // mound. Retain their masonry so the matched roof has a support.
    const winter = grid.tileset.tileset_names.indexOf('雪国 (1)', 5);
    if (winter >= 5) for (let i = 0; i < w * h; i++) {
      if (solid[i] || !(cand[i] || moundCell[i]) || pit[i] || empty[i] || flatCell[i] || doorTop.has(i)) continue;
      const tile = grid.tile(i % w, Math.floor(i / w), 2);
      if (5 + (tile >> 8) !== winter || !winterMasonry('雪国 (1)', tile)) continue;
      solid[i] = SOLID_MASS;
      compSize[i] = 1;
    }
    roofs.quadTips = quadRoofs(grid, roofs.panels, i =>
      !empty[i] && !pit[i] && !doorTop.has(i) && (solid[i] === SOLID_MASS || solid[i] === SOLID_WALL));
    roofs.villageTips = villageRoofs(grid, roofs.panels, i =>
      !empty[i] && !pit[i] && !doorTop.has(i) && !balustrades.has(i));
    for (const [i, p] of roofs.panels) if (p.run.rural && !solid[i]) {
      solid[i] = SOLID_MASS;
      compSize[i] = p.run.cells.length;
    }
    roofs.snowTips = snowHouses(grid, roofs.panels, (i, support) =>
      !empty[i] && !pit[i] && !flatCell[i] && !doorTop.has(i) && !balustrades.has(i) &&
      (solid[i] === SOLID_WALL || solid[i] === SOLID_MASS || !support && !solid[i] && objType[i] === 2));
    for (const [i, p] of roofs.panels) if (p.run.snowHouse && !solid[i]) {
      solid[i] = SOLID_MASS;
      compSize[i] = p.run.cells.length;
    }
  }
  if (town && fitRoofs) {
    roofs.overhangs = cityLandmarks(grid, roofs.panels, town, i =>
      !empty[i] && !pit[i] && !flatCell[i] && !raisedTop[i] && !doorTop.has(i) && !bridgeRails.has(i));
    // Counter flags mark the smithy's hearth and steps. The exact
    // building footprint owns their height, while the source retains
    // the flag used to talk across a counter.
    for (const [i, p] of roofs.panels) if (p.run.landmark && !solid[i]) {
      solid[i] = SOLID_MASS;
      compSize[i] = p.run.cells.length;
    }
  }
  const isFloorIdx = i => !solid[i] && !empty[i] && !pit[i];
  // black untiled cells bordering the floor become walls (closing rooms like the 2D black ceiling)
  for (let y = 0; y < h && !openVoid && !oceanView; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (!empty[i] || abyss[i] || exposed.has(i)) continue;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy;
      if (valid(nx, ny) && isFloorIdx(idx(nx, ny)) && grid.anyPassable(nx, ny)) { solid[i] = SOLID_VOID; empty[i] = 0; break; }
    }
  }
  const isSolid = (x, y) => valid(x, y) && solid[idx(x, y)] !== 0 && !pit[idx(x, y)];
  const isWallCell = (x, y) => valid(x, y) && solid[idx(x, y)] === SOLID_WALL;
  const isFloor = (x, y) => valid(x, y) && isFloorIdx(idx(x, y));

  // nearest A3/A4 wall kind: "paired" wall art for faces the 2D view never shows
  const nearKind = new Int16Array(w * h).fill(-1);
  {
    const q = [];
    for (let i = 0; i < w * h; i++) if (solid[i] === SOLID_WALL && wallKind[i] >= 0) { nearKind[i] = wallKind[i]; q.push(i); }
    const dist = new Uint8Array(w * h);
    for (let head = 0; head < q.length; head++) {
      const j = q[head];
      if (dist[j] >= 24) continue;
      const x = j % w, y = (j / w) | 0;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy;
        if (!valid(nx, ny)) continue;
        const k = idx(nx, ny);
        if (nearKind[k] >= 0) continue;
        nearKind[k] = nearKind[j];
        dist[k] = dist[j] + 1;
        q.push(k);
      }
    }
  }

  // ---- heights of solids (relative, in tiles) ----------------------------------------
  const height = new Float32Array(w * h);
  const runs = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isWallCell(x, y) || isWallCell(x, y + 1) || !valid(x, y + 1)) continue;
    let k = 0;
    while (y - k >= 0 && isSide[idx(x, y - k)] && isWallCell(x, y - k)) k++;
    if (k > 0) runs.push(k);
  }
  const counts = {};
  for (const k of runs) counts[k] = (counts[k] || 0) + 1;
  let mode = 2, best = -1;
  for (const k in counts) if (counts[k] > best) { best = counts[k]; mode = +k; }
  const baseH = Math.min(4, Math.max(2, opts.wallTiles || mode));
  for (let i = 0; i < w * h; i++) if (solid[i] === SOLID_WALL || solid[i] === SOLID_VOID) height[i] = baseH;
  for (let i = 0; i < w * h; i++) if (solid[i] === SOLID_RAIL) height[i] = 0.35;
  for (const [i, rail] of balustrades) if (!rail.raised && !rail.low) height[i] = 0.68;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isWallCell(x, y) || isWallCell(x, y + 1)) continue;
    let k = 0;
    while (y - k >= 0 && isSide[idx(x, y - k)] && isWallCell(x, y - k)) k++;
    // (a long run is a wall up to 6 tiles - or as tall as drawn, up to maphints.js wallCap: 병든 시계탑 3's towers)
    if (k > baseH) for (let j = 0; j <= k && y - j >= 0; j++) if (isWallCell(x, y - j)) height[idx(x, y - j)] = Math.max(height[idx(x, y - j)], Math.min(k, opts.wallCap || 6));
  }
  // masses: each vertical run in a column becomes a block whose front shows the 2D art
  // bottom-up (facade first, then roof), plus star tiles directly behind it (roof tips)
  const stripOf = new Array(w * h);
  const extCell = new Uint8Array(w * h);
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      if (solid[idx(x, y)] !== SOLID_MASS) { y++; continue; }
      const y0 = y;
      while (y < h && solid[idx(x, y)] === SOLID_MASS) y++;
      const y1 = y - 1, len = y1 - y0 + 1;
      const ext = [];
      for (let yy = y0 - 1; yy >= 0 && ext.length < 3; yy--) {
        const j = idx(x, yy);
        if (solid[j] || objType[j] !== 3) break;
        ext.push(yy);
      }
      const big = compSize[idx(x, y0)] >= 16;
      const hgt = Math.min(MAX_MASS, Math.max(big ? 2 : 1, len + ext.length));
      const strip = [];
      for (let r = 0; r < hgt; r++) {
        if (r < len) strip.push({ x, y: y1 - r, ext: false });
        else if (r - len < ext.length) strip.push({ x, y: ext[r - len], ext: true });
        else strip.push(strip[strip.length - 1]);
      }
      strip.hasFacade = isFloor(x, y1 + 1);
      for (const yy of ext) extCell[idx(x, yy)] = 1;
      for (let yy = y0; yy <= y1; yy++) { height[idx(x, yy)] = hgt; stripOf[idx(x, yy)] = strip; }
    }
  }
  // what is drawn flat but cannot be walked on, kept out of the masses by the props beside it, stands up
  // instead of lying on the floor: a table or counter (ground tiles with the counter flag) as a low
  // block, a piece of a wall or cliff (a fern on it) as high as the wall, rocks as a low block; dark
  // ones (a hole, an open grave) stay pictures on the floor
  const LOW_H = 0.5;                                    // tiles
  const blockCell = new Uint8Array(w * h), blocksGone = new Set();     // those low blocks: each breaks by itself (breakables.js); which are gone now
  for (let i = 0; i < w * h; i++) {
    if (solid[i] || empty[i] || pit[i] || extCell[i] || propCell[i] || flatCell[i] || moundCell[i] || foliageCell[i]) continue;   // (props/foliage: original pictures, no ground block)
    if (!Number.isNaN(lipH[i])) { solid[i] = SOLID_LOW; height[i] = lipH[i]; continue; }     // (maphints lips)
    const x = i % w, y = (i / w) | 0;
    if (grid.anyPassable(x, y) || isWaterTop(x, y) || onStairTile(x, y)) continue;
    // (a table with a teapot or a book on it too: what stands on it stands on its top)
    if (grid.isTableTop(x, y)) { solid[i] = SOLID_LOW; height[i] = LOW_H; blockCell[i] = 1; continue; }
    if (objType[i] === 1 || objType[i] === 2 || modelFeet.has(i)) continue;
    let wallH = 0;
    for (const [dx, dy] of N4) {
      if (!valid(x + dx, y + dy)) continue;
      const j = idx(x + dx, y + dy);
      if (solid[j] === SOLID_MASS || solid[j] === SOLID_WALL || solid[j] === SOLID_VOID) wallH = Math.max(wallH, height[j]);
    }
    if (wallH) { solid[i] = SOLID_LOW; height[i] = wallH; continue; }
    const t1 = grid.tile(x, y, 1), top = isVisible(t1) ? t1 : grid.tile(x, y, 0);
    if (!isVisible(top) || tileAvg(top).lum < 90) continue;
    solid[i] = SOLID_LOW;
    height[i] = LOW_H;
    blockCell[i] = 1;
  }

  // ---- elevation: cliffs become slopes ------------------------------------------------------
  // In the 3/4 view a cliff of height k is drawn as k rows of wall-side tiles between the upper
  // floor (U) and the lower floor (L). When U and L are only linked through those rows (stairs)
  // or not at all, U is raised and the k rows turn into a slope carrying the cliff art: stairs on
  // the face become walkable ramps and fall rows the slope's lip. With nothing below, the slope
  // runs down into darkness.
  // (a terraced town, maphints.js: its stairs drawn as floor tiles climb between levels - not a level)
  const sideCell = new Uint8Array(w * h), stairCell = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (empty[i] || solid[i] === SOLID_MASS || solid[i] === SOLID_VOID) continue;
    const t0 = grid.tile(x, y, 0), t1 = grid.tile(x, y, 1);
    // A bridge painted over a bank face spans the gap at its deck height.
    // Treating its walkable boards as stairs invents a descent at every bank
    // and progressively sinks connected islands, water and ferry landings.
    const bridge = !solid[i] && !pit[i] && grid.anyPassable(x, y) && isBridgeDeckTile(grid.tile(x, y, 2), grid.tileset.tileset_names);
    const side = (isWallSide(t0) && !isAuthoredFloorAutotile(t0, grid.tileset.tileset_names))
      || (isWallSide(t1) && !isAuthoredFloorAutotile(t1, grid.tileset.tileset_names));
    if (winterDeck.has(i)) continue;
    // A waterfall between the two rock faces is part of the drop.
    // Including it in the floor flood fill flattens both pools.
    const cascade = pondDrops.size && isWaterfall(t0) && isWallSide(grid.tile(x - 1, y, 0)) &&
      isWallSide(grid.tile(x + 1, y, 0)) && !grid.anyPassable(x, y);
    if ((side || cascade) && !bridge) sideCell[i] = 1;
    else if (!solid[i] && !pit[i] && onStairTile(x, y)) stairCell[i] = 1;
  }
  // (and there one level is only what you can walk across: a roof's edge stops you, so the street behind the
  // roof is not the roof's level)
  const walkAcross = (j, k) => {
    if (pondDrops.size && Math.abs(k - j) === 1 && pondDrops.has(Math.min(j, k))) return false;
    if (!opts.terraces && !opts.passageLevels) return true;
    const x = j % w, y = (j / w) | 0, nx = k % w, ny = (k / w) | 0;
    const d = nx > x ? 6 : nx < x ? 4 : ny > y ? 2 : 8;
    return grid.passable(x, y, d) && grid.passable(nx, ny, 10 - d);
  };
  const levelCell = i => !solid[i] && !empty[i] && !sideCell[i] && !pit[i] && !stairCell[i];
  // (a walkable cell of the column x, rows y0..y1, opens sideways onto a walkable wall-side cell whose run down its own column
  // is not the same rows - not the next column of the same stairs)
  const sideRun = (x, y) => { let a = y, b = y; while (valid(x, a - 1) && sideCell[idx(x, a - 1)]) a--; while (valid(x, b + 1) && sideCell[idx(x, b + 1)]) b++; return [a, b]; };
  const sideways = (x, y0, y1) => {
    for (let y = y0; y <= y1; y++) {
      if (solid[idx(x, y)] || pit[idx(x, y)] || !grid.anyPassable(x, y)) continue;
      for (const [dx, d] of [[-1, 4], [1, 6]]) {
        const nx = x + dx;
        if (!valid(nx, y) || !sideCell[idx(nx, y)] || solid[idx(nx, y)] || pit[idx(nx, y)]) continue;
        if (!grid.passable(x, y, d) || !grid.passable(nx, y, 10 - d)) continue;
        const [a, b] = sideRun(nx, y);
        if (a !== y0 || b !== y1) return true;
      }
    }
    return false;
  };
  const BIG_AREA = 30;
  const bands = [];
  for (let x = 0; x < w; x++) {
    let y = 0;
    while (y < h) {
      if (!sideCell[idx(x, y)]) { y++; continue; }
      const y0 = y;
      while (y < h && sideCell[idx(x, y)]) y++;
      const y1 = y - 1;
      // fall rows (pits) right above the face are its lip: they belong to the slope
      let ys = y0;
      while (valid(x, ys - 1) && pit[idx(x, ys - 1)] && !solid[idx(x, ys - 1)]) ys--;
      let fall = ys < y0, gapRows = false;
      for (let yy = y0; yy <= y1; yy++) {
        if (!pit[idx(x, yy)]) continue;
        if (gaps.has(idx(x, yy))) gapRows = true; else fall = true;
      }
      // a rim nobody can step on (a wall top made solid) may run along the top edge: the upper floor
      // lies past it, and the rim becomes the cliff's parapet
      const rim = [];
      while (rim.length < 2 && valid(x, ys - 1 - rim.length) && raisedTop[idx(x, ys - 1 - rim.length)]) rim.push(idx(x, ys - 1 - rim.length));
      const uI = valid(x, ys - 1 - rim.length) ? idx(x, ys - 1 - rim.length) : -1;
      if (uI < 0 || !levelCell(uI)) continue;
      // a cliff face is a few rows tall; a long run of wall tiles is a wall (or a backdrop the map is
      // painted on, like the Room of Falling), not a drop of that many storeys
      // (a terraced town's walls under its high terraces run taller)
      if (y1 - ys + 1 > (opts.terraces ? 10 : 6) && !fall) continue;
      const lI = valid(x, y1 + 1) ? idx(x, y1 + 1) : -1;
      const lowFloor = lI >= 0 && levelCell(lI);
      const lowNothing = lI < 0 || empty[lI] || solid[lI] === SOLID_VOID || pit[lI];
      if (!lowFloor && !lowNothing && !fall) continue; // a wall standing on another wall
      let stairs = false;
      for (let yy = ys; yy <= y1 && !stairs; yy++) if (!solid[idx(x, yy)] && !pit[idx(x, yy)] && grid.anyPassable(x, yy)) stairs = true;
      // the gap under a jump is not a way down: the face is a cliff, its top row the edge jumped from
      if (gapRows) stairs = fall = false;
      // wall-side tiles one walks off sideways onto more of them, a run of another length beside (passable both ways): a floor
      // drawn with wall tiles, not a cliff with stairs on it - nobody walks along a cliff's face (무한음식 ２●: its shop's checkered
      // floor, wall tiles all of it, the strip between the carpet and a display case had gone 7.5 m down as a cliff's stairs)
      if (stairs && !fall && sideways(x, y0, y1)) continue;
      bands.push({ x, y0: ys, y1, k: y1 - ys + 1, uI, lI, lowFloor, fall, stairs, rim });
    }
  }
  // components of same-level floor (cliff rows and pits excluded)
  const comp = new Int32Array(w * h).fill(-1);
  const compCells = [];
  for (let s = 0; s < w * h; s++) {
    if (comp[s] >= 0 || !levelCell(s)) continue;
    const c = compCells.length;
    const cells = [];
    const q = [s];
    comp[s] = c;
    while (q.length) {
      const j = q.pop();
      cells.push(j);
      const x = j % w, y = (j / w) | 0;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy;
        if (!valid(nx, ny)) continue;
        const k = idx(nx, ny);
        if (comp[k] < 0 && levelCell(k) && walkAcross(j, k)) { comp[k] = c; q.push(k); }
      }
    }
    compCells.push(cells);
  }
  // an upper floor's size counts the solid rim along its edge (the rim rows are that floor's edge)
  const rimArea = new Int32Array(compCells.length);
  {
    const counted = new Uint8Array(w * h);
    for (const b of bands) {
      const c = comp[b.uI];
      if (c < 0) continue;
      const q = b.rim.filter(i => !counted[i]);
      for (const i of q) counted[i] = 1;
      while (q.length) {
        const j = q.pop();
        rimArea[c]++;
        const x = j % w, y = (j / w) | 0;
        for (const dx of [-1, 1]) {
          if (!valid(x + dx, y)) continue;
          const k = idx(x + dx, y);
          if (raisedTop[k] && !counted[k]) { counted[k] = 1; q.push(k); }
        }
      }
    }
  }
  const areaOf = c => compCells[c].length + rimArea[c];
  const compElev = new Float32Array(compCells.length);
  // a terraced town's stairs: each flight, the places it joins (north to south, by where it meets them)
  const stairFlights = [];
  if (opts.terraces) {
    const seen = new Uint8Array(w * h);
    for (let s0 = 0; s0 < w * h; s0++) {
      if (!stairCell[s0] || seen[s0]) continue;
      const cells = [s0];
      seen[s0] = 1;
      for (let hd = 0; hd < cells.length; hd++) {
        const x = cells[hd] % w, y = (cells[hd] / w) | 0;
        for (const [dx, dy] of N4) {
          if (!valid(x + dx, y + dy)) continue;
          const k = idx(x + dx, y + dy);
          if (stairCell[k] && !seen[k] && walkAcross(cells[hd], k)) { seen[k] = 1; cells.push(k); }
        }
      }
      const meet = new Map();
      let y0 = h, y1 = -1;
      for (const j of cells) {
        const x = j % w, y = (j / w) | 0;
        y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        for (const [dx, dy] of N4) {
          if (!valid(x + dx, y + dy)) continue;
          const k = idx(x + dx, y + dy);
          if (comp[k] < 0 || !walkAcross(j, k)) continue;
          const m = meet.get(comp[k]) || { c: comp[k], n: 0, y: 0 };
          m.n++; m.y += y + dy;
          meet.set(comp[k], m);
        }
      }
      const ends = [...meet.values()].map(m => ({ c: m.c, y: m.y / m.n, n: m.n })).sort((a, b) => a.y - b.y);
      stairFlights.push({ cells, ends, y0, y1 });
    }
  }
  const constrained = new Uint8Array(compCells.length);
  const terraceFit = [];                              // (developer checks: walls the fitted heights disagree with)
  if (opts.terraces) {
    // A terraced town (maphints.js): how high each place stands comes from the walls drawn under its roofs and
    // terraces (a wall of k rows: k tiles above the place in front), and - weaker, for places no wall ties in -
    // from the stairs between places (as many tiles as rows they climb, the north end up). The drawing is not
    // always consistent, so the heights are the best fit of all of them (least squares); the lowest place of
    // each group tied together stands at 0
    const cons = [];
    for (const b of bands) {
      if (!b.lowFloor) continue;
      const A = comp[b.uI], B = comp[b.lI];
      if (A >= 0 && B >= 0 && A !== B) cons.push([A, B, b.k, 1, b]);
    }
    for (const f of stairFlights) {
      if (f.ends.length < 2) continue;
      const top = f.ends[0], bottom = f.ends[f.ends.length - 1];
      const rise = Math.max(0, Math.round(bottom.y - top.y) - 1);
      if (top.c !== bottom.c) cons.push([top.c, bottom.c, rise, rise ? 0.4 : 0.1]);
    }
    const nC = compCells.length;
    const adj = Array.from({ length: nC }, () => []);
    for (const [A, B, k, wt] of cons) { adj[A].push([B, k, wt]); adj[B].push([A, -k, wt]); }
    const group = new Int32Array(nC).fill(-1);
    const order = compCells.map((c, i) => i).sort((a, b) => areaOf(b) - areaOf(a));
    let ng = 0;
    for (const root of order) {
      if (group[root] >= 0) continue;
      group[root] = ng; compElev[root] = 0;
      const q = [root];
      for (let head = 0; head < q.length; head++) {
        for (const [to, k] of adj[q[head]]) if (group[to] < 0) { group[to] = ng; compElev[to] = compElev[q[head]] - k; q.push(to); }
      }
      ng++;
    }
    for (let it = 0; it < 800; it++) {
      for (let a = 0; a < nC; a++) {
        if (!adj[a].length) continue;
        let sum = 0, ws = 0;
        for (const [to, k, wt] of adj[a]) { sum += wt * (compElev[to] + k); ws += wt; }
        compElev[a] = sum / ws;
      }
    }
    const gMin = new Float32Array(ng).fill(Infinity);
    for (let a = 0; a < nC; a++) gMin[group[a]] = Math.min(gMin[group[a]], compElev[a]);
    for (const [A, B, k, wt, b] of cons) {
      const res = compElev[A] - compElev[B] - k;
      if (Math.abs(res) >= 1) terraceFit.push([Math.abs(res), b ? `wall ${b.x},${b.y0}-${b.y1}` : 'stairs', k, +(compElev[A] - compElev[B]).toFixed(2), A, B]);
    }
    terraceFit.sort((a, b) => b[0] - a[0]);
    const gSize = new Map();
    for (let a = 0; a < nC; a++) if (compCells[a].some(j => grid.anyPassable(j % w, (j / w) | 0))) gSize.set(group[a], (gSize.get(group[a]) || 0) + compCells[a].length);
    for (const [g, n] of [...gSize].sort((a, b) => b[1] - a[1]).slice(1, 30)) {
      const a = order.find(c => group[c] === g), j = compCells[a][0];
      terraceFit.push([0, `group ${g} of ${n} cells at ${j % w},${(j / w) | 0}`, 0, 0, a, a]);
    }
    for (let a = 0; a < nC; a++) {
      compElev[a] = Math.round((compElev[a] - gMin[group[a]]) * 4) / 4;
      constrained[a] = adj[a].length ? 1 : 0;
    }
  } else {
    // On passage-aware maps, a complete original walk up a stair/ladder is
    // stronger height evidence than a decorative wall behind the same gallery.
    // Require every vertical edge, including both landings: a partial opening
    // or blocked rung must not override the ordinary wall constraints.
    const climbBands = new Set(), climbPairs = new Set();
    const pairOf = (a, b) => Math.min(a, b) + ':' + Math.max(a, b);
    if (opts.passageLevels) for (const b of bands) {
      if (!b.stairs || !b.lowFloor || b.fall || b.rim.length) continue;
      const A = comp[b.uI], B = comp[b.lI];
      if (A < 0 || B < 0 || A === B) continue;
      let complete = true;
      for (let y = Math.floor(b.uI / w); y < Math.floor(b.lI / w); y++) {
        if (solid[idx(b.x, y)] || solid[idx(b.x, y + 1)] || !grid.passable(b.x, y, 2) || !grid.passable(b.x, y + 1, 8)) { complete = false; break; }
      }
      if (complete) { climbBands.add(b); climbPairs.add(pairOf(A, B)); }
    }
    const edges = new Map(); // "A>B" -> ks (A above B)
    const proved = new Set();
    for (const b of bands) {
      if (!b.lowFloor) continue;
      const A = comp[b.uI], B = comp[b.lI];
      if (A < 0 || B < 0 || A === B) continue;
      if (climbPairs.has(pairOf(A, B)) && !climbBands.has(b)) continue;
      // a plain wall between two places is only a cliff when stairs / a fall lip prove it,
      // or when both sides are real areas (not a decorative strip on top of a wall)
      if (!b.stairs && !b.fall && (areaOf(A) < BIG_AREA || areaOf(B) < BIG_AREA)) continue;
      const key = A + '>' + B;
      if (!edges.has(key)) edges.set(key, []);
      edges.get(key).push(b.k);
      if (b.stairs || b.fall) proved.add(key);
    }
    // two places each said to stand above the other (혼돈 던전 51's fort: its front, three rows of wall with the ladder up it, says
    // its top stands 3 above the yard; the strip of wall along its back, the yard beyond, says the yard is 1 above the top - and
    // the top had gone under the yard): the side stairs or a fall's lip prove wins, else the side more of the faces say - as
    // many either way, neither (혼돈 던전 11's wooden stairs through the log wall: a row of wall above the step between their
    // flights and one below it, the step had sunk a tile between the two floors at one level)
    for (const key of [...edges.keys()]) {
      const rev = key.split('>').reverse().join('>');
      if (!edges.has(key) || !edges.has(rev)) continue;
      const p1 = proved.has(key), p2 = proved.has(rev), n1 = edges.get(key).length, n2 = edges.get(rev).length;
      if (p1 === p2 && n1 === n2) { edges.delete(key); edges.delete(rev); continue; }
      edges.delete(p1 !== p2 ? (p1 ? rev : key) : n1 > n2 ? rev : key);
    }
    const adj = compCells.map(() => []);
    for (const [key, ks] of edges) {
      const [A, B] = key.split('>').map(Number);
      if (ks.length < 2 && compCells[A].length > 2 && compCells[B].length > 2 && !climbPairs.has(pairOf(A, B))) continue; // too weak without a proven climb
      const tally = {};
      for (const k of ks) tally[k] = (tally[k] || 0) + 1;
      const k = +Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0];
      adj[A].push({ to: B, d: -k });
      adj[B].push({ to: A, d: k });
    }
    const done = new Uint8Array(compCells.length);
    const order = compCells.map((c, i) => i).sort((a, b) => areaOf(b) - areaOf(a));
    for (const root of order) {
      if (done[root]) continue;
      done[root] = 1; compElev[root] = 0;
      const q = [root];
      for (let head = 0; head < q.length; head++) {
        const a = q[head];
        for (const { to, d } of adj[a]) if (!done[to]) { done[to] = 1; compElev[to] = compElev[a] + d; q.push(to); }
      }
    }
    // a small floor nothing ties to a level, closed off by a counter - the shopkeeper's side of one: the level of the
    // floor across the counter (정신병원's dispensary: its room had gone two tiles under the backdrop drawn as floor
    // round the building, the shopkeeper's side stayed where it was - the counter a wall of 3.75 m)
    for (let a = 0; a < compCells.length; a++) {
      if (adj[a].length || areaOf(a) >= BIG_AREA) continue;
      const votes = new Map();
      for (const j of compCells[a]) {
        const x = j % w, y = (j / w) | 0;
        for (const [dx, dy] of N4) {
          let nx = x + dx, ny = y + dy, n = 0;
          while (n < 3 && valid(nx, ny) && grid.isTableTop(nx, ny)) { nx += dx; ny += dy; n++; }
          if (!n || !valid(nx, ny)) continue;
          const c = comp[idx(nx, ny)];
          if (c >= 0 && c !== a) votes.set(c, (votes.get(c) || 0) + 1);
        }
      }
      let best = -1, most = 0;
      for (const [c, n] of votes) if (n > most || (n === most && areaOf(c) > areaOf(best))) { best = c; most = n; }
      if (best >= 0) compElev[a] = compElev[best];
    }
  }
  const floorE = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) if (comp[i] >= 0) floorE[i] = compElev[comp[i]];
  for (let i = 0; i < w * h; i++) if (moundCell[i] && comp[i] >= 0) floorE[i] += moundH;   // (maphints mounds: a low bed)
  if (opts.terraces) {
    // what nobody walks on (a planter, the foot of a pillar, a canal) and places nothing ties in sit, cell by
    // cell, at the level most of the ground around them has (they were places of their own, at the bottom)
    const fixed = new Uint8Array(w * h);
    for (let c = 0; c < compCells.length; c++) {
      if (!constrained[c] || !compCells[c].some(j => grid.anyPassable(j % w, (j / w) | 0))) continue;
      for (const j of compCells[c]) fixed[j] = 1;
    }
    for (let pass = 0; pass < 60; pass++) {
      const next = [];
      for (let i = 0; i < w * h; i++) {
        if (comp[i] < 0 || fixed[i]) continue;
        const x = i % w, y = (i / w) | 0;
        const votes = new Map();
        for (const [dx, dy] of N4) {
          if (!valid(x + dx, y + dy)) continue;
          const k = idx(x + dx, y + dy);
          if (fixed[k]) votes.set(floorE[k], (votes.get(floorE[k]) || 0) + 1);
        }
        let best = null, bn = 0;
        for (const [v, n] of votes) if (n > bn || (n === bn && v > best)) { best = v; bn = n; }
        if (best !== null) next.push([i, best]);
      }
      if (!next.length) break;
      for (const [i, v] of next) { floorE[i] = v; fixed[i] = 1; }
    }
  }
  // hand-made heights (maphints.js) for walkable cells the 2D layout cannot place: first as levels, so the
  // cliffs around them are built from these heights; the slopes are laid on after the cliffs
  const hinted = [];
  for (const [x0, y0, x1, y1, hN, hS, axis] of opts.floorHints || []) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!valid(x, y)) continue;
      const i = idx(x, y);
      if (solid[i] || empty[i] || pit[i]) continue;
      // (a flight drawn side-on, 'x': steps from its west end (hN) to its east end (hS), each cell a flat step - as a
      // terraced town's side-on stairs)
      if (axis === 'x') {
        const e = hN + (hS - hN) * (x - x0 + 0.5) / (x1 - x0 + 1);
        floorE[i] = e;
        hinted.push([i, e, e]);
        continue;
      }
      const span = y1 - y0 + 1;
      const n = hN + (hS - hN) * (y - y0) / span, s = hN + (hS - hN) * (y - y0 + 1) / span;
      floorE[i] = (n + s) / 2;
      hinted.push([i, n, s]);
    }
  }
  // (painted cliffs - maphints highGround: the plateaus' top)
  if (hg) for (let i = 0; i < w * h; i++) if (highG[i] && isFloorIdx(i)) floorE[i] += hg.height;
  if (openVoid) {
    // the water / sky lies below the lowest ground that touches it (bridges can sit low over a gorge)
    let low = Infinity;
    for (let i = 0; i < w * h; i++) {
      if (comp[i] < 0) continue;
      const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of N4) if (valid(x + dx, y + dy) && empty[idx(x + dx, y + dy)]) { low = Math.min(low, floorE[i]); break; }
    }
    // Rails separate sloping decks from open water, so none of the deck
    // cells necessarily touches an empty neighbour. Include both ends.
    if (parKind === 'water') for (const [i, north, south] of hinted) {
      if (isBridgeDeckTile(grid.tile(i % w, Math.floor(i / w), 2), grid.tileset.tileset_names)) low = Math.min(low, north, south);
    }
    if (low !== Infinity) OPEN_LEVEL += low;
  }
  // sloped cliff rows (surface heights at the cell's north / south edges)
  const slope = new Uint8Array(w * h);
  const surfNArr = new Float32Array(w * h), surfSArr = new Float32Array(w * h);
  const cliffTop = new Float32Array(w * h).fill(NaN), cliffBase = new Float32Array(w * h), cliffU = new Int32Array(w * h).fill(-1), cliffL = new Int32Array(w * h).fill(-1);
  const rimCell = new Uint8Array(w * h);
  let slopeBands = 0, cliffWalls = 0;
  for (const b of bands) {
    const eU = floorE[b.uI];
    let eL;
    if (b.lowFloor && eU - floorE[b.lI] >= 0.4) eL = floorE[b.lI];
    else if (b.lowFloor) continue;                     // same level on both sides: an ordinary wall (a fall lip stays a gap)
    else if (!b.fall && !b.stairs && areaOf(comp[b.uI]) < BIG_AREA) continue; // decorative strip
    else eL = eU - b.k;                                // a drop (into darkness or a chasm)
    for (const i of b.rim) {
      rimCell[i] = 1;
      cliffTop[i] = eU + PARAPET; cliffBase[i] = b.lowFloor ? eL : (openVoid ? Math.min(eL, OPEN_LEVEL) : eL);
      cliffU[i] = b.uI; cliffL[i] = b.lowFloor ? b.lI : -1;
    }
    if ((!b.stairs && !b.fall) || (b.fall && b.k > 6)) {   // (a fall face taller than a cliff: a wall to look down from)
      // a cliff with no way up here: a wall from the lower side to a parapet above the upper floor
      // (only the stair columns become ramps, so what looks walkable is walkable)
      const base = b.lowFloor ? eL : (openVoid ? Math.min(eL, OPEN_LEVEL) : eL);
      for (let y = b.y0; y <= b.y1; y++) {
        const i = idx(b.x, y);
        if (!solid[i]) continue;
        cliffTop[i] = eU + PARAPET; cliffBase[i] = base; cliffU[i] = b.uI; cliffL[i] = b.lowFloor ? b.lI : -1;
      }
      cliffWalls++;
      continue;
    }
    slopeBands++;
    for (let y = b.y0; y <= b.y1; y++) {
      const i = idx(b.x, y);
      slope[i] = 1; pit[i] = 0;
      if (solid[i] === SOLID_WALL) solid[i] = 0;
      surfNArr[i] = eU + (eL - eU) * (y - b.y0) / b.k;
      surfSArr[i] = eU + (eL - eU) * (y - b.y0 + 1) / b.k;
      floorE[i] = (surfNArr[i] + surfSArr[i]) / 2;
    }
  }
  // remaining walkable wall-side cells (stairs on a wall that is not a cliff) sit at their neighbours' level - and one with only
  // such cells beside it at theirs, in turn (옥스・워드 대학교 ５: two cells of rock by its lift's top that the drawing over them lets
  // one across - the far one had stayed at the bottom, a hole 100 m deep beside the top)
  const sideSet = new Uint8Array(w * h);
  for (let pass = 0; pass < 64; pass++) {
    const now = [];
    for (let i = 0; i < w * h; i++) {
      if (sideSet[i] || !sideCell[i] || slope[i] || solid[i] || empty[i] || pit[i]) continue;
      const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        if (!valid(x + dx, y + dy)) continue;
        const k = idx(x + dx, y + dy);
        if (pass === 0 ? levelCell(k) : sideSet[k] === 1) { now.push([i, floorE[k]]); break; }
      }
    }
    if (!now.length) break;
    for (const [i, e] of now) { floorE[i] = e; sideSet[i] = 1; }
  }
  for (let i = 0; i < w * h; i++) if (!slope[i]) { surfNArr[i] = floorE[i]; surfSArr[i] = floorE[i]; }
  if (opts.terraces) {
    // a terraced town's stairs ramp row by row from the place at their top (north) down to the one at their foot;
    // a flight drawn side-on runs across: it steps down cell by cell along the way from its highest end to its
    // lowest (as a north-south ramp it rose and fell under the feet)
    const rampDone = new Uint8Array(w * h);
    const inFlight = new Int32Array(w * h).fill(-1);
    stairFlights.forEach((f, n) => { for (const j of f.cells) inFlight[j] = n; });
    stairFlights.forEach((f, n) => {
      if (f.ends.length < 2 || !f.cells.some(j => sideStairTiles.has(grid.tile(j % w, (j / w) | 0, 0)) || sideStairTiles.has(grid.tile(j % w, (j / w) | 0, 1)))) return;
      const ends = [...f.ends].sort((a, b) => compElev[b.c] - compElev[a.c]);
      const hi = ends[0], lo = ends[ends.length - 1];
      const dist = c => {
        const d = new Map(), q = [];
        for (const j of f.cells) {
          const x = j % w, y = (j / w) | 0;
          for (const [dx, dy] of N4) {
            if (!valid(x + dx, y + dy)) continue;
            const k = idx(x + dx, y + dy);
            if (comp[k] === c && walkAcross(j, k) && !d.has(j)) { d.set(j, 0); q.push(j); }
          }
        }
        for (let hd = 0; hd < q.length; hd++) {
          const j = q[hd], x = j % w, y = (j / w) | 0;
          for (const [dx, dy] of N4) {
            if (!valid(x + dx, y + dy)) continue;
            const k = idx(x + dx, y + dy);
            if (inFlight[k] === n && !d.has(k) && walkAcross(j, k)) { d.set(k, d.get(j) + 1); q.push(k); }
          }
        }
        return d;
      };
      const dH = dist(hi.c), dL = dist(lo.c), hH = compElev[hi.c], hL = compElev[lo.c];
      for (const j of f.cells) {
        const a = dH.get(j), b = dL.get(j);
        const e = a === undefined ? hL : b === undefined ? hH : hH + (hL - hH) * (a + 0.5) / (a + b + 1);
        surfNArr[j] = surfSArr[j] = floorE[j] = e;
        slope[j] = 0; rampDone[j] = 1;
      }
    });
    for (const f of stairFlights) {
      if (!f.ends.length || rampDone[f.cells[0]]) continue;
      const top = f.ends[0], bottom = f.ends[f.ends.length - 1];
      const hT = compElev[top.c], hB = compElev[bottom.c];
      const yT = Math.min(f.y0, Math.round(top.y) + 1), yB = Math.max(f.y1 + 1, Math.round(bottom.y));
      for (const j of f.cells) {
        const y = (j / w) | 0;
        const n = top.c === bottom.c || yB <= yT ? hT : hT + (hB - hT) * (y - yT) / (yB - yT);
        const s2 = top.c === bottom.c || yB <= yT ? hT : hT + (hB - hT) * (y + 1 - yT) / (yB - yT);
        surfNArr[j] = n; surfSArr[j] = s2; floorE[j] = (n + s2) / 2;
        slope[j] = Math.abs(n - s2) > 0.01 ? 1 : 0;
        rampDone[j] = 1;
      }
    }
    // (a stair's edge piece nobody steps on goes with the step beside it)
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < w * h; i++) {
      if (!stairCell[i] || rampDone[i]) continue;
      const x = i % w, y = (i / w) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (!valid(x + dx, y + dy)) continue;
        const k = idx(x + dx, y + dy);
        if (!rampDone[k]) continue;
        surfNArr[i] = surfNArr[k]; surfSArr[i] = surfSArr[k]; floorE[i] = floorE[k]; slope[i] = slope[k]; rampDone[i] = 1;
        break;
      }
    }
    // a walkable piece of wall face (a landing at a side-on flight's end, a step drawn on the wall) stands
    // between the places it lets you walk to - not at whichever level touches it, or at 0 when none does
    const known = i => rampDone[i] || (comp[i] >= 0 && levelCell(i));
    const faceDone = new Uint8Array(w * h);
    for (let pass = 0; pass < 4; pass++) {
      const next = [];
      for (let i = 0; i < w * h; i++) {
        if (!sideCell[i] || slope[i] || solid[i] || empty[i] || pit[i] || faceDone[i]) continue;
        const x = i % w, y = (i / w) | 0;
        let sum = 0, n = 0;
        for (const [dx, dy] of N4) {
          if (!valid(x + dx, y + dy)) continue;
          const k = idx(x + dx, y + dy);
          if ((known(k) || faceDone[k]) && walkAcross(i, k)) { sum += (surfNArr[k] + surfSArr[k]) / 2; n++; }
        }
        if (n) next.push([i, sum / n]);
      }
      if (!next.length) break;
      for (const [i, e] of next) { floorE[i] = surfNArr[i] = surfSArr[i] = e; faceDone[i] = 1; }
    }
  }
  for (const [i, n, s] of hinted) {
    if (solid[i] || pit[i]) continue;
    surfNArr[i] = n; surfSArr[i] = s; floorE[i] = (n + s) / 2;
    slope[i] = Math.abs(n - s) > 0.01 ? 1 : 0;
  }
  // ---- falls tell heights. A fall event that slides the player n rows down the screen from an area
  // lands n tiles lower (or into nothing n tiles down). Areas (walkable cells, joined into rooms when
  // they touch) get their heights from those drops and the narrow passages between them (stairs,
  // ladders) slope from one to the other. Stepping off a ledge's edge opens what the fall passes into
  // a drop; a fall that starts beside a ledge's end slides down along the wall in 2D, and that wall
  // stays a wall. Everything else that cannot be walked on stays as it is drawn.
  //  side views (maphints.js `sideView`, the Room of Falling): a tower whose bricks rise to its top.
  const sideTop = new Map();          // solid cell -> its top, once the walls of a side view are known
  let sideAirDepth = null;
  let sideRowH = null;                // side view: the height a row of the drawing stands for
  let sideBox = null;
  let shaft = null;                   // other maps: cells opened into the drop off a ledge
  let shaftTop = null, shaftRowH = null, shaftDepth = null;
  const fallStats = { edges: 0, drops: 0, shaft: 0, raised: 0, pillars: 0 };
  for (let i = 0; i < w * h; i++) if (liftCell[i] || chuteCell[i]) { solid[i] = empty[i] = pit[i] = isSide[i] = raisedTop[i] = 0; wallKind[i] = -1; }
  if (opts.falls?.some(f => f.dir === 1) || lifts.length) {
    const tower = !!opts.sideView;
    const walk = i => !solid[i] && !empty[i] && !pit[i] && grid.anyPassable(i % w, (i / w) | 0);
    // A verified wide stair must separate the rooms at its ends. Width alone
    // otherwise merges it into a flat room, carrying the upper room's fall
    // height straight into the lower one and leaving a wall across the route.
    const stairRise = new Float32Array(w * h).fill(NaN);
    for (const [x0, y0, x1, y1, rise] of opts.fallStairs || []) {
      if (!Number.isFinite(rise) || rise <= 0) continue;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (valid(x, y)) stairRise[idx(x, y)] = rise;
    }
    const profiledStair = i => !Number.isNaN(stairRise[i]);
    const fallStairTiles = new Set((opts.stairs || []).map(number => TILE.A5 + number));
    const stairAt = i => profiledStair(i) || fallStairTiles.has(grid.tile(i % w, (i / w) | 0, 0)) || fallStairTiles.has(grid.tile(i % w, (i / w) | 0, 1));
    // the player can step between the two cells (each passable toward the other, as in the original)
    const OPP_DIR = { 2: 8, 4: 6, 6: 4, 8: 2 };
    const link = (x, y, dx, dy, d) => {
      const xx = x + dx, yy = y + dy;
      return valid(x, y) && valid(xx, yy) && walk(idx(x, y)) && walk(idx(xx, yy)) && grid.passable(x, y, d) && grid.passable(xx, yy, OPP_DIR[d]);
    };
    const STEPS = [[0, 1, 2], [-1, 0, 4], [1, 0, 6], [0, -1, 8]];
    const runLen = new Int32Array(w * h);
    for (let y = 0; y < h; y++) {
      let x = 0;
      while (x < w) {
        if (!walk(idx(x, y))) { x++; continue; }
        let x1 = x + 1;
        while (x1 < w && link(x1 - 1, y, 1, 0, 6)) x1++;
        for (let k = x; k < x1; k++) runLen[idx(k, y)] = x1 - x;
        x = x1;
      }
    }
    const flat = i => walk(i) && runLen[i] >= 3 && !stairAt(i);
    const narrow = i => walk(i) && (runLen[i] < 3 || stairAt(i));
    const node = new Int32Array(w * h).fill(-1);
    const nodeSize = [], nodeRows = [];
    for (let s0 = 0; s0 < w * h; s0++) {
      if (!flat(s0) || node[s0] >= 0) continue;
      const id = nodeSize.length;
      const q = [s0]; node[s0] = id;
      const rows = new Set();
      let n = 0;
      while (q.length) {
        const j = q.pop(); n++;
        const x = j % w, y = (j / w) | 0;
        rows.add(y);
        for (const [dx, dy, d] of STEPS) {
          if (!link(x, y, dx, dy, d)) continue;
          const k = idx(x + dx, y + dy);
          if (node[k] < 0 && flat(k)) { node[k] = id; q.push(k); }
        }
      }
      nodeSize.push(n); nodeRows.push(rows.size);
    }
    const edges = [];
    const ends = [];                                                // cells the falls leave from / land on
    const air = new Set();
    const drops = [];                                               // falls off a ledge's edge
    for (const f of opts.falls || []) {
      if (f.dir !== 1) continue;                                   // a slide down the screen
      let from = -1, climbed = false;                              // (stepped on from any side)
      for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
        let fx = f.x + dx, fy = f.y + dy;
        if (!valid(fx, fy) || !walk(idx(fx, fy))) continue;
        // on a narrow way (a path along a cliff top, a ladder) the area is where it leads, away from the fall
        for (let g = 0; g < 40 && node[idx(fx, fy)] < 0; g++) {
          if (!link(fx, fy, dx, dy, dx === 1 ? 6 : dx === -1 ? 4 : dy === 1 ? 2 : 8)) break;
          fx += dx; fy += dy;
        }
        if (node[idx(fx, fy)] >= 0) { from = idx(fx, fy); climbed = fx !== f.x + dx || fy !== f.y + dy; break; }
      }
      const ly = f.y + f.n;
      const land = valid(f.x, ly) ? idx(f.x, ly) : -1;
      const landNode = land >= 0 ? node[land] : -1;
      // (the tower keeps its first-come heights from the ledges' own falls)
      if (from >= 0 && landNode >= 0 && node[from] !== landNode && !(tower && climbed)) { edges.push([node[from], landNode, f.n, climbed]); ends.push(from, land); }
      if (f.slide) continue;                       // (a slide: its chute, no drop - above)
      // only stepping south off a ledge's edge opens what the fall passes through
      const above = valid(f.x, f.y - 1) ? idx(f.x, f.y - 1) : -1;
      if (above < 0 || !walk(above)) continue;
      // a room it lands in keeps its floor and the wall right above it (the fall is not shown going
      // through it); falling into nothing, the landing cell is open too
      const landWalk = land >= 0 && walk(land);
      let stop = landWalk ? f.n : f.n + 1;
      if (landNode >= 0 && nodeRows[landNode] > 1) {
        let k = f.n - 1;
        while (k >= 1 && valid(f.x, f.y + k) && node[idx(f.x, f.y + k)] === landNode) k--;
        stop = k;                                   // the row above the room: its wall (or the door in it)
      }
      const cells = [];
      for (let k = 1; k < stop; k++) {
        if (!valid(f.x, f.y + k)) break;
        const j = idx(f.x, f.y + k);
        if (node[j] >= 0) break;                    // a floor on the way down: the drop ends there
        if (!walk(j)) { air.add(j); cells.push([j, k]); }
      }
      drops.push({ f, from: above, land: landWalk ? land : -1, cells });
    }
    const nodeNear = (x, y) => {
      if (!valid(x, y) || !walk(idx(x, y))) return -1;
      const seen = new Set([idx(x, y)]), queue = [idx(x, y)];
      for (let head = 0; head < queue.length && head < 400; head++) {
        const cell = queue[head];
        if (node[cell] >= 0) return cell;
        for (const [dx, dy, direction] of STEPS) {
          if (!link(cell % w, (cell / w) | 0, dx, dy, direction)) continue;
          const next = idx(cell % w + dx, ((cell / w) | 0) + dy);
          if (!seen.has(next)) { seen.add(next); queue.push(next); }
        }
      }
      return -1;
    };
    for (const lift of lifts) {
      const up = nodeNear(lift.x, lift.yTop), down = nodeNear(lift.x, lift.yBottom);
      if (up >= 0 && down >= 0 && node[up] !== node[down]) {
        edges.push([node[up], node[down], lift.yBottom - lift.yTop, false]); ends.push(up, down);
      }
    }
    fallStats.edges = edges.length; fallStats.drops = drops.length;
    if (tower && edges.length) {
      const hN = new Map();
      const base = edges.map(e => e[1]).sort((a, b) => nodeSize[b] - nodeSize[a])[0];
      let sample = -1;
      for (let i = 0; i < w * h && sample < 0; i++) if (node[i] === base) sample = i;
      hN.set(base, floorE[sample] || 0);
      for (let pass = 0; pass < edges.length + 2; pass++) {
        let changed = false;
        for (const [u, l, n] of edges) {
          if (hN.has(l) && !hN.has(u)) { hN.set(u, hN.get(l) + n); changed = true; }
          else if (hN.has(u) && !hN.has(l)) { hN.set(l, hN.get(u) - n); changed = true; }
        }
        if (!changed) break;
      }
      for (let i = 0; i < w * h; i++) {
        if (node[i] < 0 || !hN.has(node[i])) continue;
        floorE[i] = surfNArr[i] = surfSArr[i] = hN.get(node[i]); slope[i] = 0;
      }
      // the narrow walkable runs between ledges: stairs from one ledge's height to the next
      for (let x = 0; x < w; x++) {
        let y = 0;
        while (y < h) {
          const i = idx(x, y);
          if (!walk(i) || runLen[i] >= 3) { y++; continue; }
          const y0 = y;
          while (y < h && walk(idx(x, y)) && runLen[idx(x, y)] < 3) y++;
          const y1 = y - 1, L = y1 - y0 + 1;
          const top = valid(x, y0 - 1) && node[idx(x, y0 - 1)] >= 0 ? hN.get(node[idx(x, y0 - 1)]) : undefined;
          const bot = valid(x, y1 + 1) && node[idx(x, y1 + 1)] >= 0 ? hN.get(node[idx(x, y1 + 1)]) : undefined;
          if (top === undefined && bot === undefined) continue;
          const hTop = top ?? bot, hBot = bot ?? top;
          for (let k = 0; k < L; k++) {
            const j = idx(x, y0 + k);
            surfNArr[j] = hTop + (hBot - hTop) * k / L;
            surfSArr[j] = hTop + (hBot - hTop) * (k + 1) / L;
            floorE[j] = (surfNArr[j] + surfSArr[j]) / 2;
            slope[j] = Math.abs(hTop - hBot) > 0.01 ? 1 : 0;
          }
        }
      }
      // walkable specks left inside the shaft (no ledge, no stairs) are part of the drop
      for (let i = 0; i < w * h; i++) if (walk(i) && node[i] < 0 && !slope[i] && runLen[i] < 3 && floorE[i] === 0 && hN.size) {
        const x = i % w, y = (i / w) | 0;
        let open = 0;
        for (const [dx, dy] of N4) if (valid(x + dx, y + dy) && air.has(idx(x + dx, y + dy))) open++;
        if (open >= 2) air.add(i);
      }
      // Preserve the tower's outer wall, but remove the invented inner brick
      // strip hugging a stair when more solid tower artwork is behind it.
      for (let i = 0; i < w * h; i++) {
        if (!slope[i]) continue;
        const x = i % w, y = (i / w) | 0;
        for (const dx of [-1, 1]) {
          const beside = valid(x + dx, y) ? idx(x + dx, y) : -1;
          const beyond = valid(x + 2 * dx, y) ? idx(x + 2 * dx, y) : -1;
          if (beside >= 0 && solid[beside] && beyond >= 0 && solid[beyond] && solid[beyond] !== SOLID_VOID && !empty[beyond]) air.add(beside);
        }
      }
      const heights = [...hN.values()];
      const hiAll = Math.max(...heights), loAll = Math.min(...heights);
      for (const j of air) pit[j] = 1;
      // rows of the drawing -> heights (between the ledges' rows), for what hangs on the tower's walls
      // one row per ledge or room: the highest row a fall leaves from or lands on (the room at the
      // bottom may run on outside the tower)
      const topRow = new Map();
      for (const i of ends) {
        const n = node[i], y = (i / w) | 0;
        if (hN.has(n) && (!topRow.has(n) || y < topRow.get(n))) topRow.set(n, y);
      }
      const anchors = [...topRow].map(([n, y]) => [y, hN.get(n)]);
      anchors.sort((a, b) => a[0] - b[0]);
      sideRowH = y => {
        let lo = null, hi = null;
        for (const a of anchors) { if (a[0] <= y) lo = a; if (a[0] >= y && !hi) hi = a; }
        if (!lo) return hi[1];
        if (!hi || hi[0] === lo[0]) return lo[1];
        return lo[1] + (hi[1] - lo[1]) * (y - lo[0]) / (hi[0] - lo[0]);
      };
      sideAirDepth = loAll - 4;
      // the tower's own walls: from the bottom up past the top ledge
      let x0 = w, x1 = -1, y0 = h, y1 = -1;
      for (let i = 0; i < w * h; i++) {
        if (!air.has(i) && !slope[i] && (node[i] < 0 || node[i] === base || !hN.has(node[i]))) continue;
        const x = i % w, y = (i / w) | 0;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      for (let y = Math.max(0, y0 - 1); y <= Math.min(h - 1, y1 + 1); y++) {
        for (let x = Math.max(0, x0 - 1); x <= Math.min(w - 1, x1 + 1); x++) {
          const i = idx(x, y);
          if (solid[i] && !pit[i]) sideTop.set(i, hiAll + baseH);
        }
      }
      sideBox = [x0 - 1, y0 - 1, x1 + 1, y1 + 1];
    } else if (!tower) {
      // heights move area by area: the biggest area a fall lands in keeps its height, an area a fall
      // leaves from goes n tiles above the one it lands in, and areas joined to those by narrow
      // passages move along with them while the passages slope between their two ends
      const floorE0 = Float32Array.from(floorE);
      const delta = new Map();
      const best = new Map();
      edges.forEach(([u, l, n, climbed], k) => {
        const key = u + '>' + l, d = n - (floorE[ends[2 * k]] - floorE[ends[2 * k + 1]]);
        const cur = best.get(key);
        if (!cur || (cur.climbed && !climbed) || (cur.climbed === climbed && d < cur.d)) best.set(key, { u, l, d, climbed });
      });
      const fe = [...best.values()].map(e => [e.u, e.l, e.d]);
      const runs = [];
      for (let x = 0; x < w; x++) {
        let y = 0;
        while (y < h) {
          if (!walk(idx(x, y)) || runLen[idx(x, y)] >= 3 && !stairAt(idx(x, y))) { y++; continue; }
          const y0 = y;
          y++;
          while (y < h && walk(idx(x, y)) && (runLen[idx(x, y)] < 3 || stairAt(idx(x, y))) && link(x, y - 1, 0, 1, 2)) y++;
          const y1 = y - 1;
          const top = link(x, y0 - 1, 0, 1, 2) ? node[idx(x, y0 - 1)] : -1;
          const bot = link(x, y1, 0, 1, 2) ? node[idx(x, y1 + 1)] : -1;
          let ladder = false, stairs = false;
          for (let yy = y0; yy <= y1; yy++) { ladder ||= grid.isLadder(x, yy); stairs ||= stairAt(idx(x, yy)); }
          let rise = null;
          for (let yy = y0; yy <= y1; yy++) if (profiledStair(idx(x, yy))) rise = Math.max(rise ?? 0, stairRise[idx(x, yy)]);
          runs.push({ x, y0, y1, top, bot, ladder, stairs, rise });
        }
      }
      // the falls first: each group of falls tied together keeps its biggest landing area where it is
      const landings = [...new Set(fe.map(e => e[1]))].sort((a, b) => nodeSize[b] - nodeSize[a]);
      for (const anchor of landings) {
        if (delta.has(anchor)) continue;
        delta.set(anchor, 0);
        for (let pass = 0; pass < 1000; pass++) {
          let changed = false;
          for (const [u, l, d] of fe) {
            if (delta.has(l) && !delta.has(u)) { delta.set(u, delta.get(l) + d); changed = true; }
            else if (delta.has(u) && !delta.has(l)) { delta.set(l, delta.get(u) - d); changed = true; }
          }
          if (!changed) break;
        }
      }
      // then the areas no fall speaks of follow the ones they are joined to by a narrow passage (a
      // passage between two areas the falls placed is a ramp between them); a ladder climbs as many
      // tiles as it is long, unless the two ends already stand at different levels
      // (short passages first: a doorway joins one floor, a long staircase more likely leads to another)
      for (const maxLen of [2, 4, 8, Infinity]) for (let pass = 0; pass < 1000; pass++) {
        let changed = false;
        for (const r of runs) {
          if (r.top < 0 || r.bot < 0 || r.y1 - r.y0 + 1 > maxLen) continue;
          const tc = idx(r.x, r.y0 - 1), bc = idx(r.x, r.y1 + 1);
          const rise = r.rise ?? ((r.ladder || r.stairs) && floorE0[tc] - floorE0[bc] < 0.9 ? r.y1 - r.y0 + 1 : 0);
          const tb = rise ? floorE0[bc] + rise - floorE0[tc] : 0;     // delta(top) - delta(bottom)
          if (delta.has(r.top) && !delta.has(r.bot)) { delta.set(r.bot, delta.get(r.top) - tb); changed = true; }
          else if (delta.has(r.bot) && !delta.has(r.top)) { delta.set(r.top, delta.get(r.bot) + tb); changed = true; }
        }
        if (!changed) break;
      }
      for (let i = 0; i < w * h; i++) {
        const d = node[i] >= 0 ? delta.get(node[i]) : undefined;
        if (d) { floorE[i] += d; surfNArr[i] += d; surfSArr[i] += d; }
      }
      for (const r of runs) {
        if (r.stairs && r.rise === null) continue; // source-marked wide flights are joined across their columns below
        const dt = r.top >= 0 ? delta.get(r.top) : undefined, db = r.bot >= 0 ? delta.get(r.bot) : undefined;
        if (dt === undefined && db === undefined) continue;
        const L = r.y1 - r.y0 + 1;
        if (dt !== undefined && db !== undefined) {
          // between two placed areas: a ramp from the one to the other (a ladder down to a lower floor)
          // A broad landing can already contain the first sloping ladder row.
          // Join its facing edge; its center sits halfway up the previous step.
          const hT = surfSArr[idx(r.x, r.y0 - 1)], hB = surfNArr[idx(r.x, r.y1 + 1)];
          for (let k = 0; k < L; k++) {
            const j = idx(r.x, r.y0 + k);
            surfNArr[j] = hT + (hB - hT) * k / L;
            surfSArr[j] = hT + (hB - hT) * (k + 1) / L;
            floorE[j] = (surfNArr[j] + surfSArr[j]) / 2;
            slope[j] = Math.abs(hT - hB) > 0.01 ? 1 : 0;
          }
          continue;
        }
        if (r.rise !== null) {
          // A mapped flight with only one landing still climbs its verified
          // rise, including an upper exit whose original wall stops walking.
          const end = dt !== undefined ? surfSArr[idx(r.x, r.y0 - 1)] : surfNArr[idx(r.x, r.y1 + 1)];
          for (let k = 0; k < L; k++) {
            const j = idx(r.x, r.y0 + k);
            surfNArr[j] = end + r.rise * (dt !== undefined ? -k : L - k) / L;
            surfSArr[j] = end + r.rise * (dt !== undefined ? -k - 1 : L - k - 1) / L;
            floorE[j] = (surfNArr[j] + surfSArr[j]) / 2; slope[j] = 1;
          }
          continue;
        }
        if (r.ladder) {
          // a ladder off one area's edge (to an exit at the map's edge): it climbs from that area
          const L1 = r.y1 - r.y0 + 1;
          const end = dt !== undefined ? surfSArr[idx(r.x, r.y0 - 1)] : surfNArr[idx(r.x, r.y1 + 1)];
          for (let k = 0; k < L1; k++) {
            const j = idx(r.x, r.y0 + k);
            if (dt !== undefined) { surfNArr[j] = end - k; surfSArr[j] = end - k - 1; }
            else { surfNArr[j] = end + (L1 - k); surfSArr[j] = end + (L1 - k - 1); }
            floorE[j] = (surfNArr[j] + surfSArr[j]) / 2;
            slope[j] = 1;
          }
          continue;
        }
        const a = dt ?? db, b = db ?? dt;                 // one end only: it moves with that area
        if (!a && !b) continue;
        for (let k = 0; k < L; k++) {
          const j = idx(r.x, r.y0 + k);
          surfNArr[j] += a + (b - a) * k / L;
          surfSArr[j] += a + (b - a) * (k + 1) / L;
          floorE[j] = (surfNArr[j] + surfSArr[j]) / 2;
          if (Math.abs(surfNArr[j] - surfSArr[j]) > 0.01) slope[j] = 1;
        }
      }
      // a narrow cell no run up or down the screen ties to an area - stepped onto sideways off one that moved, the end of a
      // ledge - moves as that one did, in turn (옥스・워드 대학교 ５: of two rock cells by its lift's top the drawing lets one across,
      // the far one had stayed where the lift starts - a hole 100 m deep beside the top)
      {
        const placed = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) if (node[i] >= 0 ? delta.has(node[i]) : floorE[i] !== floorE0[i]) placed[i] = 1;
        for (const r of runs) {
          if ((r.top >= 0 && delta.has(r.top)) || (r.bot >= 0 && delta.has(r.bot))) for (let y = r.y0; y <= r.y1; y++) placed[idx(r.x, y)] = 1;
        }
        for (let pass = 0; pass < 64; pass++) {
          const now = [];
          for (let i = 0; i < w * h; i++) {
            if (placed[i] || !narrow(i)) continue;
            const x = i % w, y = (i / w) | 0;
            for (const [dx, dy, d] of STEPS) {
              if (!link(x, y, dx, dy, d)) continue;
              const j = idx(x + dx, y + dy);
              if (placed[j] === 1) { now.push([i, floorE[j] - floorE0[j]]); break; }
            }
          }
          if (!now.length) break;
          for (const [i, d] of now) { floorE[i] += d; surfNArr[i] += d; surfSArr[i] += d; placed[i] = 1; }
        }
      }
      // Upstream source-marked flights share one gradient across their width.
      // The fork's measured fallStairs profiles remain authoritative.
      const seenStairs = new Uint8Array(w * h);
      for (let start = 0; start < w * h; start++) {
        if (seenStairs[start] || !walk(start) || !stairAt(start) || profiledStair(start)) continue;
        const cells = [start]; seenStairs[start] = 1;
        for (let head = 0; head < cells.length; head++) {
          const cell = cells[head], x = cell % w, y = (cell / w) | 0;
          for (const [dx, dy, direction] of STEPS) {
            if (!link(x, y, dx, dy, direction)) continue;
            const next = idx(x + dx, y + dy);
            if (!seenStairs[next] && stairAt(next) && !profiledStair(next)) { seenStairs[next] = 1; cells.push(next); }
          }
        }
        let y0 = h, y1 = -1;
        for (const cell of cells) { const y = (cell / w) | 0; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        const landingHeight = (row, dy) => {
          const heights = [];
          for (const cell of cells) {
            const x = cell % w, y = (cell / w) | 0;
            if (y !== row || !link(x, y, 0, dy, dy > 0 ? 2 : 8)) continue;
            const neighbor = idx(x, y + dy);
            if (!stairAt(neighbor) || profiledStair(neighbor)) heights.push(dy > 0 ? surfNArr[neighbor] : surfSArr[neighbor]);
          }
          return heights.length ? heights.reduce((sum, value) => sum + value, 0) / heights.length : undefined;
        };
        let top = landingHeight(y0, -1), bottom = landingHeight(y1, 1);
        if (top === undefined && bottom === undefined) continue;
        const length = y1 - y0 + 1;
        if (top === undefined) top = bottom + length;
        if (bottom === undefined) bottom = top - length;
        for (const cell of cells) {
          const row = ((cell / w) | 0) - y0;
          surfNArr[cell] = top + (bottom - top) * row / length;
          surfSArr[cell] = top + (bottom - top) * (row + 1) / length;
          floorE[cell] = (surfNArr[cell] + surfSArr[cell]) / 2; slope[cell] = Math.abs(top - bottom) > 0.01 ? 1 : 0;
        }
      }
      const authoredFloors = new Set(hinted.map(hint => hint[0]));
      // Hanover's measured clearing already includes the cornfield
      // drop. Do not add the ten-tile fall a second time to this slope.
      if (opts.absoluteFloors) for (const [i, n, s] of hinted) {
        if (!isFloorIdx(i) || pit[i]) continue;
        floorE[i] = (n + s) / 2;
        surfNArr[i] = n;
        surfSArr[i] = s;
        slope[i] = Math.abs(n - s) > 0.01 ? 1 : 0;
      }
      gradePassageChains({ w, h, node, runs, anchored: new Set(edges.flatMap(edge => edge.slice(0, 2))), walk, link,
        protectedCell: i => stairAt(i) || authoredFloors.has(i),
        floor: floorE, north: surfNArr, south: surfSArr, slope });
      const resolved = Uint8Array.from(slope, (value, i) => value || node[i] >= 0 && delta.has(node[i]) || authoredFloors.has(i) ? 1 : 0);
      for (const run of runs) if (delta.has(run.top) || delta.has(run.bot)) {
        for (let y = run.y0; y <= run.y1; y++) resolved[idx(run.x, y)] = 1;
      }
      completePassagePockets({ w, h, node, resolved, walk, link,
        protectedCell: i => stairAt(i) || authoredFloors.has(i), floor: floorE, north: surfNArr, south: surfSArr, slope });
      // floor that cannot be walked on (under furniture, behind counters) moves with what is beside it
      {
        const moved = new Uint8Array(w * h), q = [];
        for (let i = 0; i < w * h; i++) if (walk(i) || opts.absoluteFloors && authoredFloors.has(i)) {
          moved[i] = 1;
          q.push(i);
        }
        for (let head = 0; head < q.length; head++) {
          const i = q[head], x = i % w, y = (i / w) | 0, d = floorE[i] - floorE0[i];
          for (const [dx, dy] of N4) {
            if (!valid(x + dx, y + dy)) continue;
            const j = idx(x + dx, y + dy);
            if (moved[j] || !isFloorIdx(j)) continue;
            moved[j] = 1;
            if (d) { floorE[j] += d; surfNArr[j] += d; surfSArr[j] += d; }
            q.push(j);
          }
        }
      }
      // cliff walls follow the floors they stand between
      for (let i = 0; i < w * h; i++) {
        if (Number.isNaN(cliffTop[i])) continue;
        const u = cliffU[i], l = cliffL[i];
        const du = u >= 0 ? floorE[u] - floorE0[u] : 0;
        cliffTop[i] += du;
        cliffBase[i] += l >= 0 ? floorE[l] - floorE0[l] : du;
      }
      // the drops: the fall's cell and what it passes through, open down past where it lands
      shaft = new Uint8Array(w * h);
      shaftTop = new Float32Array(w * h).fill(-Infinity);
      shaftRowH = new Float32Array(w * h).fill(NaN);
      shaftDepth = new Float32Array(w * h).fill(Infinity);
      for (const dr of drops) {
        const hU = floorE[dr.from];
        const hL = dr.land >= 0 ? floorE[dr.land] : hU - dr.f.n;
        if (hU - hL < 0.9) continue;                      // lands on the same level: a slide, not a drop
        const span = dr.f.n + 1;                          // rows from the ledge to where it lands
        const put = (j, k) => {
          shaft[j] = 1;
          shaftTop[j] = Math.max(shaftTop[j], hU);
          const rh = hU + (hL - hU) * k / span;            // the height this row of the drawing stands for
          shaftRowH[j] = Number.isNaN(shaftRowH[j]) ? rh : Math.max(shaftRowH[j], rh);
          shaftDepth[j] = Math.min(shaftDepth[j], hL - 4);
        };
        put(idx(dr.f.x, dr.f.y), 1);
        for (const [j, k] of dr.cells) put(j, k + 1);
      }
      // a narrow thing drawn down the face under the ledge (a pillar, a pipe: wall tiles one or two wide with the drop either
      // side and the ledge, or more of the same, above) is part of that face, not a wall standing up out of the drop
      // (병든 시계탑 3: its towers' pillars stood as thin walls along the walkway)
      for (let y = 1; y < h; y++) for (let x = 1; x < w - 1; x++) {
        const i = idx(x, y);
        if (!shaft[i - 1] || shaft[i] || !solid[i] || pit[i]) continue;
        let n = 0;
        while (n < 3 && x + n < w && solid[i + n] && !pit[i + n] && !shaft[i + n]) n++;
        if (n > 2 || x + n >= w || !shaft[i + n]) continue;
        const run = [];
        for (let k = 0; k < n; k++) run.push(i + k);
        if (!run.every(j => shaft[j - w] || walk(j - w))) continue;
        for (const j of run) {
          shaft[j] = 1; fallStats.pillars++;
          shaftTop[j] = Math.max(shaftTop[i - 1], shaftTop[i + n]);
          shaftRowH[j] = Math.max(shaftRowH[i - 1], shaftRowH[i + n]);
          shaftDepth[j] = Math.min(shaftDepth[i - 1], shaftDepth[i + n]);
        }
      }
      for (let i = 0; i < w * h; i++) if (shaft[i]) { pit[i] = 1; fallStats.shaft++; }
      // a wall between an area the falls raised and the lower one below it is the cliff face drawn in
      // 2D: its top is the upper floor's edge with a low lip, not a wall rising over that floor
      for (let x = 0; x < w; x++) {
        let y = 0;
        while (y < h) {
          if (!solid[idx(x, y)] || pit[idx(x, y)]) { y++; continue; }
          const y0 = y;
          while (y < h && solid[idx(x, y)] && !pit[idx(x, y)]) y++;
          const y1 = y - 1;
          const up = valid(x, y0 - 1) ? idx(x, y0 - 1) : -1, dn = valid(x, y1 + 1) ? idx(x, y1 + 1) : -1;
          if (up < 0 || dn < 0 || !isFloorIdx(up) || !isFloorIdx(dn) || y1 - y0 + 1 > 12) continue;
          if (floorE[up] - floorE[dn] < 0.9) continue;
          if (floorE[up] === floorE0[up] && floorE[dn] === floorE0[dn]) continue;   // the falls moved neither
          for (let yy = y0; yy <= y1; yy++) {
            const j = idx(x, yy);
            if (solid[j] === SOLID_MASS) continue;
            cliffTop[j] = floorE[up] + PARAPET; cliffBase[j] = floorE[dn]; cliffU[j] = up; cliffL[j] = dn;
          }
        }
      }
      fallStats.raised = [...delta.values()].filter(d => d).length;
    }
  }
  const liftEnds = [];
  for (const lift of lifts) {
    const bottom = idx(lift.x, lift.yBottom), top = idx(lift.x, lift.yTop);
    const hb = liftCell[bottom] === 2 || isFloorIdx(bottom) ? floorE[bottom] : 0;
    const landing = liftCell[top] === 2, ht = landing ? floorE[top] : hb + lift.yBottom - lift.yTop;
    const y0 = landing ? lift.yTop + 1 : lift.yTop, length = lift.yBottom - y0;
    for (let y = y0; y < lift.yBottom; y++) for (let x = lift.x - 2; x <= lift.x + 2; x++) {
      if (!valid(x, y) || liftCell[idx(x, y)] !== 1) continue;
      const cell = idx(x, y), row = y - y0;
      surfNArr[cell] = ht + (hb - ht) * row / length;
      surfSArr[cell] = ht + (hb - ht) * (row + 1) / length;
      floorE[cell] = (surfNArr[cell] + surfSArr[cell]) / 2; slope[cell] = 1;
    }
    liftEnds.push({ lift, hb, ht });
  }
  // the chutes (above): from the north edge of the first cell, level with the floor it is left from, down to the south edge
  // of the last, level with the floor it comes onto - as steep as the slide is short
  for (const C of chutes) {
    const ht = floorE[C.top], hb = floorE[C.bottom], n = C.cells.length;
    C.cells.forEach((j, k) => {
      surfNArr[j] = ht + (hb - ht) * k / n; surfSArr[j] = ht + (hb - ht) * (k + 1) / n;
      floorE[j] = (surfNArr[j] + surfSArr[j]) / 2; slope[j] = Math.abs(ht - hb) > 0.01 ? 1 : 0;
    });
  }
  for (let i = 0; i < w * h; i++) if (liftCell[i] || chuteCell[i]) { solid[i] = 0; empty[i] = 0; pit[i] = 0; }
  // a dais: a small walkable wall top with its top and rim drawn over it (a podium, a stage: a solid
  // picture, not a ladder's rungs) and a row of steps in front stands a little above the ground, the
  // steps rising to it
  const DAIS_H = 0.5;                                   // tiles
  let daises = 0;
  {
    const topAt = i => isWallTop(grid.tile(i % w, (i / w) | 0, 0)) || isWallTop(grid.tile(i % w, (i / w) | 0, 1));
    const daisCell = i => isFloorIdx(i) && !slope[i] && topAt(i) && objType[i] === 2 && grid.anyPassable(i % w, (i / w) | 0) &&
      tileAvg(grid.tile(i % w, (i / w) | 0, 2)).cover > 0.6;
    const seen = new Uint8Array(w * h);
    for (let s = 0; s < w * h; s++) {
      if (seen[s] || !daisCell(s)) continue;
      const cells = [s];
      seen[s] = 1;
      for (let hd = 0; hd < cells.length; hd++) {
        const x = cells[hd] % w, y = (cells[hd] / w) | 0;
        for (const [dx, dy] of N4) {
          if (!valid(x + dx, y + dy)) continue;
          const j = idx(x + dx, y + dy);
          if (!seen[j] && daisCell(j)) { seen[j] = 1; cells.push(j); }
        }
      }
      if (cells.length < 2 || cells.length > 40) continue;   // (a whole floor of such tiles is no dais)
      const steps = [];
      for (const j of cells) {
        const x = j % w, y = (j / w) | 0;
        if (!valid(x, y + 1)) continue;
        const k = idx(x, y + 1);
        if (isFloorIdx(k) && !slope[k] && !topAt(k) && grid.passable(x, y + 1, 8) && grid.passable(x, y, 2)) steps.push(k);
      }
      if (!steps.length) continue;
      for (const j of cells) { floorE[j] += DAIS_H; surfNArr[j] += DAIS_H; surfSArr[j] += DAIS_H; }
      for (const k of steps) { surfNArr[k] += DAIS_H; floorE[k] = (surfNArr[k] + surfSArr[k]) / 2; slope[k] = 1; }
      daises++;
    }
  }
  // pits: no floor; their walls run far down
  const PIT_DEPTH = 8;
  const pitE = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    if (!pit[i]) continue;
    const x = i % w, y = (i / w) | 0;
    let m = Infinity;
    for (const [dx, dy] of N4) if (isFloor(x + dx, y + dy)) m = Math.min(m, floorE[idx(x + dx, y + dy)]);
    pitE[i] = (m === Infinity ? 0 : m) - PIT_DEPTH;
  }
  // a side view's chasm is one open shaft: every hole in it goes down to the same depth
  if (sideAirDepth !== null) for (let i = 0; i < w * h; i++) if (pit[i]) pitE[i] = sideAirDepth;
  if (shaft) for (let i = 0; i < w * h; i++) if (shaft[i]) pitE[i] = shaftDepth[i];
  // under an open sky (maphints.js openSky) every drop is the same air: all of them, and the faces of what stands in it, go
  // down as far as the deepest
  if (opts.openSky) {
    for (let i = 0; i < w * h; i++) if (pit[i]) OPEN_LEVEL = Math.min(OPEN_LEVEL, pitE[i]);
    for (let i = 0; i < w * h; i++) if (pit[i]) pitE[i] = OPEN_LEVEL;
  }
  // Use the established floor solution. Do not infer extra height from
  // stairs painted on a level floor or a transfer marker.
  const stairX = new Map(), banisters = new Map();
  // Interpolate straight runs on winding terrace stairs. At a turn the
  // solved heights on either side disagree, so keep the level corner.
  if (sideStairTiles.size) for (const flight of stairFlights) for (const i of flight.cells) {
    const x = i % w, y = (i / w) | 0;
    if (!x || x === w - 1 || slope[i] ||
        !(sideStairTiles.has(grid.tile(x, y, 0)) || sideStairTiles.has(grid.tile(x, y, 1)))) continue;
    if (![i - 1, i + 1].every(k => isFloorIdx(k) && walkAcross(i, k))) continue;
    // A level landing meets its neighbour half a tile from the centre.
    const west = (floorE[i] - floorE[i - 1]) * (stairCell[i - 1] ? 1 : 2);
    const east = (floorE[i + 1] - floorE[i]) * (stairCell[i + 1] ? 1 : 2);
    if (Math.abs(west) <= 0.01 || Math.abs(west - east) > 0.001) continue;
    stairX.set(i, (west + east) / 2);
    slope[i] = 1;
  }
  for (const [x0, y0, x1, y1, a, b, axis] of [...(opts.stairFloors || []), ...(opts.fallStairs || [])]) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      if (!valid(x, y)) continue;
      const i = idx(x, y);
      if (!isFloorIdx(i) || liftCell[i] || chuteCell[i]) continue;
      stairCell[i] = 1;
      if (axis === 'x' && Math.abs(b - a) > 0.01) {
        stairX.set(i, (b - a) / (x1 - x0 + 1));
        slope[i] = 1;
        const tile = grid.tile(x, y, 2);
        const sheet = grid.tileset.tileset_names[5 + (tile >> 8)];
        if (opts.solidArt && (y === y0 || y === y1) && (queenStep(sheet, tile) ||
            sheet === hallSheet && [8, 9, 11, 12, 24, 28].includes(tile & 255)))
          banisters.set(i, y === y0 ? 0.12 : T - 0.12);
      }
    }
  }
  const markedSteps = new Set((opts.stairs || []).map(n => TILE.A5 + n));
  // All three flights on the ice landing use the same floor surface.
  // The side-view tiles include a diagonal silhouette and the rail.
  const iceLanding = opts.solidArt && grid.tileset.tileset_names.includes(hallSheet, 5) &&
    grid.tileset.tileset_names[4] === 'ウィンターベル (5)';
  function stepped(i, x, y, t0, t1, t2) {
    if (!slope[i] || pit[i] || liftCell[i] || chuteCell[i] || isWater(t0) || isWater(t1)) return false;
    if (t2 && courtSurface(grid, x, y, t2) === 'stair tread') return true;
    if (t2 && pageantSurface(grid, x, y, t2) === 'stair tread') return true;
    if (t2 && thicketSurface(grid, x, y, t2) === 'stair tread') return true;
    if (t2 && expressSurface(grid, x, y, t2) === 'stair tread') return true;
    if (t2 && gourdSurface(grid, x, y, t2) === 'stair tread') return true;
    if (stairCell[i] || markedSteps.has(t0) || markedSteps.has(t1)) return true;
    return (sideCell[i] || opts.sideView) && grid.anyPassable(x, y) && !grid.isLadder(x, y) &&
      !isBridgeDeckTile(t2, grid.tileset.tileset_names) && !opts.floorHints?.some(([x0, y0, x1, y1]) =>
        x >= x0 && x <= x1 && y >= y0 && y <= y1);
  }
  // Extend a bordering wall to the lowest point of the shared edge.
  const surfN = i => (pit[i] ? pitE[i] : surfNArr[i]);
  const surfS = i => (pit[i] ? pitE[i] : surfSArr[i]);
  const crossRise = i => stairX.get(i) || 0;
  const edgeE = (i, side) => side === 'N' || side === 'S'
    ? (side === 'N' ? surfN(i) : surfS(i)) - Math.abs(crossRise(i)) / 2
    : Math.min(surfN(i), surfS(i)) + (side === 'E' ? 0.5 : -0.5) * crossRise(i);
  // solids: base (where their art starts) and top
  const solidBase = new Float32Array(w * h), solidTop = new Float32Array(w * h);
  const mossBank = (x, y) => opts.absoluteFloors && grid.tileset.tileset_names[4] === 'do8' &&
    grid.tile(x, y, 0) === 1614 && !grid.tile(x, y, 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (!solid[i] || pit[i]) continue;
    let lo = Infinity, hi = -Infinity, ledge = -Infinity;
    for (const [dx, dy] of N4) {
      if (shaft && valid(x + dx, y + dy) && shaft[idx(x + dx, y + dy)]) ledge = Math.max(ledge, shaftTop[idx(x + dx, y + dy)]);
      if (!isFloor(x + dx, y + dy)) continue;
      const j = idx(x + dx, y + dy);
      lo = Math.min(lo, surfN(j), surfS(j)); hi = Math.max(hi, surfN(j), surfS(j));
    }
    if (lo === Infinity) { lo = 0; hi = 0; }
    if (mossBank(x, y)) height[i] = 0.38;
    if (shaft && shaft[i - w] && solid[i] === SOLID_MASS && isFloor(x, y + 1) &&
        rootCourse(grid.tileset.tileset_names[4], grid.tile(x, y, 0), grid.tile(x, y - 1, 0))) {
      hi = surfN(i + w);
      ledge = -Infinity;
      height[i] = 1;
    }
    solidBase[i] = lo;
    solidTop[i] = Math.max(hi, ledge) + height[i];      // (walls beside a drop rise to the ledge above it)
    // (in a terraced town a wall or house between a street and a higher terrace stands its height above the
    // street, or as a retaining wall a little over the terrace - not its height again over the terrace: a tower)
    if (opts.terraces) solidTop[i] = Math.max(lo + height[i], Math.max(hi, ledge) + Math.min(height[i], PARAPET));
  }
  const hasWoods = forestKind(grid.tileset.tileset_names[3], 90) && wallKind.includes(90);
  const forestCell = i => hasWoods && solid[i] === SOLID_WALL && !pit[i] && wallKind[i] === 90;
  if (hasWoods) levelWoods(w, h, forestCell, i => isFloorIdx(i) || shaft?.[i], solidBase, solidTop, height);
  // solids with no floor neighbour inherit the level of solid neighbours (so blocks stay flush)
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = idx(x, y);
      if (!solid[i] || pit[i] || forestCell(i)) continue;
      let hasFloor = false;
      for (const [dx, dy] of N4) if (isFloor(x + dx, y + dy)) hasFloor = true;
      if (hasFloor) continue;
      let hi = -Infinity, lo = Infinity;
      for (const [dx, dy] of N4) {
        if (!isSolid(x + dx, y + dy)) continue;
        const j = idx(x + dx, y + dy);
        hi = Math.max(hi, solidTop[j] - height[j]);
        lo = Math.min(lo, solidBase[j]);
      }
      if (hi !== -Infinity) { solidTop[i] = Math.max(solidTop[i], hi + height[i]); solidBase[i] = lo; }
    }
  }

  // Keep blocked clusters in the terrace graph until the streets and
  // foundations have elevations. Only the new prop owns their volume.
  for (const i of modelFeet) if ((solid[i] === SOLID_MASS ||
      boardFloor.has(i) && solid[i] === SOLID_WALL && !isSide[i] && !doorTop.has(i)) &&
      !forcedSolid[i] && !cliffFace[i]) {
    solid[i] = height[i] = 0;
    stripOf[i] = null;
    floorE[i] = surfNArr[i] = surfSArr[i] = solidBase[i];
  }
  // Only cancel the inferred drop behind an intact tower at the south
  // edge. Keep its normal street-height base for breaches and repair.
  if (fitRoofs) {
    const footing = (i, street) => solid[i] === SOLID_WALL && !roofs.panels.has(i) &&
      !cliffFace[i] && !rimCell[i] && !pit[i] && !slope[i] && !raisedTop[i] &&
      !liftCell[i] && !chuteCell[i] && !doorTop.has(i) && !sideTop.has(i) &&
      cliffU[i] === street && cliffL[i] < 0 && solidBase[i] === floorE[street] &&
      cliffTop[i] === solidBase[i] + PARAPET;
    for (const i of winterCliffTowers(grid, footing)) cliffTop[i] = NaN;
  }
  for (let i = 0; i < w * h; i++) if (!Number.isNaN(cliffTop[i])) { solidBase[i] = cliffBase[i]; solidTop[i] = cliffTop[i]; }
  for (const [i, top] of sideTop) { solidTop[i] = Math.max(solidTop[i], top); solidBase[i] = Math.min(solidBase[i], sideAirDepth ?? solidBase[i]); }
  const liftRockTop = new Float32Array(w * h).fill(NaN), liftRockBase = new Float32Array(w * h).fill(Infinity);
  for (const { lift, hb, ht } of liftEnds) {
    const kindOf = cell => { const tile = grid.tile(cell % w, (cell / w) | 0, 0); return tile >= 2048 ? 2048 + Math.floor((tile - 2048) / 48) * 48 : tile; };
    const rock = new Set(), shaftCells = [];
    for (let y = lift.yTop; y <= lift.yBottom; y++) for (let x = lift.x - 2; x <= lift.x + 2; x++) {
      if (valid(x, y) && liftCell[idx(x, y)] === 1) { const cell = idx(x, y); rock.add(kindOf(cell)); shaftCells.push(cell); }
    }
    const seen = new Uint8Array(w * h), queue = [];
    const visit = cell => { if (!seen[cell] && solid[cell] && !pit[cell] && rock.has(kindOf(cell))) { seen[cell] = 1; queue.push(cell); } };
    for (const cell of shaftCells) for (const [dx, dy] of N4) if (valid(cell % w + dx, ((cell / w) | 0) + dy)) visit(idx(cell % w + dx, ((cell / w) | 0) + dy));
    for (let head = 0; head < queue.length; head++) {
      const cell = queue[head];
      liftRockTop[cell] = Math.max(Number.isNaN(liftRockTop[cell]) ? -Infinity : liftRockTop[cell], ht);
      liftRockBase[cell] = Math.min(liftRockBase[cell], hb);
      for (const [dx, dy] of N4) if (valid(cell % w + dx, ((cell / w) | 0) + dy)) visit(idx(cell % w + dx, ((cell / w) | 0) + dy));
    }
  }
  for (let cell = 0; cell < w * h; cell++) if (!Number.isNaN(liftRockTop[cell])) {
    solidTop[cell] = liftRockTop[cell]; solidBase[cell] = Math.min(solidBase[cell], liftRockBase[cell]);
  }
  for (const [i, { floor, broken, stone, dx, dy }] of bridgeRails) {
    if (solid[i] !== SOLID_RAIL || !isFloorIdx(floor)) { bridgeRails.delete(i); continue; }
    if (stone) {
      const base = dx ? Math.max(surfN(floor), surfS(floor)) : dy < 0 ? surfS(floor) : surfN(floor);
      solidBase[i] = dx ? Math.min(surfN(floor), surfS(floor)) : base;
      solidTop[i] = base + PARAPET_HEIGHT;
      continue;
    }
    solidBase[i] = Math.min(surfN(floor), surfS(floor));
    solidTop[i] = (surfN(floor) + surfS(floor)) / 2 + (broken ? 0 : 0.6);
  }
  if (fitRoofs) {
    const level = i => !cliffFace[i] && !pit[i] && !raisedTop[i] &&
      !slope[i] && Number.isNaN(cliffTop[i]) && !liftCell[i] && !chuteCell[i] && !doorTop.has(i);
    const facade = i => solid[i] === SOLID_MASS && level(i);
    // Certain rows of city houses are drawn directly over hedge or
    // masonry tops. They still need a roof and a street-facing facade.
    cityRoofs(grid, roofs.panels, town, i => facade(i) || solid[i] === SOLID_WALL &&
      level(i) && cityTile(grid.tileset.tileset_names, grid.tile(i % w, Math.floor(i / w), 2)), roofs.overhangs);
    roofs.cityTips = cityFronts(grid, roofs.panels, i =>
      (solid[i] === SOLID_MASS || solid[i] === SOLID_WALL) && level(i));
    winterTowers(grid, roofs.panels, facade);
    const allowRoof = i => (solid[i] === SOLID_MASS || solid[i] === SOLID_WALL) && level(i);
    roofs.caps = castleRoofs(grid, roofs.panels, allowRoof);
    for (const tip of winterFragments(grid, roofs.panels, allowRoof)) roofs.caps.add(tip);
    roofs.goldTips = goldRoofs(grid, roofs.panels, i => (solid[i] === SOLID_MASS || solid[i] === SOLID_WALL) && level(i));
    pairedRoofs(grid, roofs.panels, i => solid[i] === SOLID_WALL && level(i));
  }
  // Keep the eave continuous across drawings that straddle water and masonry.
  for (const [i, p] of roofs?.panels || []) {
    const supported = p.run.city || p.run.landmark || p.run.snowHouse || p.run.rural || p.run.quadRoof || p.run.gold ? solid[i] === SOLID_MASS || solid[i] === SOLID_WALL :
      p.run.castle || solid[i] === (p.run.winter ? SOLID_MASS : SOLID_WALL);
    if (!supported || pit[i]) { roofs.panels.delete(i); continue; }
    if (p.run.castle) p.run.eave ??= p.run.cells.reduce((top, k) => Math.max(top, solidTop[k], solidBase[k] + 3.75), -Infinity);
    p.run.eave ??= p.run.cells.reduce((top, k) => Math.max(top,
      p.run.paired ? solidTop[k] : solidBase[k] + (p.run.wallRows ?? 2.5)), -Infinity);
    p.eave = p.run.eave;
    solidTop[i] = p.eave + p.rise(0.5);
  }
  // Both landings meet the same span, even when the facade on one
  // side has an extra painted row. Leave the street below untouched.
  for (const { ends, support, overlap } of winterSpans) {
    if (solid[support] !== SOLID_WALL) continue;
    const top = solidTop[support];
    for (const i of ends) if (solid[i] === SOLID_WALL && solidBase[i] < top) solidTop[i] = top;
    // A painted wall can run one course under the first row of the
    // suspended planks. Trim only protrusions, never fill an open street.
    for (const i of overlap) if (solid[i] === SOLID_WALL && solidBase[i] < top - 0.24)
      solidTop[i] = Math.min(solidTop[i], top - 0.24);
  }
  // walls that are the front of a raised floor (maphints caps [x0, y0, x1, y1, top]): their top no higher than that floor
  // (a gallery's front of bookshelves rose two tiles over the gallery, standing on it as on a terrace)
  for (const [x0, y0, x1, y1, top] of opts.caps || []) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (isSolid(x, y)) { const i = idx(x, y); solidTop[i] = Math.min(solidTop[i], Math.max(solidBase[i], top)); }
  }
  // solids as tall as a map hint says (maphints tops [x0, y0, x1, y1, top]): a castle front between floors raised by hand,
  // as high as the floor behind it - inside a big block nothing tells the cells away from the floors how high they are
  for (const [x0, y0, x1, y1, top] of opts.tops || []) {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (isSolid(x, y)) { const i = idx(x, y); solidTop[i] = Math.max(solidBase[i], top); }
  }
  // a painted cliff's face (maphints highGround): from the ground at its foot up to the plateau over it - its drawing from the
  // foot up, the plateau's ground on its top
  if (hg) for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) {
    const i = idx(x, y);
    if (!cliffFace[i] || (y > 0 && cliffFace[idx(x, y - 1)])) continue;
    let y1 = y;
    while (valid(x, y1 + 1) && cliffFace[idx(x, y1 + 1)]) y1++;
    const top = surfS(faceUp[i]), foot = valid(x, y1 + 1) && isFloorIdx(idx(x, y1 + 1)) ? surfN(idx(x, y1 + 1)) : top - hg.height;
    for (let yy = y; yy <= y1; yy++) { solidTop[idx(x, yy)] = top; solidBase[idx(x, yy)] = Math.min(foot, top); }
  }

  // ---- doorways: a walkable notch in a facade (door tile / door event) gets a lintel ------
  // A door picture (an event's door graphic, or a door tile) stands on the facade's front face as in 2D
  // and the opening goes up to its top, so the wall continues right above it; an empty doorway is 1.25 high.
  const isDoorCell = opts.isDoorCell || (() => false);
  const OPEN = 1.25; // opening height in tiles of a doorway without a door picture
  const stackConsumed = new Uint8Array(w * h);
  // A pair of foreshortened caps is painted on empty sky behind the
  // retaining wall. Its real coping belongs to the adjacent masonry.
  const coastLayer = opts.solidArt ? grid.tileset.tileset_names.indexOf(seaSheet, 5) : -1;
  if (coastLayer >= 5) for (let y = 0; y + 1 < h; y++) for (let x = 0; x < w; x++) {
    const tile = grid.tile(x, y, 2);
    if (5 + (tile >> 8) === coastLayer && ((tile & 255) === 6 || (tile & 255) === 7) &&
        seasideCourse(grid, x, y, seaSheet, tile) && solid[idx(x, y + 1)]) stackConsumed[idx(x, y)] = 1;
  }
  for (const i of grates) {
    if (!isFloorIdx(i) || slope[i] || crossRise(i) || clear[i]) grates.delete(i);
    else stackConsumed[i] = 1;
  }
  for (const i of balustrades.keys()) stackConsumed[i] = 1;
  for (const i of abutments) if (solid[i]) stackConsumed[i] = 1;
  for (const i of roofs?.caps || []) stackConsumed[i] = 1;
  for (const i of roofs?.snowTips || []) stackConsumed[i] = 1;
  for (const i of roofs?.quadTips || []) stackConsumed[i] = 1;
  for (const i of roofs?.goldTips || []) stackConsumed[i] = 1;
  for (const i of roofs?.villageTips || []) stackConsumed[i] = 1;
  for (const [i, p] of roofs?.panels || []) if (p.run.art?.has(i)) stackConsumed[i] = 1;
  for (const i of roofs?.overhangs || []) stackConsumed[i] = 1;
  for (const i of roofs?.cityTips?.keys() || []) stackConsumed[i] = 1;
  const doorways = [];
  const doorBelow = new Map(); // solid cell index -> doorway under its south face
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = idx(x, y);
    if (!isFloorIdx(i) || slope[i] || roofs?.villageTips?.has(i)) continue;
    const shaftBehind = valid(x, y - 1) && ((!!sideBox && !!pit[idx(x, y - 1)]) || (!!shaft && !!shaft[idx(x, y - 1)]));   // a door into the drop
    if ((!isSolid(x, y - 1) && !shaftBehind) || !isSolid(x - 1, y) || !isSolid(x + 1, y)) continue;
    if (!isFloor(x, y + 1)) continue;
    const t2 = grid.tile(x, y, 2);
    // A balcony sill fills the floor below the event's moving door.
    const hasArt = isVisible(t2) && objType[i] !== 2 && !wardWalk.has(i);
    if (!hasArt && !isDoorCell(x, y)) continue;
    const base = floorE[i];
    const topD = Math.min(solidTop[idx(x - 1, y)], solidTop[idx(x + 1, y)]);
    if (topD - base < 2) continue;
    const picH = opts.doorHeight?.(x, y) || 0;
    const open = picH > 0 ? Math.min(Math.max(picH, 1), topD - base) : hasArt ? 1 : OPEN;
    const d = { x, y, base, top: topD, art: hasArt ? t2 : 0, shaft: shaftBehind && !isSolid(x, y - 1), open };
    if (hasArt) stackConsumed[i] = 1;
    doorways.push(d);
    doorBelow.set(idx(x, y - 1), d);
  }

  // ---- standees (upright B-E objects that are not part of a mass) ---------------------
  const hscratch = document.createElement('canvas');
  hscratch.width = TS * 2; hscratch.height = TS;
  const hctx = hscratch.getContext('2d', { willReadFrequently: true });
  const hconnCache = new Map();
  function hConnected(leftId, rightId) {
    const key = leftId + ':' + rightId;
    if (hconnCache.has(key)) return hconnCache.get(key);
    hctx.clearRect(0, 0, TS * 2, TS);
    sourceDrawer.draw(hctx, leftId, 0, 0);
    sourceDrawer.draw(hctx, rightId, TS, 0);
    const a = hctx.getImageData(TS - 1, 0, 2, TS).data;
    let both = 0, any = 0;
    for (let i = 0; i < TS; i++) {
      const al = a[i * 8 + 3] > 100, ar = a[i * 8 + 7] > 100;
      if (al && ar) both++;
      if (al || ar) any++;
    }
    const res = both >= 6 && both >= any * 0.45;
    hconnCache.set(key, res);
    return res;
  }
  const taken = i => stackConsumed[i] || extCell[i] || flatCell[i];
  if (market && grid.tileset.tileset_names.includes('Outside_B', 5)) {
    const flat = (x, y) => isFloor(x, y) && !taken(idx(x, y)) && !slope[idx(x, y)] && !isDoorCell(x, y);
    for (let i = 0; i < w * h; i++) {
      if (objType[i] !== 2) continue;
      const x = i % w, y = Math.floor(i / w), tile = grid.tile(x, y, 2);
      if (grid.tileset.tileset_names[5 + (tile >> 8)] === 'Outside_B' && flat(x, y))
        bankPlant(grid, x, y, tile, flat, market.pieces, stackConsumed);
    }
  }
  // (maphints overlaps: things drawn over each other - 포자의 숲's mushrooms, one's cap over another's: a piece drawn above the
  // player that does not go on from the piece under it but runs on into a piece beside it in its row is that one's - the climb
  // up a column stops there)
  const othersPiece = (x, yy, t, under) => {
    if (!opts.overlaps || connected(t, under)) return false;
    const l = valid(x - 1, yy) ? grid.tile(x - 1, yy, 2) : 0, r = valid(x + 1, yy) ? grid.tile(x + 1, yy, 2) : 0;
    return (isVisible(l) && hConnected(l, t)) || (isVisible(r) && hConnected(t, r));
  };
  const edgeFence = i => objType[i] === 3 && (grid.flag(grid.tile(i % w, (i / w) | 0, 2)) & F.ALL) !== 0 && grid.anyPassable(i % w, (i / w) | 0);
  // things n rows tall set one behind another in a column (maphints.js cabinets: shelves along a side wall, each drawn
  // facing south): each its own, not one tall thing - their drawings run on into each other
  const cabRows = (x, y) => { for (const [x0, y0, x1, y1, n] of opts.cabinets || []) if (x >= x0 && x <= x1 && y >= y0 && y <= y1) return n; return 0; };
  let stacks = [];
  for (let x = 0; x < w; x++) {
    for (let y = h - 1; y >= 0; y--) {
      const i = idx(x, y);
      // (a walkable cell's upper art - a bridge deck, a podium's top, a carpet on stairs, a rail drawn on
      // its edge - lies on the floor; what blocks only some ways gets a rail on that edge)
      const onTable = solid[i] === SOLID_LOW && grid.isTableTop(x, y);
      if (taken(i) || objType[i] !== 2 || (solid[i] && !onTable) || pit[i] || grid.anyPassable(x, y)) continue;
      const tiles = [grid.tile(x, y, 2)];
      stackConsumed[i] = 1;
      const rowsMax = cabRows(x, y) || Infinity;
      // standing in a room: walkable floor in front of it, or something else standing there (a counter,
      // another shelf) whose drawing does not go on from this one (a roof's does: no room there)
      const fi = idx(x, y + 1);
      const roomFloor = valid(x, y + 1) && !solid[fi] && !pit[fi] && (grid.anyPassable(x, y + 1) || !connected(tiles[0], grid.tile(x, y + 1, 2)));
      // how many of the blocking pieces drawn over the wall from row ty up carry the drawing of the piece
      // under them on: a thing's top ends within three (a building's wall drawn with tiles goes on up -
      // none of that is taken)
      const wallRunFrom = (ty, prev) => {
        let n = 0;
        for (; ty >= 0 && n <= 3; ty--) {
          const tj = idx(x, ty), tt = grid.tile(x, ty, 2);
          if (taken(tj) || pit[tj] || !solid[tj] || objType[tj] !== 2 || !connected(tt, prev)) break;
          n++; prev = tt;
        }
        return n > 3 ? 0 : n;
      };
      let overWall = 0, wallRun = -1;
      let yy = y - 1;
      while (yy >= 0 && tiles.length < rowsMax) {
        const j = idx(x, yy);
        if (taken(j) || pit[j]) break;
        const t = grid.tile(x, yy, 2);
        if (wallRun < 0 && solid[j]) wallRun = roomFloor ? wallRunFrom(yy, tiles[tiles.length - 1]) : 0;
        // inside walls/masses only star tiles (tops of things standing in front) are taken - and the upper
        // part of a thing standing in a room against the wall, drawn over the wall's foot as blocking pieces
        // whose drawing goes on from the piece below (a bookshelf, a clock, a stove two to four tiles tall):
        // it was left on the wall face, behind the lower part, so the thing looked cut
        const furnitureTop = solid[j] && objType[j] === 2 && overWall < wallRun && connected(t, tiles[tiles.length - 1]);
        // the same blocking piece again: a railing / fence running north-south, many things in a row
        // rather than one tall thing (whose upper part is drawn above the player), so each stands on its
        // own cell (not so a tall shelf's middle repeated up the wall)
        if (t === tiles[tiles.length - 1] && objType[j] === 2 && !furnitureTop) break;
        if (objType[j] === 3 && othersPiece(x, yy, t, tiles[tiles.length - 1])) break;
        const ok = (objType[j] === 3 && !(edgeFence(j) && solid[idx(x, yy + 1)])) || furnitureTop || (!solid[j] && objType[j] === 2 && !grid.anyPassable(x, yy) && connected(t, tiles[tiles.length - 1]));
        if (!ok) break;
        if (furnitureTop) overWall++;
        tiles.push(t); stackConsumed[j] = 1; yy--;
      }
      stacks.push({ x, cellY: y, topY: y - tiles.length + 1, tiles, elev: 0, onTable });
    }
  }
  // orphan star tiles (drawn above the player, nothing under them to stand on): hang above the cell below
  // them (a lamp, the top of an arch over a path, a roof's eaves, moss hanging off a wall) - unless it is a
  // thing standing free on the ground: its drawing reaches down to the bottom of the tile, there is ground
  // under it, and no wall or block touches it (a croquet hoop, a tree, a statue, a lamp post, a gazebo)
  const reachesBottom = (() => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = TS;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const memo = new Map();
    return t => {
      if (memo.has(t)) return memo.get(t);
      cx.clearRect(0, 0, TS, TS);
      drawer.draw(cx, t, 0, 0);
      const a = cx.getImageData(0, TS - 2, TS, 2).data;
      let n = 0;
      for (let k = 3; k < a.length; k += 4) if (a[k] > 100) n++;
      memo.set(t, n >= 3);
      return n >= 3;
    };
  })();
  for (let x = 0; x < w; x++) {
    for (let y = h - 1; y >= 0; y--) {
      const i = idx(x, y);
      if (taken(i) || objType[i] !== 3 || solid[i] || pit[i]) continue;
      const tiles = [grid.tile(x, y, 2)];
      stackConsumed[i] = 1;
      let yy = y - 1;
      while (yy >= 0 && !taken(idx(x, yy)) && objType[idx(x, yy)] === 3 && !solid[idx(x, yy)] && !pit[idx(x, yy)] &&
        !othersPiece(x, yy, grid.tile(x, yy, 2), tiles[tiles.length - 1])) {
        tiles.push(grid.tile(x, yy, 2)); stackConsumed[idx(x, yy)] = 1; yy--;
      }
      const below = y + 1;
      const bi = idx(x, below);
      if (below < h && !taken(bi) && objType[bi] === 1 && !solid[bi] && !pit[bi] && connected(tiles[0], grid.tile(x, below, 2))) {
        tiles.unshift(grid.tile(x, below, 2));
        stackConsumed[bi] = 1;
        stacks.push({ x, cellY: below, topY: y - tiles.length + 2, tiles, elev: 0 });
      } else if (reachesBottom(tiles[0]) && (isVisible(grid.tile(x, y, 0)) || isVisible(grid.tile(x, y, 1))) &&
          !isSolid(x, y - tiles.length) && !isSolid(x - 1, y) && !isSolid(x + 1, y) && !isSolid(x, y + 1) &&
          !(valid(x, y + 1) && pit[idx(x, y + 1)])) {
        stacks.push({ x, cellY: y, topY: y - tiles.length + 1, tiles, elev: 0, star: true });
      } else if (!(below < h && (solid[bi] || pit[bi]))) {
        stacks.push({ x, cellY: Math.min(h - 1, below), topY: y - tiles.length + 1, tiles, elev: 1 });
      } else if (edgeFence(i) && solid[bi]) {
        // a fence along the top of a wall (the railing on a sea wall), drawn above the player: it stands on
        // its own cell (with nothing to hang over, it was left out)
        stacks.push({ x, cellY: y, topY: y - tiles.length + 1, tiles, elev: 0 });
      }
    }
  }
  // a piece drawn above the player beside a thing standing on the ground, whose drawing runs on into that
  // thing's at the same rows (a parasol's canopy, a tree's crown reaching past its trunk), is part of it:
  // it stands on the same foot row, clear under it (hanging a tile over the cell under it, it was lower
  // than the rest of the canopy and turned on its own)
  {
    const ground = stacks.filter(st => !st.elev && !st.onTable);
    const rowTile = (st, y) => (y >= st.topY && y <= st.cellY ? st.tiles[st.cellY - y] : 0);
    const meets = (o, x, t, y) => {
      const ot = rowTile(o, y);
      return !!ot && (o.x < x ? hConnected(ot, t) : hConnected(t, ot));
    };
    // (and on up through such pieces nobody took - over the wall behind too, the drawing going on)
    const extendUp = (st, by) => {
      for (let y = st.topY - 1; y >= 0; y--) {
        const j = idx(st.x, y), t = grid.tile(st.x, y, 2);
        if (taken(j) || objType[j] !== 3 || edgeFence(j) || pit[j] || !(meets(by, st.x, t, y) || connected(t, st.tiles[st.tiles.length - 1]))) break;
        st.tiles.push(t); stackConsumed[j] = 1; st.topY = y;
      }
    };
    for (let changed = true; changed;) {
      changed = false;
      for (const st of stacks) {
        if (st.elev !== 1 && !(opts.overlaps && st.star)) continue;    // (overlaps: a piece standing free beside it too)
        const bottom = st.topY + st.tiles.length - 1;
        const by = ground.find(o => Math.abs(o.x - st.x) === 1 && o.cellY > bottom && o.topY <= bottom &&
          st.tiles.some((t, r) => meets(o, st.x, t, bottom - r)));
        if (!by) continue;
        st.tiles = [...new Array(by.cellY - bottom).fill(0), ...st.tiles];
        st.cellY = by.cellY; st.elev = 0; st.joined = true;
        extendUp(st, by);
        ground.push(st);
        changed = true;
      }
      // its pieces drawn over the wall behind it, beside its own (left on the wall face, cut off it)
      for (const by of [...ground]) {
        for (const nx of [by.x - 1, by.x + 1]) {
          if (nx < 0 || nx >= w || ground.some(o => o.x === nx && o.cellY === by.cellY)) continue;
          for (let y = by.cellY; y >= by.topY; y--) {
            const j = idx(nx, y), t = grid.tile(nx, y, 2);
            if (taken(j) || objType[j] !== 3 || edgeFence(j) || !solid[j] || !meets(by, nx, t, y)) continue;
            const st = { x: nx, cellY: by.cellY, topY: y, tiles: [...new Array(by.cellY - y).fill(0), t], elev: 0, joined: true };
            stackConsumed[j] = 1;
            extendUp(st, by);
            stacks.push(st); ground.push(st);
            changed = true;
            break;
          }
        }
      }
    }
  }
  // a picture over a way between two walls - an arch, a gate's top with its raised portcullis, a door frame, a
  // lamp or a washing line across an alley: walls (not walkable in 2D) on both sides at all its rows and the way
  // under it walkable. It belongs to the facade it spans, so its rows stand as high as the walls' own rows beside
  // it, counted from the facade's foot row (where the walls end and the way goes on). As a free-standing picture
  // it stood on the floor (하얀 성시's gates: the raised portcullis lay on the ground under the arch) or hung a
  // tile up. Where its drawing runs on into the walls' (an arch's stones) or it spans a wider way, it stands in
  // the walls' front plane facing south like them (archFlat); a small thing (a lamp) still turns to the viewer.
  {
    const key = (x, st) => `${x},${st.cellY},${st.elev}`;
    const at = new Map(stacks.map(st => [key(st.x, st), st]));
    const bottomOf = st => st.topY + st.tiles.length - 1;
    const wall = (x, y) => valid(x, y) && isSolid(x, y) && !grid.anyPassable(x, y);
    const done = new Set();
    for (const st of stacks) {
      if (done.has(st) || st.onTable) continue;
      let a = st;
      while (at.has(key(a.x - 1, a))) a = at.get(key(a.x - 1, a));
      const run = [a];
      while (at.has(key(run[run.length - 1].x + 1, a))) run.push(at.get(key(run[run.length - 1].x + 1, a)));
      for (const s of run) done.add(s);
      const top = Math.min(...run.map(s => s.topY)), bottom = Math.max(...run.map(bottomOf));
      const xL = run[0].x - 1, xR = run[run.length - 1].x + 1;
      const way = y => run.every(s => grid.anyPassable(s.x, y) && !isSolid(s.x, y) && !pit[idx(s.x, y)]);
      let arch = true;
      for (let y = top; y <= bottom && arch; y++) arch = wall(xL, y) && wall(xR, y) && way(y);
      if (!arch) continue;
      let foot = bottom;
      while (wall(xL, foot + 1) && wall(xR, foot + 1) && way(foot + 1)) foot++;
      // within the walls' front faces (counted up from their foot); higher up it lies over their tops - a bridge
      // from one to the other, drawn from above (윈터벨's plank bridge over the lane)
      const faceH = Math.min(solidTop[idx(xL, foot)] - solidBase[idx(xL, foot)], solidTop[idx(xR, foot)] - solidBase[idx(xR, foot)]);
      if (foot - top + 1 > faceH + 1e-3) continue;
      const tileAt = (s, y) => (y >= s.topY && y <= bottomOf(s) ? s.tiles[bottomOf(s) - y] : 0);
      let joins = run.length >= 2;
      for (let y = top; y <= bottom && !joins; y++) {
        const tl = grid.tile(xL, y, 2), tr = grid.tile(xR, y, 2), t0 = tileAt(run[0], y), tn = tileAt(run[run.length - 1], y);
        joins = (!!tl && !!t0 && hConnected(tl, t0)) || (!!tr && !!tn && hConnected(tn, tr));
      }
      for (const s of run) {
        s.tiles = [...new Array(foot - bottomOf(s)).fill(0), ...s.tiles];
        s.cellY = foot; s.elev = 0; s.arch = true; s.archFlat = joins;
      }
    }
  }
  // one round thing drawn over many rows and columns (maphints.js whole: a carousel, a circus tent, a swing ride): all
  // of its columns stand on its lowest row, one thing - each column stood on its own foot row, so it came apart in slices
  // (a long one is then a fixed box with the picture on its four sides, as any long thing). What of its drawing lies on
  // walkable cells inside it (a tent's open door) goes with it - not what lies on the ground under its foot (its shadow)
  for (const [x0, y0, x1, y1, scope] of opts.whole || []) {
    const mine = stacks.filter(st => {
      const sourceBottom = st.elev ? st.topY + st.tiles.length - 1 : st.cellY;
      return (!st.elev || scope === 'all' && st.elev === 1) && !st.onTable && st.x >= x0 && st.x <= x1 && sourceBottom >= y0 && sourceBottom <= y1;
    });
    if (!mine.length) continue;
    const bottom = Math.max(...mine.map(st => st.elev ? st.topY + st.tiles.length - 1 : st.cellY));
    const cols = new Map();                       // x -> (y -> tile)
    const put = (x, y, t) => { if (!cols.has(x)) cols.set(x, new Map()); cols.get(x).set(y, t); };
    for (const st of mine) {
      const base = st.elev ? st.topY + st.tiles.length - 1 : st.cellY;
      st.tiles.forEach((t, r) => { if (t) put(st.x, base - r, t); });
    }
    for (let y = y0; y <= bottom; y++) for (let x = x0; x <= x1; x++) {
      const i = idx(x, y), t = grid.tile(x, y, 2);
      if (!isVisible(t) || taken(i) || pit[i] || solid[i] && !(scope === 'all' && y < bottom)) continue;
      put(x, y, t); stackConsumed[i] = 1;
    }
    let top = h;
    for (const m of cols.values()) for (const y of m.keys()) top = Math.min(top, y);
    stacks = stacks.filter(st => !mine.includes(st));
    for (const [x, m] of [...cols].sort((a, b) => a[0] - b[0])) {
      const tiles = [];
      for (let y = bottom; y >= top; y--) tiles.push(m.get(y) || 0);
      while (!tiles[tiles.length - 1]) tiles.pop();
      stacks.push({ x, cellY: bottom, topY: bottom - tiles.length + 1, tiles, elev: 0, whole: true });
    }
  }
  // the trees known by hand (tree-list.js) are taken out first: each is one picture, whole, on the ground its trunk stands on
  const known = [];
  if (opts.solidArt) {
    const footed = (x, y) => !isSolid(x, y) && !pit[idx(x, y)] && !extCell[idx(x, y)];
    const trees = findTrees(grid.tileset.tileset_names, w, h, (x, y) => grid.tile(x, y, 2), footed, (x, y) => grid.anyPassable(x, y)), theirs = new Set();
    for (const t of trees) {
      const lv = floorE[idx(t.trunk[0], t.cy)] || 0;
      for (const [x, y] of t.own) { theirs.add(idx(x, y)); stackConsumed[idx(x, y)] = 1; }
      const cols = Array.from({ length: t.w }, (_, c) => ({ x: Math.max(0, Math.min(w - 1, t.x0 + c)), cellY: t.cy, footY: t.cy, topY: Math.max(0, t.cy - t.h + 1), tiles: t.rows.map(r => r[c]), elev: 0, lv }));
      known.push({ cols, x0: t.x0, n: t.w, cy: t.cy, fixed: false, flat: false, slab: false, arch: false, tree: t.kind, trunk: t.trunk });
    }
    // (what is left of a column they had a part in: the pieces between)
    if (theirs.size) stacks = stacks.flatMap(st => {
      const bottom = st.topY + st.tiles.length - 1, mine = r => theirs.has(idx(st.x, bottom - r));
      if (!st.tiles.some((_, r) => mine(r))) return [st];
      const left = [];
      let from = -1;
      for (let r = 0; r <= st.tiles.length; r++) {
        if (r < st.tiles.length && !mine(r) && st.tiles[r]) { if (from < 0) from = r; continue; }
        if (from < 0) continue;
        const cellY = from ? bottom - from : st.cellY, up = from ? st.elev && isSolid(st.x, cellY) ? st.elev : 0 : st.elev;
        left.push({ ...st, tiles: st.tiles.slice(from, r), cellY, topY: bottom - r + 1, elev: up });
        from = -1;
      }
      return left;
    });
  }
  // How an upright picture stands. What the map draws as one unbroken thing - pictures whose drawings run
  // into each other, like a railing or a wood of overlapping trees - is long when it reaches 5 tiles or
  // more across or down the map, and a long thing stands fixed as see-through boxes with the picture on all
  // four sides (clear where the drawing is clear, every side the right way round from outside). So does a
  // wide thing against a wall, which turning would cut into the wall. Anything else turns to face the
  // viewer as one picture, about its middle. A box is a run of columns whose drawings meet side by side (a
  // railing, a row of trees): its long sides show the pieces along them, its ends the piece at that end;
  // or the same piece over and over north-south (a railing drawn from above): one box running that way
  for (const st of stacks) {
    const { x, cellY } = st;
    // its foot and the rows of it behind that nobody can walk on, up to a wall: the next piece of a
    // north-south railing stands right behind that
    st.footY = cellY;
    if (!st.elev) {
      while (st.footY > st.topY && !isSolid(x, st.footY - 1) && !pit[idx(x, st.footY - 1)] && !grid.anyPassable(x, st.footY - 1)) st.footY--;
    }
    // against a wall or a building: it fills the rows up to it (with walkable floor between its foot and
    // the wall - a market stall whose awning reaches the building - it stands free)
    let gap = false;
    for (let yy = st.topY; yy < cellY; yy++) if (!isSolid(x, yy) && grid.anyPassable(x, yy)) gap = true;
    st.againstWall = !gap && (isSolid(x, st.topY - 1) || (isSolid(x, cellY - 1) && st.tiles.length > 1));
  }
  // furniture drawn from above (lying.js: beds, tables, coffins, bathtubs) lies as a low block with its
  // drawing on top. Where part of it is drawn over the wall behind (a bed's head on the wall's foot row),
  // the whole drawing lies on the floor cells in front, a little shorter
  const LYING_H = 0.45;                                  // tiles
  const lyingCols = [];
  const lyingAt = new Map();                            // floor cell -> its column
  // (listed furniture with things drawn above the player over it that are not part of it - blood spattered on the floor behind
  // a coffin (퀸・랜드 １－４), graffiti on the wall over a bed's head (크리미아 간호 묘지): the furniture lies, the rest is drawn
  // where it is, on the floor or the wall - it stood up with them, a bed on end)
  for (const st of stacks) {
    if (st.elev || st.whole || st.joined || st.arch || !lyingTile.has(st.tiles[0])) continue;
    let k = 1;
    while (k < st.tiles.length && lyingTile.has(st.tiles[k])) k++;
    if (k === st.tiles.length) continue;
    let tail = true;
    for (let j = k; j < st.tiles.length; j++) if (objType[idx(st.x, st.cellY - j)] !== 3 || lyingTile.has(st.tiles[j])) tail = false;
    if (!tail) continue;
    for (let j = k; j < st.tiles.length; j++) stackConsumed[idx(st.x, st.cellY - j)] = 0;
    st.tiles = st.tiles.slice(0, k);
    st.topY = st.cellY - k + 1;
  }
  const lyingStacks = stacks.filter(st => !st.elev && st.tiles.every(t => lyingTile.has(t)));
  // its foot in front of it, drawn walkable (the original lets one walk onto the end of a bed - or a table's legs, the stools
  // before a card table): part of it, when the furniture lists have it and its drawing goes on from the piece behind it (it lay
  // flat on the floor, the rest of the bed a block - 루트위지 시가지 상층's beds). Nobody steps into that cell now, as onto the
  // rest of the bed (lyingCells). (Taken before the heads: a bed right in front of another never takes that one's foot for its
  // head)
  const footOf = new Map();
  for (const st of lyingStacks) {
    const fy = st.cellY + 1, fi = idx(st.x, fy), ft = valid(st.x, fy) ? grid.tile(st.x, fy, 2) : 0;
    if (!valid(st.x, fy) || !isVisible(ft) || taken(fi) || solid[fi] || pit[fi] || objType[fi] !== 1 || !grid.anyPassable(st.x, fy)) continue;
    if (!lyingTile.has(ft) || !connected(st.tiles[0], ft)) continue;
    footOf.set(st, ft);
    stackConsumed[fi] = 1;
  }
  for (const st of lyingStacks) {
    st.lying = true;
    const pieces = st.tiles.slice();
    let top = st.topY;
    const hy = top - 1, ht = grid.tile(st.x, hy, 2);
    // (or lying on the floor behind it, walkable in 2D: the head of 퀸・랜드 ５'s bed lay flat on the floor, its foot a block)
    const headOn = hy >= 0 && (isSolid(st.x, hy) || (!taken(idx(st.x, hy)) && objType[idx(st.x, hy)] === 1));
    if (headOn && lyingTile.has(ht) && connected(ht, pieces[pieces.length - 1])) {
      pieces.push(ht);
      stackConsumed[idx(st.x, hy)] = 1;
      top = hy;
    }
    let y0 = st.cellY;
    while (y0 > top && !isSolid(st.x, y0 - 1)) y0--;
    let y1 = st.cellY;
    if (footOf.has(st)) { pieces.unshift(footOf.get(st)); y1++; }
    // the block starts and ends where the drawing does - a bed's foot drawn in the top part of its cell, a headboard in the
    // bottom part of its: the rest of those cells is floor, not the bed's top lying clear over it (start / end: the rows of
    // the head and front pieces drawn; startZ / endZ: where the block starts and ends, in tiles)
    const start = drawnSpan(pieces[pieces.length - 1])[0], end = drawnSpan(pieces[0])[1], dz = (y1 - y0 + 1) / pieces.length;
    const col = { st, x: st.x, pieces, y0, y1, foot: footOf.has(st), start, end, startZ: y0 + start / TS * dz, endZ: y1 + 1 - dz + end / TS * dz };
    lyingCols.push(col);
    for (let y = y0; y <= y1; y++) lyingAt.set(idx(st.x, y), col);
  }
  stacks = stacks.filter(st => !st.lying);
  const level = st => st.lv ?? (st.elev + (st.onTable ? solidTop[idx(st.x, st.cellY)] : floorE[idx(st.x, st.cellY)] || 0));
  // (maphints mounds: a thing standing on a bed's edge - its stem on the path, its cap over the bed, or the other way - is one
  // thing, at the level its stem stands on: not cut in two by the bed's edge)
  const sameLevel = (a, b) => level(a) === level(b) ||
    ((moundCell[idx(a.x, a.cellY)] || moundCell[idx(b.x, b.cellY)]) && Math.abs(level(a) - level(b)) <= moundH + 1e-3);
  const LONG = 5;
  // the cells of upright pictures that belong to something long
  const longCell = new Uint8Array(w * h);
  {
    const piece = new Map();
    for (const st of stacks) st.tiles.forEach((t, r) => piece.set(idx(st.x, st.topY + st.tiles.length - 1 - r), t));
    const up = [];
    const find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (const i of piece.keys()) up[i] = i;
    const join = (a, b) => { a = find(a); b = find(b); if (a !== b) up[a] = b; };
    for (const st of stacks) for (let r = 1; r < st.tiles.length; r++) join(idx(st.x, st.topY), idx(st.x, st.topY + r));
    for (const [i, t] of piece) {
      const x = i % w, y = (i / w) | 0;
      if (x + 1 < w && piece.has(i + 1) && hConnected(t, piece.get(i + 1))) join(i, i + 1);
      if (y + 1 < h && piece.has(i + w) && connected(t, piece.get(i + w))) join(i, i + w);
    }
    const ext = new Map();
    for (const i of piece.keys()) {
      const k = find(i), x = i % w, y = (i / w) | 0;
      const e = ext.get(k) || { x0: x, x1: x, y0: y, y1: y };
      e.x0 = Math.min(e.x0, x); e.x1 = Math.max(e.x1, x); e.y0 = Math.min(e.y0, y); e.y1 = Math.max(e.y1, y);
      ext.set(k, e);
    }
    for (const i of piece.keys()) {
      const e = ext.get(find(i));
      if (e.x1 - e.x0 + 1 >= LONG || e.y1 - e.y0 + 1 >= LONG) longCell[i] = 1;
    }
  }
  const boxes = [];
  {
    const key = (x, y, elev) => (x + y * w) * 2 + elev;
    const at = new Map(stacks.map(st => [key(st.x, st.cellY, st.elev), st]));
    const boxOf = new Map();
    for (const st of [...stacks].sort((a, b) => a.cellY - b.cellY || a.x - b.x)) {
      if (boxOf.has(st)) continue;
      const cols = [st];
      for (;;) {
        const a = cols[cols.length - 1], b = a.x + 1 < w ? at.get(key(a.x + 1, a.cellY, a.elev)) : null;
        if (!b || boxOf.has(b) || !sameLevel(a, b) ||
          (a.tiles.length === 1 && b.tiles.length === 1 && opts.solidArt && [a, b].some(s => shapeOfTile(s.tiles[0], grid.tileset.tileset_names)?.startsWith('model:'))) ||
          (!(a.whole && b.whole) && !a.tiles.some((t, r) => r < b.tiles.length && hConnected(t, b.tiles[r])))) break;
        cols.push(b);
      }
      const arch = cols.some(c => c.archFlat);
      const fixedFurniture = cols.every(c => c.tiles.every(t => isUprightFurnitureTile(t, grid.tileset.tileset_names)));
      const fixed = fixedFurniture || arch || cols.some(c => longCell[idx(c.x, c.topY)]) || (cols.length > 1 && cols.some(c => c.againstWall));
      // a map hint keeps some small pictures facing as in 2D (the croquet hoops)
      const flat = !fixed && !!flatTiles && cols.every(c => c.tiles.every(t => flatTiles.has(t)));
      // low and wide - 2 to 4 tiles across and wider than tall (a row of barrels, a bench, a low fence): turning
      // to the viewer it swung round like a board, so it stands still facing south, a little thick
      const slab = !fixed && !flat && cols.length >= 2 && cols.length <= 4 && cols.length > Math.max(...cols.map(c => c.tiles.length));
      const box = { cols, x0: st.x, n: cols.length, cy: st.cellY, fixed, flat, slab, arch };
      if (cols.some(c => level(c) !== level(cols[0]))) {
        const stems = cols.filter(c => c.tiles[0] && objType[idx(c.x, c.cellY)] === 2);
        const lv = Math.max(...(stems.length ? stems : cols).map(level));
        for (const c of cols) c.lv = lv;
      }
      for (const c of cols) boxOf.set(c, box);
      boxes.push(box);
    }
    // the same single piece again right behind (5 times or more, or in something long): one box running
    // north-south
    for (const box of [...boxes].sort((a, b) => b.cy - a.cy)) {
      if (box.n !== 1 || box.gone || box.line) continue;
      const line = [box.cols[0]];
      for (;;) {
        const a = line[line.length - 1], b = at.get(key(a.x, a.footY - 1, a.elev));
        const bb = b && boxOf.get(b);
        if (!bb || bb === box || bb.n !== 1 || bb.gone || bb.line || b.tiles[0] !== a.tiles[0] || level(b) !== level(a)) break;
        line.push(b);
      }
      if (line.length < 2 || (line.length < LONG && !line.every(st => boxOf.get(st).fixed))) continue;
      for (const st of line.slice(1)) boxOf.get(st).gone = true;
      box.line = line;
      box.fixed = true;
    }
    for (let k = boxes.length - 1; k >= 0; k--) if (boxes[k].gone) boxes.splice(k, 1);
    boxes.push(...known);
  }
  // a free-standing picture whose foot is drawn with clear rows under it (a pew drawn high in its tile, a
  // teapot drawn up on a table) stands on its lowest drawn row - on the floor, or on the table's top - not
  // floating by those rows; against a wall the 2D height is kept
  {
    const gapCv = document.createElement('canvas');
    gapCv.width = gapCv.height = TS;
    const gapCtx = gapCv.getContext('2d', { willReadFrequently: true });
    const gaps = new Map();
    const bottomGap = (t, stripShadow) => {
      const key = t + (stripShadow ? 'bare' : 'raw');
      if (gaps.has(key)) return gaps.get(key);
      gapCtx.clearRect(0, 0, TS, TS);
      if (stripShadow) gapCtx.drawImage(shadowPart(t, false), 0, 0);
      else drawer.draw(gapCtx, t, 0, 0);
      const a = gapCtx.getImageData(0, 0, TS, TS).data;
      let g = 0;
      for (let y = TS - 1; y >= 0; y--) {
        let any = false;
        for (let x = 0; x < TS && !any; x++) if (a[(y * TS + x) * 4 + 3] >= 102) any = true;
        if (any) break;
        g++;
      }
      gaps.set(key, g >= TS ? 0 : g);
      return gaps.get(key);
    };
    for (const box of boxes) {
      const pcs = box.line || box.cols;
      if (pcs.some(st => st.elev || st.arch || (st.againstWall && !st.onTable))) continue;
      // Match requestUpright's actual alpha: a shadow left on the floor is no
      // longer part of the upright foot, nor is an alpha-tested-out halo.
      // Joined crowns/arms may have a padded empty column beside their stem.
      // That absent foot must not pin the whole assembly above the ground.
      const feet = pcs.filter(st => st.tiles[0]);
      const drop = feet.length ? Math.min(...feet.map(st => bottomGap(st.tiles[0], !st.onTable && hasShadow(st.tiles[0])))) / TS : 0;
      for (const st of pcs) st.drop = drop;
    }
  }
  const standY = st => level(st) - (st.drop || 0);
  const footShadowAt = new Map();
  // (a thing made as a real one has a shadow of its own)
  const modelled = t => !!opts.solidArt && !!shapeOfTile(t, grid.tileset.tileset_names)?.startsWith('model:');
  // (nor under trees that are grown as such - trees.js - where the sun throws one)
  const grows = st => !!opts.solidArt && !!opts.sunlit && st.tiles.some(t => t && (isFoliageTile(t, grid.tileset.tileset_names) || isTreeCell(t, grid.tileset.tileset_names) || grid.tileset.trees?.has(t)));
  for (const box of boxes) for (const st of box.line || box.cols) {
    if (!st.elev && !st.onTable && !(box.line || box.cols).some(grows) && hasShadow(st.tiles[0]) && !(st.tiles.length === 1 && modelled(st.tiles[0]))) footShadowAt.set(idx(st.x, st.cellY), st.tiles[0]);
  }
  // (and lying furniture's: under its block, seen where the shadow was cut out of its drawing - between a bed's legs)
  for (const { x, pieces, y0, y1 } of lyingCols) {
    if (pieces.length !== y1 - y0 + 1) continue;
    pieces.forEach((t, r) => { if (shadowPx(t) && !footShadowAt.has(idx(x, y1 - r))) footShadowAt.set(idx(x, y1 - r), t); });
  }

  // An event drawn over an upright picture in 2D (an item glinting on an altar, a flame on a candlestick)
  // shows in front of it in 3D, at the height of that row of the drawing: on the side of a box that faces
  // open floor, or, for a picture turning to the viewer, just on the viewer's side of it. On a walkable
  // cell under a drawing (behind a tree) only what is drawn above characters does: the 2D view hides
  // anything else that stands there
  const onUpright = new Map();
  for (const box of boxes) {
    for (const st of box.line || box.cols) {
      const len = st.tiles.length;
      for (let r = 0; r < len; r++) {
        const yy = st.topY + len - 1 - r;
        if (valid(st.x, yy)) onUpright.set(idx(st.x, yy), { box, st, y: standY(st) + r, ground: !st.elev && r === 0, under: grid.anyPassable(st.x, yy) });
      }
    }
  }
  const openFloor = (x, y) => isFloor(x, y) && grid.anyPassable(x, y);
  function uprightSpot(x, y, lying, above) {
    // on a bed or a table: on top of it (past the end of its drawing - in the part of a bed's foot cell, or of its headboard's,
    // that is floor: on the floor beside it, as in 2D)
    const lie = valid(x, y) && lyingAt.get(idx(x, y));
    if (lie && !(y === lie.y1 && lie.endZ < y + 0.5) && !(y === lie.y0 && lie.startZ > y + 0.5)) return { x: x + 0.5, y: (floorE[idx(x, y)] || 0) + LYING_H, z: y + 0.5, side: 'top', ground: false };
    const o = valid(x, y) && onUpright.get(idx(x, y));
    if (!o || (o.under && !above)) return null;
    const { box, st } = o;
    const hy = lying ? level(st) - st.elev : o.y, ground = lying || o.ground;
    // (in front of a low wide picture standing still, as for the south side of a box)
    if (box.slab) return { x: x + 0.5, y: hy, z: box.cy + 0.5, side: 'S', ground, free: true };
    if (!box.fixed) return { about: [box.x0 + box.n / 2, box.cy + 0.5], y: hy, ground, still: !!opts.solidArt };
    const at = (side, sx, sz) => ({ x: sx, y: hy, z: sz, side, ground, free: true });
    if (box.line) {
      const s0 = box.line[0], sN = box.line[box.line.length - 1];
      if (openFloor(x + 1, y)) return at('E', x + 1, y + 0.5);
      if (openFloor(x - 1, y)) return at('W', x, y + 0.5);
      if (st === s0 && openFloor(x, s0.cellY + 1)) return at('S', x + 0.5, s0.cellY + 1);
      if (st === sN && openFloor(x, sN.footY - 1)) return at('N', x + 0.5, sN.footY);
    } else {
      const { x0, n, cy } = box;
      if (openFloor(x, cy + 1)) return at('S', x + 0.5, cy + 1);
      if (openFloor(x0 + n, cy)) return at('E', x0 + n, cy + 0.5);
      if (openFloor(x0 - 1, cy)) return at('W', x0, cy + 0.5);
      if (y === cy && openFloor(x, cy - 1)) return at('N', x + 0.5, cy);
    }
    return { x: x + 0.5, y: standY(st) + st.tiles.length, z: (box.line ? y : box.cy) + 0.5, side: 'top', ground: false };
  }
  // drawn over a wall right above something standing or lying in front of it, whose drawing runs on up
  // the wall (a ladder leant on it, a bed with its head drawn on the wall): standing on top of that thing
  const topAt = new Map(stacks.filter(st => !st.elev).map(st => [idx(st.x, st.topY), st]));
  function onTopOf(x, y) {
    if (!valid(x, y + 1)) return null;
    const t2 = grid.tile(x, y, 2);
    if (!isVisible(t2)) return null;
    const below = idx(x, y + 1);
    const col = lyingAt.get(below);
    if (col) return col.pieces.includes(t2) || connected(t2, col.pieces[col.pieces.length - 1]) ? { x: x + 0.5, y: (floorE[below] || 0) + LYING_H, z: y + 1.5, side: 'top', ground: false } : null;
    const st = topAt.get(below);
    if (!st || !connected(t2, st.tiles[st.tiles.length - 1])) return null;
    return { x: x + 0.5, y: standY(st) + st.tiles.length, z: st.cellY + 0.5, side: 'top', ground: false };
  }

  const invisibleCells = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (solid[i] || empty[i] || pit[i] || slope[i] || stackConsumed[i] || grid.anyPassable(x, y)) continue;
    if (isWaterTop(x, y) || grid.isTableTop(x, y)) continue;
    invisibleCells.push(i);
  }

  if (opts.analysisOnly) {
    return {
      isSolid, floorAt, eventPieces: new Map([...pieceAt.values(), ...market?.overlays || []].map(p => [p.id, p.tile])),
      isPit: (x, y) => valid(x, y) && pit[idx(x, y)] === 1,
      isStackCell: (x, y) => valid(x, y) && !!stackConsumed[idx(x, y)],
      isRaisedTop: (x, y) => valid(x, y) && !!raisedTop[idx(x, y)],
      stacks: stacks.map(st => ({ x: st.x, y: st.cellY, top: st.topY, foot: st.footY, elev: st.elev, againstWall: st.againstWall, drop: st.drop || 0, tiles: st.tiles, joined: !!st.joined, arch: st.arch ? (st.archFlat ? 'flat' : 'turning') : '' })),
      footShadows: [...footShadowAt.entries()].map(([i, t]) => [i % w, (i / w) | 0, t]),
      lying: lyingCols.map(c => ({ x: c.x, y: c.y1, top: c.y0, tiles: c.pieces })),
      furniture: furniture.cells.map(c => ({ x: c.x, y: c.y, tile: c.tile, kind: c.profile.kind, direction: c.profile.direction })),
      boxes: boxes.map(b => b.line ? { line: b.line.map(st => [st.x, st.cellY, st.footY]), fixed: true } : { x0: b.x0, n: b.n, cy: b.cy, fixed: b.fixed, slab: !!b.slab }),
      stats: { invisibleCells: invisibleCells.map(i => [i % w, (i / w) | 0]), falls: fallStats,
        // (walls drawn between two walkable places that ended at one level: a terraced place laid flat?)
        faces: bands.filter(b => b.lowFloor).length,
        flatFaces: bands.filter(b => b.lowFloor && comp[b.uI] >= 0 && comp[b.uI] === comp[b.lI] && grid.anyPassable(b.uI % w, (b.uI / w) | 0) && grid.anyPassable(b.lI % w, (b.lI / w) | 0)).length },
      dispose() {},
    };
  }
  // ---- geometry -------------------------------------------------------------------------
  const bufs = {
    static: new GeoBuf(), anim: new GeoBuf(),
    bbStatic: new GeoBuf(true), bbAnim: new GeoBuf(true), body: new GeoBuf(), bodyAnim: new GeoBuf(),
    obj: new GeoBuf(), objAnim: new GeoBuf(),          // free-standing pictures: lit alike from both sides
  };
  const pending = []; // geometry ops executed after atlases are built (need uv)
  const bufFor = (atlas, bb) => (atlas === animAtlas ? (bb ? bufs.bbAnim : bufs.anim) : (bb ? bufs.bbStatic : bufs.static));
  const addQuad = (req, corners, shade, normal) => {
    if (!req) return;
    pending.push(() => bufFor(req.atlas, false).quad(corners, req.atlas.uv(req.i), shade, normal));
  };
  const addObjQuad = (req, corners, shade, normal) => {
    if (!req) return;
    pending.push(() => (req.atlas === animAtlas ? bufs.objAnim : bufs.obj).quad(corners, req.atlas.uv(req.i), shade, normal));
  };
  const darkStone = () => requestColor(26, 24, 28);
  // (a parallax that is not open water / sky lies just under the floor - water is not sunk below it)
  const parUnderFloor = !!grid.map.parallax_name && !openVoid;
  const genericWall = (kind, shape) => TILE.A1 + kind * 48 + shape;
  // Inspect one facade per wall family while loading. A strike should not
  // have to read a canvas or mistake an overlaid roof for the wall material.
  const woodKinds = new Set(), boardCounts = new Map();
  for (const kind of new Set(wallKind)) if (kind >= 0) {
    const count = wallBoards(grid.tileset.tileset_names, kind);
    if (count || forestKind(grid.tileset.tileset_names[3], kind) ||
        (count == null && timberTone(tileAvg(genericWall(kind, 0)).rgb))) woodKinds.add(kind);
    if (count && opts.solidArt) boardCounts.set(kind, count);
  }

  // (a painted cliff's top, maphints highGround: the plateau's ground; the edge drawn along the plateau over the face - snow
  // hanging over it - is at the face's front, where the plateau ends, not a face's height back on the plateau)
  const lipMoved = new Set();
  const faceTop = new Map();
  if (hg) for (let i = 0; i < w * h; i++) {
    if (!cliffFace[i]) continue;
    const u = faceUp[i], ux = u % w, uy = (u / w) | 0, x = i % w, y = (i / w) | 0;
    const front = !valid(x, y + 1) || !cliffFace[idx(x, y + 1)];
    const lip = front && objType[u] && objType[u] !== 3 ? grid.tile(ux, uy, 2) : 0;
    if (lip) lipMoved.add(u);
    faceTop.set(i, requestFloor(grid.tile(ux, uy, 0), grid.tile(ux, uy, 1), lip, 0, 0));
  }
  // floor (with corner ambient occlusion next to solid cells); cliff rows are slopes
  // (a painted cliff's face is flush with the plateau over it - maphints highGround: it shades the ground at its foot only)
  const ao = (x, y, e) => (isSolid(x, y) && !(cliffFace[idx(x, y)] && solidTop[idx(x, y)] <= e + 0.05) ? 1 : 0);
  const floorReq = new Array(w * h), waters = [], gardens = [];
  // Slopes and wrapping floors use local replacement patches. The sign
  // distinguishes the animated atlas, and zero means there is no quad.
  const floorQuads = new Int32Array(w * h);
  const floorCounts = new Map(), stairCells = new Set();
  const townDecks = new Set(), ironFeet = new Set(), webSpans = new Set();
  for (const side of bridgeRails.values()) if (side.town) townDecks.add(side.floor);
  const backing = groundBacking(grid, {
    floor: (x, y) => isFloorIdx(idx(x, y)) && !clear[idx(x, y)] && !slope[idx(x, y)],
    sample: tileAvg, outdoor: opts.outdoor, opening: opts.openingGarden, openSky: opts.openSky, sideView: opts.sideView,
  });
  const border = backedBorders(backing, opts.sunlit ? borders(grid, (ctx, id, x, y) => drawer.draw(ctx, id, x, y), {
    level: (x, y) => { const i = idx(x, y); return valid(x, y) && isFloorIdx(i) && !slope[i] && !pit[i] && !clear[i] ? surfN(i) : null; },
    open: (x, y) => !!opts.outdoor || grid.terrainTag(x, y) === 2,
  }) : null, drawer);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (!isFloorIdx(i)) continue;
    const shallows = opts.solidArt && autumnPool(grid, x, y);
    const pond = shallows || basins.get(i);
    const t0 = pond || grid.tile(x, y, 0), t1 = pond ? 0 : grid.tile(x, y, 1), t2 = grid.tile(x, y, 2);
    // The opaque shoreline rows are replaced by the pool. Keep only
    // transparent details on the open water, such as floating leaves.
    const queenArt = opts.solidArt && t2 && grid.tileset.tileset_names[5 + (t2 >> 8)];
    const palaceTread = crossRise(i) && queenStep(queenArt, t2);
    const iceStep = iceLanding && crossRise(i) && t0 === 1559;
    const iceApron = iceLanding && !slope[i] && queenArt === hallSheet && [24, 28].includes(t2 & 255);
    const decal = !palaceTread && !iceStep && !iceApron && !queenMargin(queenArt, t2) && (!shallows || grid.tile(x, y, 0) === shallows) &&
      objType[i] && (!taken(i) || (flatCell[i] && !stackConsumed[i])) && !lipMoved.has(i) ? t2 : 0;
    const landing = opts.solidArt && decal && ladderFoot(grid, x, y, decal);
    const ladder = opts.solidArt && !crossRise(i) && decal && !pit[i] && !liftCell[i] &&
      !chuteCell[i] && (landing || slope[i] && grid.isLadder(x, y)) && (t0 || t1) && !anyA1([t0, t1]) &&
      ladderStyle(grid.tileset.tileset_names[5 + (decal >> 8)], decal);
    const logs = opts.solidArt && !slope[i] && !crossRise(i) && decal &&
      grid.tileset.tileset_names[5 + (decal >> 8)] === 'Outside_B' && grid.anyPassable(x, y) && deckBoards('Outside_B', decal);
    // The meadow owns only the visible passable drawing. Keep the source
    // grid for movement, encounters, ground tags and the scenery-off view.
    const bed = opts.solidArt && opts.sunlit && decal && !slope[i] && !pit[i] && !clear[i] &&
      !lyingAt.has(i) && gardenTile(grid, x, y, decal);
    if (bed) gardens.push({ x, y, bed });
    const span = market?.boards?.get(i);
    const wardSurface = decal && !pit[i] && !crossRise(i) && wardWalk.get(i);
    const steelStep = wardSurface === 'ward stairs';
    const stoneDeck = crossings.has(i) && !slope[i] && !crossRise(i);
    const bridgeFloor = (stoneDeck || grates.has(i) || mineDecks.has(i)) &&
      !slope[i] && !crossRise(i) && grid.anyPassable(x, y);
    const underDeck = bridgeFloor && !span && !parUnderFloor && !pond && waterCell(t0, t1, 0);
    let req;
    // The miniature city uses the blank centre of the castle autotile.
    // Continue its own cobblestone paths across the otherwise black board.
    if (boardFloor.size && t0 >= 6800 && t0 < 6848 && !t1 && grid.tileset.tileset_names[4] === 'evilcastle_A5')
      req = requestFloor(1537, 0, decal, grid.shadow(x, y), footShadowAt.get(i) || 0);
    else if (queenArt === seaSheet && slope[i] && seasideCourse(furniture.grid, x, y, queenArt, t2) === 'plaster stair tread')
      req = sample(coastLayer, 'lime-stairs', 11, 33, 68, 56) || requestColor(222, 229, 224);
    else if (palaceTread) req = sample(5 + (t2 >> 8), 'marble-tread', 44, 299, 14, 15) || requestColor(190, 178, 158);
    else if (iceStep) req = requestFloor(1540, 0, 0, grid.shadow(x, y), footShadowAt.get(i) || 0);
    else if (grates.has(i)) req = requestColor(142, 115, 91);
    else if (underDeck) req = requestFloor(0, 0, t2, grid.shadow(x, y));
    else if (lookoutDeck.has(i)) req = cabinBoards();
    else if (span && grid.tileset.tileset_names[span] === castleSheetName)
      req = sample(span, 'winter-paving', 387, 416, 26, 30) || requestColor(157, 153, 151);
    else if (span && grid.tileset.tileset_names[span] === 'mapc_01')
      req = sample(span, 'quay-planks', 64, 0, 32, 32) || requestColor(151, 97, 48);
    else if (span && grid.tileset.tileset_names[span] === 'PirateShipD')
      req = sample(span, 'stern-deck', 128, 70, 54, 30) || requestColor(148, 97, 42);
    else if (span && images[span] && grid.tileset.tileset_names[span] !== ropeBridge &&
        grid.tileset.tileset_names[span] !== winterBoards &&
        grid.tileset.tileset_names[span] !== '地中海Tile_E') {
      // Sample only the solid interior of the original board. Its transparent
      // margins would otherwise put the water surface between every plank.
      const sx = 65 + (x % 5) * 32;
      req = { atlas: staticAtlas, i: staticAtlas.request('plank:' + sx, (ctx, a, b) => {
        for (let j = 0; j < 2; j++) ctx.drawImage(images[span], sx, 230, 30, 20, a, b + j * TS / 2, TS, TS / 2);
      }) };
    } else req = requestFloor(t0, t1, ladder || bed || logs ? 0 : decal, grid.shadow(x, y), footShadowAt.get(i) || 0, border?.of(x, y));
    // (a room drawn on its background picture: a floor raised by hand - a stage - is that picture where it lies, not see-through
    // down to the picture under the room)
    if (!req && parCrop && Math.abs(surfN(i)) + Math.abs(surfS(i)) > 0.01) req = parCrop(x * TS, y * TS);
    floorReq[i] = req;
    if (!req || clear[i]) continue;                    // (open sky: a clear tile is air)
    // (water: the ground itself is water nobody walks in - not a thing standing on ground drawn with an A1 tile, 포자의 숲's: it
    // sank a little round each plant there, a black seam round its cell)
    const water = pond || (isWater(t0) && !grid.anyPassable(x, y) && (grid.flag(t0) & 0xf) === 0xf);
    const off = water && !shallows && !parUnderFloor ? -0.06 : 0;
    const c = (cx, cy) => {
      const e = Math.max(surfN(i), surfS(i));
      const n = ao(cx - 1, cy - 1, e) + ao(cx, cy - 1, e) + ao(cx - 1, cy, e) + ao(cx, cy, e);
      return n === 0 ? 1 : n === 1 ? 0.7 : 0.55;
    };
    const shade = [c(x, y), c(x, y + 1), c(x + 1, y + 1), c(x + 1, y)];
    const yn = (surfN(i) + off) * T, ys = (surfS(i) + off) * T;
    const x0 = x * T, x1 = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T;
    // (water to look into, with the richer scenery - water.js: which quads draw it now)
    // Crossing and water have independent face ranges. Keep a real A1
    // bed under the grate even when its metalwork or paving is damaged.
    if (underDeck) {
      const bed = requestFloor(t0, t1, 0, grid.shadow(x, y));
      const c = { x, y, y0: yn, wade: true, noSwim: true, id: underDeck.id,
        over: underDeck.over, quads: [], parts: [] };
      waters.push(c);
      pending.push(() => {
        const b = bufFor(bed.atlas, false);
        c.quads.push([b, b.n / 4, b.n / 4 + 1]);
      });
      const low = yn - 0.12;
      addQuad(bed, [[x0, low, z0], [x0, low, z1], [x1, low, z1], [x1, low, z0]], shade, [0, 1, 0]);
    }
    const pool = !span && !parUnderFloor && !slope[i] && !bridgeFloor
      ? pond ? { id: pond, over: decal ? [decal] : [] } : waterCell(t0, t1, logs ? 0 : decal) : null;
    if (pool) {
      // A blocking prop on a walkable A1 tile doesn't raise the water by
      // nine centimetres. Keep the prop's own passage flags on the game grid.
      const wade = !!shallows || !pond && (grid.anyPassable(x, y) || (t2 > 0 && !t1 && !(grid.flag(t0) & (F.ALL | F.STAR))));
      const c = { x, y, y0: yn, wade, id: pool.id, over: pool.over, quads: [], parts: [] };
      if (pond) c.noSwim = true; // A painted garden bed grants no new route.
      waters.push(c);
      pending.push(() => { const b = bufFor(req.atlas, false); c.quads.push([b, b.n / 4, b.n / 4 + 1]); });
    }
    const rail = ladder && (ladder === 'iron' ? requestColor(150, 154, 157)
      : ladder === 'vine' ? requestColor(53, 115, 42)
      : ladder === 'wood' ? requestColor(133, 78, 46) : requestColor(162, 118, 65));
    // A level landing has no ramp of its own. Share the shallow
    // damage path with walkable boards, keeping actual inclines sloped.
    if (landing && ladder && !slope[i] && !pool) (ladder === 'iron' ? ironFeet : townDecks).add(i);
    if (logs) {
      townDecks.add(i);
      // The pool tracks the next quad in its buffer. Emit its bed before
      // any timber, even when both tiles share a static atlas.
      if (pool) addQuad(req, [[x0, yn, z0], [x0, ys, z1], [x1, ys, z1], [x1, yn, z0]], shade, [0, 1, 0]);
      const timber = requestFloor(0, 0, decal, grid.shadow(x, y));
      pending.push(() => {
        const buf = bufFor(timber.atlas, false), first = buf.n / 4;
        logFloor(buf, timber.atlas.uv(timber.i), shade, x0, z0, T, yn, logs);
        floorCounts.set(i, buf.n / 4 - first);
        floorQuads[i] = first + 1;
      });
    }
    const trainTrack = wardSurface === 'track' || wardSurface === 'turntable';
    if (wardSurface && !pool) (steelStep || trainTrack ? ironFeet : townDecks).add(i);
    if (mineDecks.has(i) && !slope[i] && !crossRise(i)) townDecks.add(i);
    const joints = wardSurface === 'turntable' ? 1 : trainTrack && (decal & 255) < 32 ? -3 : 2;
    const deck = !logs && !pool && opts.solidArt && !slope[i] && !crossRise(i) && grid.anyPassable(x, y) &&
      (wardSurface ? steelStep ? 3 : joints :
        span && (grid.tileset.tileset_names[span] === ropeBridge || grid.tileset.tileset_names[span] === 'mapc_01') ? -4 :
        span || stoneDeck || grates.has(i) ? 2 : mineDecks.has(i) ? 4 : decal && deckBoards(grid.tileset.tileset_names[5 + (decal >> 8)], decal));
    const flight = !ladder && opts.solidArt && (steelStep && slope[i] || stepped(i, x, y, t0, t1, t2));
    const trim = flight && banisters.has(i) && (grid.tileset.tileset_names[5 + (t2 >> 8)] === hallSheet ?
      [requestColor(71, 122, 205), requestColor(170, 226, 255)] : [requestColor(94, 60, 39), requestColor(199, 152, 79)]);
    const web = opts.solidArt && decal && !deck && !ladder && !pool && !slope[i] && !crossRise(i) &&
      webTread(grid, x, y, decal);
    // Like a board crossing, the web can tear without opening a pit
    // through the only path, including on maps without looping terrain.
    if (web) webSpans.add(i);
    if (!logs && !pool && (deck || ladder || web || grid.map.scroll_type || slope[i])) pending.push(() => {
      const buf = bufFor(req.atlas, false);
      const first = buf.n / 4;
      if (grates.has(i)) {
        const uv = req.atlas.uv(req.i);
        steelGrate((points, normal, light) => buf.quad(points, uv, shade.map(v => v * light), normal),
          (a, b, h) => [x0 + a * T, yn + h, z0 + b * T]);
      } else if (deck) {
        deckFloor(buf, req.atlas.uv(req.i), shade, x0, z0, T, yn, deck);
        if (stoneDeck) coping(buf, req.atlas.uv(req.i), x0, z0, T, yn, crossings.get(i));
      } else if (ladder) {
        ladderFlight(buf, req.atlas.uv(req.i), rail.atlas.uv(rail.i), shade, x0, z0, T, yn, ys, ladder === 'rope' || ladder === 'vine');
      } else if (web) {
        webFloor(buf, req.atlas.uv(req.i), shade, x0, z0, T, yn);
      } else if (flight) {
        const dx = crossRise(i) * T;
        stairFlight(buf, req.atlas.uv(req.i), shade, x0, z0, T, yn - dx / 2, ys + dx / 2, !!dx);
        if (trim) stairBanister(buf, staticAtlas.uv(trim[0].i), staticAtlas.uv(trim[1].i),
          x0, z0 + banisters.get(i), T, yn - dx / 2, ys + dx / 2);
        stairCells.add(i);
      }
      if (grid.map.scroll_type || slope[i] || ladder || web || span || stoneDeck || grates.has(i) || townDecks.has(i) || steelStep) {
        if (buf.n / 4 > first) floorCounts.set(i, buf.n / 4 - first);
        floorQuads[i] = (buf === bufs.anim ? -1 : 1) * (first + 1);
      }
    });
    if (!logs && !flight && !ladder && !deck && !web) {
      const dx = crossRise(i) * T / 2;
      addQuad(req, [[x0, yn - dx, z0], [x0, ys - dx, z1], [x1, ys + dx, z1], [x1, yn + dx, z0]], shade, [0, 1, 0]);
    }
  }

  // rails: an edge RPG Maker lets nobody cross between two walkable floors at one level (a fence or a
  // rail drawn along the tile's edge, lying flat on the floor here), or the edge of ground only the
  // player may not enter (region 50), stands up as a weathered fence.
  const rails = new Map();
  const railTexture = (finish, post) => staticAtlas.request(`rail:${finish.surface}:${post}`, (ctx, x, y) => paintRail(ctx, x, y, finish, post));
  const blockerTile = (x, y, bit) => {
    for (const id of grid.layered(x, y)) {
      const f = grid.flag(id);
      if (f & F.STAR) continue;
      if ((f & bit) === 0) return 0;
      if ((f & bit) === bit) return id;
    }
    return 0;
  };
  const tileColor = id => tileAvg(id).rgb.map(v => Math.min(248, Math.round(v / 8) * 8));   // (few distinct colours)
  const walkFloor = i => isFloorIdx(i) && !slope[i] && grid.anyPassable(i % w, (i / w) | 0);
  // Keep the spans in the two terrain buffers. Resolve to chunk indices only
  // for tiles actually demolished, even on maps with thousands of wall tops.
  const spans = new Map(), terrain = [bufs.static, bufs.anim], builtTerrain = [];
  const record = (key, first) => {
    if (first === pending.length) return;
    const start = pending[first], last = pending.length - 1;
    pending[first] = () => { spans.set(key, terrain.map(b => b.n / 4)); start(); };
    const end = pending[last];
    pending[last] = () => { end(); spans.get(key).push(...terrain.map(b => b.n / 4)); };
  };
  const terrainParts = key => {
    const span = spans.get(key);
    return span ? builtTerrain.flatMap((list, i) => list.flatMap(g => quadRuns(g, span[i], span[i + 2]))) : [];
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = idx(x, y);
    if (!walkFloor(a)) continue;
    for (const d of [6, 2]) {
      const nx = x + (d === 6 ? 1 : 0), ny = y + (d === 2 ? 1 : 0);
      if (!valid(nx, ny)) continue;
      const b = idx(nx, ny);
      if (!walkFloor(b) || (reach && !reach[a] && !reach[b])) continue;
      const fenced = PLAYER_BLOCK_REGIONS.includes(grid.region(x, y)) !== PLAYER_BLOCK_REGIONS.includes(grid.region(nx, ny));
      if (!fenced && grid.passable(x, y, d) && grid.passable(nx, ny, 10 - d)) continue;
      let id = blockerTile(x, y, DIR_BIT[d]), at = a;
      if (!id) { id = blockerTile(nx, ny, DIR_BIT[10 - d]); at = b; }
      if (!id && fenced) {
        // the ground the player is kept off
        at = PLAYER_BLOCK_REGIONS.includes(grid.region(x, y)) ? a : b;
        const ax = at % w, ay = (at / w) | 0, t1 = grid.tile(ax, ay, 1);
        id = isVisible(t1) ? t1 : grid.tile(ax, ay, 0);
      }
      if (!id || (id === grid.tile(at % w, (at / w) | 0, 2) && taken(at))) continue;   // (drawn upright already)
      let start, end;
      if (d === 6) {
        if (Math.abs(surfN(a) - surfN(b)) > 0.3 || Math.abs(surfS(a) - surfS(b)) > 0.3) continue;
        start = Math.max(surfS(a), surfS(b)) * T;
        end = Math.max(surfN(a), surfN(b)) * T;
      } else {
        if (Math.abs(surfS(a) - surfN(b)) > 0.3) continue;
        start = end = Math.max(surfS(a), surfN(b)) * T;
      }
      const first = pending.length, key = `${a}:${b}`;
      const bank = opts.solidArt && !fenced && id < 1024 &&
        driftEdge(grid.tileset.tileset_names[5 + (id >> 8)], id, grid.flag(id));
      const finish = bank ? frostStone : railFinish(tileAvg(id).rgb, fenced);
      if (bank) {
        const rock = sample(5 + (id >> 8), 'drift-rock', 294, 108, 23, 36) || requestColor(...finish.colours[0]);
        snowBank(addQuad, x, y, d === 6, start, end, T, rock, requestColor(...finish.colours[2]), requestColor(...finish.colours[1]));
      } else {
        const post = railTexture(finish, true), bar = railTexture(finish, false);
        pending.push(() => railing(bufs.static, x, y, d === 6, start, end, T, staticAtlas.uv(post), staticAtlas.uv(bar)));
      }
      record(key, first);
      rails.set(key, finish);
    }
  }

  // tile ids shown on a solid cell's face at a given art row (row 0 = at the solid's base)
  const ownArt = (x, y) => {
    const t2 = grid.tile(x, y, 2);
    const ids = [grid.tile(x, y, 0), grid.tile(x, y, 1)];
    if (isVisible(t2) && !stackConsumed[idx(x, y)]) ids.push(t2);
    return ids;
  };
  const pairedWall = (i, shape) => (nearKind[i] >= 0 ? [genericWall(nearKind[i], shape)] : null);
  function faceIds(x, y, dname, row, borderShape) {
    const i = idx(x, y);
    const front = roofs?.panels.get(i);
    if (front?.run.snowHouse || front?.run.quadRoof) {
      const { side, art } = front.run;
      const tile = dname === 'S' && row >= 0 && row <= y && !art.has(idx(x, y - row)) &&
        !stackConsumed[idx(x, y - row)] && grid.tile(x, y - row, 2);
      return tile ? [side, 0, tile] : [side];
    }
    if (front?.faces) {
      const art = dname === (front.run.rear ? 'N' : 'S') && i === front.front && front.faces[row];
      const side = front.run.rural || front.run.cityFront ? front.run.side : town.side;
      return art ? [side, 0, art] : [side];
    }
    const backing = front?.wall;
    if (backing) return [backing];
    if (solid[i] === SOLID_VOID) return pairedWall(i, borderShape);
    if (solid[i] === SOLID_RAIL && row < 0) return null;     // under a bridge edge: plain dark posts
    if (solid[i] === SOLID_MASS) {
      const strip = stripOf[i];
      const tower = roofs?.panels.get(i);
      if (tower?.run.mixed && dname === 'S' && row >= 0) {
        const tile = grid.tile(x, y - row, 2);
        const art = terraceFace(grid.tileset.tileset_names, tile, row, town.side);
        return art === town.side ? [town.side] : [town.side, 0, art];
      }
      if (tower?.run.winter) {
        if (dname !== 'S' || row < 1 || row > 5 || tower.middle !== 0.5 && row > 2) return [tower.side];
        return [tower.side, grid.tile(x, strip[row].y, 2)];
      }
      // A window or diagonal stair is painted for one facade only.
      // Side streets see masonry, including when the next block falls.
      if (opts.solidArt && dname !== 'S') {
        const tile = grid.tile(x, y, 2), names = grid.tileset.tileset_names;
        if (town && cityTile(names, tile)) return [town.side];
        const rock = tile && cliffTexture(names[5 + (tile >> 8)], tile);
        if (rock) return [0, 0, rock];
      }
      const facadeSide = dname === 'S' || ((dname === 'E' || dname === 'W') && strip.hasFacade);
      if (!facadeSide && nearKind[i] >= 0) return pairedWall(i, borderShape);
      if (row < 0) return pairedWall(i, borderShape) || ownArt(x, y);
      const cell = strip[Math.min(row, strip.length - 1)];
      if (cell.ext) return [grid.tile(cell.x, cell.y, 2)];
      // Transparent corners in a cave border reveal the ground in plan
      // view. On a vertical face that leaves slivers of floor in midair.
      if (opts.solidArt && dname === 'S' && !stackConsumed[idx(cell.x, cell.y)]) {
        const art = grid.tile(cell.x, cell.y, 2);
        const rock = art && cliffTexture(grid.tileset.tileset_names[5 + (art >> 8)], art);
        if (rock) return [rock === art ? 0 : rock, 0, art];
      }
      // (maphints massBackdrop: things piled up drawn over the floor - the library's heaps of books - show against the
      // nearest wall's art on their faces, not the floor carpet standing up between them)
      if (opts.massBackdrop) {
        const t2 = grid.tile(cell.x, cell.y, 2), bg = pairedWall(i, borderShape);
        if (bg && isVisible(t2) && !stackConsumed[idx(cell.x, cell.y)]) return [...bg, t2];
      }
      return ownArt(cell.x, cell.y);
    }
    if (dname === 'S' && row >= 0) {
      const sy = y - row;
      if (sy >= 0 && isSide[idx(x, sy)] && isWallCell(x, sy)) return ownArt(x, sy);
    }
    const kind = wallKind[i];
    if (kind < 0) return ownArt(x, y);
    return [genericWall(kind, borderShape)];
  }
  const SHADE = { S: 0.96, N: 0.56, E: 0.74, W: 0.74 };
  const NORMAL = { S: [0, 0, 1], N: [0, 0, -1], E: [1, 0, 0], W: [-1, 0, 0] };
  const OPP = { S: 'N', N: 'S', E: 'W', W: 'E' };
  function faceCorners(dname, x, y, y0, y1) {
    const x0 = x * T, x1 = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T;
    if (dname === 'S') return [[x0, y1, z1], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1]];
    if (dname === 'N') return [[x1, y1, z0], [x1, y0, z0], [x0, y0, z0], [x0, y1, z0]];
    if (dname === 'E') return [[x1, y1, z1], [x1, y0, z1], [x1, y0, z0], [x1, y1, z0]];
    return [[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]];
  }
  // walls a room drawn on its background picture stands in (maphints.js parallaxWalls: the tiles there draw nothing - 퀸・랜드
  // ２－１, the circus tent's inside): their faces show the picture's own wall - its top row at the wall's top, the rest of
  // it drawn down to the floor (stretched to the wall's height), along the wall as it goes
  // (parallaxWalls: [x, y, w, h] for every wall, or { back, front, backdrop }: front for the faces turned north - the room's
  // south wall, the one with the way in - back for the rest; backdrop [yTop, yFloor]: the faces turned south - the room's back
  // wall - show the picture itself where they stand, its column over them from yTop down to yFloor, so what is painted in front
  // of that wall - ２－１'s great teddy bear - stays where it was drawn. A ledge lower than a tile and a half - a stage's
  // front - keeps its own art)
  const parWall = parWallImg ? (() => {
    const spec = opts.parallaxWalls, crop = parCrop;
    const rects = Array.isArray(spec) ? { back: spec, front: spec } : spec;
    return (dname, x, y, fromTop, rows) => {
      if (dname === 'S' && rects.backdrop) {
        const [yTop, yFloor] = rects.backdrop, part = (yFloor - yTop) / Math.max(1, rows);
        return crop(x * TS, yTop + Math.max(0, fromTop) * part, part);
      }
      const [sx, sy, sw, sh] = dname === 'N' ? (rects.front || rects.back) : rects.back;
      const across = Math.max(1, Math.floor(sw / TS)), u = dname === 'N' || dname === 'S' ? x : y;
      const cx = sx + (((u % across) + across) % across) * TS;
      const part = rows > 1 ? (sh - TS) / (rows - 1) : sh - TS;
      return fromTop <= 0 ? crop(cx, sy, TS) : crop(cx, sy + TS + (fromTop - 1) * part, part);
    };
  })() : null;
  // a vertical face of cell (x,y) on side dname from elevation lo to hi (tiles); ref = art origin
  const grilleCells = new Set();
  // One original lattice and timber sample for all the matching buildings.
  // The lower city maps use a different E sheet, so read C explicitly.
  function cabinBoards() {
    return sample(3, 'lookout-deck', 80, 266, 32, 22) || requestColor(100, 66, 41);
  }
  function sample(sheet, key, sx, sy, width, height, wash = null) {
    if (!images[sheet]) return null;
    const i = staticAtlas.request(key, (ctx, ax, ay) => {
      ctx.drawImage(images[sheet], sx, sy, width, height, ax, ay, TS, TS);
      if (wash) {
        ctx.fillStyle = wash;
        ctx.fillRect(ax, ay, TS, TS);
      }
    });
    return { atlas: staticAtlas, i };
  }
  const woodland = opts.solidArt && hasWoods && forestPalette(sample, requestColor);
  const district = districtMaterials(sample, requestColor, (layer, k, end) => {
    if (!images[layer]) return null;
    const i = staticAtlas.request('plaster-art-' + layer + '-' + k, (ctx, ax, ay) => {
      if (end) ctx.drawImage(images[layer], 30, 159, 62, 30, ax, ay, TS, TS);
      else ctx.drawImage(images[layer], 12, 31, 68, 61, ax, ay, TS, TS);
      ctx.drawImage(images[layer], (k >= 128 ? 256 : 0) + (k & 7) * 32, ((k & 127) >> 3) * 32, 32, 32, ax, ay, TS, TS);
    });
    return { atlas: staticAtlas, i };
  });
  function districtAt(i, sheet, tile) {
    if (!opts.solidArt || roofs?.panels.has(i) || doorBelow.has(i)) return null;
    if (sheet === seaSheet && (solid[i] === SOLID_MASS || solid[i] === SOLID_WALL) &&
        seasideCourse(grid, i % w, Math.floor(i / w), sheet, tile) === 'plaster wall return')
      return district('plaster', coastLayer);
    if (solid[i] !== SOLID_MASS) return null;
    if (!tile) {
      const ground = grid.tile(i % w, Math.floor(i / w), 0);
      if (grid.tileset.tileset_names[4] === 'PirateShip-A5' && grid.tileset.tileset_names[5] === 'PirateShipInsideB_set' &&
          ground >= 1536 && ground <= 1643 && (grid.flag(ground) & F.ALL) === F.ALL) return district('hull', 5);
      if (grid.tileset.tileset_names[4] !== 'do2') return null;
      return ground >= 1560 && ground <= 1562 || ground === 1569 || ground === 1570 ? district('autumn', 4) : null;
    }
    const kind = districtCourse(sheet, tile);
    if (kind === 'hull' || kind === 'bulkhead') {
      const ship = grid.tileset.tileset_names[5];
      if (ship === 'PirateShipInsideB_set') return district(kind, 5);
      if (ship === 'PirateShipInsideE') return district('darkHull', 5);
    }
    return kind && district(kind, 5 + (tile >> 8));
  }
  const lattice = town && (town.ochre ? sample(town.sheet, 'town-lattice', 145, 267, 33, 27) :
    sample(town.sheet, 'town-lattice', 139, 173, 46, 45));
  const beams = town && (town.ochre ? sample(town.sheet, 'town-beams', 118, 160, 60, 26) :
    sample(town.sheet, 'town-beams', 393, 419, 85, 38));
  const fortSheet = opts.solidArt && grid.tileset.tileset_names.indexOf('City_TileE', 5);
  const ashlar = fortSheet >= 5 && (sample(fortSheet, 'fort-stone', 356, 97, 72, 48) || darkStone());
  const paving = ashlar && (sample(fortSheet, 'fort-cap', 354, 45, 92, 19) || ashlar);
  const fort = new Set();
  for (const p of market?.pieces || []) if (p.style === 'castleGrate') {
    for (const [x, y] of p.supports) {
      const i = idx(x, y);
      if (solid[i] && !pit[i] && !doorBelow.has(i) && solidTop[i] - solidBase[i] >= 1.5) fort.add(i);
    }
  }
  if (ashlar) for (let i = 0; i < w * h; i++) {
    if (solid[i] !== SOLID_MASS && solid[i] !== SOLID_WALL || pit[i] || slope[i] || cliffFace[i] || doorBelow.has(i) ||
        roofs?.panels.has(i) || solidTop[i] - solidBase[i] < 1.5) continue;
    // The ends of the stone bridge can back directly onto a castle
    // wall. Dress that wall at its original height and keep its owner.
    const names = grid.tileset.tileset_names;
    const sheet = cityFort(names, grid.tile(i % w, Math.floor(i / w), 2));
    if (sheet && (solid[i] === SOLID_MASS || names[sheet] === 'City_TileD')) fort.add(i);
  }
  const snow = iceWall && sample(5, 'packed-snow', 212, 128, 17, 16, 'rgba(210,231,248,0.78)');
  // A black horizon stencil surrounds the painted lake. Keep its real
  // collision and per-cell damage, using stone from the same world sheet.
  const lake = opts.solidArt && opts.sceneryMapId === 207 && grid.tileset.tileset_names[5] === 'World_B' &&
    maskRole(207, grid.tileset.tileset_names[6], 264) === 'horizon mask';
  const lakeRim = (x, y) => lake && (grid.tile(x, y, 2) === 264 ||
    !grid.tile(x, y, 2) && grid.tile(x, y, 0) === 6272);
  const lakeStone = lake && sample(5, 'lake-rock', 199, 169, 23, 16, 'rgba(69,96,128,0.45)');
  const lakeCap = lake && sample(5, 'lake-cap', 205, 129, 24, 19, 'rgba(198,221,238,0.42)');
  const castleSheet = grid.tileset.tileset_names.indexOf('ウィンターベル (1)', 5);
  function caveMaterial(layer, skin, cap, course = 0) {
    if (skin === 'basalt') return sample(layer, 'tunnel-stone', 290, 33, 28, 28) || darkStone();
    if (cap) return sample(layer, 'tunnel-frost', 421, 250, 38, 37) || requestColor(149, 193, 225);
    // Sample different solid patches along the face. The transition to
    // pale ice at the top helps the edge read against the dark ceiling.
    const j = Math.abs(course) % 4;
    return sample(layer, 'tunnel-ice-' + j, 258 + j * 18, 322, 23, 28,
      'rgba(31,56,97,0.46)') || requestColor(77, 120, 178);
  }
  function boothTimber(run) {
    return sample(5 + (run.side >> 8), 'booth-plank', 354, 7, 27, 16) || requestColor(106, 78, 51);
  }
  function villageTimber(run) {
    return sample(run.timber, 'cabin-log', 263, 241, 21, 30) || requestColor(106, 69, 38);
  }
  const snowLayer = opts.solidArt ? furniture.grid.tileset.tileset_names.indexOf(snowfield, 5) : -1;
  const drift = (x, y) => {
    const kind = solid[idx(x, y)];
    // An untiled border backing a snow bank has no wall art of its own.
    // Check the original edges before a cave or a railing consumes them.
    if (kind === SOLID_VOID && snowLayer >= 5) {
      for (const [dx, dy] of N4) {
        if (!valid(x + dx, y + dy)) continue;
        const t = furniture.grid.tile(x + dx, y + dy, 2);
        if (5 + (t >> 8) === snowLayer && cliffTexture(snowfield, t)) return snowLayer;
      }
    }
    if (!opts.solidArt || kind !== SOLID_MASS) return false;
    const t = grid.tile(x, y, 2), sheet = 5 + (t >> 8);
    return snowRim(grid.tileset.tileset_names[sheet], t) && sheet;
  };
  function towerStone(run) {
    if (run.castle === 'red' || run.castle === 'gatehouse') return ashlar || darkStone();
    return run.castle === 'slate' ? sample(run.layer, 'winter-stone', 28, 163, 42, 22)
      : castleSheet >= 5 ? sample(castleSheet, 'spire-courses', 114, 287, 44, 48)
      : sample(run.layer, 'spire-stone', 268, 454, 18, 17);
  }
  function emitFace(x, y, dname, lo, hi, ref, leftOpen, rightOpen, door) {
    if (hi - lo < 0.02) return;
    const first = Math.floor(lo - ref + 1e-3), last = Math.ceil(hi - ref - 1e-3) - 1;
    const onPicture = parWall && solid[idx(x, y)] === SOLID_WALL && hi - lo >= 1.5;
    const panel = !door && roofs?.panels.get(idx(x, y));
    const turret = panel?.run;
    const red = turret?.castle === 'red' || turret?.castle === 'gatehouse';
    const gateFront = turret?.castle === 'gatehouse' && dname === 'S';
    const curtain = !door && fort.has(idx(x, y));
    const ice = !door && snow && grid.tile(x, y, 2) === 264;
    const shore = !door && lakeStone && lakeRim(x, y);
    const rim = !door && !onPicture && drift(x, y);
    // The ward fence runs along the narrow tops of walls, so the
    // exposed side uses a paired masonry texture without its overlay.
    const overlay = grid.tile(x, y, 2);
    const sheet = grid.tileset.tileset_names[5 + (overlay >> 8)];
    const cavern = opts.solidArt && !door && !onPicture && solid[idx(x, y)] === SOLID_MASS && cavernFace(sheet, overlay);
    const facade = districtAt(idx(x, y), sheet, overlay);
    const hedge = mossBank(x, y);
    const wooded = woodland && !door && !onPicture && !panel && (forestCell(idx(x, y)) || hedge);
    const facing = NORMAL[dname];
    const trunks = wooded && !isSolid(x + facing[0], y + facing[2]) &&
      !(dname === 'S' && overlay) && !doorBelow.has(idx(x, y));
    if (trunks) {
      forestEdge(addQuad, faceCorners(dname, x, y, Math.max(lo, ref) * T, hi * T), facing, woodland, forestSeed(x, y), hedge);
    }
    const gateStone = sheet === '雪国 (1)';
    const rampart = opts.solidArt && !door && !onPicture && !panel && overlay &&
      rampartBlock(sheet, overlay);
    const wardBars = opts.solidArt && !door && !onPicture && overlay && isWallCell(x, y) &&
      grid.tileset.tileset_names[5 + (overlay >> 8)] === 'クリミア (5)' && isGrille('クリミア (5)', overlay);
    for (let r = first; r <= last; r++) {
      const a = Math.max(lo, ref + r), b = Math.min(hi, ref + r + 1);
      if (b - a < 0.02) continue;
      if (door && r >= Math.ceil(door.open - 1e-3)) continue;       // above the opening: the lintel covers it
      let shape = 0;
      if (r === last) shape |= 2;
      if (r === first) shape |= 8;
      if (leftOpen) shape |= 1;
      if (rightOpen) shape |= 4;
      let ids = onPicture || turret?.castle && !gateFront || ice || rim || curtain ? null : faceIds(x, y, dname, r, shape);
      if (!door && opts.solidArt && ids?.[2]) {
        const course = snowCourse(grid.tileset.tileset_names[5 + (ids[2] >> 8)], ids[2], r === last);
        if (course) ids = [0, 0, course];
      }
      // A two-course eye can be painted on top of a wall instead of
      // its side. Only project the actual artwork on the exposed front.
      const frontCourse = opts.solidArt && !door && !onPicture && !gateFront && dname === 'S' &&
        r >= 0 && r <= y && b - a > 0.99;
      if (frontCourse && !ids?.[2] && ids && sheet === '少女の悪夢' && isWallCell(x, y) &&
          isWallCell(x, y - r) && !stackConsumed[idx(x, y - r)]) {
        const eye = grid.tile(x, y - r, 2);
        if (eye && eye >> 8 === overlay >> 8 && wallFixture(sheet, eye) === 'watching eye')
          ids = [ids[0], ids[1] || 0, eye];
      }
      // Hull and wheel drawings can straddle a roof and a side course.
      // Read only consecutive courses of this support. Never project
      // artwork across a deck, an opening or a different front wall.
      if (frontCourse && ids && !ids[2] && isWallCell(x, y) && !stackConsumed[idx(x, y - r)]) {
        const art = grid.tile(x, y - r, 2);
        const sheet = art && grid.tileset.tileset_names[5 + (art >> 8)], support = grid.tile(x, y - r, 0);
        if ((sheet === 'mapc_01' && isRoof(support) || fixtureSheet(sheet) && isWallType(support)) &&
            wallFixture(sheet, art)) {
          let contiguous = true;
          for (let j = 1; j <= r; j++) if (!isWallCell(x, y - j)) { contiguous = false; break; }
          if (contiguous) ids = [ids[0], ids[1] || 0, art];
        }
      }
      // A recessed cabinet may start one course higher than its neighbours.
      // Seat the pair on this column's empty foot without moving any map tile.
      const capCourse = r === 2 && dname === 'S' && opts.solidArt && !door && !onPicture && !gateFront;
      if ((frontCourse || capCourse) && ids && r <= 2 && last >= 2 && y >= 2 && !grid.tile(x, y, 2) && isWallCell(x, y)) {
        const lower = grid.tile(x, y - 1, 2);
        if ((lower & 255) === 61 && grid.tileset.tileset_names[5 + (lower >> 8)] === 'FW_Horror_Tile-C' &&
            grid.tile(x, y - 2, 2) === lower - 8 && isWallCell(x, y - 1) && isWallCell(x, y - 2) &&
            !stackConsumed[idx(x, y - 1)] && !stackConsumed[idx(x, y - 2)] &&
            (!ids[2] || ids[2] === grid.tile(x, y - r, 2)))
          ids = [ids[0], ids[1] || 0, r === 2 ? 0 : lower - 8 * r];
      }
      const item = ids?.[2];
      const decor = opts.solidArt && item > 0 && b - a > 0.99 && grid.tileset.tileset_names[5 + (item >> 8)];
      // The portal replaces the backing across several event pages.
      // Leave its mask and all of its moving frames with the event.
      const portal = decor === 'do5' && grid.tile(x, y - r, 0) >= 1626 && grid.tile(x, y - r, 0) <= 1636;
      const fixture = decor && frontCourse && !portal && !(decor === 'City_TileC' && panel) && wallFixture(decor, item);
      const nightmareRelief = fixture === 'watching eye' || fixture === 'wailing mask';
      const fitting = fixture && (isWallCell(x, y) && isWallCell(x, y - r) &&
        (isSide[idx(x, y - r)] || nightmareRelief || decor === 'mapc_01' && isRoof(grid.tile(x, y - r, 0)) ||
          fixtureSheet(decor) && isWallType(grid.tile(x, y - r, 0))) ||
        solid[idx(x, y)] === SOLID_MASS && stripOf[idx(x, y)][r]?.y === y - r &&
        (fixture === 'bone arch' || fixture === 'vein mesh' || fixture === 'ossuary rim' || fixture === 'ribbed duct' || nightmareRelief ||
          galleryCourse(grid, x, y - r, item) || hallFrieze(decor, item, grid.tile(x, y - r, 0)) ||
          decor === 'Outside_B' && fieldBank(grid, x, y - r, item))) && fixture;
      // One row of lockers can be drawn as three plan-view courses.
      // Keep the wall above a full-height pair of doors clear.
      const lockerCap = fitting === 'locker' && r >= 2;
      const grille = wardBars && r >= 0 && b - a > 0.99 || !door && isGrille(decor, item);
      const relief = facade?.rockProfile || (cavern ? reliefProfile(sheet, overlay) :
        !door && decor && (solid[idx(x, y)] === SOLID_MASS ||
          decor === 'do8' ||
          dname === 'S' && isWallCell(x, y) && columnCourse(decor, item)) && reliefProfile(decor, item));
      // The upper two rows of the arch include the cropped foot of a
      // different tower. Fit the sheet's tracery to this facade instead.
      const tracery = gateFront && (r === 4 || r === 5) &&
        sample(turret.layer, 'gate-window-' + panel.column + '-' + r, 168 + 26 * panel.column, 181 + 42 * (5 - r), 26, 42);
      const front = facade && frontCourse && (stripOf[idx(x, y)]?.[r]?.y === y - r ||
        sheet === seaSheet && !r) ? grid.tile(x, y - r, 2) : 0;
      const thicket = wooded && !item && (r === last ? woodland.under : woodland.shade);
      const req = turret?.rural && !door && ids?.length === 1 && villageTimber(turret) ||
        thicket || facade?.face(front) || tracery || (shore ? lakeStone : turret?.booth ? boothTimber(turret)
        : cavern ? caveMaterial(5 + (overlay >> 8), cavern, r === last, x + 3 * y + r)
        : rampart && gateStone ? ((overlay & 255) === 172
          ? sample(5 + (overlay >> 8), 'gate-dark', 385, 161, 30, 30)
          : sample(5 + (overlay >> 8), 'gate-brick', 23, 217, 42, 38)) || darkStone()
        : rampart ? sample(castleSheet, 'snow-brick', 114, 287, 44, 48) || darkStone()
        : curtain ? ashlar : ice ? snow : turret?.castle && !gateFront ? towerStone(turret)
        : rim && rim === snowLayer ? sample(rim, 'drift-rock', 290, 98, 28, 28)
        : rim ? sample(rim, 'rim-rock', 23, 49, 31, 29)
        : onPicture ? parWall(dname, x, y, last - r, last - first + 1)
        // Blend the portal's original gradient into the wall under the raised frame.
        : ids ? (requestComposite(fitting && fitting !== 'parish doorway' && fitting !== 'garden portal' &&
          fitting !== 'tide portal' && fitting !== 'plaster portal' && fitting !== 'root arch' || grille
          ? ids.slice(0, 2) : ids, 0, true) || darkStone()) : darkStone());
      const s = SHADE[dname];
      const topS = r === last ? Math.min(1.12, s * 1.12) : s;
      const botS = r === first ? s * 0.62 : s;
      // art rows are 1 tile tall; partial rows sample the matching part of the tile
      const v0 = (a - (ref + r)), v1 = (b - (ref + r));
      const cr = faceCorners(dname, x, y, a * T, b * T);
      if (!req) continue;
      if (facade && r >= 0 && b - a > 0.99) {
        const n = NORMAL[dname];
        if (!isSolid(x + n[0], y + n[2])) facade.detail(addQuad, cr, n, r, last, n[0] ? y : x, front);
      }
      if (curtain) {
        if (r === last) merlon(addQuad, cr, NORMAL[dname], T, ashlar, paving);
        wallTrim(addQuad, cr, NORMAL[dname], paving, {
          cap: r === last, sill: r === first || r === last - 1, post: (NORMAL[dname][0] ? y : x) % 4 === 0,
        });
      }
      if (red && !gateFront) {
        wallTrim(addQuad, cr, NORMAL[dname], paving || req, {
          cap: r === last, sill: r === first || r === last - 1,
          lattice: turret.castle === 'red' && r === last - 1 &&
            sample(turret.layer, 'turret-slit', 300, 120, 26, 31),
        });
      } else if (!red && (rim || rampart || turret?.castle) && r === last && b - a > 0.25) {
        wallTrim(addQuad, cr, NORMAL[dname], requestColor(206, 224, 250), { cap: true });
      }
      if (rampart && gateStone && (overlay & 255) === 181 && dname === 'S' && r === last - 1 && b - a > 0.9)
        wallTrim(addQuad, cr, NORMAL.S, requestColor(87, 75, 84), {
          lattice: sample(5 + (overlay >> 8), 'gate-slit', 429, 91, 37, 38),
        });
      if (rampart && gateStone && b - a > 0.85)
        winterWindows(overlay, dname, r, last, cr, NORMAL[dname], addQuad, sample, wallTrim, requestColor);
      const sideStreet = town && dname !== 'S' && ids?.length === 1 && ids[0] === town.side;
      if (turret?.rural && !door && b - a > 0.85) {
        const col = NORMAL[dname][0] ? y : x;
        wallTrim(addQuad, cr, NORMAL[dname], requestColor(80, 49, 29), {
          post: leftOpen || rightOpen || col % 3 === 0, cap: r === last, sill: r === first,
          lattice: dname !== 'S' && r === 1 && col % 3 === 1 && sample(turret.timber, 'cabin-window', 34, 139, 27, 25),
        });
      }
      if ((turret?.snowHouse || turret?.quadRoof) && !door && b - a > 0.85)
        wallTrim(addQuad, cr, NORMAL[dname], requestColor(80, 53, 39),
          { post: leftOpen || (NORMAL[dname][0] ? y : x) % 3 === 0, cap: r === last, sill: r === first });
      if (turret?.landmark && dname === 'S' && panel.front === idx(x, y) && b - a > 0.99 && panel.faces?.[r])
        cityRelief(addQuad, cr, panel, r, paving || requestColor(123, 119, 111),
          requestColor(97, 63, 39), requestColor(57, 50, 43));
      if (town && !door && !onPicture && b - a > 0.99 && (sideStreet || roofs.panels.get(idx(x, y))?.run.city)) {
        const col = NORMAL[dname][0] ? y : x;
        wallTrim(addQuad, cr, NORMAL[dname], turret?.landmark === 'chapel' && paving || requestColor(85, 56, 37), {
          post: leftOpen || sideStreet && col % 4 === 0,
          sill: r === first, cap: r === last || r > 0 && r % 3 === 0,
          lattice: sideStreet && !leftOpen && !rightOpen && col % 3 === 1 && r >= 1 && r % 3 === 1 && lattice,
        });
      }
      if (grille) {
        grilleCells.add(idx(x, y));
        wallTrim(addQuad, cr, NORMAL[dname], wardBars ? requestColor(66, 78, 69) : requestColor(117, 81, 55), { grille: true });
      }
      if (market?.ward && dname === 'S' && !door && !onPicture && isWallCell(x, y)) {
        const attachment = market.ward.fronts.get(idx(x, y));
        if (attachment && r === (attachment.kind === 'ward switch' ? 0 : last))
          wardProjection(attachment, cr, addQuad, requestColor, tile => requestComposite([tile]));
      }
      if (fitting && !lockerCap) {
        const patina = fitting === 'pipe' && sample(5 + (item >> 8), 'pipe-rust', 33, 199, 30, 5);
        const mount = (tile, corners) => fitWall(fitting, tile, corners, addQuad, requestColor, depths => {
          const art = requestComposite([tile]);
          if (!art) return;
          pending.push(() => {
            const [u, top, end, bottom] = art.atlas.uv(art.i);
            const n = depths.length - 1, buf = bufFor(art.atlas, false);
            const vertex = (j, h) => [corners[0][0] + T * j / n, h, corners[0][2] + T * depths[j]];
            const high = corners[0][1], low = corners[1][1];
            for (let j = 0; j < n; j++) {
              const dx = n * (depths[j] - depths[j + 1]), length = Math.hypot(1, dx);
              buf.quad([vertex(j, high), vertex(j, low), vertex(j + 1, low), vertex(j + 1, high)],
                [u + (end - u) * j / n, top, u + (end - u) * (j + 1) / n, bottom],
                [topS, botS, botS, topS], [dx / length, 0, 1 / length]);
            }
          });
        }, patina);
        const panels = fitting === 'gilded altarpiece' && last === 1 && market?.panels?.get(idx(x, y));
        if (panels) {
          const mid = (a + b) * T / 2;
          mount(panels[2 * r], faceCorners('S', x, y, a * T, mid));
          if (panels[2 * r + 1]) mount(panels[2 * r + 1], faceCorners('S', x, y, mid, b * T));
        } else if (fitting === 'cabinet' && r === 0 && grid.valid(x, y + 1) &&
            grid.tile(x, y + 1, 2) === item + 8 && cabinetToe(grid, x, y + 1, item + 8)) {
          const mid = (a + (b - a) * 0.34) * T;
          mount(item, faceCorners('S', x, y, mid, b * T));
          mount(item + 8, faceCorners('S', x, y, a * T, mid));
        } else mount(item, cr);
      }
      const boards = facade?.boards ?? (!grille && !onPicture && (roofs?.panels.get(idx(x, y))?.wall ? 4 : boardCounts.get(wallKind[idx(x, y)])));
      const framed = boards && !facade && !door && hi - lo >= 1.9;
      const post = framed && (leftOpen || (NORMAL[dname][0] ? y : x) % 3 === 0);
      if (post || (framed && (r === first || r === last))) {
        wallTrim(addQuad, cr, NORMAL[dname], requestColor(83, 55, 36), {
          post, sill: framed && r === first, cap: framed && r === last,
        });
      }
      pending.push(() => {
        const [u0, vt, u1, vb] = req.atlas.uv(req.i);
        const vv1 = vb + (vt - vb) * v1, vv0 = vb + (vt - vb) * v0;
        const buf = bufFor(req.atlas, false), uv = [u0, vv1, u1, vv0];
        if ((ice || rampart) && b - a > 0.99) iceBlocks(buf, cr, uv, topS, botS, NORMAL[dname]);
        else if (shore || relief) wallRelief(buf, cr, uv, topS, botS, NORMAL[dname],
          shore ? glacial : relief, (x + y + r) % 2);
        else if (boards) plankFace(buf, cr, uv, topS, botS, NORMAL[dname], boards, v0, v1, T);
        else buf.quad(cr, uv, [topS, botS, botS, topS], NORMAL[dname]);
      });
    }
  }

  const slabPieces = [];                      // { tid, x, y, z }: tiles of low wide pictures standing still
  // the things that can be broken (breakables.js): each with the run of geometry ops - and of slab pieces - that draws it
  const props = [];
  let drawing = null;
  const drawn = prop => {
    if (drawing) { drawing.ops[1] = pending.length; drawing.slabs[1] = slabPieces.length; }
    drawing = prop;
    if (prop) { prop.ops = [pending.length, 0]; prop.slabs = [slabPieces.length, 0]; props.push(prop); }
  };
  // the floor a low block stands on, for when it is gone: what is drawn under it, else as the floor nearest to it
  const underBlock = (x, y) => {
    if (isVisible(grid.tile(x, y, 1)) && isVisible(grid.tile(x, y, 0))) return requestComposite([grid.tile(x, y, 0)], 0, true);
    for (let r = 1; r < 5; r++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) if (Math.max(Math.abs(j), Math.abs(k)) === r && valid(x + k, y + j) && floorReq[idx(x + k, y + j)]) return floorReq[idx(x + k, y + j)];
    return darkStone();
  };
  for (let i = 0; i < w * h; i++) if (blockCell[i] && (solid[i] !== SOLID_LOW || pit[i] || Math.abs(solidTop[i] - solidBase[i] - LOW_H) > 0.01)) blockCell[i] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = idx(x, y);
    if (!solid[i] || pit[i]) continue;
    const panel = roofs?.panels.get(i);
    const court = balustrades.get(i);
    const top = panel?.eave ?? (fort.has(i) ? solidTop[i] - MERLON_HEIGHT :
      court?.raised ? solidTop[i] - 0.64 : solidTop[i]);
    const ref = solidBase[i];
    if (bridgeRails.get(i)?.town) {
      // A low rail occupies the edge of a whole cell. Expose the original
      // paving at its ends and line the channel below the middle sections.
      // The backing is ground, outside the removable rail's index range.
      const bed = grid.tile(x, y, 0), channel = bed >= 4064 && bed < 4112;
      const level = (ref - (channel ? 0.28 : 0)) * T;
      const paving = requestComposite([bed], 0, true) || darkStone();
      addQuad(paving, [[x * T, level, y * T], [x * T, level, (y + 1) * T],
        [(x + 1) * T, level, (y + 1) * T], [(x + 1) * T, level, y * T]], [0.82, 0.67, 0.67, 0.82], [0, 1, 0]);
      if (channel) for (const d of ['N', 'S', 'E', 'W']) {
        const [dx, dy] = DIRS[d], a = x + dx, b = y + dy;
        const next = grid.tile(a, b, 0);
        if (valid(a, b) && bridgeRails.get(idx(a, b))?.town && next >= 4064 && next < 4112) continue;
        addQuad(requestColor(65, 55, 51), faceCorners(OPP[d], a, b, level, ref * T),
          [0.84, 0.32, 0.32, 0.84], NORMAL[OPP[d]]);
      }
    }
    const first = pending.length;
    if (court) {
      const stone = court.pasture ? requestComposite([grid.tile(x, y, 0)]) : requestColor(153, 144, 121);
      const post = court.pasture ? requestColor(95, 63, 37) : requestColor(60, 49, 40);
      const cap = court.pasture ? requestColor(151, 108, 57) :
        court.snow ? requestColor(222, 237, 252) : requestColor(192, 183, 155);
      drawCourtRail(addQuad, x, y, T, court.raised ? top : Math.max(ref, top - 0.68), solidTop[i],
        court, stone, post, cap);
      if (!court.raised) {
        record(i, first);
        continue;
      }
    }
    if (bridgeRails.has(i)) {
      const side = bridgeRails.get(i);
      const { floor, dx, dy, broken, across, metal, stone } = side;
      const start = (dx || dy < 0 ? surfS(floor) : surfN(floor)) * T;
      const end = dx ? surfN(floor) * T : start;
      if (stone) {
        const masonry = sample(stone, 'bridge-stone', 288, 334, 64, 25) || darkStone();
        const coping = sample(stone, 'bridge-coping', 288, 320, 64, 12) || masonry;
        parapet(addQuad, x, y, side, start, end, T, masonry, coping);
        record(i, first);
        continue;
      }
      const finish = railFinish([76, 76, 74], !metal), post = railTexture(finish, true), bar = railTexture(finish, false);
      if (broken) pending.push(() => brokenDeck(bufs.static, x, y, across, top * T, T, staticAtlas.uv(bar)));
      else if (dx && dy) {
        const h = (dy < 0 ? surfS(floor) : surfN(floor)) * T;
        pending.push(() => railing(bufs.static, x + Math.max(0, dx), y + Math.min(0, dy), false,
          h, h, T, staticAtlas.uv(post), staticAtlas.uv(bar), true, 0, true));
      } else pending.push(() => railing(bufs.static, x + Math.min(0, dx), y + Math.min(0, dy), !!dx,
        start, end, T, staticAtlas.uv(post), staticAtlas.uv(bar), true, side.leg));
      record(i, first);
      continue;
    }
    if (blockCell[i]) {
      const yb = ref * T, x0 = x * T, x1 = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T, t1 = grid.tile(x, y, 1);
      addQuad(underBlock(x, y), [[x0, yb, z0], [x0, yb, z1], [x1, yb, z1], [x1, yb, z0]], [0.9, 0.9, 0.9, 0.9], [0, 1, 0]);
      drawn({ kind: 'low', block: true, x, y, w: 1, d: 1, base: ref, h: LOW_H, feet: [[x, y]], cells: [[x, y]], cols: [[isVisible(t1) ? t1 : grid.tile(x, y, 0)]], parts: [] });
    }
    for (const dname of ['S', 'N', 'E', 'W']) {
      const [dx, dy] = DIRS[dname];
      const nx = x + dx, ny = y + dy;
      if (!valid(nx, ny)) continue;
      const n = idx(nx, ny);
      // Looking across a low parapet exposes the sides of houses painted
      // against blank map cells. Close them down to the foundation, even
      // where a full-height wall used to hide the entire street.
      const blank = empty[n] && !openVoid && !wreckSea && !abyss[n];
      if (blank && !fort.has(i) && !(town && solid[i] === SOLID_MASS && cityTile(grid.tileset.tileset_names, grid.tile(x, y, 2)))) continue;
      let lo;
      if (blank) lo = ref - 0.5;
      else if (empty[n]) lo = abyss[n] ? abyssLo[n] : wreckSea ? -0.12 : OPEN_LEVEL;
      else if (pit[n]) lo = pitE[n];
      else if (bridgeRails.get(n)?.town) lo = Math.min(solidBase[n], ref);
      else if (bridgeRails.get(n)?.stone) lo = Math.min(solidBase[n], ref) - 0.16;
      else if (balustrades.has(n)) lo = balustrades.get(n).raised ? solidTop[n] - 0.64 : solidBase[n] - 0.16;
      else if (fort.has(n)) lo = solidTop[n] - MERLON_HEIGHT;
      else if (solid[n]) lo = blockCell[n] ? Math.min(solidBase[n], solidTop[n]) : roofs?.panels.get(n)?.eave ?? solidTop[n];
      else lo = clear[n] ? OPEN_LEVEL : edgeE(n, OPP[dname]);
      if (lo >= top - 0.02) continue;
      const leftOf = { S: [-1, 0], N: [1, 0], E: [0, 1], W: [0, -1] }[dname];
      const faceAt = (cx, cy) => isSolid(cx, cy) && valid(cx + dx, cy + dy) && !isSolid(cx + dx, cy + dy);
      const leftOpen = !faceAt(x + leftOf[0], y + leftOf[1]);
      const rightOpen = !faceAt(x - leftOf[0], y - leftOf[1]);
      const door = dname === 'S' ? doorBelow.get(i) : null;
      emitFace(x, y, dname, lo, top, ref, leftOpen, rightOpen, door);
    }
    const bank = market?.starlight?.get(i);
    if (bank) drawStarlight(bank, x, y, T, ref, top, addQuad, requestColor, tile => requestComposite([tile]));
    if (panel?.run.gold) {
      drawRoof(panel, x, y, T, requestComposite([panel.tile], 0, true) || requestColor(157, 99, 47),
        requestColor(101, 64, 40), requestColor(70, 45, 31), addQuad);
      record(i, first);
      continue;
    }
    if (panel?.run.castle) {
      const { layer, castle } = panel.run;
      const tiles = castle === 'red' || castle === 'gatehouse' ? sample(layer, 'red-shingles', 180, 136, 45, 27)
        : castle === 'slate' ? sample(layer, 'tower-slate', 31, 84, 34, 27)
        : sample(layer, 'spire-blue', 340, 377, 23, 23);
      if (panel.run.winterFragment) {
        const red = panel.run.winterFragment === 'red' && sample(panel.run.layer, 'snow-red', 427, 289, 32, 26);
        drawRoof(panel, x, y, T, red || tiles, towerStone(panel.run), requestColor(210, 226, 247), addQuad);
      } else drawCastleRoof(panel, x, y, T, tiles, towerStone(panel.run), requestColor(210, 226, 247), addQuad);
      record(i, first);
      continue;
    }
    if (panel?.run.rural) {
      const { layer, rural, timber } = panel.run;
      const skin = rural === 'thatch' ? sample(layer, 'thatch', 286, 61, 17, 35)
        : rural === 'log' ? sample(timber, 'ridge-logs', 18, 220, 30, 39)
        : sample(timber, 'cabin-shingles', 49, 12, 32, 30);
      drawRoof(panel, x, y, T, skin || requestColor(103, 73, 42), villageTimber(panel.run),
        requestColor(71, 43, 25), addQuad);
      record(i, first);
      continue;
    }
    if (panel?.run.quadRoof) {
      const roof = panel.middle > 0 ? sample(panel.run.layer, 'oak-west', 39, 72, 21, 32) :
        sample(panel.run.layer, 'oak-east', 100, 74, 20, 32);
      drawRoof(panel, x, y, T, roof || requestColor(113, 63, 29), requestComposite([panel.run.side], 0, true),
        requestColor(64, 39, 22), addQuad);
      record(i, first);
      continue;
    }
    if (panel?.run.snowHouse) {
      // The corners of the crest are transparent. Use the filled
      // interiors of the two pitches, including the blue shaded side.
      const drift = (panel.middle > 0 ? sample(panel.run.layer, 'snow-west', 36, 88, 26, 26) :
        sample(panel.run.layer, 'snow-east', 102, 84, 26, 26)) || requestColor(221, 232, 248);
      const truss = requestColor(79, 52, 37);
      drawRoof(panel, x, y, T, drift, panel.run.booth ? boothTimber(panel.run) :
        requestComposite([panel.run.side], 0, true), truss, addQuad);
      if (panel.middle === 0.5 && !panel.run.booth && !roofs.panels.has(i + w)) {
        const front = faceCorners('S', x, y, panel.eave * T, (panel.eave + 1.44) * T);
        wallTrim(addQuad, front, NORMAL.S, truss, { lattice: sample(panel.run.layer, 'loft', 178, 199, 25, 23) });
      }
      record(i, first);
      continue;
    }
    if (panel?.run.cityFront) {
      const tiles = sample(panel.run.cityFront, 'chapel-slate', 364, 208, 56, 42) || requestColor(124, 65, 36);
      const edge = requestColor(77, 51, 36);
      const chapel = panel.run.landmark === 'chapel';
      drawRoof(panel, x, y, T, tiles, chapel ? tiles : panel.run.timber ? edge : ashlar, edge, addQuad);
      if (chapel && i === panel.front)
        chapelFinial(panel, x, y, T, tiles, ashlar, requestColor(155, 126, 72), addQuad);
      record(i, first);
      continue;
    }
    if (panel) {
      drawRoof(panel, x, y, T, requestComposite([panel.tile], 0, true),
        panel.run.winter ? requestComposite([panel.side], 0, true) :
          panel.run.landmark === 'chapel' && ashlar || panel.run.city && beams || requestColor(100, 65, 43),
        panel.run.winter ? requestColor(196, 210, 238) : requestColor(59, 40, 28), addQuad);
      if (panel.run.city && lattice && Math.abs(panel.middle - 0.5) <= 0.5 &&
          Math.min(panel.rise(0), panel.rise(1)) >= 1 && !isSolid(x, y + 1)) {
        const front = faceCorners('S', x, y, panel.eave * T, (panel.eave + 0.94) * T);
        wallTrim(addQuad, front, NORMAL.S, requestColor(85, 56, 37), { lattice });
      }
      record(i, first);
      continue;
    }
    // top surface (cliff walls: the upper floor's ground)
    // (a low edge in a room drawn on its background picture - a stage's front: that picture on its top)
    const rim = drift(x, y);
    const topTile = grid.tile(x, y, 2);
    const topSheet = grid.tileset.tileset_names[5 + (topTile >> 8)];
    const cavern = opts.solidArt && solid[i] === SOLID_MASS && cavernFace(topSheet, topTile);
    const cap = woodland && (forestCell(i) || mossBank(x, y)) && !topTile && !panel ? woodland.leaf : districtAt(i, topSheet, topTile)?.trim;
    const topReq = cap || (lookoutDeck.has(i) ? cabinBoards()
      : lakeCap && lakeRim(x, y) ? lakeCap : cavern ? caveMaterial(5 + (topTile >> 8), cavern, true)
      : opts.solidArt && !roofs?.panels.has(i) && rampartBlock(topSheet, topTile)
      ? sample(castleSheet, 'snow-west', 36, 88, 26, 26) || requestColor(221, 232, 248)
      : court ? requestColor(199, 219, 240)
      : abutments.has(i) ? requestComposite(ownArt(x, y).concat(grid.tile(x, y, 2)), 0, true)
      : fort.has(i) ? paving : rim && rim === snowLayer ? sample(rim, 'drift-snow', 291, 3, 26, 26)
      : rim ? sample(rim, 'rim-snow', 17, 312, 24, 24)
      : snow && grid.tile(x, y, 2) === 264 ? snow
      : parCrop && solid[i] === SOLID_WALL && top - ref < 1.5 ? parCrop(x * TS, y * TS)
      : faceTop.has(i) ? faceTop.get(i)
      : cliffU[i] >= 0 && floorReq[cliffU[i]] && !rimCell[i] ? floorReq[cliffU[i]]
      : solid[i] === SOLID_VOID ? (pairedWall(i, 0) ? requestComposite(pairedWall(i, 0), 0, true) : darkStone()) : (requestComposite(ownArt(x, y), 0, true) || darkStone()));
    if (topReq) {
      const yt = top * T, x0 = x * T, x1 = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T;
      const ts = faceTop.has(i) ? 1 : 0.8;         // (a painted cliff's top: as bright as the plateau it is part of)
      if (opts.solidArt && !stackConsumed[i] && !panel && !faceTop.has(i) &&
          nightmareEye(topSheet, topTile, grid.tile(x, y, 0))) {
        pending.push(() => lensCap(bufFor(topReq.atlas, false), topReq.atlas.uv(topReq.i),
          x0, yt, z0, T, topTile & 255, ts));
      } else addQuad(topReq, [[x0, yt, z0], [x0, yt, z1], [x1, yt, z1], [x1, yt, z0]], [ts, ts, ts, ts], [0, 1, 0]);
    }
    if (blockCell[i]) drawn(null);
    else record(i, first);
  }
  // step faces between neighbouring surfaces at different heights: cliff-slope sides, pit walls,
  // raised floors meeting lower ones
  const surfaceCell = i => !empty[i] && (pit[i] || !solid[i]);
  const stepTexture = (hiCell, loCell) => {
    if (iceLanding && stairX.has(hiCell) && floorReq[hiCell]) return floorReq[hiCell];
    // The map's automatic wall pairing is timber. The exposed landing
    // behind the breakable balustrade uses the adjoining A5 ice face.
    if (iceLanding && !pit[loCell] && grid.tile(hiCell % w, Math.floor(hiCell / w), 0) === 1540)
      return requestComposite([1647], 0, true) || floorReq[hiCell] || darkStone();
    if (moundCell[hiCell] && !pit[loCell]) return floorReq[hiCell] || darkStone();     // (a mound's edge: its own ground)
    const pw = pairedWall(pit[loCell] ? loCell : hiCell, 0);
    if (pw) return requestComposite(pw, 0, true);
    return floorReq[hiCell] || darkStone();
  };
  // side views: the drops are tall, so their faces are built a tile at a time (no stretched texture);
  // the face under a ledge shows the drawing's rows below it (the tower's wall: clocks, frames...)
  const inSide = (x, y) => !!sideBox && x >= sideBox[0] && x <= sideBox[2] && y >= sideBox[1] && y <= sideBox[3];
  // (open sky: every drop, and the air of a clear tile, is open down to the same depth)
  const dropCell = (x, y) => valid(x, y) && ((!!sideRowH && !!pit[idx(x, y)] && inSide(x, y)) || (!!shaft && !!shaft[idx(x, y)]) ||
    (!!opts.openSky && (!!pit[idx(x, y)] || !!clear[idx(x, y)])));
  const sideShade = (hgt, max, bottom) => max * (0.15 + 0.85 * THREE.MathUtils.clamp((hgt - bottom) / 8, 0, 1));
  function sideStepY(x, y, aHigher, hi, lo, hiCell, loCell) {
    const z = (y + 1) * T, x0 = x * T, x1 = (x + 1) * T;
    for (let k = 0; hi - k > lo + 0.02; k++) {
      const t = hi - k, bt = Math.max(lo, hi - k - 1);
      const ry = y + 1 + k;
      const art = aHigher && dropCell(x, ry) ? ownArt(x, ry) : null;
      const req = art ? (requestComposite(art, 0, true) || darkStone()) : stepTexture(hiCell, loCell);
      const m = art ? 0.95 : 0.6, st = sideShade(t, m, lo), sb = sideShade(bt, m, lo);
      const corners = aHigher
        ? [[x0, t * T, z], [x0, bt * T, z], [x1, bt * T, z], [x1, t * T, z]]
        : [[x1, t * T, z], [x1, bt * T, z], [x0, bt * T, z], [x0, t * T, z]];
      addQuad(req, corners, [st, sb, sb, st], aHigher ? [0, 0, 1] : [0, 0, -1]);
    }
  }
  function sideStepX(x, y, aHigher, hiN, hiS, loN, loS, hiCell, loCell) {
    const xe = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T;
    const req = stepTexture(hiCell, loCell);
    for (let k = 0; hiN - k > loN + 0.02 || hiS - k > loS + 0.02; k++) {
      const tN = Math.max(loN, hiN - k), tS = Math.max(loS, hiS - k);
      const bN = Math.max(loN, hiN - k - 1), bS = Math.max(loS, hiS - k - 1);
      if (tN - bN < 0.01 && tS - bS < 0.01) continue;
      const bottom = Math.min(loN, loS);
      const sN = sideShade(tN, 0.6, bottom), sS = sideShade(tS, 0.6, bottom), sbN = sideShade(bN, 0.6, bottom), sbS = sideShade(bS, 0.6, bottom);
      const corners = aHigher
        ? [[xe, tS * T, z1], [xe, bS * T, z1], [xe, bN * T, z0], [xe, tN * T, z0]]
        : [[xe, tN * T, z0], [xe, bN * T, z0], [xe, bS * T, z1], [xe, tS * T, z1]];
      addQuad(req, corners, aHigher ? [sS, sbS, sbN, sN] : [sN, sbN, sbS, sS], aHigher ? [1, 0, 0] : [-1, 0, 0]);
    }
  }
  // (painted cliffs, maphints highGround: a plateau's side over lower ground is the cliff's rock, a tile at a time from the foot
  // up as the map draws its faces - where the map draws none, the plateau's edge seen from the side)
  const cliffSide = (hiCell, loCell, lo, hi, cornersAt, normal, s) => {
    if (!faceArt || !highG[hiCell] || highG[loCell] || pit[loCell]) return false;
    const gx = hiCell % w, gy = (hiCell / w) | 0;
    for (let r = 0; lo + r < hi - 0.02; r++) {
      const a0 = lo + r, b0 = Math.min(hi, lo + r + 1), v1 = b0 - a0;
      const req = requestComposite([grid.tile(gx, gy, 0), grid.tile(gx, gy, 1), faceArt[Math.min(r, faceArt.length - 1)]], 0, true);
      if (!req) continue;
      const bot = r === 0 ? s * 0.62 : s;
      const cr = cornersAt(a0 * T, b0 * T);
      pending.push(() => {
        const [u0, vt, u1, vb] = req.atlas.uv(req.i);
        bufFor(req.atlas, false).quad(cr, [u0, vb + (vt - vb) * v1, u1, vb], [s, bot, bot, s], normal);
      });
    }
    return true;
  };
  // Where a side flight crosses an adjacent floor, split the face at
  // their intersection so neither half folds over the other.
  function stairSide(x, y, a, b, ha, hb) {
    const da = crossRise(a), db = crossRise(b), z = (y + 1) * T;
    const west = ha - hb - (da - db) / 2, east = ha - hb + (da - db) / 2;
    if (Math.max(Math.abs(west), Math.abs(east)) <= 0.001) return;
    const point = (t, h, d) => [(x + t) * T, (h + (t - 0.5) * d) * T, z];
    function face(from, to, higher) {
      const corners = [point(from, ha, da), point(from, hb, db), point(to, hb, db), point(to, ha, da)];
      const req = higher ? stepTexture(a, b) : stepTexture(b, a);
      addQuad(req, higher ? corners : [corners[2], corners[3], corners[0], corners[1]],
        [0.8, 0.5, 0.5, 0.8], [0, 0, higher ? 1 : -1]);
    }
    if (west * east >= 0) return face(0, 1, west + east > 0);
    const split = west / (west - east);
    face(0, split, west > 0);
    face(split, 1, east > 0);
  }
  // (as drawn: a clear tile under the open sky is air, down at the drops' depth)
  const drawN = i => (clear[i] ? OPEN_LEVEL : surfN(i)), drawS = i => (clear[i] ? OPEN_LEVEL : surfS(i));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = idx(x, y);
    if (!surfaceCell(a)) continue;
    if (valid(x, y + 1)) {
      const b = idx(x, y + 1);
      if (surfaceCell(b)) {
        const ha = drawS(a), hb = drawN(b);
        if (stairX.has(a) || stairX.has(b)) {
          stairSide(x, y, a, b, ha, hb);
        } else if (Math.abs(ha - hb) > 0.02 && (dropCell(x, y) || dropCell(x, y + 1))) {
          const aHigher = ha > hb;
          sideStepY(x, y, aHigher, Math.max(ha, hb), Math.min(ha, hb), aHigher ? a : b, aHigher ? b : a);
        } else if (Math.abs(ha - hb) > 0.02) {
          const top = Math.max(ha, hb) * T, bot = Math.min(ha, hb) * T;
          const aHigher = ha > hb;
          const hiCell = aHigher ? a : b, loCell = aHigher ? b : a;
          const z = (y + 1) * T, x0 = x * T, x1 = (x + 1) * T;
          const corners = aHigher
            ? [[x0, top, z], [x0, bot, z], [x1, bot, z], [x1, top, z]]
            : [[x1, top, z], [x1, bot, z], [x0, bot, z], [x0, top, z]];
          const shade = pit[loCell] ? [0.55, 0.05, 0.05, 0.55] : [0.8, 0.5, 0.5, 0.8];
          const along = (p, q) => (aHigher ? [[x0, q, z], [x0, p, z], [x1, p, z], [x1, q, z]] : [[x1, q, z], [x1, p, z], [x0, p, z], [x0, q, z]]);
          if (!cliffSide(hiCell, loCell, Math.min(ha, hb), Math.max(ha, hb), along, aHigher ? [0, 0, 1] : [0, 0, -1], aHigher ? SHADE.S : SHADE.N)) {
            addQuad(stepTexture(hiCell, loCell), corners, shade, aHigher ? [0, 0, 1] : [0, 0, -1]);
          }
        }
      }
    }
    if (valid(x + 1, y)) {
      const b = idx(x + 1, y);
      if (surfaceCell(b)) {
        const east = crossRise(a) / 2, west = crossRise(b) / 2;
        const aN = drawN(a) + east, aS = drawS(a) + east, bN = drawN(b) - west, bS = drawS(b) - west;
        if ((Math.abs(aN - bN) > 0.02 || Math.abs(aS - bS) > 0.02) && (dropCell(x, y) || dropCell(x + 1, y))) {
          const aHigher = aN + aS > bN + bS;
          sideStepX(x, y, aHigher, aHigher ? aN : bN, aHigher ? aS : bS, aHigher ? bN : aN, aHigher ? bS : aS, aHigher ? a : b, aHigher ? b : a);
        } else if (Math.abs(aN - bN) > 0.02 || Math.abs(aS - bS) > 0.02) {
          const aHigher = aN + aS > bN + bS;
          const hiN = (aHigher ? aN : bN) * T, hiS = (aHigher ? aS : bS) * T;
          const loN = (aHigher ? bN : aN) * T, loS = (aHigher ? bS : aS) * T;
          const hiCell = aHigher ? a : b, loCell = aHigher ? b : a;
          const xe = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T;
          const corners = aHigher
            ? [[xe, hiS, z1], [xe, loS, z1], [xe, loN, z0], [xe, hiN, z0]]
            : [[xe, hiN, z0], [xe, loN, z0], [xe, loS, z1], [xe, hiS, z1]];
          const shade = pit[loCell] ? [0.5, 0.05, 0.05, 0.5] : [0.7, 0.45, 0.45, 0.7];
          const flat = Math.abs(hiN - hiS) < 0.01 && Math.abs(loN - loS) < 0.01;
          const along = (p, q) => (aHigher ? [[xe, q, z1], [xe, p, z1], [xe, p, z0], [xe, q, z0]] : [[xe, q, z0], [xe, p, z0], [xe, p, z1], [xe, q, z1]]);
          if (!flat || !cliffSide(hiCell, loCell, loN / T, hiN / T, along, aHigher ? [1, 0, 0] : [-1, 0, 0], SHADE.E)) {
            addQuad(stepTexture(hiCell, loCell), corners, shade, aHigher ? [1, 0, 0] : [-1, 0, 0]);
          }
        }
      }
    }
  }

  if (wreckSea) {
    // Draw only in untiled gaps. This is a backdrop, so it cannot feed
    // terrain craters or add a passage, a collision plane or a water source.
    const sea = requestFloor(2432, 0, 0, 0);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (!empty[idx(x, y)] || abyss[idx(x, y)]) continue;
      const x0 = x * T, x1 = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T, level = -0.12 * T;
      addQuad(sea, [[x0, level, z0], [x0, level, z1], [x1, level, z1], [x1, level, z0]],
        [0.53, 0.53, 0.53, 0.53], [0, 1, 0]);
    }
  }
  if (openVoid || wreckSea) {
    const bottom = wreckSea ? -0.12 : OPEN_LEVEL;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = idx(x, y);
      if (!surfaceCell(a) || pit[a] || clear[a]) continue;
      for (const dname of ['S', 'N', 'E', 'W']) {
        const [dx, dy] = DIRS[dname];
        if (!valid(x + dx, y + dy) || !empty[idx(x + dx, y + dy)] || abyss[idx(x + dx, y + dy)]) continue;
        const hiE = dname === 'N' ? surfN(a) : dname === 'S' ? surfS(a) : Math.min(surfN(a), surfS(a));
        if (hiE <= bottom) continue;
        const req = floorReq[a] || darkStone();
        const cr = faceCorners(dname, x, y, bottom * T, hiE * T);
        addQuad(req, cr, [0.45, 0.25, 0.25, 0.45], NORMAL[dname]);
      }
    }
  }
  // the drop beside a walkway (abyss): the floor's edge goes down into the dark a tile at a time, fading - under a
  // floor whose foundation the map draws below it, that drawing's rows (hangArt) - and a small curb runs along the
  // edge on the floor's side, where the original draws its raised rim (홍성 프릿셀 7's bridge under the swinging axes)
  if (anyAbyss) {
    const CURB_H = 0.15, CURB_T = 0.1;                  // tiles
    // (a chasm drawn from the side - abyss 'hang': a top's foundation, a row of its drawing a tile, down every side of the top as
    // deep as it is drawn - the side the 2D shows (south) all of it, the others the rock alone, not what is drawn in front of
    // it - and open under that; under a top with nothing drawn below it, only a thin edge. No curb: the original draws none)
    const hangFaces = (a, x, y, dname, hiE) => {
      let ys = y;
      while (valid(x, ys + 1) && isFloorIdx(idx(x, ys + 1))) ys++;
      const top = idx(x, ys);
      let n = 0;
      while (valid(x, ys + 1 + n) && hangArt[idx(x, ys + 1 + n)] && hangTop[idx(x, ys + 1 + n)] === top) n++;
      const front = dname === 'S' && ys === y, lo = hiE - Math.max(n, 0.35);
      if (!n) {
        const st = sideShade(hiE, 0.6, lo - 2);
        addQuad(stepTexture(a, a), faceCorners(dname, x, y, lo * T, hiE * T), [st, st, st, st], NORMAL[dname]);
        return;
      }
      for (let k = 0; k < n; k++) {
        const ry = ys + 1 + k, t = hiE - k, b = t - 1;
        const art = front ? ownArt(x, ry) : [grid.tile(x, ry, 0), grid.tile(x, ry, 1)];
        const req = requestComposite(art, 0, true) || darkStone();
        const st = sideShade(t, 0.95, lo), sb = sideShade(b, 0.95, lo);
        addQuad(req, faceCorners(dname, x, y, b * T, t * T), [st, sb, sb, st], NORMAL[dname]);
      }
    };
    for (let i = 0; i < w * h; i++) {
      if (gapTop[i] < 0) continue;
      // (drawn across a gap in front of the foundations either side: on their front, at its row's depth below their top)
      const x = i % w, y = (i / w) | 0, ty = (gapTop[i] / w) | 0, t = surfS(gapTop[i]) - (y - ty - 1), b = t - 1;
      const req = requestComposite(ownArt(x, y));
      if (!req) continue;
      const st = sideShade(t, 0.95, t - 8), sb = sideShade(b, 0.95, t - 8);
      addQuad(req, faceCorners('S', x, ty, b * T, t * T), [st, sb, sb, st], NORMAL.S);
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = idx(x, y);
      if (!surfaceCell(a) || pit[a]) continue;
      for (const dname of ['S', 'N', 'E', 'W']) {
        const [dx, dy] = DIRS[dname];
        if (!valid(x + dx, y + dy) || !abyss[idx(x + dx, y + dy)]) continue;
        const n = idx(x + dx, y + dy), lo = abyssLo[n];
        const hiE = dname === 'N' ? surfN(a) : dname === 'S' ? surfS(a) : Math.min(surfN(a), surfS(a));
        if (hangMode[n]) { hangFaces(a, x, y, dname, hiE); continue; }
        for (let k = 0; hiE - k > lo + 0.02; k++) {
          const t = hiE - k, b = Math.max(lo, t - 1), ry = y + 1 + k;
          const art = dname === 'S' && valid(x, ry) && hangArt[idx(x, ry)] ? ownArt(x, ry) : null;
          const req = art ? (requestComposite(art, 0, true) || darkStone()) : stepTexture(a, n);
          const m = art ? 0.95 : 0.6, st = sideShade(t, m, lo), sb = sideShade(b, m, lo);
          addQuad(req, faceCorners(dname, x, y, b * T, t * T), [st, sb, sb, st], NORMAL[dname]);
        }
        // the curb, in a lighter shade of the walkway's own colour (its outer side flush with the face below)
        if (!grid.anyPassable(x, y)) continue;
        const top = [2, 1, 0].map(z => grid.tile(x, y, z)).find(isVisible);
        const req = top ? requestColor(...tileColor(top).map(v => Math.min(248, Math.round(v * 1.15 / 8) * 8))) : darkStone();
        const hb = hiE * T, ht = (hiE + CURB_H) * T, ct = CURB_T * T;
        let x0 = x * T, x1 = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T;
        if (dname === 'W') x1 = x0 + ct; else if (dname === 'E') x0 = x1 - ct; else if (dname === 'N') z1 = z0 + ct; else z0 = z1 - ct;
        addQuad(req, [[x0, ht, z0], [x0, ht, z1], [x1, ht, z1], [x1, ht, z0]], [1, 1, 1, 1], [0, 1, 0]);
        addQuad(req, [[x0, ht, z1], [x0, hb, z1], [x1, hb, z1], [x1, ht, z1]], [0.8, 0.8, 0.8, 0.8], [0, 0, 1]);
        addQuad(req, [[x1, ht, z0], [x1, hb, z0], [x0, hb, z0], [x0, ht, z0]], [0.8, 0.8, 0.8, 0.8], [0, 0, -1]);
        addQuad(req, [[x1, ht, z1], [x1, hb, z1], [x1, hb, z0], [x1, ht, z0]], [0.72, 0.72, 0.72, 0.72], [1, 0, 0]);
        addQuad(req, [[x0, ht, z0], [x0, hb, z0], [x0, hb, z1], [x0, ht, z1]], [0.72, 0.72, 0.72, 0.72], [-1, 0, 0]);
      }
    }
  }

  // doorway lintels: facade rows continue over the opening (from its top up), flush with the neighbours
  for (const d of doorways) {
    const { x, y, base, top, open } = d;
    const first = pending.length;
    const panel = roofs?.panels.get(idx(x, y - 1));
    const booth = panel?.run.booth && panel.middle === 0.5 && panel.eave > base + open;
    // Continue the ridge across the lintel. The original art for these
    // two rows is a top-down roof. Keep the actual doorway below it.
    if (booth) {
      const wood = boothTimber(panel.run), frame = requestColor(79, 52, 37);
      const face = faceCorners('S', x, y, (base + open) * T, panel.eave * T);
      addQuad(wood, face, [0.84, 0.57, 0.57, 0.84], NORMAL.S);
      wallTrim(addQuad, face, NORMAL.S, frame, { cap: true, sill: true });
      drawRoof(panel, x, y, T, sample(panel.run.layer, 'snow-west', 36, 88, 26, 26) ||
        requestColor(221, 232, 248), wood, frame, addQuad);
    }
    for (let row = 1; !booth && base + row < top - 0.02; row++) {
      if (row + 1 <= open + 1e-3) continue;          // this whole row is inside the opening
      const cy = y - row;
      let ids;
      if (isSolid(x, cy)) {
        const j = idx(x, cy);
        ids = solid[j] === SOLID_MASS || isSide[j] ? ownArt(x, cy) : solid[j] === SOLID_VOID ? pairedWall(j, 0) : [genericWall(wallKind[j], 0)];
      } else ids = d.shaft ? (valid(x, cy) ? ownArt(x, cy) : null) : ownArt(x, y - 1);   // side view: the drawing's own rows, like the wall beside it
      const req = ids ? (requestComposite(ids, 0, true) || darkStone()) : darkStone();
      const y0 = (base + Math.max(row, open)) * T, y1 = Math.min(top, base + row + 1) * T;
      const s = SHADE.S;
      const cr = faceCorners('S', x, y, y0, y1);
      addQuad(req, cr, [s, s, s, s], NORMAL.S);
      // The middle of this arch is drawn by the lintel, not a wall face.
      // Keep its keystone in the same damage range as the supporting row.
      if (opts.solidArt && row === 1 && open === 1 && ids?.[2] && d.art === ids[2] + 8) {
        const kind = wallFixture(grid.tileset.tileset_names[5 + (ids[2] >> 8)], ids[2]);
        if (kind === 'root arch' || kind === 'mine entrance' || kind === 'parish doorway' ||
            kind === 'tide portal' && (ids[2] & 255) === 100 || kind === 'plaster portal' && (ids[2] & 255) === 241)
          fitWall(kind, ids[2], cr, addQuad, requestColor);
      }
    }
    const under = booth ? boothTimber(panel.run) : requestComposite(ownArt(x, y - 1)) || darkStone();
    const yy = (base + open) * T, x0 = x * T, x1 = (x + 1) * T, z0 = y * T, z1 = (y + 1) * T;
    if (opts.solidArt && d.art && (d.art & 255) === 47 &&
        grid.tileset.tileset_names[5 + (d.art >> 8)] === 'VXTileC' && grid.tile(x, y - 1, 2) === d.art - 8)
      fitWall('parish doorway', d.art, faceCorners('S', x, y, base * T, yy), addQuad, requestColor);
    addQuad(under, [[x0, yy, z0], [x1, yy, z0], [x1, yy, z1], [x0, yy, z1]], [0.3, 0.3, 0.3, 0.3], [0, -1, 0]);
    // The projecting masonry belongs to the wall behind the door. The door
    // picture, page and transfer have a separate lifetime.
    record(`lintel:${idx(x, y - 1)}`, first);
    // a door drawn as a tile: on the front face, in the opening (seen from outside only, so walking in through
    // it shows the doorway, not its back)
    if (d.art) {
      const art = requestComposite([d.art]);
      const s = SHADE.S;
      if (art) addObjQuad(art, faceCorners('S', x, y, base * T, (base + 1) * T), [s, s, s, s], NORMAL.S);
    }
  }

  // upright pictures. A box side is a run of pieces, each [stack, from, to] along it, from the viewer's
  // left to right as fractions of its length. Its sides are set in a hair from the cell edges, so one
  // against a wall never flickers with the wall's face (and, seen only from outside, never shows there)
  const BOX_SHADE = [0.95, 0.85, 0.85, 0.95];
  const HAIR = 0.01 * T;
  const boxSide = (pieces, corner, normal) => {
    for (const [st, f0, f1] of pieces) {
      const e = standY(st);
      st.tiles.forEach((tid, r) => {
        const req = requestUpright(st, tid, r);
        if (!req) return;
        const y0 = (e + r) * T, y1 = (e + r + 1) * T;
        const a = corner(f0), b = corner(f1);
        addObjQuad(req, [[a[0], y1, a[1]], [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]]], BOX_SHADE, normal);
      });
    }
  };
  // A dense fixed wall needs a lid and a bottom when viewed from a
  // balcony or crater. Keep both in the current breakable's index range.
  const closeBox = (st, x0, x1, z0, z1) => {
    if (!opts.solidArt || !split) return;
    for (const up of [true, false]) {
      const r = up ? st.tiles.length - 1 : 0, id = st.tiles[r];
      if (!id || tileAvg(id).cover < 0.92) continue;
      const req = requestUpright(st, id, r);
      if (!req) continue;
      const y = (standY(st) + (up ? r + 1 : 0)) * T;
      const a = up ? z0 : z1, b = up ? z1 : z0;
      addObjQuad(req, [[x0, y, a], [x0, y, b], [x1, y, b], [x1, y, a]], BOX_SHADE, [0, up ? 1 : -1, 0]);
    }
  };
  const uprightProp = box => {
    const furniture = !box.line && box.cols.every(c => c.tiles.every(t => isUprightFurnitureTile(t, grid.tileset.tileset_names)));
    const breaks = uprightBreaks(box, { long: c => !!longCell[idx(c.x, c.topY)], names: grid.tileset.tileset_names, furniture, trees: grid.tileset.trees });
    if (!breaks) return null;
    // (a piece at a time: two columns of it, or a cell of a fence that runs north)
    if (breaks === 'row') {
      const piece = (cols, x, y, feet, cells) => {
        const foot = cols.filter(c => c.tiles.some(Boolean)).sort((a, b) => standY(a) - standY(b))[0];
        return foot ? { kind: 'stand', x, y, w: cols.length, base: standY(foot), hung: standY(foot) > floorAt(foot.x, y) + 0.3, feet, cells, cols: cols.map(c => c.tiles.slice()), parts: [] } : null;
      };
      const run = (x, a, b) => Array.from({ length: b - a + 1 }, (_, k) => [x, a + k]);
      if (box.line) return { pieces: box.line.map(st => piece([st], st.x, (st.footY + st.cellY) / 2, run(st.x, st.footY, st.cellY), run(st.x, Math.min(st.topY, st.footY), st.cellY))) };
      const by = box.arch || box.cols.length < 4 ? box.cols.length : 2, pieces = [];
      for (let k = 0; k < box.cols.length; k += by) {
        const cols = box.cols.slice(k, k + by);
        pieces.push(piece(cols, box.x0 + k + (cols.length - 1) / 2, box.cy, cols.map(c => [c.x, box.cy]), cols.flatMap(c => run(c.x, Math.min(c.topY, c.footY), box.cy))));
      }
      return { pieces, by };
    }
    const { cols, x0, n, cy } = box, foot = cols.find(c => c.tiles[0]);
    return {
      kind: 'stand', tall: breaks === 'tall', turns: !box.fixed && !box.slab && !opts.solidArt, x: x0 + (n - 1) / 2, y: cy, w: n, base: standY(foot),
      feet: box.tree ? box.trunk.map(x => [x, cy]) : cols.map(c => [c.x, cy]), cells: cols.flatMap(c => Array.from({ length: cy - Math.min(c.topY, c.footY) + 1 }, (_, k) => [c.x, cy - k])),
      cols: cols.map(c => c.tiles.slice()), parts: [],
    };
  };
  const treeAt = new Map();                   // middles of the pictures that are trees -> which kind, where that is known (tree-list.js)
  const shapeAt = new Map();                  // and the shape of those that have one set (picture-bodies.js)
  // a picture's tiles about the middle of its foot, at z
  let split = null;                           // the pieces of what is being drawn, and how many columns each has
  const column = c => { if (c && split && c % (split.by || 1) === 0) drawn(split.pieces[c / (split.by || 1)] || null); };
  const pictureQuads = (box, z, thin) => {
    const { cols, x0, n } = box, cx = (x0 + n / 2) * T;
    const shape = thin ? 'slim' : shapeOfPicture(cols, grid.tileset.tileset_names);
    if (shape) shapeAt.set(`${cx},${z}`, shape);
    cols.forEach((st, c) => {
      column(c);
      const e = standY(st), xa = (c - n / 2) * T, xb = xa + T;
      st.tiles.forEach((tid, r) => {
        const req = requestUpright(st, tid, r);
        if (!req) return;
        const y0 = (e + r) * T, y1 = (e + r + 1) * T;
        pending.push(() => bufFor(req.atlas, true).quad(
          [[xa, y1, 0], [xa, y0, 0], [xb, y0, 0], [xb, y1, 0]], req.atlas.uv(req.i), [1, 0.9, 0.9, 1], [0, 0, 1], [cx, 0, z]));
      });
    });
  };
  for (const box of boxes) {
    const what = uprightProp(box);
    split = what?.pieces ? what : null;
    drawn(split ? split.pieces[0] : what);
    if (box.slab && opts.solidArt) { pictureQuads(box, (box.cy + 0.5) * T); continue; }
    if (box.slab) {
      // facing south as in 2D across the middle of its cells, a little thick: its drawing in front and (mirrored)
      // behind, the edges of its pixels between them as small blocks (built below)
      const { cols, x0, cy } = box;
      const zc = (cy + 0.5) * T, t = SLAB_THICKNESS / 2 * T / TS;
      cols.forEach((st, c) => {
        column(c);
        const e = standY(st), xa = (x0 + c) * T, xb = xa + T;
        st.tiles.forEach((tid, r) => {
          const req = requestUpright(st, tid, r);
          if (!req) return;
          const y0 = (e + r) * T, y1 = (e + r + 1) * T;
          addObjQuad(req, [[xa, y1, zc + t], [xa, y0, zc + t], [xb, y0, zc + t], [xb, y1, zc + t]], BOX_SHADE, [0, 0, 1]);
          addObjQuad(req, [[xb, y1, zc - t], [xb, y0, zc - t], [xa, y0, zc - t], [xa, y1, zc - t]], BOX_SHADE, [0, 0, -1]);
          slabPieces.push({ tid, x: xa + T / 2, y: y0, z: zc });
        });
      });
      continue;
    }
    if (box.arch && opts.solidArt) { pictureQuads(box, (box.cy + 1) * T - 5 * T / TS, true); continue; }
    if (box.arch) {
      // in the walls' front plane, facing south; from the north the same drawing the right way round (the first
      // column at the east end)
      const { cols, x0, n, cy } = box;
      const z = (cy + 1) * T - HAIR;
      cols.forEach((st, c) => {
        column(c);
        const e = standY(st), xa = (x0 + c) * T, xb = xa + T, ma = (x0 + n - 1 - c) * T, mb = ma + T;
        st.tiles.forEach((tid, r) => {
          const req = requestUpright(st, tid, r);
          if (!req) return;
          const y0 = (e + r) * T, y1 = (e + r + 1) * T;
          addObjQuad(req, [[xa, y1, z], [xa, y0, z], [xb, y0, z], [xb, y1, z]], BOX_SHADE, [0, 0, 1]);
          addObjQuad(req, [[mb, y1, z], [mb, y0, z], [ma, y0, z], [ma, y1, z]], BOX_SHADE, [0, 0, -1]);
        });
      });
      continue;
    }
    if (box.flat) {
      // facing south as in 2D, across the middle of its cells, seen from both sides (the back one mirrored)
      const { cols, x0, n, cy } = box;
      const zc = (cy + 0.5) * T;
      if (opts.solidArt) { pictureQuads(box, zc, true); continue; }
      cols.forEach((st, c) => {
        column(c);
        const e = standY(st), xa = (x0 + c) * T, xb = xa + T;
        st.tiles.forEach((tid, r) => {
          const req = requestUpright(st, tid, r);
          if (!req) return;
          const y0 = (e + r) * T, y1 = (e + r + 1) * T;
          addObjQuad(req, [[xa, y1, zc], [xa, y0, zc], [xb, y0, zc], [xb, y1, zc]], BOX_SHADE, [0, 0, 1]);
          addObjQuad(req, [[xb, y1, zc], [xb, y0, zc], [xa, y0, zc], [xa, y1, zc]], BOX_SHADE, [0, 0, -1]);
        });
      });
      continue;
    }
    if (!box.fixed) {
      // turning to face the viewer as one picture, about the middle of its foot
      // (with bodies - opts.solidArt - it stands still instead: picture-bodies.js)
      const { cols, x0, n, cy } = box;
      const names = grid.tileset.tileset_names;
      if (cols.some(c => c.tiles.some(t => t && (isFoliageTile(t, names) || grid.tileset.trees?.has(t)))) || box.tree) treeAt.set(`${(x0 + n / 2) * T},${(cy + 0.5) * T}`, box.tree || null);
      pictureQuads(box, (cy + 0.5) * T);
      continue;
    }
    if (box.line) {
      // north-south: the long sides are east and west, the south and north ends show the end pieces
      const pcs = box.line, s0 = pcs[0], sN = pcs[pcs.length - 1], x = s0.x;
      const xW = x * T + HAIR, xE = (x + 1) * T - HAIR, zS = (s0.cellY + 1) * T - HAIR, zN = sN.footY * T + HAIR;
      boxSide([[s0, 0, 1]], f => [xW + f * (xE - xW), zS], [0, 0, 1]);
      for (const [k, st] of pcs.entries()) {
        column(k);
        if (opts.solidArt && split) {
          if (st !== s0) boxSide([[st, 0, 1]], f => [xW + f * (xE - xW), (st.cellY + 1) * T - HAIR], [0, 0, 1]);
          if (st !== sN) boxSide([[st, 0, 1]], f => [xE - f * (xE - xW), st.footY * T + HAIR], [0, 0, -1]);
        }
        if (st === sN) boxSide([[sN, 0, 1]], f => [xE - f * (xE - xW), zN], [0, 0, -1]);
        for (let y = st.footY; y <= st.cellY; y++) {
          const z0 = Math.max(zN, y * T), z1 = Math.min(zS, (y + 1) * T);
          closeBox(st, xW, xE, z0, z1);
          boxSide([[st, 0, 1]], f => [xE, z1 - f * (z1 - z0)], [1, 0, 0]);
          boxSide([[st, 0, 1]], f => [xW, z0 + f * (z1 - z0)], [-1, 0, 0]);
        }
      }
      continue;
    }
    // east-west, over its foot row: the south side; the north side read from the north (the first column
    // at the east end); the ends, the piece at that end
    const { cols, x0, n, cy } = box;
    const xW = x0 * T + HAIR, xE = (x0 + n) * T - HAIR, zN = cy * T + HAIR, zS = (cy + 1) * T - HAIR;
    boxSide([[cols[0], 0, 1]], f => [xW, zN + f * (zS - zN)], [-1, 0, 0]);
    cols.forEach((st, c) => {
      column(c);
      const xa = c === 0 ? xW : (x0 + c) * T, xb = c === n - 1 ? xE : (x0 + c + 1) * T;
      closeBox(st, xa, xb, zN, zS);
      if (opts.solidArt && split) {
        if (c && c % split.by === 0) boxSide([[st, 0, 1]], f => [xa + HAIR, zN + f * (zS - zN)], [-1, 0, 0]);
        if (c < n - 1 && (c + 1) % split.by === 0) boxSide([[st, 0, 1]], f => [xb - HAIR, zS - f * (zS - zN)], [1, 0, 0]);
      }
      boxSide([[st, 0, 1]], f => [xa + f * (xb - xa), zS], [0, 0, 1]);
      // Read the artwork in reverse from behind, but keep both faces in
      // this physical column's index range for demolition and rewind.
      boxSide([[cols[n - 1 - c], 0, 1]], f => [xb - f * (xb - xa), zN], [0, 0, -1]);
    });
    boxSide([[cols[n - 1], 0, 1]], f => [xE, zS - f * (zS - zN)], [1, 0, 0]);
  }

  drawn(null);

  // lying furniture: the drawing on top of a low block, its pieces north to south as in 2D over the floor
  // cells it covers; the sides show the bottom of the piece at that edge (a bed's foot, a table's apron),
  // clear where it is clear
  const lyingFace = (req, cr, s, normal) => pending.push(() => {
    const [u0, vt, u1, vb] = req.atlas.uv(req.i);
    (req.atlas === animAtlas ? bufs.objAnim : bufs.obj).quad(cr, [u0, vb + (vt - vb) * LYING_H, u1, vb], [s, s * 0.7, s * 0.7, s], normal);
  });
  const openBeside = (x, y) => !lyingAt.has(idx(x, y)) && !isSolid(x, y);
  // (a table two or three columns wide is one thing: its columns, side by side over the same rows, their drawings meeting)
  const lyingThing = new Map();
  for (const col of [...lyingCols].sort((a, b) => a.x - b.x)) {
    const left = valid(col.x - 1, col.y1) && lyingAt.get(idx(col.x - 1, col.y1));
    const meets = left && left.y0 === col.y0 && left.y1 === col.y1 && left.pieces.some((t, r) => col.pieces[r] && hConnected(t, col.pieces[r]));
    const thing = meets ? lyingThing.get(left) : [];
    thing.push(col); lyingThing.set(col, thing);
  }
  const lyingProps = new Map();
  for (const thing of new Set(lyingThing.values())) {
    const { x, y0, y1 } = thing[0], n = thing.length, rows = y1 - y0 + 1;
    const cellsOf = m => thing.flatMap(c => Array.from({ length: m }, (_, k) => [c.x, y1 - k]));
    lyingProps.set(thing, { kind: 'low', x: x + (n - 1) / 2, y: (y0 + y1) / 2, w: n, d: rows, base: floorE[idx(x, y1)] || 0, h: LYING_H,
      feet: cellsOf(rows), cells: cellsOf(Math.max(rows, ...thing.map(c => c.pieces.length))), cols: thing.map(c => c.pieces.slice()), parts: [] });
  }
  lyingCols.sort((a, b) => lyingThing.get(a)[0].x - lyingThing.get(b)[0].x || a.y1 - b.y1 || a.x - b.x);
  let lyingNow = null;
  for (const col of lyingCols) {
    const { x, pieces, y0, y1, start, end } = col;
    if (lyingThing.get(col) !== lyingNow) { lyingNow = lyingThing.get(col); drawn(lyingProps.get(lyingNow) || null); }
    const e = floorE[idx(x, y1)] || 0, yb = e * T, yt = (e + LYING_H) * T;
    const x0 = x * T, x1 = (x + 1) * T, zS = (y1 + 1) * T, dz = (y1 - y0 + 1) * T / pieces.length;
    // (drawn without the shadow drawn round it - on the block's top it was a solid black strip -, starting and ending where its
    // drawing does: the face at a front cut short shows the drawing's last rows)
    const cut = (TS - end) / TS * dz, lead = start / TS * dz, last = pieces.length - 1;
    pieces.forEach((t, r) => {
      const req = requestBare(t);
      const zb = zS - r * dz - (r === 0 ? cut : 0), za = zS - (r + 1) * dz + (r === last ? lead : 0), mid = Math.floor((za + zb) / 2 / T);
      const face = r === 0 && cut ? requestFootFace(t, pieces[1] || 0, end) : req;
      const vFrom = r === last ? start / TS : 0, vTo = r === 0 ? end / TS : 1;
      const top = [[x0, yt, za], [x0, yt, zb], [x1, yt, zb], [x1, yt, za]];
      pending.push(() => {
        const [u0, vt, u1, vb] = req.atlas.uv(req.i);
        bufs.obj.quad(top, [u0, vt + (vb - vt) * vFrom, u1, vt + (vb - vt) * vTo], [0.95, 0.95, 0.95, 0.95], [0, 1, 0]);
      });
      if (r === 0 && (cut || openBeside(x, y1 + 1))) lyingFace(face, [[x0, yt, zb], [x0, yb, zb], [x1, yb, zb], [x1, yt, zb]], SHADE.S * 0.9, NORMAL.S);
      if (r === last && (lead || openBeside(x, y0 - 1))) lyingFace(req, [[x1, yt, za], [x1, yb, za], [x0, yb, za], [x0, yt, za]], SHADE.N * 0.9, NORMAL.N);
      if (openBeside(x + 1, mid)) lyingFace(face, [[x1, yt, zb], [x1, yb, zb], [x1, yb, za], [x1, yt, za]], SHADE.E * 0.9, NORMAL.E);
      if (openBeside(x - 1, mid)) lyingFace(face, [[x0, yt, za], [x0, yb, za], [x0, yb, zb], [x0, yt, zb]], SHADE.W * 0.9, NORMAL.W);
    });
  }

  drawn(null);
  // ---- build atlases & meshes --------------------------------------------------
  // Water below an opaque facade puts the composite in the animated
  // atlas. Keep its first frame for loose stone, which shares one material.
  const still = new Map();
  for (const [key, i] of animAtlas.index) if (key.startsWith('O')) {
    still.set(i, staticAtlas.request(`stone:${i}`, animAtlas.draws[i]));
  }
  const coreTile = requestColor(255, 255, 255);
  staticAtlas.build();
  animAtlas.build();
  // (each op adds its quads to one buffer: which of them are a breakable thing's)
  {
    let k = 0;
    for (const prop of props) {
      for (; k < prop.ops[0]; k++) pending[k]();
      const before = Object.values(bufs).map(b => b.n);
      for (; k < prop.ops[1]; k++) pending[k]();
      prop.quads = Object.values(bufs).map((b, i) => [b, before[i] / 4, b.n / 4]).filter(([, from, to]) => to > from);
    }
    for (; k < pending.length; k++) pending[k]();
  }
  // the pictures that would turn to the viewer, as bodies: a breakable one's quads are then these
  if (opts.solidArt) for (const [from, to, atlas] of [[bufs.bbStatic, bufs.body, staticAtlas], [bufs.bbAnim, bufs.bodyAnim, animAtlas]]) {
    if (!from.n) continue;
    to.trees = [];
    try {
      const starts = solidPictures(from, atlas.canvas, treeAt, to, { T, TS, shapes: shapeAt });
      for (const prop of props) for (const [b, a] of prop.quads || []) if (b === from) prop.stands ||= `${from.center[a * 12]},${from.center[a * 12 + 2]}`;
      for (const prop of props) prop.quads = (prop.quads || []).map(([b, a, z]) => (b === from ? [to, starts[a], starts[z]] : [b, a, z]));
      for (const list of ['pos', 'uv', 'col', 'nrm', 'idx', 'center']) from[list] = [];
      from.n = 0;
    } catch (error) {                          // (a picture that cannot be read: they turn to the viewer as before)
      console.warn('pictures stay flat', error);
      for (const list of ['pos', 'uv', 'col', 'nrm', 'idx']) to[list] = [];
      to.n = 0; to.trees = [];
    }
  }

  const group = new THREE.Group();
  group.name = 'map';
  const wood = [...bufs.body.trees || [], ...bufs.bodyAnim.trees || []];
  if (market?.pieces.length) addMarketProps(market.pieces, wood, props, floorAt, T,
    (x, y) => isSolid(x, y) && solid[idx(x, y)] !== SOLID_VOID ? solidTop[idx(x, y)] : floorAt(x, y), isFloor,
    (x, y) => !parUnderFloor && basins.get(idx(x, y)));
  // The source picture mounts its torches on the second row of each
  // pier. In 3D that row is inside the arch, behind the front stones.
  const archLights = new Map();
  const mills = new Map(), bellMounts = new Map(), carillons = new Map(), seats = new Map();
  for (const prop of props) {
    if (prop.seatHeight) for (const cell of prop.feet) seats.set(idx(...cell), prop);
    if (prop.rotor) mills.set(idx(...prop.rotor), prop);
    if (prop.bellMount) bellMounts.set(idx(...prop.bellMount), prop);
    if (prop.carillon) for (const [x, y, bar, perch] of prop.carillon)
      carillons.set(idx(x, y), { owner: prop, bar, perch });
  }
  for (const p of market?.pieces || []) if (p.style === 'townArch') {
    for (const [x, y] of p.feet) if (y < p.y) archLights.set(idx(x, y), {
      x: x + 0.5, y: floorAt(...p.anchor) + 0.94, z: p.y + 1.5, side: 'S',
    });
  }
  const grove = wood.length ? plant(wood, { P: T, pictures: portraitMaps(market?.pieces || [], drawer) }) : null;
  if (grove) {
    group.add(grove.group);
    for (const prop of props) { const t = grove.at.get(prop.stands); if (!t) continue; if (t.model.kind === 'prop') { prop.model = t; prop.parts.push(...t.parts); continue; } if (t.owner) { t.owner.feet.push(...prop.feet); t.owner.cells.push(...prop.cells); continue; } t.owner = prop; prop.tree = t; prop.tall = t.model.kind !== 'bush'; prop.parts.push(...t.parts); }
  }
  let furnitureMaterial = null;
  // A room's chairs stay aligned with its tables, regardless of the camera.
  if (furniture.cells.length) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = TS;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const pixels = new Map(), byTile = new Map();
    const pixelsFor = tile => {
      if (!pixels.has(tile)) {
        ctx.clearRect(0, 0, TS, TS);
        drawer.draw(ctx, tile, 0, 0);
        pixels.set(tile, ctx.getImageData(0, 0, TS, TS).data);
      }
      return pixels.get(tile);
    };
    for (const c of furniture.cells) {
      if (!byTile.has(c.tile)) byTile.set(c.tile, { geometry: furnitureGeometry(c.profile, pixelsFor, T), cells: [] });
      byTile.get(c.tile).cells.push(c);
    }
    furnitureMaterial = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const { geometry, cells } of byTile.values()) {
      if (!geometry) continue;
      // Repeated seating shares its geometry and draw call, including theatre rows.
      const mesh = new THREE.InstancedMesh(geometry, furnitureMaterial, cells.length), matrix = new THREE.Matrix4();
      cells.forEach((c, i) => {
        const support = ['book', 'remains'].includes(c.profile.kind) && isSolid(c.x, c.y) ? solidTop[idx(c.x, c.y)] : floorAt(c.x, c.y);
        matrix.makeTranslation((c.x + 0.5) * T, support * T, (c.y + 0.5) * T);
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingBox(); mesh.computeBoundingSphere();
      mesh.name = 'furniture';
      mesh.userData.seats = cells[0].tile;
      cells.forEach((c, i) => {
        // (a book on a table that is part of the wall: at the table's height)
        const on = ['book', 'remains'].includes(c.profile.kind) && isSolid(c.x, c.y) ? solidTop[idx(c.x, c.y)] : floorAt(c.x, c.y);
        props.push({ kind: 'seat', x: c.x, y: c.y, w: 1, base: on, hung: on > floorAt(c.x, c.y) + 0.3, feet: [[c.x, c.y]], cells: [[c.x, c.y]], cols: [[c.tile]], parts: [{ seat: mesh, i }] });
      });
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  }
  const staticTex = pixelTexture(staticAtlas.canvas);
  const animTex = pixelTexture(animAtlas.canvas);
  animTex.wrapS = THREE.RepeatWrapping;
  // faces are built toward where the 2D view sees them; from behind (a market stall from its back, a
  // wall seen from inside a block) they still show, darker, instead of vanishing
  const matOpts = { vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide };
  const backShaded = mat => {
    mat.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>',
        '#include <color_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb *= 0.55;');
    };
    mat.customProgramCacheKey = () => 'map-backshaded';
    return mat;
  };
  const matStatic = ofMap(richSurface(backShaded(new THREE.MeshLambertMaterial({ ...matOpts, map: staticTex }))));
  const matAnim = ofMap(richSurface(backShaded(new THREE.MeshLambertMaterial({ ...matOpts, map: animTex })), { water: true }));
  const matBbStatic = ofMap(makeBillboardMaterial({ ...matOpts, map: staticTex, side: THREE.DoubleSide }));
  const matBbAnim = ofMap(makeBillboardMaterial({ ...matOpts, map: animTex, side: THREE.DoubleSide }));
  // the boxes of upright pictures: a side shows only from outside, so through a clear part of the near
  // side you see what is behind the box, not its far sides
  const matObj = ofMap(richSurface(new THREE.MeshLambertMaterial({ ...matOpts, side: THREE.FrontSide, map: staticTex })));
  const matObjAnim = ofMap(new THREE.MeshLambertMaterial({ ...matOpts, side: THREE.FrontSide, map: animTex }));
  const bodyMat = map => { const m = ofMap(new THREE.MeshLambertMaterial({ ...matOpts, side: THREE.FrontSide, map })); m.userData.picture = true; return m; };
  const matBody = bodyMat(staticTex), matBodyAnim = bodyMat(animTex);
  const meshes = [
    [bufs.static, matStatic], [bufs.anim, matAnim], [bufs.bbStatic, matBbStatic], [bufs.bbAnim, matBbAnim],
    [bufs.obj, matObj], [bufs.objAnim, matObjAnim], [bufs.body, matBody], [bufs.bodyAnim, matBodyAnim],
  ];
  for (const [buf, mat] of meshes) {
    if (!buf.n) continue;
    const built = buf.geometries();
    if (terrain.includes(buf)) builtTerrain[terrain.indexOf(buf)] = built;
    for (const prop of [...props, ...waters]) for (const [b, from, to] of prop.quads || []) if (b === buf) for (const geometry of built) prop.parts.push(...quadRuns(geometry, from, to));
    for (const geometry of built) {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.userData.occlusion = !buf.center;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
    }
  }
  // the low wide pictures standing still: the edges of their pixels, as small blocks, in one mesh
  if (slabPieces.length) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = TS;
    const ctx = cv.getContext('2d', { willReadFrequently: true });
    const byTile = new Map();
    const geos = [], runs = [];                  // (runs: where each piece's index starts in the whole, and how long)
    for (const p of slabPieces) {
      let g = byTile.get(p.tid);
      if (g === undefined) {
        ctx.clearRect(0, 0, TS, TS);
        drawer.draw(ctx, p.tid, 0, 0);
        g = voxelGeometryOf(ctx.getImageData(0, 0, TS, TS).data, TS, TS, SLAB_THICKNESS, false, false);
        if (g) { g.translate(0, TS / 2, 0); g.scale(T / TS, T / TS, T / TS); }
        byTile.set(p.tid, g);
      }
      const from = runs.length ? runs[runs.length - 1][1] : 0;
      runs.push([from, from + (g ? g.index.count : 0)]);
      if (g) geos.push(g.clone().translate(p.x, p.y, p.z));
    }
    const merged = geos.length ? mergeGeometries(geos) : null;
    for (const g of geos) g.dispose();
    for (const g of byTile.values()) g?.dispose();
    if (merged) {
      const mesh = new THREE.Mesh(merged, ofMap(new THREE.MeshLambertMaterial({ vertexColors: true })));
      mesh.matrixAutoUpdate = false;
      mesh.name = 'standing-pictures';
      group.add(mesh);
      for (const prop of props) if (prop.slabs && prop.slabs[1] > prop.slabs[0]) {
        const start = runs[prop.slabs[0]][0], count = runs[prop.slabs[1] - 1][1] - start;
        if (count > 0) prop.parts.push({ geometry: merged, start, count });
      }
    }
  }

  // Parallax: in 2D it shows through transparent/empty floor, so in 3D it becomes the ground.
  //  "yuka*" images are pre-drawn floors aligned to the map (遠景床 script); others are tiled.
  const pname = grid.map.parallax_name || '';
  let parallaxFloor = null;
  if (pname && !opts.openSky) {                          // (open sky: the picture is the sky round the map - sky.js - with nothing under it)
    let img = await loadImage('Graphics/Parallaxes', pname);
    const backdrop = (/ocean/i.test(pname) || pname === '月湖') && img;
    if (backdrop) {
      // (a sky over the sea, drawn as a view: only the sea under the horizon lies under the map)
      const c = document.createElement('canvas');
      const top = Math.round(img.height * 0.56);
      c.width = img.width; c.height = img.height - top;
      c.getContext('2d').drawImage(img, 0, top, img.width, c.height, 0, 0, c.width, c.height);
      img = c;
    }
    if (img) {
      const tex = pixelTexture(img);
      const mw = w * T, mh = h * T;
      if (/^yuka/i.test(pname)) {
        // (the original's 遠景床 script fixes it to the map and, as a parallax plane does, repeats it from the
        // map's corner: a map-sized drawing lies once, a small one - a patch of forest floor, stone road, sand
        // - covers the whole ground. Laid once at its own size, a small one left the rest of the ground black
        // where the tiles are clear: the forest clearing of 71 ~ 80 77, the stone of 피눈물 웅덩이 1)
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        const rx = (w * TS) / img.width, ry = (h * TS) / img.height;
        tex.repeat.set(rx, ry);
        tex.offset.set(0, Math.ceil(ry) - ry);          // (the drawing's top-left corner at the map's)
        parallaxFloor = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), ofMap(richSurface(new THREE.MeshLambertMaterial({ map: tex }))));
        parallaxFloor.position.set(mw / 2, -0.02, mh / 2);
      } else {
        tex.wrapS = tex.wrapT = backdrop ? THREE.MirroredRepeatWrapping : THREE.RepeatWrapping;
        const grow = parKind === 'sky' || backdrop || (parKind === 'water' && bridgeRails.size) ? 3 : 1;
        tex.repeat.set((w * TS) * grow / img.width, (h * TS) * grow / img.height);
        const mat = ofMap(richSurface(new THREE.MeshLambertMaterial({ map: tex }), { water: parKind === 'water' || !!backdrop }));
        if (parKind === 'water') mat.color.setRGB(0.75, 0.8, 0.85);
        parallaxFloor = new THREE.Mesh(new THREE.PlaneGeometry(mw * grow, mh * grow), mat);
        parallaxFloor.position.set(mw / 2, openVoid ? OPEN_LEVEL * T : -0.03, mh / 2);
        parallaxFloor.userData.scroll = [grid.map.parallax_sx || 0, grid.map.parallax_sy || 0];
        // (told apart, for a stage set that goes round - stageset.js show: its picture goes on from copy to copy)
        parallaxFloor.userData.floorPicture = true;
      }
      parallaxFloor.rotation.x = -Math.PI / 2;
      group.add(parallaxFloor);
    }
  }

  // floor height (tiles) at a continuous position (tile-centre coordinates)
  function floorAt(fx, fy) {
    const x = Math.round(fx), y = Math.round(fy);
    if (!valid(x, y)) return 0;
    const i = idx(x, y);
    if (empty[i] && parKind === 'water') return OPEN_LEVEL;
    if (pit[i]) return pitE[i];
    if (slope[i]) {
      if (stairX.has(i)) return floorE[i] + (fx - x) * stairX.get(i);
      const v = THREE.MathUtils.clamp(fy - (y - 0.5), 0, 1);
      return surfNArr[i] + (surfSArr[i] - surfNArr[i]) * v;
    }
    if (isFloorIdx(i)) return floorE[i];
    if (blocksGone.has(i)) return solidBase[i];
    // a ledge (maphints lips): its top - one is walked over where a boss fight opens the way over it (arena.js openWays)
    if (!Number.isNaN(lipH[i]) && solid[i] === SOLID_LOW) return solidTop[i];
    // inside a solid (should not happen): use the highest neighbouring floor
    let best2 = 0, found = false;
    for (const [dx, dy] of N4) if (isFloor(x + dx, y + dy)) { const e = floorE[idx(x + dx, y + dy)]; if (!found || e > best2) { best2 = e; found = true; } }
    return best2;
  }

  let frame = 0;
  const standsSolid = (x, y) => isSolid(x, y) && !blocksGone.has(idx(x, y));
  const [u0, v0, u1, v1] = staticAtlas.uv(coreTile.i);
  const blank = [(u0 + u1) / 2, (v0 + v1) / 2];
  function stillUV([u, v, right, bottom]) {
    const col = Math.floor(u * animAtlas.W / SLOT), row = Math.floor((1 - v) * animAtlas.H / SLOT);
    const i = row * animAtlas.cols + col, slot = still.get(i);
    if (slot === undefined) return [...blank, ...blank];
    const [x, y] = animAtlas.uv(i), [a, b] = staticAtlas.uv(slot);
    const sx = animAtlas.W / staticAtlas.W, sy = animAtlas.H / staticAtlas.H;
    return [a + sx * (u - x), b + sy * (v - y), a + sx * (right - x), b + sy * (bottom - y)];
  }
  // The static map omits hidden sides. Reconstruct just the cells leaving
  // the building, using their original atlas coordinates and baked light.
  function masonryColumn(x, y, bottom, top, parts) {
    const buf = new GeoBuf(), sides = { S: [], N: [], E: [], W: [] };
    let roof, under;
    for (const { geometry, saved, masonry } of parts) {
      if (!masonry) continue;
      const { position, normal, uv, color } = geometry.attributes;
      for (let i = 0; i < saved.length; i += 6) {
        const a = saved[i], b = saved[i + 2];
        const row = { uv: [uv.getX(a), uv.getY(a), uv.getX(b), uv.getY(b)],
          shade: [a, saved[i + 1], b, saved[i + 5]].map(j => color.getX(j)) };
        if (masonry === 'animated') row.uv = stillUV(row.uv);
        if (normal.getY(a) > 0) roof = row;
        else if (normal.getY(a) < 0) under = row;
        else {
          row.lo = position.getY(b); row.hi = position.getY(a);
          sides[normal.getX(a) ? normal.getX(a) > 0 ? 'E' : 'W' : normal.getZ(a) > 0 ? 'S' : 'N'].push(row);
        }
      }
    }
    const core = { uv: [...blank, ...blank], shade: [0.24, 0.13, 0.13, 0.24] };
    for (const [name, rows] of Object.entries(sides)) {
      let base = bottom;
      const fill = (end, art) => {
        if (end > base) buf.quad(faceCorners(name, x, y, base, end), art.uv, art.shade, NORMAL[name]);
        base = end;
      };
      for (const row of rows.sort((a, b) => a.lo - b.lo)) {
        if (row.hi <= base || row.lo >= top) continue;
        if (row.lo > base) fill(row.lo, core);
        const [u, vt, v, vb] = row.uv, scale = (vt - vb) / (row.hi - row.lo);
        const end = Math.min(top, row.hi);
        row.uv = [u, vb + scale * (end - row.lo), v, vb + scale * (base - row.lo)];
        fill(end, row);
      }
      fill(top, core);
    }
    const a = x * T, b = y * T;
    roof ||= core; under ||= core;
    buf.quad([[a, top, b], [a, top, b + T], [a + T, top, b + T], [a + T, top, b]], roof.uv, roof.shade);
    buf.quad([[a, bottom, b], [a + T, bottom, b], [a + T, bottom, b + T], [a, bottom, b + T]], under.uv, under.shade, [0, -1, 0]);
    return buf.geometry();
  }
  function columns({ x, y, parts }) {
    const i = idx(x, y), d = doorBelow.get(i);
    const blocks = [masonryColumn(x, y, solidBase[i] * T, solidTop[i] * T, parts.filter(p => !p.door))];
    if (d && d.base + d.open < d.top) blocks.push(masonryColumn(x, y + 1, (d.base + d.open) * T, d.top * T, parts.filter(p => p.door)));
    return blocks;
  }
  const masonry = { material: matBody, blank, columns };
  return {
    group,
    wallHeight: baseH,
    stats: {
      static: staticAtlas.draws.length, anim: animAtlas.draws.length, stacks: stacks.length, lying: lyingCols.length,
      atlasW: staticAtlas.W, atlasH: staticAtlas.H, doorways: doorways.length,
      mass: solid.reduce((n, v) => n + (v === SOLID_MASS ? 1 : 0), 0),
      void: solid.reduce((n, v) => n + (v === SOLID_VOID ? 1 : 0), 0),
      cliffs: slopeBands, cliffWalls, rails: solid.reduce((n, v) => n + (v === SOLID_RAIL ? 1 : 0), 0), open: parKind,
      invisible: invisibleCells.length, edgeRails: rails.size, daises, low: solid.reduce((n, v) => n + (v === SOLID_LOW ? 1 : 0), 0), raisedTops: raisedTop.reduce((n, v) => n + v, 0), invisibleCells: invisibleCells.slice(0, 400).map(i => [i % w, (i / w) | 0]),
      slopes: slope.reduce((n, v) => n + v, 0), pits: pit.reduce((n, v) => n + v, 0),
      levels: [...new Set(compElev)].length,
      falls: fallStats,
      terraceFit: terraceFit.slice(0, 60).map(r => `${r[1]} k${r[2]} got ${r[3]} (${r[4]}>${r[5]})`),
    },
    staticAtlas, animAtlas, drawer, waters, border, backing,
    props: props.filter(p => p.parts.length), joinedEvents, // the things that can be broken - breakables.js
    joinsBelow: connected, joinsBeside: hConnected,     // (upper, lower) / (left, right) tile ids: do their drawings meet
    eventPieces: new Map([...pieceAt.values(), ...market?.overlays || []].map(p => [p.id, p.tile])),
    isSolid: standsSolid,
    archLightAt: (x, y) => valid(x, y) && archLights.get(idx(x, y)),
    seatAt: (x, y) => valid(x, y) && seats.get(idx(x, y)),
    millAt: (x, y) => valid(x, y) && mills.get(idx(x, y)),
    bellMountAt: (x, y) => valid(x, y) && bellMounts.get(idx(x, y)),
    carillonAt: (x, y) => valid(x, y) && carillons.get(idx(x, y)),
    masonry,
    buildingAt(x, y) {
      const i = idx(x, y);
      return valid(x, y) && (solid[i] === SOLID_WALL || solid[i] === SOLID_MASS || balustrades.has(i)) &&
        !cliffFace[i] && Number.isNaN(cliffTop[i]) && !pit[i] && !slope[i] && solidTop[i] > solidBase[i] + 0.02;
    },
    wallParts(x, y) {
      const i = idx(x, y), parts = terrainParts(i), door = doorBelow.get(i);
      if (door) for (const p of terrainParts(`lintel:${i}`)) parts.push({ ...p, door });
      for (const p of parts) p.masonry = builtTerrain[0]?.includes(p.geometry) ? 'static' : 'animated';
      return parts;
    },
    floorParts(x, y) {
      const i = idx(x, y), ref = floorQuads[i], first = Math.abs(ref) - 1;
      const end = first + (floorCounts.get(i) || 1);
      return ref ? builtTerrain[ref < 0 ? 1 : 0].flatMap(g => quadRuns(g, first, end)) : [];
    },
    railParts(x, y, nx, ny) {
      const a = idx(x, y), b = idx(nx, ny);
      return terrainParts(`${Math.min(a, b)}:${Math.max(a, b)}`);
    },
    railFinish(x, y, nx, ny) {
      const a = idx(x, y), b = idx(nx, ny);
      return rails.get(`${Math.min(a, b)}:${Math.max(a, b)}`);
    },
    forestAt: (x, y) => !!woodland && valid(x, y) && forestCell(idx(x, y)),
    wallSurface(x, y) {
      if (balustrades.get(idx(x, y))?.pasture) return 'wood';
      if (bridgeRails.get(idx(x, y))?.stone) return 'stone';
      if (bridgeRails.get(idx(x, y))?.metal || grilleCells.has(idx(x, y))) return 'metal';
      return bridgeRails.has(idx(x, y)) || roofs?.panels.get(idx(x, y))?.wall || woodKinds.has(wallKind[idx(x, y)]) ? 'wood' : 'stone';
    },
    isVoid: (x, y) => !valid(x, y) || !!empty[idx(x, y)] || solid[idx(x, y)] === SOLID_VOID,
    // a low block of the ground (a table, a counter, a stone): is there one, and is it broken away
    isBlock: (x, y) => valid(x, y) && !!blockCell[idx(x, y)],
    setBlock(x, y, there) { if (there) blocksGone.delete(idx(x, y)); else if (blockCell[idx(x, y)]) blocksGone.add(idx(x, y)); },
    isPit: (x, y) => valid(x, y) && pit[idx(x, y)] === 1,
    isSlope: (x, y) => valid(x, y) && slope[idx(x, y)] === 1,
    hasBridgeSurface: !!market?.boards?.size || crossings.size > 0 || grates.size > 0 ||
      townDecks.size > 0 || ironFeet.size > 0 || webSpans.size > 0,
    bridgeSurface: (x, y) => {
      if (!valid(x, y)) return null;
      const i = idx(x, y);
      if (grid.tileset.tileset_names[market?.boards?.get(i)] === castleSheetName) return 'stone';
      if (market?.boards?.has(i) || townDecks.has(i)) return 'wood';
      if (grates.has(i) || ironFeet.has(i)) return 'metal';
      if (webSpans.has(i)) return 'flesh';
      return crossings.has(i) && !slope[i] && !crossRise(i) ? 'stone' : null;
    },
    isCrossStair: (x, y) => valid(x, y) && stairX.has(idx(x, y)),
    isStairFlight: (x, y) => valid(x, y) && stairCells.has(idx(x, y)),
    solidBaseAt: (x, y) => (isSolid(x, y) ? solidBase[idx(x, y)] : NaN),   // (developer checks)
    isCliffAt: (x, y) => valid(x, y) && !Number.isNaN(cliffTop[idx(x, y)]),
    isStackCell: (x, y) => valid(x, y) && !!stackConsumed[idx(x, y)],    // an upright object stands here
    gardens,
    lyingCells: [...lyingAt.keys()],                                     // beds, tables: low blocks nobody walks into
    isRaisedTop: (x, y) => valid(x, y) && !!raisedTop[idx(x, y)],        // a passable wall top / face out of reach, made solid
    // a way nobody can see (open sky: a clear tile walked on, a drop either side of it) and which way it runs: 'x' along
    // a row (drops north and south), 'y' along a column, '' none - player.js keeps a walk along it from drifting off
    hiddenWay(x, y) {
      if (!valid(x, y) || !clear[idx(x, y)] || pit[idx(x, y)] || !grid.anyPassable(x, y)) return '';
      const drop = (dx, dy) => valid(x + dx, y + dy) && !!pit[idx(x + dx, y + dy)];
      return drop(0, -1) && drop(0, 1) ? 'x' : drop(-1, 0) && drop(1, 0) ? 'y' : '';
    },
    solidHeight: (x, y) => (standsSolid(x, y) ? solidTop[idx(x, y)] - solidBase[idx(x, y)] : 0),
    solidTopAt: (x, y) => (standsSolid(x, y) ? solidTop[idx(x, y)] : -Infinity),   // tiles; walls stop shots below it
    isDoorway: (x, y) => doorways.some(d => d.x === x && d.y === y),
    floorAt,
    // where something drawn over a solid cell in 2D (an NPC set into a wall, a creature on a rock) shows in
    // 3D, in tiles: on the face the 2D view looks at (south), as far up it as it was drawn above the floor;
    // on top of the block when it sits on the roof part. Over an upright picture: in front of it (free:
    // still turning to the viewer; about: kept on the viewer's side of a picture turning about that
    // point). null for open cells
    // side view: drawn on the tower's wall (in the shaft or on a wall beside it), so it hangs there upright
    onSideWall(x, y) {
      if (!valid(x, y)) return false;
      if (shaft) return !!shaft[idx(x, y)] || (isSolid(x, y) && N4.some(([dx, dy]) => valid(x + dx, y + dy) && !!shaft[idx(x + dx, y + dy)]));
      if (!sideRowH || !sideBox) return false;
      if (x < sideBox[0] - 2 || x > sideBox[2] + 2 || y < sideBox[1] || y > sideBox[3]) return false;
      return !!pit[idx(x, y)] || isSolid(x, y);
    },
    spotOnSolid(x, y, lying = false, above = false) {
      // a side view: things drawn on the tower's wall hang on it at their row's height. Drawn in the shaft
      // (the wall behind it in 2D), they go onto the nearest wall: a tower wall beside them, else the face
      // under the ledge above (what the drawing shows above them), else the one below
      const hang = (i, hy) => {
        const x = i % w, y = (i / w) | 0;
        for (const [side, dx] of [['E', -1], ['W', 1]]) {
          if (valid(x + dx, y) && isSolid(x + dx, y) && !pit[idx(x + dx, y)]) return { x: x + 0.5 + dx * 0.5, y: hy, z: y + 0.5, side, ground: false };
        }
        for (const dir of [-1, 1]) {
          for (let d = 1; d <= 14; d++) {
            const yy = y + dir * d;
            if (!valid(x, yy)) break;
            if (pit[idx(x, yy)]) continue;
            const top = isSolid(x, yy) ? solidTop[idx(x, yy)] : floorE[idx(x, yy)];
            if (dir === -1 && hy > top - 0.2) break;          // the face below that ledge does not reach up here
            return dir === -1 ? { x: x + 0.5, y: hy, z: yy + 1, side: 'S', ground: false } : { x: x + 0.5, y: hy, z: yy, side: 'N', ground: false };
          }
        }
        return { x: x + 0.5, y: hy, z: y + 0.5, side: 'top', ground: false };
      };
      // other maps' drops: drawn in the drop, it hangs on the nearest wall at its row's height; on a wall
      // beside the drop, on that wall's face toward it
      if (shaft && valid(x, y)) {
        const i = idx(x, y);
        if (shaft[i]) return hang(i, shaftRowH[i]);
        if (isSolid(x, y)) {
          for (const [side, dx, dy] of [['S', 0, 1], ['E', 1, 0], ['W', -1, 0], ['N', 0, -1]]) {
            if (!valid(x + dx, y + dy) || !shaft[idx(x + dx, y + dy)]) continue;
            return { x: x + 0.5 + dx * 0.5, y: shaftRowH[idx(x + dx, y + dy)], z: y + 0.5 + dy * 0.5, side, ground: false };
          }
        }
      }
      if (sideRowH && sideBox && valid(x, y) && x >= sideBox[0] - 2 && x <= sideBox[2] + 2 && y >= sideBox[1] && y <= sideBox[3]) {
        const i = idx(x, y);
        const hy = sideRowH(y);
        if (pit[i]) {
          for (const [side, dx] of [['E', -1], ['W', 1]]) {
            if (valid(x + dx, y) && isSolid(x + dx, y) && !pit[idx(x + dx, y)]) return { x: x + 0.5 + dx * 0.5, y: hy, z: y + 0.5, side, ground: false };
          }
          for (const dir of [-1, 1]) {
            for (let d = 1; d <= 14; d++) {
              const yy = y + dir * d;
              if (!valid(x, yy)) break;
              if (pit[idx(x, yy)]) continue;
              const top = isSolid(x, yy) ? solidTop[idx(x, yy)] : floorE[idx(x, yy)];
              if (dir === -1 && hy > top - 0.2) break;          // the face below that ledge does not reach up here
              return dir === -1 ? { x: x + 0.5, y: hy, z: yy + 1, side: 'S', ground: false } : { x: x + 0.5, y: hy, z: yy, side: 'N', ground: false };
            }
          }
          return { x: x + 0.5, y: hy, z: y + 0.5, side: 'top', ground: false };
        }
        if (isSolid(x, y)) {
          for (const [side, dx, dy] of [['E', 1, 0], ['W', -1, 0], ['S', 0, 1], ['N', 0, -1]]) {
            if (!valid(x + dx, y + dy) || !pit[idx(x + dx, y + dy)]) continue;
            return { x: x + 0.5 + dx * 0.5, y: hy, z: y + 0.5 + dy * 0.5, side, ground: false };
          }
          // a wall beside the stairs (or behind the tower's edge): on the face toward the tower's inside
          for (const [side, dx] of [['E', 1], ['W', -1]]) {
            for (let d = 1; d <= 3; d++) {
              const xx = x + dx * d;
              if (!valid(xx, y) || xx < sideBox[0] || xx > sideBox[2]) break;
              if (isSolid(xx, y)) continue;
              return { x: xx + 0.5 - dx * 0.5, y: hy, z: y + 0.5, side, ground: false };
            }
          }
        }
      }
      // (abyss 'hang': drawn over a top's foundation, or across a gap in front of it - 탈출２'s beasts on the rocks under the
      // pillars: on that front, at its row's depth below the top)
      if (valid(x, y) && (hangTop[idx(x, y)] >= 0 || gapTop[idx(x, y)] >= 0)) {
        const top = hangTop[idx(x, y)] >= 0 ? hangTop[idx(x, y)] : gapTop[idx(x, y)], ty = (top / w) | 0;
        return { x: x + 0.5, y: surfS(top) - (y - ty), z: ty + 1, side: 'S', ground: false };
      }
      if (!isSolid(x, y)) return uprightSpot(x, y, lying, above);
      const onWall = !lying && (opts.onWall || []).find(([x0, y0, x1, y1]) => x >= x0 && x <= x1 && y >= y0 && y <= y1);
      if (onWall) {
        const below = valid(x, y + 1) ? idx(x, y + 1) : -1;
        const foot = below < 0 ? 0 : isSolid(x, y + 1) ? solidBase[below] : surfN(below);
        return { x: x + 0.5, y: foot + (onWall[4] || 0), z: y + 1 + (onWall[5] || 0), side: 'S', ground: false };
      }
      // drawn over the upper part of a thing that stands in front of the wall, that part taken off the wall into
      // the thing's picture (a ladder leant on it - 도마뱀 빌 climbing it in 리펀 대성당 -, a tall shelf): in front of
      // that part, at its height (on its lowest part - a fire in a hearth - it goes on as before)
      const up = stackConsumed[idx(x, y)] && onUpright.get(idx(x, y));
      if (up && y < up.st.topY + up.st.tiles.length - 1) {
        const s = uprightSpot(x, y, lying, true);
        if (s) return s;
      }
      const onTop = onTopOf(x, y);
      if (onTop) return onTop;
      const i = idx(x, y);
      if (lying) return { x: x + 0.5, y: solidTop[i], z: y + 0.5, side: 'top', ground: true };   // laid on top
      for (let d = 1; d <= 8; d++) {
        const yy = y + d;
        if (!valid(x, yy) || pit[idx(x, yy)]) break;
        if (isSolid(x, yy)) continue;
        if (!isFloor(x, yy)) break;
        // (over a doorway - a door in a notch of the wall's line: on the wall going on above it, flush with the front beside it, at
        // its row's height there - 도서관의 꿈's candles over the white door. On the notch's own face behind, it was hidden)
        const dw = doorways.find(dd => dd.x === x && dd.y === yy);
        if (dw && dw.base + d < solidTop[i] - 0.6) return { x: x + 0.5, y: dw.base + d, z: yy + 1, side: 'S', ground: false };
        const base = surfN(idx(x, yy)), up = base + d - 1;
        if (up > solidTop[i] - 0.6) return { x: x + 0.5, y: solidTop[i], z: y + 0.5, side: 'top', ground: true };
        return { x: x + 0.5, y: up, z: yy, side: 'S', ground: d === 1 };
      }
      for (const [side, dx, dy] of [['E', 1, 0], ['W', -1, 0], ['N', 0, -1]]) {
        if (!isFloor(x + dx, y + dy)) continue;
        const j = idx(x + dx, y + dy);
        return { x: x + 0.5 + dx * 0.5, y: Math.min(surfN(j), surfS(j)), z: y + 0.5 + dy * 0.5, side, ground: true };
      }
      return { x: x + 0.5, y: solidTop[i], z: y + 0.5, side: 'top', ground: true };
    },
    update(time) {
      // A1 animation: 0.5s per frame like RPG Maker (30 frames @60fps)
      const f = Math.floor(time * 2) % 3;
      if (f !== frame) { frame = f; animTex.offset.x = f / 3; }
      const sc = parallaxFloor?.userData.scroll;
      if (sc && (sc[0] || sc[1])) {
        const m = parallaxFloor.material.map;
        m.offset.set(-sc[0] * time * 0.004, sc[1] * time * 0.004);
      }
    },
    dispose() {
      group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); });
      for (const m of [matStatic, matAnim, matBbStatic, matBbAnim, matObj, matObjAnim, matBody, matBodyAnim]) m.dispose();
      staticTex.dispose(); animTex.dispose();
      furnitureMaterial?.dispose(); grove?.dispose();
    },
  };
}

// 2D top-down render (debug / minimap). part: all of it - or what the original's screen draws under its characters
// ('under') and over them ('over': the tiles flagged ☆ - RGSS3's Tilemap draws those at z 200, the others at z 0; a map
// with none: null), for the characters to be drawn between (minimap.js)
export async function render2D(grid, scale = 1, part = null) {
  const images = await loadTilesetImages(grid.tileset);
  const drawer = new TileDrawer(images, grid.flags);
  const c = document.createElement('canvas');
  c.width = grid.w * TS * scale; c.height = grid.h * TS * scale;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.scale(scale, scale);
  const over = part === 'over';
  let drawn = 0;
  const tile = (x, y, z, px, py) => {
    const id = grid.tile(x, y, z);
    if (!id || (part && !!(grid.flag(id) & F.STAR) !== over)) return;
    drawer.draw(ctx, id, px, py);
    drawn++;
  };
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const px = x * TS, py = y * TS;
    tile(x, y, 0, px, py);
    tile(x, y, 1, px, py);
    if (!over) drawer.drawShadow(ctx, grid.shadow(x, y), px, py);
    tile(x, y, 2, px, py);
  }
  return over && !drawn ? null : c;
}
