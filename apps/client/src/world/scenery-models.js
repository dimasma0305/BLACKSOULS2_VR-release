import * as THREE from 'three';
import { fungi, scenerySurface } from './scenery-catalog.js';
import { mushroom, lemonTree, teaSet, ruinedWell, signalPost } from './event-models.js';
import { monument, chapel, standingMirror } from './monument-models.js';
import { axleStand, clockwork, clockworkStyle } from './clockwork.js';
import { fixture } from './fixtures.js';
import { interior } from './interior-models.js';
import { fieldModels } from './field-models.js';
import { botanicalModels } from './botanical-models.js';
import { groveModels } from './grove-models.js';
import { squareModels } from './square-models.js';
import { districtModels } from './district-models.js';
import { yardModels } from './yard-models.js';
import { coastalModels } from './coastal-models.js';
import { gardenFence } from './garden-fence.js';
import { dioramaModels } from './diorama-models.js';
import { fairModels } from './fair-models.js';
import { wardModels } from './ward-models.js';
import { palaceModels } from './palace-models.js';
import { memorialModels } from './memorial-models.js';
import { vaultModels } from './vault-models.js';
import { silkModels } from './silk-models.js';
import { autumnModels } from './autumn-models.js';
import { shipModels } from './ship-models.js';
import { commonModels } from './common-models.js';
import { cryptModels } from './crypt-models.js';
import { interiorModels } from './house-models.js';
import { millModels } from './mill-models.js';
import { campModels } from './campsite-models.js';
import { castletownModels } from './castletown-models.js';
import { clinicModels } from './clinic-models.js';
import { infirmaryModels } from './infirmary-models.js';
import { queenModels } from './queen-models.js';
import { snowfieldModels } from './snowfield-models.js';
import { manorModels } from './manor-models.js';
import { insideModels } from './inside-models.js';
import { regalModels } from './regal-models.js';
import { quadModels } from './quad-models.js';
import { foundryModels } from './foundry-models.js';
import { botanicModels } from './botanic-models.js';
import { officeModels } from './office-models.js';
import { seasideModels } from './seaside-models.js';
import { courtModels } from './royal-court-models.js';
import { streetModels } from './bell-street-models.js';
import { railwayModels } from './railway-models.js';
import { outsideSmallModels } from './outside-smalls-models.js';
import { rampartTower } from './rampart-models.js';
import { boroughModels } from './borough-models.js';
import { treatsModels } from './treats-models.js';
import { phantomModels } from './phantom-models.js';
import { pageantModels } from './pageant-models.js';
import { depthsModels } from './depths-models.js';
import { nurseryModels } from './nursery-models.js';
import { marinaModels } from './marina-models.js';
import { spireModels } from './spire-models.js';
import { frostlineModels } from './frostline-models.js';
import { entertainModels } from './entertain-models.js';
import { cavernsModels } from './caverns-models.js';
import { heartwayModels } from './heartway-models.js';
import { giantModels } from './giant-models.js';
import { academyModels } from './academy-models.js';
import { wildwoodModels } from './wildwood-models.js';
import { sweetModels } from './sweet-models.js';
import { tavernModels } from './tavern-models.js';
import { thicketModels } from './thicket-models.js';
import { expressModels } from './express-models.js';
import { gourdModels } from './gourd-models.js';
import { lodgingModels } from './lodging-models.js';
import { coveModels } from './cove-models.js';
import { folioModels } from './folio-models.js';
import { bowerModels } from './bower-models.js';
import { azureModels } from './azure-models.js';
import { oysterModels } from './oyster-models.js';
import { hearthModels } from './hearth-models.js';
import { riponModels } from './ripon-models.js';
import { starlightModels } from './starlight-models.js';
import { loggiaModels } from './loggia-models.js';
import { terraceModels } from './terrace-parapet-models.js';
import { cobaltModels } from './cobalt-models.js';
import { giftModels } from './gift-market-models.js';
import { carnivalModels } from './carnival-models.js';
import { seaTempleModels } from './sea-temple-models.js';
import { lamentModels } from './lament-models.js';
import { outskirtsModels } from './outskirts-models.js';
import { hallModels } from './frost-hall-models.js';
import { cabinModels } from './cabin-models.js';
import { spores } from './spore-forest.js';
import { forestMushroom } from './spore-models.js';
import { heartModels } from './heart-models.js';
import { reefModel } from './reef-models.js';
import { sculpt, sculpture, winterTent, festiveFir, winterYard, mountainModels } from './winter-models.js';

const rgb = hex => new THREE.Color(hex);
const iron = rgb(0x484652), brass = rgb(0xc69342), steel = rgb(0x949198), black = rgb(0x242127);
const ivory = rgb(0xe8dfc6), stone = rgb(0x8c8983), slate = rgb(0x504f51), gold = rgb(0xffc24d);
const turn = a => new THREE.Matrix4().makeRotationZ(a);
const bedcovers = { greenBed: 0x7a9958, linenBed: 0xcfcabc, royalBed: 0x89517e, blueBed: 0x708caa,
  wardBed: 0x81794b, ruinedBed: 0x50472c,
  clinicCot: 0x859cbc, hospitalBed: 0xa7a098, strawBed: 0xb39362, roseBed: 0xb27073, seaBed: 0x488687 };
const books = [0x673331, 0x395448, 0x514568, 0x824425, 0x394360, 0x604430].map(rgb);

// Turn a local profile, then place it without moving anything previously
// added to the same indexed mesh. Rows contain radius, height and colour.
function round(s, x, y, z, rows, sides = 12, rotate) {
  const first = s.pos.length;
  s.lathe(rows, { sides });
  const v = new THREE.Vector3();
  for (let i = first; i < s.pos.length; i += 3) {
    if (rotate) for (const a of [s.pos, s.nor]) v.fromArray(a, i).applyMatrix4(rotate).toArray(a, i);
    s.pos[i] += x; s.pos[i + 1] += y; s.pos[i + 2] += z;
  }
}

function bed(s, style, X, Z, [dark, wood, light]) {
  const metal = style === 'hospitalBed' || style === 'clinicCot', posts = metal ? iron : dark, royal = style === 'royalBed';
  const sheet = rgb(bedcovers[style]), rim = royal ? gold : metal ? steel : light;
  const length = Math.min(1.52, Z - 0.08);
  const box = (...args) => s.beam(...args);
  const cloth = (at, half, color) => {
    const start = s.uv.length;
    box(at, half, color);
    for (let j = start; j < s.uv.length; j++) s.uv[j] *= 0.12;
  };
  box([0, 0.38, 0], [X, 0.09, length], metal ? steel : wood);
  for (const side of [-1, 1]) {
    const z = length * side, high = side < 0 ? royal ? 1.36 : 1.08 : 0.72;
    for (const x of [-X + 0.06, X - 0.06]) {
      box([x, high / 2, z], [0.054, high / 2, 0.052], posts);
      box([x, high, z], [0.069, 0.04, 0.068], rim);
      if (royal) round(s, x, high, z, [[0.04, 0, brass], [0.07, 0.086, gold], [0, 0.19, brass]], 7);
    }
    box([0, high - 0.064, z], [X - 0.084, 0.048, 0.045], rim);
    if (metal) for (let k = -3; k <= 3; k++) box([k * 0.14, (high + 0.31) / 2, z], [0.016, (high - 0.36) / 2, 0.016], steel);
    else if (side < 0) {
      box([0, (high + 0.3) / 2, z], [X - 0.1, (high - 0.48) / 2, 0.037], wood);
      box([0, high - 0.23, z + 0.04], [X - 0.18, 0.092, 0.014], royal ? sheet : dark);
    }
  }
  cloth([0, 0.535, 0], [X - 0.05, 0.102, length - 0.06], ivory);
  cloth([0, 0.69, -length * 0.703], [X * 0.68, 0.068, length * 0.19], ivory);
  const fold = -length * 0.36;
  cloth([0, 0.649, length * 0.28], [X - 0.024, 0.063, length * 0.64], sheet);
  cloth([0, 0.71, fold], [X - 0.014, 0.028, 0.086], sheet.clone().lerp(ivory, 0.36));
  if (style === 'ruinedBed') {
    for (let k = 0; k < 11; k++) {
      const a = k * 2.4;
      box([0.25 * Math.sin(a), 0.754 + k % 3 * 0.05, k * 0.159 - 0.78],
        [0.23, 0.084, 0.115], [dark, sheet, wood][k % 3], new THREE.Matrix4().makeRotationY(a));
    }
  }
  for (const side of [-1, 1]) {
    cloth([side * (X - 0.04), 0.51, length * 0.28], [0.029, 0.19, length * 0.64], sheet);
    cloth([side * (X - 0.04), 0.34, length * 0.28], [0.031, 0.016, length * 0.64], royal ? gold : ivory);
  }
}

function cabinet(s, style, X, [dark, wood, trim]) {
  const closed = style === 'wardrobe', drawers = style === 'drawers', h = drawers ? 1.39 : 2.12, z = 0.374;
  const box = (...args) => s.beam(...args);
  box([0, h / 2, -z], [X - 0.06, h / 2, 0.04], dark);
  for (const sign of [-1, 1]) box([sign * (X - 0.052), h / 2, 0], [0.049, h / 2, z], wood);
  for (const y of [0.074, h]) {
    box([0, y, 0], [X, 0.073, z + 0.043], dark);
    box([0, y + 0.019, 0], [X + 0.012, 0.026, z + 0.062], trim);
  }
  if (closed) {
    for (const sign of [-1, 1]) {
      const x = sign * (X - 0.1) / 2;
      box([x, h / 2, z], [Math.abs(x) - 0.006, h / 2 - 0.13, 0.045], wood);
      for (const y of [0.59, 1.53]) box([x, y, z + 0.045], [Math.abs(x) - 0.058, 0.35, 0.018], dark);
      box([sign * 0.074, 1.06, z + 0.06], [0.024, 0.07, 0.033], brass);
    }
    return;
  }
  const rows = drawers ? 3 : 4, span = (h - 0.2) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.15 + i * span;
    box([0, y, 0], [X - 0.07, 0.031, z], wood);
    if (drawers || !i && style !== 'bookcase') {
      box([0, y + span / 2, z], [X - 0.105, span / 2 - 0.03, 0.04], wood);
      for (const sign of [-1, 1]) box([sign * X * 0.48, y + span / 2, z + 0.052], [0.073, 0.021, 0.024], brass);
    } else if (style === 'bookcase') {
      const N = 10, w = (X - 0.103) / N;
      for (let j = 0; j < N; j++) {
        const x = (2 * j + 1 - N) * w, b = 0.28 + 0.031 * ((j * 3 + i) % 4);
        box([x, y + 0.031 + b / 2, 0.112], [w - 0.004, b / 2, 0.21], books[(j + 3 * i) % books.length]);
        box([x, y + b - 0.035, 0.324], [w - 0.008, 0.009, 0.005], brass);
      }
    } else {
      const n = Math.floor((X - 0.1) / 0.123);
      for (let j = 0; j < n; j++) {
        const x = (2 * j + 1 - n) * (X - 0.09) / n, c = style === 'cupboard' ? ivory : books[(j + i) % books.length];
        round(s, x, y + 0.031, 0.146, [[0, 0, c], [0.091, 0, c], [0.096, 0.18, c], [0.044, 0.244, c],
          [0.043, 0.306, c], [0.05, 0.32, brass], [0, 0.32, brass]], 7);
      }
    }
  }
}

function fence(s, style, X) {
  const bars = style === 'bars' || style === 'gate', high = bars ? 2.8 : 1.36;
  const box = (...args) => s.beam(...args);
  for (const x of [-X + 0.058, X - 0.058]) {
    box([x, high / 2, 0], [0.056, high / 2, 0.088], iron);
    for (const y of [0.15, high - 0.15]) box([x, y, 0], [0.06, 0.05, 0.103], steel);
  }
  for (const y of [0.091, high * 0.52, high - 0.084]) {
    box([0, y, 0], [X, 0.067, 0.078], iron);
    box([0, y + 0.054, 0], [X, 0.014, 0.082], steel);
  }
  for (let i = -2; i <= 2; i++) {
    const x = i * X * 0.29;
    box([x, high / 2, 0], [0.033, high / 2, 0.035], iron);
    box([x, high * 0.52, 0], [0.024, 0.023, 0.089], steel);
  }
  if (style === 'gate') {
    box([-X + 0.156, 1.26, 0], [0.145, 0.148, 0.102], black);
    box([-X + 0.156, 1.26, 0], [0.077, 0.081, 0.107], brass);
    box([-X + 0.156, 1.26, 0], [0.018, 0.04, 0.111], black);
  }
}

function chest(s, pose, [dark, wood, trim], style) {
  const box = (...args) => s.beam(...args);
  const gilded = style === 'giltChest' || style === 'scarletChest' || style === 'blueChest';
  let band = gilded ? gold : iron;
  if (style === 'steelChest') [dark, wood, trim, band] = [black, iron, steel, steel];
  if (style === 'frozenChest') [dark, wood, trim, band] = [navy, rgb(0x297de5), shadow, frost];
  if (style === 'scarletChest') wood = redSilk;
  if (style === 'blueChest') wood = navy;
  if (gilded) trim = brass;
  box([0, 0.085, 0], [0.61, 0.078, 0.388], dark);
  for (const sign of [-1, 1]) {
    box([0, 0.31, sign * 0.36], [0.6, 0.22, 0.047], wood);
    box([sign * 0.57, 0.31, 0], [0.049, 0.22, 0.36], wood);
    box([0, 0.501, sign * 0.36], [0.625, 0.037, 0.059], trim);
    box([sign * 0.45, 0.302, 0], [0.054, 0.22, 0.419], band);
    for (const y of [0.16, 0.43]) box([sign * 0.45, y, 0], [0.021, 0.019, 0.426], brass);
  }
  box([0, 0.405, 0.426], [0.09, 0.102, 0.023], brass);
  box([0, 0.409, 0.451], [0.017, 0.037, 0.004], black);
  if (gilded) {
    for (const side of [-1, 1]) {
      box([0, 0.131, side * 0.417], [0.62, 0.028, 0.014], gold);
      box([side * 0.611, 0.301, 0], [0.014, 0.046, 0.39], brass);
    }
    box([0, 0.422, 0.465], [0.047, 0.047, 0.018], rgb(0xb12e1a), turn(Math.PI / 4));
  }
  const hinge = new THREE.Matrix4().makeRotationX(-pose * 0.56);
  const lid = (p, half, color) => {
    const v = new THREE.Vector3(...p).applyMatrix4(hinge);
    box([v.x, v.y + 0.54, v.z - 0.39], half, color, hinge);
  };
  for (let i = 0; i < 3; i++) {
    const half = 0.412 - i * 0.068;
    lid([0, i * 0.074 + 0.038, 0.39], [0.62, 0.037, half], wood);
    for (const x of [-0.45, 0.45]) lid([x, i * 0.074 + 0.038, 0.39], [0.055, 0.044, half + 0.01], band);
  }
  lid([0, 0.01, 0.819], [0.052, 0.061, 0.02], brass);
  if (style === 'snowChest') {
    lid([0, 0.169, 0.39], [0.651, 0.097, 0.401], shadow);
    lid([0, 0.25, 0.39], [0.648, 0.074, 0.361], frost);
    for (let i = -4; i <= 4; i++) {
      const h = 0.062 + (i * i % 5) * 0.021;
      lid([i * 0.14, 0.122 - h, 0.796], [0.026, h, 0.024], shadow);
    }
  }
}

function wagon(s, [dark, wood, trim]) {
  const blue = rgb(0x285aa0), navy = rgb(0x173356);
  const axle = turn(-Math.PI / 2);
  for (const z of [-0.72, 0.72]) {
    s.beam([0, 0.4, z], [0.88, 0.064, 0.064], iron);
    for (const x of [-0.76, 0.76]) {
      round(s, x, 0.4, z, [[0.33, -0.065, iron], [0.4, -0.065, iron], [0.4, 0.065, iron],
        [0.33, 0.065, trim], [0.33, -0.065, wood]], 14, axle);
      for (let j = 0; j < 5; j++) s.beam([x, 0.4, z], [0.039, 0.35, 0.022], trim,
        new THREE.Matrix4().makeRotationX(j * Math.PI / 5));
      s.beam([x, 0.4, z], [0.147, 0.079, 0.079], brass);
    }
  }
  s.beam([0, 0.67, 0], [0.68, 0.106, 1.2], dark);
  for (let j = 0; j < 7; j++) s.beam([0, 0.86 + j * 0.17, 0], [0.65, 0.083, 1.12], j % 2 ? wood : trim);
  for (const side of [-1, 1]) {
    for (const z of [-1.09, -0.42, 0.42, 1.09]) s.beam([side * 0.66, 1.42, z], [0.05, 0.66, 0.053], dark);
    s.beam([side * 0.666, 1.52, 0], [0.026, 0.28, 0.37], navy);
    for (const z of [-0.19, 0.19]) for (const y of [1.39, 1.65])
      s.beam([side * 0.693, y, z], [0.013, 0.111, 0.161], blue);
    s.beam([0, 1.97, side * 1.122], [0.66, 0.057, 0.047], dark);
  }
  s.beam([0, 1.32, 1.13], [0.33, 0.55, 0.031], navy);
  s.beam([0, 1.56, 1.17], [0.247, 0.194, 0.02], blue);
  s.beam([0.229, 1.21, 1.18], [0.048, 0.036, 0.042], gold);
  for (let j = 0; j < 3; j++) s.beam([0, 0.66 - j * 0.2, 1.19 + j * 0.12], [0.39, 0.045, 0.083], wood);
  // Slats and the brass hoops share the same barrel vault.
  for (let i = -5; i <= 5; i++) {
    const a = i * Math.PI / 11, x = Math.sin(a), y = Math.cos(a), rot = turn(-a);
    s.beam([0.79 * x, 1.98 + 0.79 * y, 0], [0.118, 0.055, 1.24], blue, rot);
    for (let k = -2; k <= 2; k++) s.beam([0.85 * x, 1.98 + 0.85 * y, k * 0.58], [0.124, 0.019, 0.035], brass, rot);
    s.beam([0.35 * x, 1.98 + 0.35 * y, 0], [0.108, 0.37, 1.11], navy, rot);
  }
}

function parasol(s, wood) {
  round(s, 0, 0, 0, [[0.38, 0, iron], [0.33, 0.1, brass], [0.085, 0.177, brass],
    [0.045, 0.22, wood], [0.045, 2.89, wood], [0.07, 2.94, brass], [0, 3.055, brass]], 10);
  const rim = (i, radius, y) => [Math.sin(i * Math.PI / 8) * radius, y, Math.cos(i * Math.PI / 8) * radius];
  for (let i = 0; i < 16; i++) {
    const canvas = i & 1 ? ivory : rgb(0xe2d5bd);
    const a = rim(i, 1.56, i & 1 ? 2.2 : 2.31), b = rim(i + 1, 1.56, i & 1 ? 2.31 : 2.2);
    const c = rim(i, 1.1, 2.69), d = rim(i + 1, 1.1, 2.69);
    const top = [0, 2.95, 0];
    for (const [p, q, r] of [[a, b, c], [b, d, c], [c, d, top]]) {
      s.tri(p, q, r, canvas);
      s.tri(r, q, p, rgb(0xbba783));
    }
    if (!(i & 1)) {
      const rot = new THREE.Matrix4().makeRotationY(i * Math.PI / 8).multiply(new THREE.Matrix4().makeRotationX(0.36));
      s.beam(rim(i, 0.77, 2.53), [0.021, 0.023, 0.82], wood, rot);
    }
  }
}

function cannon(s, pose, [dark, wood, trim]) {
  const wheel = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  for (const z of [-0.47, 0.47]) {
    round(s, 0, 0.55, z, [[0.48, -0.08, iron], [0.55, -0.08, iron], [0.55, 0.08, iron],
      [0.48, 0.08, wood], [0.48, -0.08, wood]], 16, wheel);
    for (let i = 0; i < 5; i++) s.beam([0, 0.55, z], [0.5, 0.032, 0.04], trim, turn(i * Math.PI / 5));
    s.beam([0, 0.55, z], [0.085, 0.085, 0.14], dark);
  }
  s.beam([0, 0.63, 0], [0.69, 0.145, 0.336], wood);
  s.beam([-0.64, 0.346, 0], [0.56, 0.077, 0.15], dark, turn(0.54));
  round(s, 0, 0.986, 0, [[0, -0.73, iron], [0.29, -0.58, iron], [0.32, -0.46, steel], [0.32, -0.4, steel],
    [0.29, -0.4, iron], [0.21, 1.01, iron], [0.248, 1.02, steel], [0.248, 1.16, steel],
    [0.15, 1.16, black], [0.136, 0.76, black], [0, 0.76, black]], 14, turn(-1.25));
  const yaw = new THREE.Matrix4().makeRotationY(pose);
  for (const a of [s.pos, s.nor]) for (let i = 0; i < a.length; i += 3) new THREE.Vector3().fromArray(a, i).applyMatrix4(yaw).toArray(a, i);
}

function crystal(s, style, pose) {
  const pigment = style === 'mineCyan' ? 0x26ceef : style === 'mineAmber' ? 0xfcc042 :
    style === 'mineOrange' ? 0xf07842 : style === 'mineBlue' ? 0x887bea :
    style === 'prismBed' && [0x8888eb, 0x77d5ed, 0xecc679, 0x64d8a4, 0xe77baf][pose - 153];
  const ice = style === 'icePillar', count = ice ? 1 : 5;
  for (let j = 0; j < count; j++) {
    const a = j * Math.PI / 2, x = j ? 0.33 * Math.cos(a) : 0, z = j ? 0.33 * Math.sin(a) : 0;
    const r = ice ? 0.58 : j ? 0.159 : 0.267;
    const h = ice ? 4.2 : j ? 0.69 + 0.11 * j : style === 'crystal' || style.startsWith('mine') ? 2.32 : 1.37;
    const point = (i, y) => [x * (1 + y * 0.42) + r * Math.cos(i * Math.PI / 3), h * y, z * (1 + y * 0.42) + r * Math.sin(i * Math.PI / 3)];
    for (let i = 0; i < 6; i++) {
      const c = pigment ? rgb(pigment).multiplyScalar(0.57 + 0.27 * (i % 3))
        : rgb([0x587fbc, 0x70b1db, 0xa8d7ff][i % 3]);
      const b = point(i, 0), d = point(i + 1, 0), e = point(i, 0.72), f = point(i + 1, 0.72);
      s.tri(b, e, d, c); s.tri(d, e, f, c);
      s.tri(e, [x * 1.42, h, z * 1.42], f, c.clone().lerp(ivory, 0.5));
      s.tri([x, 0, z], b, d, slate);
    }
  }
}

function heap(s, style, X, Z) {
  const coins = style === 'coins', ore = coins || style === 'goldHeap';
  const tones = ore ? [rgb(0x9a5e24), brass, gold] : style === 'silverOre' ? [slate, steel, ivory] :
    style === 'bronzeHeap' ? [rgb(0x65351c), rgb(0xb3713a), rgb(0xd59e5c)] : [black, slate, stone];
  let seed = 19;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rise = X * (coins ? 0.39 : style === 'rubble' ? 0.58 : 1.02);
  for (let i = 0; i < 14; i++) {
    const r = Math.sqrt(i / 14), a = i * 2.4, x = X * r * 0.726 * Math.cos(a), z = Z * r * 0.726 * Math.sin(a);
    const h = rise * (1 - 0.66 * r);
    if (coins) round(s, x, 0, z, [[0.112, 0, brass], [0.112, h, gold], [0, h, gold]], 8);
    else s.rock([x, h * 0.39, z], [X * 0.32, h * 0.66, Z * 0.32], rand, tones, 9, X > 1 ? 2 : 1);
  }
}

function keyboard(s, organ, X, Z) {
  const ebony = rgb(0x231c23), frame = rgb(organ ? 0x573831 : 0x39313a);
  const box = (...args) => s.beam(...args);
  for (const side of [-1, 1]) {
    box([side * (X - 0.14), 0.48, Z - 0.18], [0.087, 0.48, 0.087], ebony);
    box([side * (X - 0.14), 0.067, Z - 0.18], [0.108, 0.067, 0.108], brass);
    box([side * 0.091, 0.13, Z - 0.53], [0.038, 0.031, 0.15], brass);
  }
  box([0, 0.493, -Z * 0.35], [organ ? X : X * 0.41, 0.493, Z * 0.53], ebony);
  box([0, 0.95, 0], [X, 0.092, Z], frame);
  box([0, 1.16, -0.189], [X, 0.17, Z - 0.189], ebony);
  const key = (X - 0.14) / 28;
  for (let i = 0; i < 28; i++) {
    const x = (2 * i - 27) * key;
    box([x, 1.077, Z - 0.194], [key - 0.004, 0.038, 0.194], ivory);
    if (![2, 6].includes(i % 7)) box([x + key, 1.142, Z - 0.268], [key * 0.54, 0.028, 0.112], black);
  }
  if (organ) {
    box([0, 1.958, -Z + 0.067], [X, 0.74, 0.066], frame);
    for (let i = -8; i <= 8; i++) {
      const h = 1.34 - 0.082 * Math.abs(i), r = X / 20;
      round(s, X * i / 9, 1.32, -Z + 0.302, [[r, 0, steel], [r, h - 0.064, steel],
        [r * 1.12, h, brass], [0, h, black]], 8);
    }
  } else {
    const a = 0.294;
    box([0, 1.33 + X * Math.sin(a), -0.2], [X, 0.054, Z - 0.2], frame, turn(a));
    box([X * 0.75, 1.33 + X * 0.87 * Math.sin(a), 0], [0.031, X * 0.87 * Math.sin(a), 0.031], brass);
  }
}

function toy(s, style, pose) {
  const bear = style === 'bear', cloth = rgb(bear ? 0xb75b6b : 0x415779);
  const hair = bear ? cloth : rgb(0xbb8426), face = bear ? rgb(0xe4b89c) : rgb(0xb6a192);
  const start = s.pos.length;
  round(s, 0, 0, 0, [[0, 0, black], [0.32, 0.024, black], [0.31, 0.065, cloth], [0.172, 0.461, cloth],
    [0.13, 0.49, ivory], [0.128, 0.536, ivory], [0.225, 0.621, face], [0.24, 0.79, face],
    [0.27, 0.806, hair], [0.21, 0.945, hair], [0.113, 1, hair], [0, 1.018, hair]], 10);
  for (const sign of [-1, 1]) {
    s.beam([sign * 0.212, 0.34, 0], [0.071, 0.162, 0.075], cloth, turn(sign * 0.32));
    s.beam([sign * 0.099, 0.709, 0.21], [0.029, 0.037, 0.019], black);
    if (bear) round(s, sign * 0.19, 0.877, 0, [[0.093, 0, cloth], [0.081, 0.132, cloth], [0, 0.157, cloth]], 7);
    else s.beam([sign * 0.209, 0.689, -0.08], [0.066, 0.167, 0.136], hair, turn(sign * 0.17));
  }
  if (style === 'fallenDoll') {
    const yaw = new THREE.Matrix4().makeRotationY(pose);
    const rotate = yaw.clone().multiply(turn(Math.PI / 2)), v = new THREE.Vector3();
    const offset = new THREE.Vector3(0.51, 0.32, 0).applyMatrix4(yaw);
    for (let i = start; i < s.pos.length; i += 3) {
      v.fromArray(s.pos, i).applyMatrix4(rotate).add(offset).toArray(s.pos, i);
      v.fromArray(s.nor, i).applyMatrix4(rotate).toArray(s.nor, i);
    }
  }
}

function readingRoom(s, style, [dark, wood, light], pose) {
  if (style === 'scrolls') {
    for (let i = -1; i <= 1; i++) {
      const z = i * 0.26;
      round(s, 0, 0.116, z, [[0, -0.46, light], [0.11, -0.46, ivory], [0.11, 0.46, ivory],
        [0.047, 0.46, light], [0, 0.45, dark]], 10, turn(Math.PI / 2));
      s.beam([0, 0.12, z], [0.032, 0.119, 0.117], books[0]);
    }
    return;
  }
  if (style === 'openBook') {
    for (const side of [-1, 1]) {
      const r = turn(side * 0.14);
      s.beam([side * 0.283, 0.063, 0], [0.288, 0.024, 0.414], books[0], r);
      s.beam([side * 0.28, 0.137, 0], [0.265, 0.055, 0.38], ivory, r);
      for (let i = -3; i <= 3; i++) s.beam([side * 0.277, 0.194, i * 0.083], [i === 3 ? 0.117 : 0.2, 0.004, 0.009], wood, r);
    }
    return;
  }
  const count = style === 'bookTower' ? 14 : style === 'bookPile' ? 9 : 3;
  const shelf = pose === 1 && count > 3;
  if (shelf) {
    // Carry the books all the way back to the masonry, even while
    // the interactive case below them is changing pages.
    s.beam([0, 0.073, -0.088], [0.746, 0.073, 0.683], wood);
    s.beam([0, 0.071, 0.59], [0.746, 0.048, 0.031], dark);
    s.beam([0, 0.083, 0.625], [0.74, 0.009, 0.006], light);
  }
  for (let i = 0; i < count; i++) {
    const c = books[(i * 5 + count) % books.length], y = (shelf ? 0.146 : 0) + 0.095 + i * 0.19;
    const x = Math.sin(i * 3.7) * 0.061, r = new THREE.Matrix4().makeRotationY(0.17 * Math.cos(2 * i));
    const w = 0.47 + 0.046 * (i % 3);
    for (const d of [-1, 1]) s.beam([x, y + d * 0.082, 0], [w, 0.013, 0.397], c, r);
    s.beam([x, y, 0], [w - 0.018, 0.07, 0.38], ivory, r);
    const spine = (u, a, b, color) => {
      const p = new THREE.Vector3(u, 0, 0.373).applyMatrix4(r);
      s.beam([x + p.x, y, p.z], [a, 0.082, b], color, r);
    };
    spine(0, w, 0.029, c);
    for (const side of [-1, 1]) spine(side * (w - 0.08), 0.015, 0.033, brass);
  }
}

function fishCounter(s, style, [dark, wood, trim], deep) {
  const grill = style === 'grill', cold = style === 'iceBlock', ice = rgb(0x91bdd3);
  const frame = grill ? iron : dark;
  if (cold) {
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Matrix4().makeRotationY((1 - i) * 0.07);
      s.beam([0, 0.22 + i * 0.46, 0], [0.63, 0.22, 0.55], ice, r);
      s.beam([0, 0.446 + i * 0.46, 0], [0.61, 0.012, 0.53], rgb(0xcbe8e8), r);
    }
    return;
  }
  const end = deep > 1 ? deep - 0.14 : 0.52;
  for (const side of [-1, 1]) {
    for (const d of [-1, 1]) s.beam([0.602 * side, 0.48, (end - 0.022) * d], [0.06, 0.48, 0.059], frame);
    for (let i = 0; i < 3; i++) {
      const tint = grill ? slate : i === 1 ? wood : trim;
      s.beam([0, 0.31 + 0.19 * i, side * end], [0.61, 0.088, 0.035], tint);
      s.beam([side * 0.615, 0.31 + 0.19 * i, 0], [0.035, 0.088, end - 0.02], tint);
    }
    s.beam([0, 0.94, end * side], [0.67, 0.043, 0.057], frame);
    s.beam([0.624 * side, 0.94, 0], [0.045, 0.043, end], frame);
    if (deep > 1) for (let k = 0; k < 4; k++)
      s.beam([0, 0.804, side * (0.597 + k * 0.214)], [0.605, 0.06, 0.104], k % 2 ? wood : trim);
  }
  s.beam([0, 0.797, 0], [0.6, 0.06, 0.49], grill ? rgb(0xbd4925) : ice);
  if (style === 'lobsterTray') {
    const red = rgb(0xb52b19), coral = rgb(0xf17140), shell = rgb(0x891e12);
    const along = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    for (const x of [-0.27, 0.27]) {
      round(s, x, 0.965, 0, [[0, -0.38, shell], [0.066, -0.33, red], [0.084, -0.27, coral],
        [0.068, -0.24, shell], [0.095, -0.19, red], [0.082, -0.16, shell], [0.108, -0.09, coral],
        [0.093, -0.065, red], [0.124, 0.05, red], [0.104, 0.16, coral], [0, 0.24, shell]], 9, along);
      for (const side of [-1, 1]) {
        const arm = x + 0.166 * side;
        round(s, arm, 0.94, 0, [[0, 0.046, red], [0.042, 0.1, red], [0.034, 0.22, shell],
          [0.078, 0.28, red], [0.071, 0.343, coral], [0, 0.407, red]], 8, along);
        for (let k = -1; k <= 1; k++)
          s.beam([x + 0.146 * side, 0.9, 0.09 * k], [0.087, 0.018, 0.02], red, turn(-side * 0.34));
        s.beam([x + 0.062 * side, 1.024, 0.173], [0.021, 0.021, 0.024], black);
        round(s, x + 0.052 * side, 0.926, -0.373, [[0, -0.063, red], [0.062, 0, coral], [0, 0.066, shell]], 7, along);
      }
    }
    return;
  }
  if (style === 'shellTray' || style === 'fishPlatter') {
    for (const x of [-0.28, 0.28]) {
      const china = rgb(0xe3d7bf);
      round(s, x, 0.857, 0, [[0.18, 0, slate], [0.27, 0.064, china], [0, 0.07, china]], 12);
      for (let i = -1; i <= 1; i++) {
        const tint = style === 'shellTray' ? rgb(i ? 0x956749 : 0xddba8a) : rgb(i ? 0xc55730 : 0x5a7895);
        round(s, x, 0.982, i * 0.132, [[0, -0.16, tint], [0.066, -0.076, tint],
          [0.059, 0.084, tint], [0, 0.17, china]], 7, turn(-Math.PI / 2));
      }
    }
    return;
  }
  if (grill) for (let i = -5; i <= 5; i++) s.beam([i * 0.105, 0.886, 0], [0.016, 0.019, 0.5], steel);
  for (let i = -1; i <= 1; i++) {
    const z = i * 0.29, blue = grill ? rgb(0x995335) : rgb(0x486982);
    round(s, 0, 1, z, [[0, -0.46, blue], [0.125, -0.31, steel], [0.134, -0.03, blue],
      [0.049, 0.31, blue], [0.116, 0.44, slate], [0, 0.44, slate]], 8, turn(-Math.PI / 2));
    s.beam([-0.34, 1.101, z], [0.025, 0.022, 0.024], black);
  }
}

function amberHeart(s) {
  const { limb } = sculpt(s, round);
  const colours = [0x481627, 0x8a2f1e, 0xb44117, 0xe6732d, 0xe9994b, 0x933515].map(c => rgb(c));
  const gold = rgb(0xffbc54), root = rgb(0x411c2c), bark = rgb(0x823c31);
  const point = (a, r, h) => [1.83 * r * Math.cos(a), h, 1.19 * r * Math.sin(a)];
  const rings = [[0.28, 0.67], [0.88, 1.74], [1, 4.41], [0.81, 5.65], [0.39, 6.34]];
  const rows = rings.map(([r, y], j) => Array.from({ length: 7 }, (_, i) =>
    point(i * 2 * Math.PI / 7 + j * 0.19, r, y + Math.sin(i * 2.43 + j) * 0.235)));
  for (let i = 0; i < 7; i++) {
    const next = (i + 1) % 7;
    s.tri([0, 0.52, 0], rows[0][i], rows[0][next], colours[0]);
    s.tri([0, 6.66, 0], rows[4][next], rows[4][i], colours[4]);
    for (let j = 0; j < 4; j++) {
      const a = rows[j][i], b = rows[j][next], c = rows[j + 1][next], d = rows[j + 1][i];
      s.tri(a, d, c, colours[j + i % 2]);
      s.tri(a, c, b, colours[j + (i + j) % 3]);
      if (j > 1 || i % 2) limb(a, d, 0.026, 0.012, gold, colours[3], 4);
      if (j === 2 && i % 2) limb(a, c, 0.014, 0.022, gold, colours[3], 4);
    }
    const t = i * 2 * Math.PI / 7, knee = point(t - 0.19, 0.95, 0.74);
    limb(rows[1][i], knee, 0.31, 0.175, bark, root, 7);
    for (const sign of [-1, 1]) {
      const bend = point(t + sign * 0.25, 1.04, 0.29);
      limb(knee, bend, 0.165, 0.098, root, bark, 6);
      limb(bend, point(t + sign * 0.21, 1.18, 0.01), 0.105, 0.028, bark, root, 5);
    }
  }
}

function nightmarePod(s, cracked, X, Z) {
  const skin = rgb(0x844744), root = rgb(0x332536), rim = rgb(0xe0b5a2), core = rgb(0x261825);
  const vein = rgb(0xd55432), joint = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const radius = Math.min(X * 0.72, 0.98);
  const first = s.pos.length;
  round(s, 0, 0, 0, [[0, 0.12, core], [0.68, 0.2, root], [0.91, 0.55, root], [1, 1.04, skin],
    ...(cracked ? [[0.97, 1.23, rim], [0.86, 1.21, rim], [0.77, 0.7, core], [0, 0.5, core]] :
      [[0.96, 1.66, skin], [0.81, 2.15, skin], [0.61, 2.51, skin], [0.35, 2.73, rgb(0x92534a)], [0, 2.8, skin]])], 18);
  // Both shell lips share the same broken silhouette. Retain volume
  // around the opening so the inside still reads from above.
  for (let j = first; j < s.pos.length; j += 3) {
    const a = Math.atan2(s.pos[j + 2], s.pos[j]);
    const ripple = 1 + 0.035 * Math.cos(6 * a);
    if (cracked && s.pos[j + 1] > 1.15) s.pos[j + 1] += 0.27 + 0.3 * Math.sin(7 * a) + 0.17 * Math.cos(3 * a);
    s.pos[j] *= radius * ripple;
    s.pos[j + 2] *= Z * 0.88 * ripple;
    if (s.nor[j] || s.nor[j + 1] || s.nor[j + 2]) new THREE.Vector3(s.nor[j] / radius,
      s.nor[j + 1], s.nor[j + 2] / (Z * 0.88)).normalize().toArray(s.nor, j);
  }
  // The tendrils follow the shell taper and fork below the broken lip.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, c = Math.cos(a), d = Math.sin(a);
    round(s, c * X * 0.7, 0.112, d * Z * 0.72, [[0, 0, core], [0.18, 0, root],
      [0.155, 0.16, root], [0.09, 0.34, skin], [0, 0.58, root]], 6,
      new THREE.Matrix4().makeRotationY(-a).multiply(turn(0.67)));
    const at = (angle, y, r) => new THREE.Vector3(Math.cos(angle) * radius * r, y, Math.sin(angle) * Z * 0.88 * r);
    const segment = (p, q, width, color) => {
      joint.subVectors(q, p);
      const half = joint.length() / 2;
      const rotation = new THREE.Quaternion().setFromUnitVectors(up, joint.normalize());
      s.beam(p.clone().lerp(q, 0.5).toArray(), [width, half + 0.012, width], color,
        new THREE.Matrix4().makeRotationFromQuaternion(rotation));
    };
    const foot = at(a, 0.22, 0.7), bend = at(a + 0.13, 0.62, 0.96), tip = at(a, 1, 1.015);
    segment(foot, bend, 0.069, root);
    segment(bend, tip, 0.042, vein);
    segment(bend, at(a + 0.39, 0.86, 1), 0.025, vein);
    if (!cracked) segment(tip, at(a - 0.15, 1.35 + 0.18 * (i % 2), 0.97), 0.024, root);
  }
  if (!cracked) {
    const face = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    round(s, 0, 1.56, 0.81 * Z, [[0, 0, core], [0.28, 0, root], [0.235, 0.095, skin],
      [0.145, 0.14, vein], [0.098, 0.128, root], [0.069, 0.16, vein], [0, 0.178, gold]], 10, face);
  }
}

const frost = rgb(0xe9f4ff), shadow = rgb(0x92aecf), navy = rgb(0x284980), redSilk = rgb(0xb92f38);

function gateBell(s, X) {
  const rim = rgb(0xa8a4bb), bell = rgb(0x56516c), underside = rgb(0x302f47);
  // Snow-capped lintel, a cast bell with a return lip and a free clapper.
  s.beam([0, 7.32, 0], [X + 0.08, 0.474, 0.59], slate);
  s.beam([0, 7.85, 0], [X + 0.09, 0.161, 0.64], frost);
  s.beam([0, 6.81, 0], [X + 0.075, 0.08, 0.64], iron);
  round(s, 0, 0, 0, [[0, 5.69, underside], [0.56, 5.54, underside], [1.07, 4.72, underside],
    [1.22, 4.72, rim], [1.22, 4.81, rim], [1.14, 4.91, bell], [1.1, 4.96, rim],
    [1, 5, bell], [0.77, 5.46, bell], [0.69, 6.05, bell], [0.68, 6.16, rim],
    [0.58, 6.38, bell], [0.35, 6.51, bell], [0.24, 6.52, rim], [0.23, 6.8, iron], [0, 6.8, iron]], 24);
  round(s, 0, 0, 0, [[0, 4.44, black], [0.158, 4.55, iron], [0.18, 4.66, brass],
    [0.062, 4.83, iron], [0.06, 5.8, iron]], 10);
  for (const side of [-1, 1]) for (const facing of [-1, 1]) {
    // Two bands hang in shallow arcs on both faces of the bridge.
    const sag = t => 6.94 - 0.62 * Math.sin(Math.PI * t);
    for (let j = 0; j < 8; j++) {
      const y = sag(j / 8), h = sag((j + 1) / 8);
      const angle = turn(side * Math.atan2(h - y, X / 8)), span = Math.hypot(X / 8, h - y) / 2;
      for (const [offset, tone] of [[0, navy], [0.17, frost], [0.34, navy]]) {
        s.beam([side * (j + 0.5) * X / 8, (y + h) / 2 + offset, facing * 0.688], [span + 0.025, 0.103, 0.042], tone, angle);
      }
    }
    s.beam([0.32 * side, 7.05, facing * 0.788], [0.32, 0.175, 0.092], redSilk, turn(side * 0.34));
    s.beam([0.24 * side, 6.58, facing * 0.842], [0.126, 0.466, 0.057], redSilk, turn(side * 0.46));
    s.beam([0, 7.01, facing * 0.885], [0.121, 0.119, 0.082], brass, turn(Math.PI / 4));
  }
}

// Lattice in front of the permanent stone opening. Its centre is
// symmetric on both sides, including the bosses over the crossings.
function palaceGate(s) {
  const gilt = rgb(0xebbb61), patina = rgb(0x795129);
  for (const x of [-1.31, 1.31]) {
    s.beam([x, 1.7, 0], [0.158, 1.7, 0.214], black);
    for (const z of [-0.216, 0.216]) s.beam([x, 1.77, z], [0.046, 1.48, 0.017], brass);
    for (const y of [0.15, 3.29]) s.beam([x, y, 0], [0.18, 0.145, 0.26], patina);
  }
  for (const y of [0.09, 0.33, 3.08, 3.31]) s.beam([0, y, 0], [1.28, 0.062, 0.124], brass);
  for (let i = -2; i <= 2; i++) {
    const x = i * 0.56;
    s.beam([x, 1.72, 0], [0.029, 1.39, 0.043], patina);
    for (let j = 0; j < 5; j++) {
      const y = 0.34 + j * 0.55;
      s.beam([x, y, 0], [0.069, 0.069, 0.094], gilt, turn(Math.PI / 4));
      if (i === 2) continue;
      for (const sign of [-1, 1]) s.beam([x + 0.28, y + 0.275, 0.026 * sign],
        [0.40, 0.029, 0.032], brass, turn(sign * 0.776));
    }
  }
  for (let j = -5; j <= 5; j++) {
    const a = j * Math.PI / 11;
    s.beam([1.16 * Math.sin(a), 3.32 + 1.16 * Math.cos(a), 0],
      [0.173, 0.108, 0.137], j ? patina : gilt, turn(-a));
    s.beam([0.55 * Math.sin(a), 3.32 + 0.55 * Math.cos(a), 0], [0.023, 0.55, 0.035], brass, turn(-a));
  }
  for (const z of [-0.092, 0.092]) s.beam([0, 1.72, z], [0.163, 0.163, 0.044], gilt, turn(Math.PI / 4));
}

function winterArch(s, closed, snow = true) {
  const pier = rgb(0x686056);
  if (closed) {
    for (let i = -4; i <= 4; i++) {
      const x = i * 0.219, h = 2.1 + Math.sqrt(1.32 - x * x);
      s.beam([x, h / 2, 0], [0.031, h / 2, 0.043], black);
      s.beam([x, 1.54, 0], [0.075, 0.075, 0.058], iron, turn(Math.PI / 4));
    }
    for (const y of [0.14, 1.54, 2.29]) s.beam([0, y, 0], [1.34, 0.049, 0.053], iron);
    for (const sign of [-1, 1]) for (const y of [0.75, 2.1])
      s.beam([sign * 0.45, y, 0], [0.721, 0.031, 0.046], iron, turn(sign * 0.928));
  }
  for (const x of [-1.52, 1.52]) {
    for (let j = 0; j < 7; j++) s.beam([x, 0.178 + j * 0.35, 0], [0.44, 0.171, 0.4], j % 2 ? pier : slate);
    for (const y of [0.16, 2.32]) {
      s.beam([x, y, 0], [0.57, 0.162, 0.51], stone);
      s.beam([x, y + 0.19, 0], [0.589, 0.058, 0.53], snow ? frost : pier);
    }
    for (const z of [-0.413, 0.413]) {
      s.beam([x, 1.18, z], [0.202, 0.747, 0.02], black);
      for (const side of [-1, 1]) s.beam([x + side * 0.12, 1.99, z], [0.161, 0.062, 0.033], stone, turn(-side * 0.53));
    }
    round(s, x, 2.56, 0, [[0.14, 0, iron], [0.074, 0.33, black], [0.125, 0.38, brass], [0, 0.62, black]], 6);
  }
  for (let i = 0; i < 13; i++) {
    const a = (i - 6) * Math.PI / 13;
    const block = (r, h, z, tone) => s.beam([Math.sin(a) * r, 2.25 + Math.cos(a) * r, 0],
      [r * 0.125, h, z], tone, turn(-a));
    block(1.326, 0.216, 0.394, i === 6 ? stone : i % 2 ? pier : slate);
    block(1.584, 0.079, 0.449, snow ? frost : pier);
    if (snow && i % 3 === 1) round(s, Math.sin(a) * 1.58, 2.25 + Math.cos(a) * 1.58, 0.416,
      [[0, -0.31, shadow], [0.056, 0, frost]], 5);
  }
}

function winterFigures(s, style) {
  const group = style === 'snowTrio' ? [[-1.16, 0.44, 1], [0, -0.62, 1.21], [1.16, 0.44, 1]] :
    style === 'snowPair' ? [[-0.865, 0.24, 1.06], [0.871, -0.24, 1.29]] : [[0, 0, 1.35]];
  for (const [i, [x, z, r]] of group.entries()) {
    const cap = style === 'snowCap' || group.length > 1 && i !== 1;
    const yarn = cap ? rgb(0x8c6639) : navy;
    const box = (u, y, v, w, h, d, tone, a) => s.beam([x + u * r, y * r, z + v * r], [w * r, h * r, d * r], tone, a && turn(a));
    const ring = rows => round(s, x, 0, z, rows.map(([w, y, tone]) => [w * r, y * r, tone]), 12);
    ring([[0, 0, shadow], [0.53, 0, shadow], [0.66, 0.26, frost], [0.61, 0.62, frost], [0.47, 1.06, frost],
      [0.38, 1.21, shadow], [0.493, 1.46, frost], [0.49, 1.71, frost], [0.29, 1.98, shadow], [0, 2, frost]]);
    ring([[0.4, 1.05, yarn], [0.501, 1.09, yarn], [0.485, 1.23, yarn], [0.36, 1.28, yarn]]);
    box(0.224, 0.816, 0.52, 0.099, 0.355, 0.064, yarn, 0.12);
    for (const side of [-1, 1]) {
      box(side * 0.68, 1.064, 0, 0.272, 0.037, 0.047, iron, side * 0.62);
      box(side * 0.79, 1.24, 0, 0.031, 0.118, 0.035, iron, side * 0.21);
      box(side * 0.174, 1.65, 0.446, 0.04, 0.048, 0.041, black);
      box(side * 0.12, 1.399, 0.465, 0.026, 0.024, 0.027, black);
    }
    round(s, x, r * 1.53, z + r * 0.458, [[0.072 * r, 0, rgb(0xf9922e)], [0, 0.294 * r, rgb(0xd9571c)]], 6,
      new THREE.Matrix4().makeRotationX(Math.PI / 2));
    for (const y of [0.38, 0.615, 0.85]) box(0, y, 0.705 - 0.19 * y, 0.035, 0.038, 0.036, iron);
    if (cap) ring([[0.46, 1.774, shadow], [0.499, 1.87, frost], [0.447, 1.92, rgb(0x507851)],
      [0.344, 2.12, rgb(0x577c57)], [0.086, 2.23, frost], [0.13, 2.36, frost], [0, 2.44, frost]]);
    else ring([[0.56, 1.828, iron], [0.56, 1.916, black], [0.37, 1.917, redSilk], [0.37, 2.04, redSilk],
      [0.417, 2.31, iron], [0.413, 2.37, frost], [0, 2.37, frost]]);
  }
}

function diningChair(s, pose, [dark, wood, trim]) {
  const yaw = new THREE.Matrix4().makeRotationY(pose);
  const box = (x, y, z, w, h, d, color) => {
    const p = new THREE.Vector3(x, y, z).applyMatrix4(yaw);
    s.beam(p.toArray(), [w, h, d], color, yaw);
  };
  for (const side of [-1, 1]) {
    box(side * 0.36, 0.285, 0.32, 0.046, 0.285, 0.046, wood);
    box(side * 0.36, 0.621, -0.33, 0.048, 0.621, 0.05, wood);
    box(side * 0.36, 0.23, 0, 0.024, 0.026, 0.32, dark);
  }
  box(0, 0.545, 0, 0.415, 0.05, 0.39, wood);
  box(0, 0.613, 0.032, 0.35, 0.037, 0.316, rgb(0xaf814c));
  for (let i = -4; i <= 4; i++) box(0.076 * i, 0.65, 0.032, 0.014, 0.004, 0.307, rgb(0xca995b));
  box(0, 0.946, -0.33, 0.33, 0.056, 0.04, trim);
  box(0, 1.18, -0.33, 0.439, 0.076, 0.065, wood);
}

export function buildScenery(s, { style, wide, deep, pose }, colors) {
  const [dark, wood, trim] = colors, X = wide - 0.061, Z = deep - 0.058;
  const box = (...args) => s.beam(...args);
  const surface = scenerySurface(style);
  if (style === 'wardBed' || style === 'ruinedBed') bed(s, style, 0.55, 1.17, colors);
  else if (Object.hasOwn(bedcovers, style)) bed(s, style, X, Z, colors);
  else if (Object.hasOwn(fixture, style)) fixture[style](s, pose, round, colors);
  else if (Object.hasOwn(interior, style)) interior[style](s, pose, round, colors);
  else if (Object.hasOwn(fieldModels, style)) fieldModels[style](s, pose, round, colors);
  else if (Object.hasOwn(botanicalModels, style)) botanicalModels[style](s, pose, round);
  else if (Object.hasOwn(groveModels, style)) groveModels[style](s, pose, round);
  else if (Object.hasOwn(squareModels, style)) squareModels[style](s, wide);
  else if (Object.hasOwn(districtModels, style)) districtModels[style](s, wide);
  else if (Object.hasOwn(heartModels, style)) heartModels[style](s, round, pose, style);
  else if (Object.hasOwn(mountainModels, style)) mountainModels[style](s, round, pose, style);
  else if (Object.hasOwn(yardModels, style)) yardModels[style](s, pose, round, style);
  else if (Object.hasOwn(coastalModels, style)) coastalModels[style](s, round, X, pose);
  else if (Object.hasOwn(dioramaModels, style)) dioramaModels[style](s, round, pose);
  else if (['gardenRail', 'flowerRail', 'gardenReturn', 'gateRail'].includes(style)) gardenFence(s, style, pose);
  else if (Object.hasOwn(fairModels, style)) fairModels[style](s, round, style, pose, X, Z);
  else if (Object.hasOwn(wardModels, style)) wardModels[style](s, round, style);
  else if (Object.hasOwn(palaceModels, style)) palaceModels[style](s, round, pose, deep);
  else if (Object.hasOwn(memorialModels, style)) memorialModels[style](s, round, pose, style);
  else if (Object.hasOwn(vaultModels, style)) vaultModels[style](s, round, pose, style);
  else if (Object.hasOwn(silkModels, style)) silkModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(autumnModels, style)) autumnModels[style](s, round, pose);
  else if (Object.hasOwn(shipModels, style)) shipModels[style](s, round, wide, pose, style, deep);
  else if (Object.hasOwn(commonModels, style)) commonModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(cryptModels, style)) cryptModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(interiorModels, style)) interiorModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(millModels, style)) millModels[style](s, round, pose);
  else if (Object.hasOwn(campModels, style)) campModels[style](s, round, pose);
  else if (Object.hasOwn(castletownModels, style)) castletownModels[style](s, round, pose);
  else if (Object.hasOwn(clinicModels, style)) clinicModels[style](s, round, pose, style, deep);
  else if (Object.hasOwn(infirmaryModels, style)) infirmaryModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(queenModels, style)) queenModels[style](s, round, pose, style);
  else if (Object.hasOwn(snowfieldModels, style)) snowfieldModels[style](s, round, pose);
  else if (Object.hasOwn(manorModels, style)) manorModels[style](s, round, pose);
  else if (Object.hasOwn(insideModels, style)) insideModels[style](s, round, pose);
  else if (Object.hasOwn(regalModels, style)) regalModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(quadModels, style)) quadModels[style](s, round, pose);
  else if (Object.hasOwn(foundryModels, style)) foundryModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(botanicModels, style)) botanicModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(officeModels, style)) officeModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(seasideModels, style)) seasideModels[style](s, wide, deep, pose);
  else if (Object.hasOwn(courtModels, style)) courtModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(streetModels, style)) streetModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(railwayModels, style)) railwayModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(outsideSmallModels, style)) outsideSmallModels[style](s, round, pose, wide, deep);
  else if (style === 'rampartTower') rampartTower(s, round, pose);
  else if (Object.hasOwn(boroughModels, style)) boroughModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(treatsModels, style)) treatsModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(phantomModels, style)) phantomModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(pageantModels, style)) pageantModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(depthsModels, style)) depthsModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(nurseryModels, style)) nurseryModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(marinaModels, style)) marinaModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(spireModels, style)) spireModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(frostlineModels, style)) frostlineModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(entertainModels, style)) entertainModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(cavernsModels, style)) cavernsModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(heartwayModels, style)) heartwayModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(giantModels, style)) giantModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(academyModels, style)) academyModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(wildwoodModels, style)) wildwoodModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(sweetModels, style)) sweetModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(tavernModels, style)) tavernModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(thicketModels, style)) thicketModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(expressModels, style)) expressModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(gourdModels, style)) gourdModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(lodgingModels, style)) lodgingModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(coveModels, style)) coveModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(folioModels, style)) folioModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(bowerModels, style)) bowerModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(azureModels, style)) azureModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(oysterModels, style)) oysterModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(hearthModels, style)) hearthModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(riponModels, style)) riponModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(starlightModels, style)) starlightModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(loggiaModels, style)) loggiaModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(terraceModels, style)) terraceModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(cobaltModels, style)) cobaltModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(giftModels, style)) giftModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(carnivalModels, style)) carnivalModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(seaTempleModels, style)) seaTempleModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(lamentModels, style)) lamentModels[style](s, round, pose, wide, deep);
  else if (Object.hasOwn(outskirtsModels, style)) outskirtsModels[style](s, round, pose, wide, deep);
  else if (style === 'quadArch') winterArch(s, false, false);
  else if (Object.hasOwn(hallModels, style)) hallModels[style](s, round, pose, style);
  else if (Object.hasOwn(cabinModels, style)) cabinModels[style](s, round, wide, deep, pose);
  else if (spores.has(style)) forestMushroom(s, round, spores.get(style), pose || 1);
  else if (Object.hasOwn(reefModel, style)) reefModel[style](s, pose, round, wide, deep);
  else if (style === 'snowSpan' || style === 'snowWalk') {
    const narrow = style === 'snowWalk', length = narrow ? 2.25 : 3, half = narrow ? 0.75 : 2.25;
    for (let j = 0; j < (narrow ? 12 : 16); j++)
      box([0, 0.227, 0.1875 - length + j * 0.375], [half, 0.087, 0.185], j % 3 ? wood : trim);
    for (const side of [-1, 1]) {
      const x = side * (half - 0.134);
      box([x, 0.08, 0], [0.121, 0.08, length + 0.044], dark);
      box([x, 0.351, 0], [0.127, 0.053, length], shadow);
      box([x, 0.409, 0], [0.123, 0.023, length], frost);
      for (let z = 0.75 - length; z < length; z += 1.5)
        box([x, 0.23, z], [0.136, 0.209, 0.063], iron);
    }
  }
  else if (style === 'collegeGate') winterArch(s, true, false);
  else if (clockworkStyle(style)) clockwork(s, style, pose, round);
  else if (style === 'axleStand') axleStand(s, pose, round);
  else if (style === 'winterArch' || style === 'winterGate') winterArch(s, style === 'winterGate');
  else if (style === 'palaceGate') palaceGate(s);
  else if (style.endsWith('Statue')) monument(s, style, round);
  else if (style === 'logChapel') chapel(s, round, colors);
  else if (style === 'hauntedMirror' || style === 'emptyMirror') standingMirror(s, style === 'hauntedMirror', round);
  else if (style === 'gateBell') gateBell(s, X);
  else if (style === 'winterTent') winterTent(s, round);
  else if (style === 'festiveFir') festiveFir(s, round);
  else if (['potteryCart', 'snowCart', 'frostRack', 'frostPlanter', 'snowSack', 'goldBloom', 'boxLeaf', 'snowBloom', 'snowShrub',
    'snowCabinet', 'snowJar', 'snowBasin', 'snowCask', 'snowCage', 'winterNotice', 'brokenCrate',
    'brokenCask', 'frostCrate', 'frostStump'].includes(style)) winterYard(s, style, pose, round, colors);
  else if (style === 'iceBear' || style === 'iceStag' || style === 'iceGnome') sculpture(s, style, round);
  else if (style === 'igloo') {
    for (let j = 0; j < 6; j++) {
      const step = 0.374, y = step * j, radius = v => 1.69 * Math.sqrt(Math.max(0, 1 - (v / 2.27) ** 2));
      round(s, 0, y, -0.37, [[0, 0, shadow], [radius(y), 0, shadow], [radius(y) + 0.03, 0.044, frost],
        [radius(y + step) + 0.03, step - 0.028, frost], [radius(y + step), step, shadow], [0, step, frost]],
        12, new THREE.Matrix4().makeRotationY((j % 2) * Math.PI / 12));
    }
    const out = new THREE.Matrix4().makeRotationX(Math.PI / 2);
    round(s, 0, 0.496, 0.894, [[0.54, 0, shadow], [0.496, 0.69, frost], [0.39, 0.69, shadow],
      [0.35, 0.61, black], [0, 0.61, black]], 12, out);
    for (const sign of [-1, 1]) {
      const side = new THREE.Matrix4().makeRotationY(sign * 0.92);
      round(s, 1.046 * sign, 1.162, 0.426, [[0.318, 0, slate], [0.27, 0.259, shadow], [0.198, 0.264, brass],
        [0, 0.27, gold]], 10, side.clone().multiply(out));
      box([sign * 1.274, 1.162, 0.601], [0.021, 0.209, 0.02], iron, side);
      box([sign * 1.274, 1.162, 0.601], [0.211, 0.02, 0.02], iron, side);
    }
  }
  else if (style === 'snowBank') {
    // A low wind lip. Adjacent sections meet, but each has closed ends
    // where the next section can be cut out of the shoreline.
    box([0, 0.106, 0], [wide, 0.105, Z], shadow);
    box([0, 0.258, -0.14], [wide, 0.105, Z * 0.79], frost);
    box([0, 0.214, 0.467], [wide, 0.061, 0.255], frost, new THREE.Matrix4().makeRotationX(0.49));
    box([-0.114, 0.36, -0.066], [X * 0.87, 0.057, 0.413], frost, turn(-0.053));
  } else if (style === 'candyCane') {
    const sugar = rgb(0xffebda);
    for (let j = 0; j < 8; j++) box([0, 0.127 + j * 0.254, 0], [0.151, 0.128, 0.15], j % 2 ? redSilk : sugar);
    for (let j = 0; j < 10; j++) {
      const a = (j + 0.5) * Math.PI / 10;
      box([0.39 - 0.39 * Math.cos(a), 2.032 + 0.39 * Math.sin(a), 0], [0.151, 0.089, 0.15],
        j % 4 < 2 ? sugar : redSilk, turn(-a));
    }
    round(s, 0, 0, 0, [[0.54, 0, shadow], [0.493, 0.135, frost], [0.084, 0.26, frost]], 10);
  }
  else if (['snowCap', 'snowHat', 'snowPair', 'snowTrio'].includes(style)) winterFigures(s, style);
  else if (style === 'pod' || style === 'brokenPod') nightmarePod(s, style === 'brokenPod', X, Z);
  else if (style === 'amberHeart') amberHeart(s);
  else if (style === 'sealTable') {
    const jade = rgb(0x456456), edge = rgb(0x838d66), tablet = rgb(0xb8b392);
    for (const side of [-1, 1]) {
      box([side * 0.975, 0.51, 0], [0.292, 0.51, 0.49], jade);
      box([side * 0.975, 0.106, 0], [0.357, 0.106, 0.572], edge);
    }
    box([0, 0.81, 0], [1.29, 0.162, 0.518], jade);
    box([0, 1.024, 0], [X, 0.082, Z], edge);
    box([0, 1.137, 0], [X - 0.099, 0.04, Z - 0.078], tablet);
    for (const r of [0.37, 0.48]) round(s, 0, 1.177, 0,
      [[r, 0, jade], [r, 0.025, jade], [r - 0.036, 0.025, jade], [r - 0.036, 0, jade]], 18);
    for (let i = 0; i < 3; i++) box([0, 1.19, 0], [0.346, 0.012, 0.021], jade, new THREE.Matrix4().makeRotationY(i * Math.PI / 3));
  }
  else if (style === 'stoneSlab') {
    const marble = rgb(0xb4a689), base = rgb(0x446457);
    box([0, 0.13, 0], [X, 0.13, Z], base);
    box([0, 0.4, 0], [X - 0.08, 0.14, Z - 0.06], slate);
    box([0, 0.57, 0], [X, 0.05, Z], base);
    box([0, 0.686, 0], [X - 0.175, 0.075, Z - 0.115], marble);
    for (const i of [-1, 1]) {
      box([i * (X - 0.2), 0.748, 0], [0.029, 0.04, Z - 0.107], stone);
      box([0, 0.75, i * (Z - 0.14)], [X - 0.19, 0.04, 0.03], stone);
    }
  }
  else if (style === 'seaChair' || style === 'regalDiningChair') diningChair(s, pose, colors);
  else if (['sideTable', 'candleTable', 'seaTable'].includes(style)) {
    const r = style === 'seaTable' ? Math.min(1.31, X) : 0.57;
    round(s, 0, 0, 0, [[0, 0, dark], [0.37, 0, dark], [0.32, 0.1, wood], [0.105, 0.18, dark],
      [0.086, 0.62, wood], [0.29, 0.73, dark], [r, 0.74, dark], [r, 0.824, wood], [r - 0.04, 0.85, trim], [0, 0.85, wood]], 20);
    if (style === 'candleTable') for (const x of [-0.15, 0.15]) {
      round(s, x, 0.85, 0, [[0.087, 0, brass], [0.046, 0.04, ivory], [0.046, 0.24, ivory], [0, 0.24, ivory]], 8);
    }
  } else if (style === 'seaLamp') {
    round(s, 0, 0, 0, [[0, 0, dark], [0.3, 0, dark], [0.28, 0.07, brass], [0.055, 0.18, wood],
      [0.04, 1.34, wood], [0.34, 1.34, brass], [0.34, 1.38, ivory], [0.235, 1.78, ivory],
      [0.233, 1.8, brass], [0, 1.8, ivory]], 14);
  }
  else if (['books', 'openBook', 'bookPile', 'bookTower', 'scrolls'].includes(style)) readingRoom(s, style, colors, pose);
  else if (['iceChest', 'iceBlock', 'fishBin', 'grill', 'shellTray', 'lobsterTray', 'fishPlatter'].includes(style)) fishCounter(s, style, colors, deep);
  else if (['bookcase', 'cupboard', 'bottles', 'drawers', 'wardrobe'].includes(style)) cabinet(s, style, X, colors);
  else if (['bars', 'ironFence', 'gate'].includes(style)) fence(s, style, wide);
  else if (['chest', 'giltChest', 'blueChest', 'steelChest', 'scarletChest', 'snowChest', 'frozenChest'].includes(style))
    chest(s, pose, colors, style);
  else if (fungi.has(style)) mushroom(s, style, pose, round);
  else if (style === 'lemonTree') lemonTree(s, round, colors);
  else if (style === 'blackTeaSet' || style === 'whiteTeaSet') teaSet(s, style === 'whiteTeaSet', round);
  else if (style === 'ruinedWell') ruinedWell(s, round);
  else if (['snowLantern', 'blueBrazier', 'semaphore'].includes(style)) signalPost(s, style, round, wood);
  else if (style === 'wagon') wagon(s, colors);
  else if (style === 'parasol') parasol(s, wood);
  else if (style === 'picket' || style === 'snowRail') {
    if (style === 'snowRail') box([0, 1.836, 0], [wide, 0.033, 0.086], frost);
    for (const y of [0.19, 1.46, 1.77]) box([0, y, 0], [wide, 0.041, 0.067], iron);
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.3;
      box([x, 0.983, 0], [0.028, 0.983, 0.031], iron);
      round(s, x, 1.87, 0, [[0.035, 0, steel], [0.088, 0.097, iron], [0, 0.32, iron]], 4);
      box([x, 1.46, 0], [0.051, 0.051, 0.071], steel, turn(Math.PI / 4));
      if (style === 'snowRail') {
        round(s, x, 2.063, 0, [[0.071, 0, shadow], [0.042, 0.116, frost], [0, 0.148, frost]], 5);
        box([x + 0.05, 1.76, 0.078], [0.013, i % 2 ? 0.13 : 0.073, 0.012], shadow);
      }
    }
  } else if (style === 'finial' || style === 'snowPier') {
    box([0, 1.24, 0], [0.25, 1.24, 0.25], stone);
    for (const y of [0.15, 2.4]) box([0, y, 0], [0.34, 0.15, 0.34], slate);
    for (const y of [0.323, 2.239]) box([0, y, 0], [0.3, 0.044, 0.3], ivory);
    for (const side of [-1, 1]) for (const y of [0.19, 1.46, 1.77])
      box([side * (wide + 0.25) / 2, y, 0], [(wide - 0.25) / 2, 0.041, 0.067], iron);
    round(s, 0, 2.54, 0, [[0.39, 0, stone], [0.11, 0.46, stone], [0.14, 0.55, slate], [0, 0.82, stone]], 6);
    if (style === 'snowPier') {
      box([0, 2.577, 0], [0.353, 0.043, 0.353], frost);
      round(s, 0, 2.97, 0, [[0.16, 0, shadow], [0.148, 0.144, frost], [0, 0.441, frost]], 6);
    }
  } else if (['headstone', 'crossMarker', 'snowGrave', 'snowCross', 'quadTablet', 'quadCross'].includes(style)) {
    const snow = style === 'snowGrave' || style === 'snowCross';
    box([0, 0.11, 0], [0.56, 0.11, 0.286], slate);
    const cross = style === 'crossMarker' || style === 'snowCross' || style === 'quadCross';
    if (snow) {
      box([0, 0.23, 0], [0.569, 0.041, 0.298], frost);
      box([0, cross ? 1.367 : 1.542, 0], [cross ? 0.131 : 0.303, 0.044, 0.138], frost);
      if (cross) {
        for (const x of [-0.286, 0.286]) box([x, 1.134, 0], [0.185, 0.04, 0.136], frost);
        box([0, 1, 0], [0.101, 0.101, 0.137], slate, turn(Math.PI / 4));
      } else {
        for (const sign of [-1, 1]) box([sign * 0.382, 1.437, 0], [0.147, 0.043, 0.135], frost, turn(-sign * 0.65));
      }
    }
    box([0, 0.762, 0], [cross ? 0.107 : 0.45, 0.579, 0.112], stone);
    if (cross) box([0, 1, 0], [0.451, 0.106, 0.116], stone);
    else {
      for (let j = 0; j < 3; j++) box([0, 1.36 + j * 0.064, 0], [0.417 - j * 0.075, 0.034, 0.113], stone);
      box([0, 0.85, 0.115], [0.319, 0.36, 0.012], slate);
      for (const y of [0.69, 0.79, 0.89]) box([0, y, 0.13], [y * 0.25, 0.012, 0.011], stone);
    }
  }
  else if (['bear', 'blueDoll', 'fallenDoll'].includes(style)) toy(s, style, pose);
  else if (style === 'wine') {
    const glass = rgb(0x822339);
    const paired = pose >= 8 && pose <= 11;
    const count = paired ? (pose === 11 ? 0 : 1) : pose === 25 ? 1 : pose === 26 ? 2 : 3;
    const shift = pose === 9 || pose === 11 ? 0.189 : -0.189;
    if (paired) round(s, -shift, 0, 0, [[0, 0, steel], [0.105, 0, steel], [0.03, 0.04, steel],
      [0.028, 0.18, steel], [0.12, 0.25, ivory], [0.12, 0.373, ivory], [0.1, 0.373, steel],
      [0.09, 0.325, glass], [0, 0.325, glass]], 10);
    for (let j = 0; j < count; j++) {
      const i = j - (count - 1) / 2;
      round(s, paired ? shift : 0.332 * i, 0, count < 3 ? 0 : i ? -0.132 : 0.138, [[0, 0, black], [0.141, 0, black], [0.147, 0.09, glass],
        [0.148, 0.127, ivory], [0.148, 0.319, ivory], [0.147, 0.36, glass], [0.069, 0.45, glass],
        [0.069, 0.591, glass], [0.078, 0.603, brass], [0, 0.64, brass]], 8);
    }
  } else if (style === 'bullion') {
    for (let i = -1; i <= 1; i++) {
      box([i * 0.357, 0.104, 0], [0.171, 0.104, 0.469], brass);
      box([i * 0.357, 0.221, 0], [0.138, 0.029, 0.442], gold);
    }
  } else if (style === 'mossWall') {
    for (let j = 0; j < 10; j++) {
      const seam = (j % 2 ? 0.34 : -0.34) * wide;
      for (const side of [-1, 1]) {
        const w = (wide - side * seam) / 2;
        box([seam + side * w, j * 0.424 + 0.21, 0], [w - 0.003, 0.21, 0.42],
          rgb((j + side) % 3 ? 0x537675 : 0x627f75));
      }
    }
    box([0, 4.329, 0], [wide, 0.089, 0.516], rgb(0x92b4aa));
  } else if (style === 'cannon') cannon(s, pose, colors);
  else if (style === 'lever') {
    box([0, 0.089, 0], [0.491, 0.089, 0.333], iron);
    box([0, 0.178, 0], [0.35, 0.014, 0.064], black);
    const a = pose * 0.61;
    box([-0.416 * Math.sin(a), 0.152 + 0.416 * Math.cos(a), 0], [0.046, 0.416, 0.046], steel, turn(a));
    box([-0.814 * Math.sin(a), 0.152 + 0.814 * Math.cos(a), 0], [0.079, 0.08, 0.19], brass, turn(a));
  } else if (style === 'snowPillar' || style === 'brokenPillar') {
    const snowy = style === 'snowPillar', high = snowy ? 2.42 : 0.83;
    const base = snowy ? slate : rgb(0x50563f), rib = snowy ? rgb(0xaab7bc) : rgb(0x788156);
    for (const d of [0, 0.155]) box([0, 0.082 + d, 0], [0.59 - d, 0.082, 0.59 - d], d ? rib : base);
    box([0, high / 2 + 0.14, 0], [0.38, high / 2 - 0.14, 0.38], base);
    for (const a of [-1, 1]) for (const b of [-1, 1])
      box([a * 0.38, high / 2 + 0.14, b * 0.38], [0.075, high / 2 - 0.14, 0.075], rib);
    if (snowy) {
      box([0, high, 0], [0.58, 0.14, 0.58], steel);
      box([0, high + 0.19, 0], [0.6, 0.095, 0.6], frost);
      for (const side of [-1, 1]) for (let i = -2; i <= 2; i++) {
        const r = 0.066 + Math.abs(i - side) * 0.036;
        round(s, i * 0.193, high + 0.1, side * 0.58, [[0, -r * 2, steel], [0.062, 0, frost]], 6);
      }
    } else {
      box([-0.2, high + 0.046, 0], [0.20, 0.11, 0.37], rib, turn(-0.28));
      box([0.22, high, 0.11], [0.15, 0.09, 0.205], base, turn(0.41));
    }
  } else if (style === 'towerPillar' || style === 'castlePillar') {
    const pale = style === 'castlePillar', length = pale ? 4.2 : 5.67;
    const base = rgb(pale ? 0x7c704d : 0x35312c), edge = rgb(pale ? 0xcebb8b : 0x796952);
    const face = rgb(pale ? 0xb4a372 : 0x524a3d);
    round(s, 0, 0, 0, [[0, 0, base], [0.56, 0, base], [0.56, 0.21, face], [0.49, 0.29, edge],
      [0.49, 0.378, base], [0.454, 0.402, face], [0.454, length - 0.43, face],
      [0.51, length - 0.34, edge], [0.51, length - 0.26, face], [0.595, length - 0.18, base],
      [0.595, length, edge], [0, length, face]], 10);
    for (let j = 1; j < (pale ? 3 : 4); j++) {
      const h = length * j / (pale ? 3 : 4);
      round(s, 0, h, 0, [[0.447, -0.117, base], [0.51, -0.074, base], [0.51, 0.033, face],
        [0.523, 0.057, edge], [0.523, 0.084, edge], [0.447, 0.126, base]], 10);
    }
    for (let j = 0; j < 10; j++) {
      const a = j * Math.PI / 5;
      box([0.448 * Math.sin(a), length / 2, 0.448 * Math.cos(a)], [0.046, length / 2 - 0.37, 0.026],
        base, new THREE.Matrix4().makeRotationY(a));
    }
  } else if (['ironPost', 'fencePost', 'pillar', 'mossPillar'].includes(style)) {
    const post = surface === 'metal', h = post ? 1.54 : style === 'mossPillar' ? 3.35 : 2.69;
    const r = post ? 0.25 : 0.48, mid = post ? iron : style === 'mossPillar' ? rgb(0x6a8263) : stone;
    for (const y of [0.14, h - 0.14]) {
      box([0, y, 0], [r + 0.12, 0.14, r + 0.12], post ? black : slate);
      box([0, y + 0.066, 0], [r + 0.143, 0.031, r + 0.143], mid);
    }
    round(s, 0, 0, 0, [[r, 0.228, mid], [r, h - 0.228, mid]], post ? 6 : 12);
    for (const y of [0.31, h - 0.31]) box([0, y, 0], [r + 0.05, 0.049, r + 0.05], steel);
  } else if (style === 'lamp' || style === 'tripleLamp' || style === 'winterLamp' || style === 'parkLantern' || style === 'quadLamp') {
    if (style === 'quadLamp') {
      round(s, 0, 0, 0, [[0.56, 0, slate], [0.56, 0.15, stone], [0.47, 0.25, slate], [0.15, 0.28, stone]], 10);
      for (const sign of [-1, 1]) for (const v of [-1, 1])
        box([sign * 0.16, 1.92 + v * 0.19, 0], [0.038, 0.256, 0.039], iron, turn(sign * v * 0.67));
    }
    if (style === 'winterLamp') {
      round(s, 0, 0, 0, [[0.578, 0, slate], [0.578, 0.31, stone], [0.621, 0.347, shadow],
        [0.562, 0.446, frost], [0.141, 0.47, frost]], 10);
      for (const sign of [-1, 1]) {
        box([sign * 0.158, 1.898, 0], [0.042, 0.254, 0.032], iron, turn(sign * 0.54));
        box([sign * 0.158, 1.504, 0], [0.042, 0.254, 0.032], iron, turn(-sign * 0.54));
      }
      round(s, 0, 2.957, 0, [[0.378, 0, shadow], [0.323, 0.087, frost], [0.045, 0.293, frost]], 4,
        new THREE.Matrix4().makeRotationY(Math.PI / 4));
    }
    round(s, 0, 0, 0, [[0.32, 0, black], [0.32, 0.14, iron], [0.18, 0.21, steel], [0.091, 0.47, iron],
      [0.071, 2.16, iron], [0.14, 2.22, brass], [0.26, 2.36, black]], 8);
    const triple = style === 'tripleLamp', scale = triple ? 0.64 : 1;
    if (triple) box([0, 2.04, 0], [0.56, 0.036, 0.04], black);
    for (const u of triple ? [-0.49, 0, 0.49] : [0]) {
      const bottom = u ? 2.08 : 2.36;
      if (u) box([u * 0.5, 1.88, 0], [0.288, 0.026, 0.026], iron, turn(Math.sign(u) * 0.58));
      box([u, bottom + 0.265, 0], [0.19 * scale, 0.263, 0.19 * scale], rgb(0xffd88b));
      for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) box([u + x * scale, bottom + 0.262, z * scale], [0.021, 0.28, 0.021], iron);
      for (const y of [bottom, bottom + 0.54]) box([u, y, 0], [0.266 * scale, 0.037, 0.266 * scale], black);
      round(s, u, bottom + 0.56, 0, [[0.37 * scale, 0, iron], [0.055, 0.245, black], [0, 0.34, brass]], 4, new THREE.Matrix4().makeRotationY(Math.PI / 4));
    }
  } else if (['crystal', 'crystalCluster', 'icePillar', 'prismBed', 'mineBlue', 'mineOrange', 'mineCyan', 'mineAmber'].includes(style)) crystal(s, style, pose);
  else if (['goldHeap', 'bronzeHeap', 'silverOre', 'ironOre', 'coins', 'rubble'].includes(style)) heap(s, style, X, Z);
  else if (style === 'snowSign') {
    for (const x of [-0.48, 0.48]) box([x, 0.71, 0], [0.06, 0.71, 0.064], wood);
    for (let j = 0; j < 6; j++) box([0.18 * j - 0.45, 1.06, 0], [0.088, 0.29, 0.082], ivory);
    for (const y of [0.74, 1.38]) box([0, y, 0], [0.61, 0.05, 0.114], wood);
    box([0, 1.46, 0], [0.62, 0.04, 0.125], rgb(0xe3efff));
  } else if (style === 'openWell') {
    // Three staggered courses and a projecting coping. The dark water
    // belongs to the well, never to the map's water simulation.
    round(s, 0, 0, 0, [[0, 0, black], [1.03, 0, slate], [1.03, 1.06, slate], [0.83, 1.06, slate],
      [0.83, 0.09, black], [0, 0.09, rgb(0x17212a)]], 28);
    for (let j = 0; j < 4; j++) for (let i = 0; i < 14; i++) {
      const a = (i + j / 2) * Math.PI / 7;
      const tint = rgb([0x687274, 0x899497, 0x545e64, 0x71797b][(i + j) % 4]);
      if (j === 3) tint.lerp(ivory, 0.47);
      box([0.968 * Math.cos(a), 0.143 + 0.285 * j, -0.968 * Math.sin(a)],
        [j === 3 ? 0.226 : 0.167, 0.14, 0.205], tint, new THREE.Matrix4().makeRotationY(a));
    }
  } else if (style.startsWith('elixir')) {
    const liquid = rgb(style === 'elixirRuby' ? 0x9a2b34 : 0x89b4bb);
    const glass = liquid.clone().lerp(ivory, 0.52), broken = style === 'elixirBroken';
    const ring = (h, u) => round(s, 0, h, 0, [[0, 0, slate], [0.5, 0, iron], [0.559, u * 0.072, steel],
      [0.548, u * 0.19, stone], [0.484, u * 0.238, iron], [0, u * 0.238, slate]], 16);
    ring(0, 1);
    if (!broken) ring(2.43, 1);
    const at = (i, h, r = 0.465) => [r * Math.cos(i * Math.PI / 8), h, r * Math.sin(i * Math.PI / 8)];
    const top = i => broken ? 0.41 + [0.16, 0.72, 0, 0.41, 0.32, 1.06, 0.67, 0.54][i % 8] : 2.435;
    for (let i = 0; i < 16; i++) {
      const a = at(i, 0.23), b = at(i, top(i)), c = at(i + 1, top(i + 1)), d = at(i + 1, 0.23);
      const tint = broken || i % 7 === 1 ? glass : liquid;
      s.tri(a, b, c, tint); s.tri(a, c, d, tint);
      if (broken) {
        const l = at(i, top(i), 0.419), m = at(i + 1, top(i + 1), 0.419);
        s.tri(b, l, m, ivory); s.tri(b, m, c, ivory);
        s.tri(l, a, d, slate); s.tri(l, d, m, slate);
      }
    }
  } else if (style === 'snowWell') {
    round(s, 0, 0, 0, [[0.58, 0, slate], [0.58, 0.56, stone], [0.65, 0.59, slate],
      [0.65, 0.71, stone], [0.63, 0.78, rgb(0xe3efff)], [0.44, 0.78, rgb(0xf6faff)],
      [0.44, 0.71, slate], [0.44, 0.1, black], [0, 0.1, black]], 16);
  } else if (style === 'snowman') {
    const snow = rgb(0xf4f7ff), shade = rgb(0xbfcbd6);
    round(s, 0, 0, 0, [[0.44, 0, shade], [0.612, 0.24, snow], [0.66, 0.5, snow], [0.54, 0.85, snow],
      [0.31, 1.02, shade], [0.47, 1.19, snow], [0.511, 1.47, snow], [0.381, 1.73, snow], [0, 1.87, snow]]);
    if (pose !== 8) for (const x of [-0.184, 0.184]) box([x, 1.49, 0.467], [0.042, 0.056, 0.05], black);
    if (!pose || pose === 4) round(s, 0, 1.38, 0.47, [[0.071, 0, rgb(0xce551a)], [0, 0.31, rgb(0xf49845)]],
      7, new THREE.Matrix4().makeRotationX(Math.PI / 2));
    for (const y of [0.41, 0.66, 0.84]) box([0, y, 0.67 - Math.abs(y - 0.49) * 0.31], [0.036, 0.04, 0.032], black);
  } else if (style === 'shrine') {
    box([0, 0.148, 0], [0.618, 0.148, 0.58], slate);
    round(s, 0, 0, 0, [[0.575, 0.253, stone], [0.558, 0.364, stone], [0.407, 0.432, slate],
      [0.298, 1.479, stone], [0.362, 1.66, slate], [0.295, 1.96, stone], [0, 2.142, slate]]);
    box([0, 1.714, 0.304], [0.155, 0.164, 0.036], black);
    for (const side of [-1, 1]) box([side * 0.283, 1.23, 0.207], [0.111, 0.34, 0.124], slate, turn(-side * 0.42));
    box([0, 1.165, 0.448], [0.263, 0.046, 0.111], stone);
  } else if (style === 'wellRoof') {
    round(s, 0, 0, 0, [[1.12, 0, slate], [1.117, 0.88, stone], [1.202, 0.92, slate], [1.202, 1.061, stone],
      [0.82, 1.061, stone], [0.82, 0.09, black], [0, 0.09, black]], 16);
    for (const side of [-1, 1]) {
      box([side * 1.063, 1.28, 0], [0.103, 1.28, 0.1], wood);
      box([0, 2.45, side * 0.423], [X, 0.083, 0.505], dark, new THREE.Matrix4().makeRotationX(side * 0.493));
    }
    box([0, 1.896, 0], [1.247, 0.084, 0.084], trim);
    box([0, 1.026, 0], [0.02, 0.866, 0.02], brass);
  } else if (style === 'grandPiano' || style === 'organ') {
    keyboard(s, style === 'organ', X, Z);
  } else if (style === 'coffin') {
    const red = rgb(0x742944);
    for (const sign of [-1, 1]) box([sign * 0.247, 0.958, 0], [0.251, 0.94, 0.228], red, turn(-sign * 0.06));
    box([0, 1.316, 0.24], [0.05, 0.39, 0.036], brass);
    box([0, 1.464, 0.24], [0.248, 0.049, 0.036], brass);
  } else if (style === 'fallenLog') {
    round(s, 0, 0.401, 0, [[0, -X, trim], [0.34, -X, trim], [0.41, -X, dark],
      [0.383, X, wood], [0.323, X, trim], [0, X, trim]], 10, turn(Math.PI / 2));
    box([0.27, 0.796, 0], [0.08, 0.211, 0.088], dark, turn(-0.57));
  } else if (style === 'sackPile' || style === 'hay' || style === 'wheat') {
    const straw = style !== 'sackPile', body = straw ? rgb(0xc8a649) : rgb(0xb89463), n = wide > 1 ? 2 : 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) {
      const x = (i - (n - 1) / 2) * 1.23;
      round(s, x, j * 0.72, 0, [[0.422, 0, dark], [0.592, 0.16, body], [0.61, 0.34, body],
        [0.62, 0.37, wood], [0.62, 0.41, wood], [0.578, 0.47, body], [0.48, 0.694, body], [0, 0.744, trim]], 10);
    }
  } else if (style === 'jar' || style === 'coveredJar') {
    round(s, 0, 0, 0, [[0, 0, dark], [0.29, 0, wood], [0.479, 0.53, trim], [0.401, 0.74, wood],
      [0.236, 0.874, dark], [0.28, 0.92, trim], [0.225, 0.97, trim], [0.21, 0.809, dark], [0, 0.778, black]]);
    if (style === 'coveredJar') box([0, 0.959, 0], [0.24, 0.048, 0.239], ivory);
  } else if (style === 'shipBunk') {
    const end = pose === 229 || pose === 110 ? 1 : -1;
    for (const d of [-1, 1]) {
      for (const j of [-1, 1]) box([1.303 * d, 0.438, 0.553 * j], [0.065, 0.438, 0.066], wood);
      box([1.299 * d, 0.612, 0], [0.058, 0.185, 0.563], trim);
      box([0, 0.428, 0.557 * d], [1.28, 0.106, 0.058], wood);
    }
    box([0, 0.44, 0], [1.28, 0.07, 0.56], dark);
    box([0, 0.587, 0], [1.237, 0.108, 0.516], ivory);
    box([end * 0.895, 0.758, 0], [0.232, 0.071, 0.416], rgb(0xeee7d5));
    box([-end * 0.497, 0.652, 0], [0.714, 0.077, 0.54], rgb(pose === 110 ? 0x883554 : 0xb4ac95));
  } else if (style === 'shipDesk') {
    for (const d of [-1, 1]) {
      box([d * 0.519, 0.447, 0], [0.063, 0.447, 1.248], wood);
      box([0, 0.801, d * 1.218], [0.476, 0.093, 0.071], dark);
    }
    for (let i = -2; i <= 2; i++) box([i * 0.261, 0.934, 0], [0.127, 0.064, 1.344], wood);
    box([0.024, 1.003, -0.56], [0.41, 0.011, 0.625], rgb(0xd1ac68));
    box([0, 1.008, 1.231], [0.616, 0.052, 0.046], trim);
  } else if (style === 'holdCrate') {
    box([0, 0.604, 0], [0.607, 0.604, 0.607], dark);
    for (const sign of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        box([0, 0.604 + 0.228 * i, sign * 0.615], [0.593, 0.105, 0.024], wood);
        box([sign * 0.615, 0.604 + 0.228 * i, 0], [0.024, 0.105, 0.593], wood);
      }
      box([0, 0.613, sign * 0.662], [0.706, 0.064, 0.026], trim, turn(sign * 0.742));
      for (const d of [-1, 1]) {
        box([d * 0.605, 0.625, sign * 0.605], [0.066, 0.625, 0.066], trim);
        box([0, 0.629 + d * 0.559, sign * 0.632], [0.567, 0.059, 0.038], trim);
      }
    }
    for (let i = -2; i <= 2; i++) box([0.239 * i, 1.223, 0], [0.112, 0.025, 0.581], wood);
  } else if (style === 'lashedCask' || style === 'holdCask') {
    const lying = style === 'lashedCask';
    const hoops = [[0, -0.62, wood], [0.468, -0.62, wood], [0.486, -0.648, dark],
      [0.514, -0.648, iron], [0.518, -0.571, iron], [0.505, -0.568, wood],
      [0.568, -0.268, wood], [0.595, -0.257, steel], [0.602, -0.173, iron],
      [0.58, -0.167, wood], [0.591, 0, wood]];
    for (const z of !lying && deep > 2 ? [-1.384, 0, 1.384] : [0])
      round(s, 0, lying ? 0.645 : 0.648, z, hoops.concat(hoops.slice(0, -1).reverse().map(([r, h, c]) => [r, -h, c])),
      14, lying ? new THREE.Matrix4().makeRotationX(Math.PI / 2) : undefined);
    if (lying) for (const d of [-1, 1]) box([0, 0.095, d * 0.346], [0.622, 0.095, 0.091], trim);
  } else if (style === 'farmPail') {
    // The three frames are an empty pail, water and cut straw.
    const bottom = pose === 211 ? 0.698 : 0.14;
    const fill = pose === 211 ? rgb(0x6487a1) : dark;
    round(s, 0, 0, 0, [[0, 0, dark], [0.359, 0, dark], [0.386, 0.11, wood],
      [0.417, 0.121, iron], [0.42, 0.181, iron], [0.391, 0.19, wood],
      [0.451, 0.672, wood], [0.476, 0.679, iron], [0.482, 0.741, iron],
      [0.463, 0.784, trim], [0.408, 0.784, wood], [0.397, bottom, fill], [0, bottom, fill]], 14);
    if (pose === 212) {
      const stem = rgb(0xb99041), tip = rgb(0xe5be61);
      for (let j = 0; j < 17; j++) {
        const a = j * 2.4, r = 0.089 * Math.sqrt(j);
        const x = r * Math.cos(a), z = r * Math.sin(a), h = 1.017 + 0.123 * Math.sin(j * 3.75);
        s.beam([x, 0.678, z], [0.043, h - 0.678, 0.046], stem);
        s.beam([x, h, z], [0.056, 0.084, 0.053], tip);
      }
    }
  } else if (style === 'washTub') {
    round(s, 0, 0, 0, [[0, 0, dark], [0.479, 0, dark], [0.503, 0.081, iron],
      [0.515, 0.142, wood], [0.577, 0.433, wood], [0.62, 0.451, iron],
      [0.63, 0.511, iron], [0.623, 0.572, trim], [0.545, 0.572, wood],
      [0.521, 0.421, rgb(0x4c6675)], [0, 0.421, rgb(0x607f89)]], 16);
  } else if (style === 'openCask') {
    const blue = rgb(0x285172), rim = rgb(0x4c83a2);
    round(s, 0, 0, 0, [[0, 0, dark], [0.43, 0, blue], [0.48, 0.065, rim], [0.48, 0.11, blue],
      [0.48, 0.41, blue], [0.505, 0.42, rim], [0.505, 0.46, blue], [0.48, 0.48, blue],
      [0.48, 0.8, blue], [0.505, 0.81, rim], [0.505, 0.85, blue], [0.48, 0.87, blue],
      [0.48, 1.11, blue], [0.5, 1.13, rim], [0.5, 1.19, rim], [0.433, 1.19, blue],
      [0.428, 0.84, rgb(0x102537)], [0, 0.84, rgb(0x37627c)]], 14);
  } else if (['pail', 'basin', 'basket', 'planter'].includes(style)) {
    const r = style === 'basin' ? 0.574 : 0.462, h = style === 'basin' ? 0.413 : 0.746;
    round(s, 0, 0, 0, [[0, 0, dark], [r * 0.8, 0, dark], [r, h * 0.76, wood], [r + 0.024, h * 0.79, iron],
      [r + 0.024, h * 0.9, iron], [r, h, trim], [r - 0.063, h, trim], [r - 0.066, h * 0.36, dark], [0, h * 0.35, dark]]);
    if (style === 'planter' || style === 'basket') for (let k = 0; k < 9; k++) {
      const angle = k * 2.4;
      box([0.26 * Math.cos(angle), h - 0.014, 0.26 * Math.sin(angle)], [0.103, 0.192, 0.103],
        rgb(style === 'planter' ? 0x567847 : 0xc98337), turn(angle));
    }
  } else throw new Error(`Unknown scenery style: ${style}`);
  if (style === 'familyPortrait' || style === 'changedPortrait' || style === 'treatsPortrait') return style;
  if (style === 'courtPortrait' || style === 'courtPanel') return 'courtArt';
  if (['riponFrame', 'riponAngel', 'riponGlass', 'riponCrest', 'riponTablet', 'riponAltar'].includes(style)) return 'riponArt';
  if (style === 'starWindow') return 'starlightArt';
  if (style === 'giftWindow' || style === 'snowBooth' && (pose === 68 || pose === 99)) return 'giftArt';
  if (style.endsWith('Balloon') || style === 'balloonBunch' || style === 'balloonGate' ||
      style === 'pinkParasol' || style === 'redPavilion' || style === 'fairBowl') return 'clay';
  if (style === 'campTent' || style === 'mistBank' || style === 'toyGrove' || style === 'toyPond' || style === 'cafeChair' ||
      style === 'swingRide' || style === 'crownRide' || style === 'ochreTent' || style === 'cafeParasol' || style === 'beachParasol' ||
      fungi.has(style) || spores.has(style) || style === 'lemonTree' ||
      Object.hasOwn(botanicModels, style) || Object.hasOwn(botanicalModels, style) && surface === 'plant' ||
      Object.hasOwn(groveModels, style) && surface === 'plant' ||
      Object.hasOwn(coastalModels, style) && surface !== 'wood') return 'clay';
  return surface === 'wood' || surface === 'plant' ? 'wood' : surface === 'clay' ? 'clay' : 'stone';
}
