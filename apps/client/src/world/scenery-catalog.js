import { lodgingMaterial } from './lodging.js';
import { marinaMaterial } from './marina.js';
import { frostlineMaterial } from './frostline.js';
import { wildwoodMaterial } from './wildwood.js';

// Sheet-local drawings, starting at the top left. Each run is checked in
// full before it replaces any artwork. Rows have eight cells per half-sheet.
const row = (first, height, ...styles) => styles.map((style, i) => [first + i, 1, height, style]);
const bars = first => row(first, 2, 'bars', 'bars', 'bars');
const beds = ['greenBed', 'blueBed', 'linenBed', 'royalBed'];
export const LIBRARY_ART = 'f35a79042e44ba6a46f422ea4aac8ee8_793d3d845d8388f7cdea162b1404daa4';
export const scenerySheets = new Map([
  ['PirateShipInsideB_set', [
    [93, 1, 1, 'lashedCask'], [101, 1, 1, 'holdCask'], [102, 1, 1, 'holdCrate'],
    [89, 2, 1, 'shipBunk'], [229, 2, 1, 'shipBunk'], [95, 1, 2, 'shipDesk'],
  ]],
  ['名無しの森 (2)', [
    [191, 1, 3, 'splitTrunk'], [246, 2, 1, 'bowedRoot'], [7, 1, 2, 'shelfLog'], [214, 1, 1, 'antlerBones'],
    ...[8, 10, 12, 32, 34, 36, 56, 58, 60, 62, 80, 82, 84, 86, 104, 106, 108, 110]
      .map(k => [k, 2, 3, 'crookedTree']),
    [38, 2, 2, 'heartStump'], [22, 2, 1, 'hollowLog'], [189, 1, 1, 'thornBush'],
    [197, 1, 2, 'sapling'], [198, 1, 2, 'scarletVine'], [232, 5, 3, 'webArc'],
    ...[208, 209, 210, 211, 212, 216, 217, 218, 219, 220, 224, 225, 226, 227, 228]
      .map(k => [k, 1, 1, 'briar']),
  ]],
  ['名無しの森 (3)', [
    [5, 3, 2, 'rootHeap'], [245, 1, 2, 'vineStake'],
    [62, 1, 2, 'sunflower'], ...[78, 86, 94].map(k => [k, 1, 1, 'shortSunflower']),
    [87, 1, 2, 'strawGuard'], [187, 1, 1, 'strawBale'], [180, 2, 2, 'baleStack'],
    [182, 2, 2, 'baleStack'], [184, 2, 2, 'hayrick'], [197, 3, 3, 'hayWain'],
    [218, 3, 1, 'vineRow'], [221, 3, 3, 'vineArc'], [246, 2, 2, 'squashCart'],
    ...[224, 225, 226, 227, 228, 232, 233, 234, 235, 236, 240, 241, 242, 244, 248, 249, 250, 251]
      .map(k => [k, 1, 1, 'squash']),
  ]],
  ['do8', [
    [142, 2, 4, 'ivyStump'],
    [152, 2, 2, 'broadFern'], [154, 2, 2, 'mossSnag'], [168, 1, 2, 'pitcherPlant'],
    [171, 2, 3, 'orchidThicket'], [173, 3, 4, 'fanPalm'], [184, 1, 2, 'pitcherPlant'],
    [185, 2, 2, 'flytrapPatch'], [195, 1, 1, 'flytrap'], [196, 1, 1, 'carrionBloom'],
  ]],
  ['World_B', [[40, 2, 2, 'cinderCone']]],
  ['食肉園 (7)', [
    [7, 1, 2, 'softServe'], ...[11, 12, 13, 14].map(k => [k, 1, 1, 'macaron']),
    [48, 1, 2, 'ribbonCasket'], [49, 1, 2, 'ribbonCasket'],
    ...[192, 193, 194, 195, 196, 197].map(k => [k, 1, 1, 'gingerbread']),
    ...[208, 209, 210, 211, 212, 213].map(k => [k, 1, 2, 'fruitPop']),
    ...[224, 225, 226, 227, 228, 229].map(k => [k, 1, 1, 'jellyBean']),
  ]],
  ['tilec_interior', [[160, 1, 3, 'courtColumn'], [109, 2, 3, 'scholarCase']]],
  ['きのこTile03', [[197, 1, 1, 'roadStone']]],
  ['クリミア (4)', [[68, 1, 3, 'wardBooks'], [111, 1, 3, 'medicineCase']]],
  ['クリミア (5)', [
    [202, 1, 1, 'pallet'], [206, 1, 1, 'pallet'], [209, 1, 1, 'doublePallet'], [210, 1, 1, 'loosePallet'],
    [205, 1, 1, 'openCarton'], [203, 1, 1, 'foldLeft'], [204, 1, 1, 'foldRight'],
    [21, 2, 2, 'partition'], [31, 1, 3, 'wingScreen'], [7, 1, 3, 'wingScreen'],
    [76, 1, 2, 'plankScreen'], [77, 1, 2, 'splitScreen'], [78, 1, 2, 'plankScreen'], [79, 1, 2, 'plankScreen'],
    [96, 1, 4, 'marbleColumn'], [97, 1, 4, 'wardColumn'], [109, 1, 2, 'gravePedestal'],
  ]],
  ['VXTileEkaidan', [[28, 1, 1, 'scatteredBones']]],
  ['TileE_exterior', [[234, 1, 3, 'towerPillar'], [235, 1, 3, 'castlePillar']]],
  ['Outside_C', [[3, 1, 2, 'mossPillar'], [4, 1, 2, 'snowPillar'],
    [19, 1, 1, 'brokenPillar'], [27, 1, 1, 'rubble'], [28, 1, 1, 'rubble']]],
  ['オイスターＣ', [[208, 1, 2, 'tideIdol'], [165, 1, 1, 'closedOyster'],
    ...row(6, 1, 'reefPot', 'reefPot'), ...row(128, 1, 'reefPot', 'reefPot', 'reefPot', 'reefPot'),
    [139, 1, 1, 'pearlDish'], [140, 2, 2, 'mineBlue'],
    [180, 1, 2, 'reefBars'], [181, 3, 2, 'reefGate'],
    [42, 1, 1, 'reefPlinth'], [45, 1, 1, 'reefPlinth'],
    [40, 1, 3, 'reefColumn'], [41, 1, 3, 'reefColumn'], [43, 1, 3, 'reefColumn'], [44, 1, 3, 'reefColumn'],
    [172, 1, 1, 'shell'], [173, 1, 1, 'emptyOyster'], [151, 1, 1, 'coins'],
    ...row(153, 1, ...Array(5).fill('prismBed')), ...row(158, 2, 'coralFan', 'coralFan')]],
  ['オイスターＢ', [
    [168, 3, 6, 'lostMast'], [182, 2, 1, 'driftLogs'],
    [179, 3, 2, 'reefPool'], [195, 3, 2, 'reefPool'],
    [190, 2, 3, 'reefRift'], [213, 3, 2, 'reefRift'],
    ...[216, 217, 218, 224, 225, 226, 232, 233, 234].map(k => [k, 1, 1, 'reefHollow']),
    [120, 2, 1, 'driftRoots'], [122, 2, 1, 'driftRoots'], [116, 2, 2, 'driftRoots'], [118, 2, 2, 'driftRoots'],
    ...row(6, 1, ...Array(5).fill('conch')), ...row(18, 1, ...Array(5).fill('coralSprig')),
    [24, 1, 2, 'reefRock'], [25, 1, 2, 'reefRock'], ...row(26, 1, ...Array(5).fill('coralHead')),
    [31, 1, 1, 'driftBottle'], ...[34, 36, 38, 44, 46].map(t => [t, 2, 1, 'plateCoral']),
    [40, 2, 2, 'reefSteps'], [42, 2, 2, 'reefSteps'], [52, 2, 2, 'coralGarden'], [54, 2, 2, 'coralGarden'],
    ...[58, 64, 66].map(t => [t, 2, 1, 'reefSteps']), ...row(68, 1, 'reefTuft', 'reefTuft'),
    ...[72, 74, 88, 90].map(t => [t, 1, 2, 'coralFan']), [84, 2, 2, 'reefPile'], [86, 2, 2, 'reefPile'],
    ...row(114, 1, 'nautilus', 'nautilus'),
  ]],
  ['Rural_TileD', [133, 141, 149, 157, 165].map(t => [t, 1, 1, 'stakeReturn'])],
  ['Rural_TileC', [[245, 1, 2, 'stakeGate']]],
  ['かぼちゃの家Ｂ', [[73, 1, 1, 'counterBay'], [74, 1, 1, 'counterEnd'], [81, 1, 1, 'counterBay'],
    [82, 1, 1, 'counterBay'], [112, 1, 1, 'pumpkin']]],
  ['名無しの森', [[160, 2, 1, 'fallenTrunk'], [155, 1, 2, 'brokenTrunk'], [162, 1, 1, 'cutStump'],
    [115, 1, 1, 'waterLily'], [123, 1, 1, 'waterLily']]],
  ['クイーン・ランド (6)', [[0, 2, 4, 'villageClock']]],
  ['クイーン・ランド (5)', []],
  ['クイーン・ランド (3)', []],
  ['クイーン・ランド', []],
  ['ラドウィッジ下層 (3)', [[212, 1, 3, 'twinLantern']]],
  ['PirateShipInv-Cove', [[94, 1, 1, 'castaway'], [102, 1, 1, 'sailorBones'],
    [89, 1, 1, 'rumCask'], [96, 1, 1, 'bottleBox'], [104, 1, 1, 'deckCrate']]],
  ['City_TileB', [[110, 1, 3, 'lamp'], [111, 1, 3, 'tripleLamp']]],
  ['City_TileD', [[230, 2, 4, 'gallows'], [251, 1, 1, 'pillory'], [248, 3, 1, 'planterHedge']]],
  ['do5', [[170, 2, 3, 'brokenPod'], [168, 2, 3, 'pod'], [188, 2, 1, 'stoneSlab'], [190, 2, 1, 'stoneSlab']]],
  ['少女の悪夢', [[145, 1, 2, 'elixirBroken'], [160, 1, 2, 'elixirRuby'], [161, 1, 2, 'elixirFrost']]],
  ['地中海Tile_B', [
    [76, 1, 2, 'sofaCorner'], [77, 1, 2, 'sofaBay'], [78, 1, 2, 'sofaCorner'],
    [92, 1, 1, 'sofaLeft'], [94, 1, 1, 'sofaRight'], [100, 1, 1, 'sofaLeft'], [102, 1, 1, 'sofaRight'],
    [98, 1, 1, 'sofaEnd'],
    ...row(16, 2, 'sideTable', 'candleTable', 'seaChair', 'seaChair'),
    ...row(33, 2, 'seaLamp', 'seaChair', 'seaChair'),
    [20, 2, 4, 'seaBed'], [20, 2, 3, 'seaBed'], [30, 2, 3, 'seaBed'],
    [48, 2, 3, 'seaTable'], [50, 3, 2, 'seaTable'],
    ...row(132, 1, 'jar', 'jar', 'jar', 'jar'), ...row(148, 1, 'planter', 'planter', 'planter', 'planter'),
  ]],
  [LIBRARY_ART, [
    ...row(8, 1, 'books', 'books', 'books'), [16, 1, 1, 'books'], [18, 1, 1, 'books'],
    [26, 1, 1, 'books'], ...row(27, 1, 'bookPile', 'bookPile'), [30, 1, 1, 'bookPile'],
    [42, 1, 1, 'books'], ...row(59, 1, 'bookTower', 'bookPile', 'bookTower', 'bookTower', 'bookPile'),
    ...row(104, 1, 'books', 'books', 'books'),
    ...row(112, 1, 'openBook', 'books', 'scrolls'), ...row(120, 1, 'books', 'scrolls'),
  ]],
  ['ビリングズゲート', [
    ...row(48, 1, 'fishBin', 'grill', 'grill'), ...row(56, 1, 'fishBin', 'fishBin'),
    ...row(58, 1, 'grill', 'grill', 'grill'), ...row(160, 1, 'iceChest', 'iceChest', 'iceBlock', 'fishBin'),
    ...row(51, 1, 'shellTray', 'lobsterTray', 'lobsterTray', 'fishPlatter'),
    ...row(61, 1, 'lobsterTray', 'fishPlatter', 'fishBin'),
    ...row(191, 1, 'fishBin'), ...row(156, 1, 'fishPlatter'),
  ]],
  ['mapc_01', [[176, 2, 1, 'cannon'], [182, 2, 1, 'cannon']]],
  ['TileD_exterior1', [
    [126, 1, 1, 'boxLeaf'], [127, 1, 1, 'goldBloom'],
    [152, 1, 3, 'finial'], [154, 1, 3, 'finial'], [161, 1, 2, 'picket'],
    [181, 1, 1, 'headstone'], [182, 1, 1, 'crossMarker'],
  ]],
  ['VXTileD', [
    ...row(128, 2, 'wardrobe', 'bookcase', 'bottles', 'drawers', 'wardrobe', 'bookcase', 'bottles'),
    ...row(144, 3, ...beds), ...row(144, 2, ...beds),
    [83, 3, 2, 'grandPiano'], [148, 2, 2, 'cupboard'],
  ]],
  ['Inside_B', [
    [181, 3, 2, 'throne'],
    ...row(48, 2, 'drawers', 'drawers', 'wardrobe', 'drawers', 'cupboard', 'bottles'),
    [54, 2, 2, 'bottles'], ...row(64, 2, 'cupboard', 'cupboard'),
    [66, 2, 2, 'cupboard'], ...row(68, 2, 'drawers', 'bookcase'), [70, 2, 2, 'bookcase'],
    ...row(80, 2, 'linenBed', 'greenBed', 'greenBed', 'strawBed', 'greenBed', 'roseBed', 'linenBed', 'wardrobe'),
    [102, 2, 2, 'grandPiano'], [117, 3, 2, 'organ'],
    [216, 1, 1, 'pail'], [217, 1, 1, 'basin'], [218, 1, 1, 'basin'],
    [242, 1, 2, 'sackPile'], [244, 1, 2, 'bars'], ...bars(245),
  ]],
  ['FW_Horror_Tile-C', [
    [67, 1, 2, 'wardFigure'], [84, 1, 2, 'paleFigure'],
    [224, 1, 2, 'oldArmour'], [240, 1, 2, 'redArmour'],
    [227, 1, 2, 'ironMaiden'], [228, 1, 2, 'openMaiden'],
    [229, 1, 2, 'rustMaiden'], [230, 1, 2, 'openMaiden'],
    [146, 2, 1, 'longBath'], [154, 2, 1, 'stainedBath'], [149, 1, 1, 'redPail'],
    [83, 1, 2, 'hospitalBed'], [81, 2, 2, 'linenBed'], [48, 2, 2, 'drawers'], [50, 2, 2, 'wardrobe'],
    [52, 2, 2, 'cupboard'], [54, 2, 2, 'wardCabinet'],
    [86, 2, 2, 'grandPiano'], [102, 2, 2, 'organ'], [244, 1, 1, 'blueDoll'], [252, 1, 1, 'fallenDoll'],
  ]],
  ['Inside_C', [[113, 1, 1, 'bear']]],
  ['InsideBhai2a2', [...bars(208), [244, 2, 2, 'hospitalBed']]],
  ['VXTileB', [
    [78, 1, 1, 'timberCross'], [79, 1, 1, 'timberCross'], [229, 1, 1, 'washTub'],
    [210, 1, 1, 'farmPail'], [211, 1, 1, 'farmPail'], [212, 1, 1, 'farmPail'],
    [105, 1, 2, 'strawWatcher'],
    [88, 2, 2, 'openWell'],
    [82, 2, 3, 'wellRoof'], [84, 1, 3, 'lamp'], [224, 1, 2, 'shrine'],
    [219, 2, 2, 'hay'],
    [134, 1, 1, 'jar'], [135, 1, 1, 'jar'], [150, 1, 1, 'jar'], [151, 1, 1, 'coveredJar'],
    [158, 1, 1, 'basket'], [159, 1, 1, 'basket'], [68, 2, 1, 'fallenLog'], [70, 2, 1, 'fallenLog'],
    [102, 1, 1, 'planter'], [103, 1, 1, 'planter'],
  ]],
  ['Dungeon_B', [
    [69, 1, 2, 'mineBlue'], [70, 1, 2, 'mineOrange'],
    ...row(65, 2, 'silverOre', 'ironOre'), ...row(84, 2, 'mossPillar'),
    [86, 1, 2, 'pillar'], [204, 2, 2, 'goldHeap'], [224, 1, 1, 'goldHeap'], [235, 1, 1, 'coins'],
    [216, 1, 1, 'ironOre'], [225, 1, 1, 'silverOre'],
    [218, 1, 1, 'bullion'], [219, 1, 1, 'bullion'], [229, 1, 1, 'goldHeap'],
    [230, 1, 1, 'jar'], [231, 1, 1, 'coveredJar'], [244, 1, 2, 'bars'], ...bars(245),
  ]],
  ['VXTileE', [
    [19, 1, 2, 'crystal'], [26, 1, 1, 'crystalCluster'],
    ...row(128, 2, 'ironPost', 'ironPost', 'fencePost', 'ironFence', 'fencePost'),
    [160, 1, 2, 'shrine'], [161, 1, 2, 'pillar'], [162, 1, 2, 'coffin'], [175, 1, 1, 'brokenBlocks'],
    [177, 1, 4, 'mossWall'], [182, 2, 2, 'fallenMasonry'],
  ]],
  ['Outside_B', [[141, 1, 1, 'snowSign'], [147, 1, 1, 'snowWell'], [160, 1, 1, 'snowman'],
    [150, 1, 1, 'snowCross'], [151, 1, 1, 'snowGrave'], [174, 1, 1, 'cactus'],
    [187, 1, 1, 'rushes'], [211, 1, 3, 'tripleLamp'], [235, 1, 3, 'winterLamp']]],
  ['do2', [[168, 1, 2, 'hay'], [169, 1, 2, 'wheat'], [192, 2, 2, 'hay']]],
  ['ウィンターベル (1)', [[103, 1, 3, 'winterLamp'], [131, 3, 3, 'winterArch'],
    [126, 1, 1, 'snowShrub'], [127, 1, 1, 'snowBloom'],
    [152, 1, 3, 'snowPier'], [154, 1, 3, 'snowPier'], [161, 1, 2, 'snowRail'],
    [181, 1, 1, 'snowGrave'], [182, 1, 1, 'snowCross']]],
  ['ウィンターベル (7)', [
    [177, 2, 3, 'snowAwning'],
    ...[80, 82, 88, 89, 90].map(k => [k, 1, 1, 'snowFence']),
    ...row(201, 1, 'snowBaluster', 'snowBaluster', 'snowBaluster'),
    [42, 2, 2, 'frostCrate'], [27, 1, 1, 'snowSack'], [32, 1, 1, 'snowCask'], [34, 1, 1, 'snowCask'],
    ...row(36, 1, 'snowShrub', 'snowShrub', 'snowShrub', 'snowShrub'),
    [133, 2, 2, 'snowCage'], [174, 2, 2, 'winterNotice'], [191, 1, 1, 'frostStump'],
    [110, 2, 3, 'ridgeTent'], [189, 3, 4, 'snowHoist'], [212, 1, 4, 'spire'],
    [76, 3, 2, 'potteryCart'], [93, 3, 2, 'snowCart'], [109, 1, 3, 'frostRack'],
    ...row(28, 1, 'frostPlanter', 'frostPlanter', 'frostPlanter', 'frostPlanter'),
    [33, 1, 1, 'snowSack'], [60, 1, 2, 'snowCabinet'],
    [92, 1, 1, 'snowJar'], [106, 1, 1, 'snowBasin'], [107, 1, 1, 'snowJar'], [108, 1, 1, 'snowBasin'],
    [135, 1, 1, 'snowCask'], [143, 1, 1, 'snowCask'],
  ]],
  ['雪国 (1)', []],
  ['雪国 (2)', [[232, 3, 3, 'igloo']]],
  ['雪国 (10)', [[132, 4, 3, 'winterTent']]],
  ['雪国 (4)', [
    [2, 2, 3, 'snowCap'], [4, 2, 3, 'snowHat'], [26, 2, 3, 'snowHat'],
    [28, 3, 3, 'snowPair'], [48, 3, 3, 'snowTrio'], [52, 3, 3, 'snowPair'],
    [100, 1, 1, 'snowBank'], [8, 2, 2, 'candyCane'],
    [72, 4, 3, 'iceBear'], [76, 2, 3, 'iceGnome'], [96, 3, 4, 'iceStag'], [128, 5, 8, 'festiveFir'],
  ]],
  ['ウィンターベル (8)', [[235, 1, 3, 'icePillar'], [207, 1, 2, 'icePillar'],
    [6, 2, 4, 'basaltColumn'], [38, 2, 2, 'basaltArch'], [40, 1, 1, 'basaltTeeth'],
    [41, 1, 1, 'basaltRock'], [45, 1, 1, 'basaltRock'], [53, 1, 1, 'basaltRock'],
    [54, 1, 1, 'basaltRock'], [61, 1, 1, 'basaltTeeth'], [62, 1, 1, 'basaltStack'],
    [152, 1, 1, 'basaltStump'], [153, 1, 1, 'basaltStump'], [191, 1, 2, 'iceSpike'],
    [222, 2, 2, 'iceShelf'], [236, 2, 2, 'iceLean'], [238, 2, 2, 'iceLean'], [252, 1, 1, 'iceSpike']]],
  ['ウィンターベル (10)', [
    [37, 1, 1, 'basaltRock'], [38, 1, 1, 'basaltRock'], [39, 1, 1, 'glacialKelp'],
    [45, 1, 1, 'basaltStump'], [53, 1, 1, 'glacialKelp'], [62, 2, 1, 'glacialKelp'],
    [69, 1, 1, 'icePost'], [70, 2, 2, 'icePost'], [220, 1, 1, 'basaltChips'],
    ...row(192, 1, 'snowCask', 'frostCrate', 'snowJar', 'brokenCrate', 'snowCask'),
    [199, 1, 1, 'snowSack'], [204, 1, 1, 'brokenCask'],
  ]],
]);

const metal = new Set(['quayLight', 'bronzeVent', 'blueRail', 'towerWheel', 'towerPinion', 'buriedWheel', 'largeCog', 'smallCog', 'sawBlade',
  'vent', 'washstand', 'toggle', 'candelabrum', 'telescope', 'ironBath', 'longBath', 'stainedBath', 'hangingTools',
  'ironCage', 'cauldron', 'foldedCot', 'testTubes', 'microscope', 'stationClock', 'lostKnife', 'twinLantern',
  'gate', 'bars', 'ironPost', 'ironFence', 'fencePost', 'lamp', 'lever', 'cannon', 'grill', 'goldHeap',
  'bullion', 'coins', 'ironOre', 'silverOre', 'hospitalBed', 'tripleLamp', 'semaphore', 'steelChest', 'blueBrazier']);
const stone = new Set(['pillar', 'towerPillar', 'castlePillar', 'mossPillar', 'snowPillar', 'brokenPillar', 'mossWall', 'shrine', 'rubble', 'wellRoof', 'snowWell', 'finial', 'headstone', 'crossMarker', 'ruinedWell']);
const clay = new Set(['coveredJar', 'jar', 'planter', 'snowJar', 'snowBasin', 'frostPlanter', 'blackTeaSet', 'whiteTeaSet']);
export const fungi = new Set(['redButton', 'purpleButton', 'scarletCap', 'blueBud', 'yellowCap', 'blueCap',
  'greenCap', 'brownCap', 'orangeCap', 'rubyCap', 'umberCap', 'whiteCap', 'violetCap']);
export function scenerySurface(style) {
  if (/^borough(Spire|Well|Stalagmite|Rocks|Merlon)$/.test(style)) return 'stone';
  if (style === 'boroughChain' || style === 'boroughGrate') return 'metal';
  if (style === 'boroughPlant' || style === 'boroughSprout') return 'plant';
  if (/^treats(Wheel|Rail|Screen|Lamp|Locker|Curtain|Ward|Kitchen|Candelabra)$/.test(style)) return 'metal';
  if (/^treats(Glass|Globe|Bottle)$/.test(style)) return 'glass';
  if (style === 'treatsFir') return 'plant';
  if (/^phantom(Vine|Flowers|Pot)$/.test(style)) return 'plant';
  if (/^phantom(Brazier|Torch|Lamp)$/.test(style)) return 'metal';
  if (style === 'phantomWindow') return 'glass';
  if (style === 'pageantCastle' || style === 'pageantFireplace') return 'stone';
  if (style === 'pageantRail' || style === 'pageantSpout') return 'metal';
  if (style === 'depthsRib') return 'stone';
  if (style === 'depthsIron' || style === 'depthsAmmo') return 'metal';
  if (style === 'nurserySkull') return 'stone';
  if (style === 'nurseryBottle') return 'glass';
  if (style.startsWith('marina')) return marinaMaterial(style);
  if (/^spire(Column|Rail|Tomb|Guardian|Seal|Niche)$/.test(style)) return 'stone';
  if (style.startsWith('frostline')) return frostlineMaterial(style);
  if (style === 'entertainStool') return 'metal';
  if (style === 'entertainStatue') return 'stone';
  if (style === 'cavernsVine') return 'plant';
  if (style === 'cavernsIron' || style === 'cavernsLamp') return 'metal';
  if (/^caverns(Pillar|Split|Stone|Plaque)$/.test(style)) return 'stone';
  if (style === 'heartwayVault') return 'stone';
  if (style === 'heartwayPads' || style === 'heartwayRose') return 'plant';
  if (style === 'giantHedge') return 'plant';
  if (style === 'giantGazebo') return 'stone';
  if (style === 'giantChair') return 'metal';
  if (/^academy(Dome|Gate|Arch|Cap|Tower|Column|Gable)/.test(style)) return 'stone';
  if (style === 'academySpike') return 'metal';
  if (style.startsWith('wildwood')) return wildwoodMaterial(style);
  if (style === 'sweetTree') return 'plant';
  if (style === 'sweetPorcelain' || style === 'sweetBath') return 'clay';
  if (style === 'sweetDisplay') return 'glass';
  if (style === 'tavernCooktop') return 'metal';
  if (style === 'tavernHood') return 'stone';
  if (style === 'thicketShale') return 'stone';
  if (style === 'thicketSeed' || style === 'thicketVine') return 'plant';
  if (['expressCar', 'expressLamp', 'expressHearth', 'expressCellDoor'].includes(style)) return 'metal';
  if (style === 'expressArch' || style === 'expressRail') return 'stone';
  if (['gourdVine', 'gourdBloom', 'gourdPumpkin', 'gourdLantern', 'gourdGarland'].includes(style)) return 'plant';
  if (['gourdArch', 'gourdRock', 'gourdHearth'].includes(style)) return 'stone';
  if (style === 'gourdCoral') return 'clay';
  if (style === 'gourdFlask') return 'glass';
  if (style.startsWith('lodging')) return lodgingMaterial(style);
  if (['coveShingle', 'coveSpire', 'coveBoulder', 'coveEmbers'].includes(style)) return 'stone';
  if (style === 'coveChest') return 'metal';
  if (style === 'folioChart' || style === 'folioLeaf') return 'wood';
  if (style === 'bowerBush' || style === 'bowerSpiral' || style === 'bowerArch') return 'plant';
  if (style === 'bowerGuardian' || style === 'bowerKerb' || style === 'bowerRail') return 'stone';
  if (['azureCup', 'azureFruit', 'azurePot', 'azurePlanter', 'azureLamp'].includes(style)) return 'clay';
  if (style === 'azureSink' || style === 'azureHob') return 'metal';
  if (style === 'oysterCase' || style === 'oysterChain') return 'metal';
  if (style === 'oysterPearl' || style === 'oysterConch') return 'clay';
  if (style.startsWith('oyster') && style !== 'oysterBoard') return 'stone';
  if (style === 'hearthGrille' || style === 'hearthBrazier') return 'metal';
  if (['hearthPillar', 'hearthRuin', 'hearthLion', 'hearthStone', 'hearthRock'].includes(style)) return 'stone';
  if (['hearthVessel', 'hearthCurtain', 'hearthSack'].includes(style)) return 'clay';
  if (['riponOrb', 'riponCandle', 'riponSconce', 'riponStaff'].includes(style)) return 'metal';
  if (['riponColumn', 'riponCrest', 'riponAngel', 'riponTablet', 'riponGlass'].includes(style)) return 'stone';
  if (style === 'riponTopiary') return 'plant';
  if (style === 'riponVase') return 'clay';
  if (style === 'starWindow') return 'glass';
  if (['bellLoggia', 'whiteArcade', 'seasideGate', 'quayArch', 'quayWall'].includes(style)) return 'stone';
  if (style === 'terraceParapet') return 'stone';
  if (style === 'hollyLamp') return 'metal';
  if (['snowBed', 'frostOrchard', 'giftFir'].includes(style)) return 'plant';
  if (style === 'fairBlossoms') return 'plant';
  if (style === 'seaTemple' || style === 'seaCoral') return 'stone';
  if (style === 'lamentStone' || style === 'lamentShingle') return 'stone';
  if (['lamentMangrove', 'lamentSeedling', 'lamentBlooms', 'lamentGrass'].includes(style)) return 'plant';
  if (style === 'harvestStack') return 'plant';
  if (['mossStump', 'courtGargoyle', 'poolSentinel', 'rampartTower'].includes(style)) return 'stone';
  if (['railEngine', 'railCab', 'railCoach', 'railHopper', 'railFreight', 'railCoupling',
    'railPlate', 'railPost'].includes(style)) return 'metal';
  if (['courtGuardian', 'courtTorch', 'courtCandelabrum', 'courtRack', 'courtCrest',
    'courtSword', 'bellChain', 'bellGrate', 'bellHook'].includes(style)) return 'metal';
  if (style === 'towerJar') return 'clay';
  if (['towerCrook', 'towerStair', 'galleryStair', 'towerCrossing', 'towerTwins', 'towerGatePier'].includes(style)) return 'stone';
  if (['courtPanel', 'bellTurret', 'bellDrift'].includes(style)) return 'stone';
  if (style === 'gardenPalm' || style === 'gardenPot') return 'clay';
  if (['gardenFern', 'gardenRosette', 'gardenMushroom', 'gardenBlossom', 'gardenShrub'].includes(style)) return 'plant';
  if (style === 'azureRail' || style === 'officeWheelchair') return 'metal';
  if (['plasterRim', 'azureArch', 'limeSteps', 'seaNiche'].includes(style)) return 'stone';
  if (style.startsWith('parish'))
    return ['parishSlate', 'parishPlinth', 'parishChimney'].includes(style) ? 'stone' : 'wood';
  if (style.startsWith('foundry')) {
    if (style === 'foundryBoxes' || style === 'foundryCrate' || style === 'foundrySack' || style === 'foundryRations') return 'wood';
    if (style === 'foundryCoal' || style === 'foundryMarker' || style === 'foundryBones') return 'stone';
    return 'metal';
  }
  if (['quadGrille', 'quadSpire', 'quadVault', 'quadArch', 'quadPost', 'quadShrine', 'quadTablet', 'quadCross', 'quadBell'].includes(style)) return 'stone';
  if (['quadTurn', 'quadPlinth', 'quadFoot', 'quadLintel', 'quadPier'].includes(style)) return 'stone';
  if (['quadLamp', 'quadBanner', 'quadRail', 'quadCover', 'quadSconce'].includes(style)) return 'metal';
  if (['regalPrayer', 'regalAngel', 'regalLion', 'regalChimera'].includes(style)) return 'stone';
  if (style === 'regalFlowers' || style === 'regalPalm') return 'plant';
  if (style === 'regalCrown') return 'metal';
  if (style === 'regalUrn') return 'clay';
  if (style === 'regalFern') return 'stone';
  if (['iceMirror', 'iceDoor', 'iceLancet', 'prayingIce', 'wingedIce', 'iceCanopy', 'cutIcePier', 'icePortico',
    'flutedIce', 'icePortal', 'iceMullion', 'iceWindow', 'iceParapet', 'iceReturn', 'iceBalusters', 'iceEnd'].includes(style)) return 'ice';
  if (style === 'cellarService') return 'glass';
  if (style === 'teaPot' || style === 'supperPlate' || style === 'berryCake') return 'clay';
  if (style === 'parlorTree') return 'plant';
  if (style === 'votiveStatue') return 'stone';
  if (style === 'galleryPillar' || style === 'balconyReturn') return 'metal';
  if (['shackleHeap', 'manorCandles', 'ironMaiden', 'silverCasket', 'manorFlail', 'vaultSeal', 'floorLinks', 'dropChain'].includes(style)) return 'metal';
  if (['snappedShaft', 'fallenShaft', 'flutedShaft', 'basaltPile', 'slateWreck', 'slabBench',
    'blackKnight', 'manorChips'].includes(style)) return 'stone';
  if (['glacierArch', 'iceCave', 'rockWindow', 'frostTor', 'serac', 'snowCub'].includes(style)) return 'ice';
  if (style === 'winterShrub' || style === 'iceGrass') return 'plant';
  if (['palaceCandles', 'brassLamp', 'latticeBay', 'phonograph', 'queenEffigy'].includes(style)) return 'metal';
  if (style === 'courtFlowers') return 'plant';
  if (['wardCabinet', 'steelBench', 'wardStove', 'instrumentPan', 'looseChain', 'shears', 'floorSpikes', 'wardLamp'].includes(style)) return 'metal';
  if (['specimenTank', 'wardVial', 'brokenCup'].includes(style)) return 'glass';
  if (style === 'organHeap') return 'flesh';
  if (['courtPlanter', 'plantCrate', 'hangingFern'].includes(style)) return 'plant';
  if (['wallSpout', 'stoneMarker', 'boundaryStone', 'brokenFlute'].includes(style)) return 'stone';
  if (['wireBay', 'wireCrest', 'sideStores', 'sideDivider', 'refuseSkip', 'bronzeFinial', 'wardLocker',
    'supplyRack', 'screenReturn', 'wardTrolley', 'noticeBoard'].includes(style)) return 'metal';
  if (['bellTower', 'snowPillow', 'frostDormer'].includes(style)) return 'stone';
  if (style === 'raisedGrille') return 'metal';
  if (style === 'amberHeart') return 'glass';
  if (style === 'sealTable') return 'stone';
  if (['fieldLily', 'fieldGreens', 'beanVine', 'toadstools', 'dwarfPalm', 'snowFir', 'snowBundle',
    'frostGrass', 'frostBush'].includes(style)) return 'plant';
  if (['winterRock', 'ochreRock', 'snowStones'].includes(style)) return 'stone';
  if (style === 'roofFlue') return 'metal';
  if (['millVat', 'rustTank', 'steelTable', 'compressor', 'millVent', 'millFence', 'oilCan', 'ironBin',
    'streetBracket', 'safetyStack', 'safetyPlate', 'townBrazier'].includes(style)) return 'metal';
  if (style === 'medicine') return 'glass';
  if (['washBowl', 'mirrorBowl', 'cistern', 'boneHead', 'millStones'].includes(style)) return 'stone';
  if (style === 'paperHeap' || style === 'stainedRags') return 'plant';
  if (style === 'wildBush') return 'plant';
  if (['stoneOven', 'openHearth', 'stoneBust', 'porcelain'].includes(style)) return 'stone';
  if (['ironSteps', 'chapelLight', 'altarCross', 'goldStand'].includes(style)) return 'metal';
  if (style === 'housePlant') return 'plant';
  if (['cryptArc', 'gateCrown', 'memorialSlab', 'splinterColumn', 'mossCapital', 'slateChips',
    'caveShale', 'treasureMound'].includes(style)) return 'stone';
  if (['lostHarness', 'displayHarness', 'bullion', 'cryptRail', 'mineTrack'].includes(style)) return 'metal';
  if (style === 'caveCaps') return 'plant';
  if (['parkShrub', 'parkCactus', 'parkFern', 'forkHay'].includes(style)) return 'plant';
  if (['pondCurb', 'parkRock', 'gardenUrn', 'turfLanding', 'poolStatue'].includes(style)) return 'stone';
  if (style === 'parkLantern') return 'metal';
  if (style === 'leafDrift') return 'plant';
  if (style === 'riverStones' || style === 'emberBank' || style === 'leafSteps') return 'stone';
  if (['caveSprout', 'pondBloom', 'hydrangea', 'floorWeb', 'silkPatch', 'silkCourse', 'silkLine', 'silkDrape'].includes(style)) return 'plant';
  if (style === 'silkShale') return 'stone';
  if (style === 'amethystLamp') return 'glass';
  if (style === 'hangingSack' || style === 'fishBank') return 'flesh';
  if (style === 'inlaidColumn') return 'stone';
  if (['vaultArch', 'oreScatter', 'oreVein', 'ossuary', 'cryptBones', 'cryptGuardian', 'vaultPillar'].includes(style)) return 'stone';
  if (['minePick', 'mineSpade', 'bronzeHeap'].includes(style)) return 'metal';
  if (style === 'splitPot') return 'clay';
  if (style === 'carvedMarker' || style === 'flowerMarker' || style === 'chippedMarker') return 'stone';
  if (style === 'rootNest' || style === 'rootMat' || style === 'sinewPillar' || style === 'heartMass') return 'flesh';
  if (style === 'maskPillar' || style === 'skullHeap' || style === 'boneHeap' || style === 'votiveStone') return 'stone';
  if (style === 'labConsole') return 'metal';
  if (style === 'frostPane') return 'ice';
  if (['palaceGuard', 'ivMonitor', 'clinicCot', 'medicineCase'].includes(style)) return 'metal';
  if (['vaultBay', 'pondBastion', 'pondReturn', 'pondPier'].includes(style)) return 'stone';
  if (['sunflower', 'shortSunflower', 'strawBale', 'baleStack', 'hayrick', 'briar', 'thornBush',
    'scarletVine', 'squash', 'vineRow'].includes(style)) return 'plant';
  if (style === 'stoneBeast') return 'stone';
  if (style === 'mistBank') return 'other';
  if (style === 'cinderCone') return 'stone';
  if (['flytrap', 'flytrapPatch', 'broadFern', 'fanPalm', 'carrionBloom', 'pitcherPlant', 'orchidThicket'].includes(style))
    return 'plant';
  if (['macaron', 'softServe', 'fruitPop', 'jellyBean', 'gingerbread'].includes(style)) return 'clay';
  if (style === 'biscuitTray') return 'clay';
  if (style === 'roseTrellis') return 'plant';
  if (style === 'swingRide' || style === 'crownRide') return 'metal';
  if (style === 'toyGrove' || style === 'toyPond') return 'plant';
  if (style === 'toyKeep' || style === 'toyChapel' || style === 'arcadePier' || style === 'slateInlay') return 'stone';
  if (style === 'reefPick') return 'metal';
  if (style === 'courtColumn') return 'stone';
  if (style === 'cloisterBell') return 'metal';
  if (['coastArch', 'azureDome', 'azurePortico', 'millTower', 'plasterPier', 'plasterWall', 'cloisterSide'].includes(style)) return 'stone';
  if (style === 'citrusHedge') return 'plant';
  if (style.startsWith('basalt')) return 'stone';
  if (style === 'iceSpike' || style === 'iceLean' || style === 'iceShelf' || style === 'icePost') return 'ice';
  if (style === 'glacialKelp') return 'plant';
  if (style === 'reefPot' || style === 'pearlDish') return 'clay';
  if (style === 'reefBars' || style === 'reefGate' || style === 'reefEdge') return 'metal';
  if (style === 'lostMast' || style === 'driftLogs' || style === 'driftRoots') return 'wood';
  if (style.startsWith('spore')) return 'plant';
  if (style === 'cardTree' || style === 'candyTree' || style === 'capBorder' ||
      style === 'scarletButton' || style.endsWith('Swirl')) return 'plant';
  if (style === 'mineCyan' || style === 'mineAmber') return 'glass';
  if (style === 'openWell') return 'stone';
  if (style.startsWith('elixir') || style === 'mineBlue' || style === 'mineOrange') return 'glass';
  if (style.endsWith('Maiden') || style.endsWith('Armour')) return 'metal';
  if (style === 'wardFigure' || style === 'paleFigure') return 'stone';
  if (style === 'cactus' || style === 'rushes') return 'plant';
  if (style === 'whiteTurret' || style === 'redTurret' || style.endsWith('Knight')) return 'stone';
  if (style === 'fairBowl' || style === 'roseBower' || style === 'fairWillow') return 'plant';
  if (style.endsWith('Cup') || style === 'giantTeapot') return 'clay';
  if (['goldBloom', 'boxLeaf', 'snowBloom', 'snowShrub'].includes(style)) return 'plant';
  if (style === 'yardPier' || style === 'wardColumn' || style === 'marbleColumn' || style === 'gravePedestal') return 'stone';
  if (style === 'yardScroll' || style === 'foldLeft' || style === 'foldRight') return 'metal';
  if (style === 'castleGrate') return 'metal';
  if (style === 'townArch') return 'stone';
  if (style === 'planterHedge') return 'plant';
  if (style === 'fallenMasonry' || style === 'brokenBlocks' || style === 'looseBlocks') return 'stone';
  if (style === 'pondRail' || style === 'balconyRail') return 'metal';
  if (style.startsWith('reef') || style.startsWith('coral') || style === 'plateCoral') return 'stone';
  if (style === 'prismBed' || style === 'driftBottle') return 'glass';
  if (['conch', 'nautilus', 'closedOyster', 'emptyOyster'].includes(style)) return 'clay';
  if (style === 'riverStone' || style === 'snowRubble' || style === 'snowStairs' || style === 'roadStone') return 'stone';
  if (style === 'sailorBones' || style === 'castaway' || style === 'scatteredBones') return 'clay';
  if (['spire', 'villageClock', 'rockLedge', 'tideIdol', 'wingRelief'].includes(style)) return 'stone';
  if (style === 'offering' || style === 'shell') return 'clay';
  if (style === 'brokenWine') return 'glass';
  if (['waterLily', 'flowers', 'reedClump', 'pumpkin'].includes(style)) return 'plant';
  if (style === 'pod' || style === 'brokenPod') return 'flesh';
  if (style === 'stoneSlab' || style === 'winterArch' || style === 'winterGate' || style === 'collegeGate' || style.endsWith('Statue')) return 'stone';
  if (style === 'hauntedMirror' || style === 'emptyMirror') return 'glass';
  if (['picket', 'snowRail', 'palaceGate', 'winterLamp', 'gateBell'].includes(style)) return 'metal';
  if (style === 'snowPier' || style === 'snowGrave' || style === 'snowCross') return 'stone';
  if (style === 'roundShot' || style === 'galleyPot' || metal.has(style)) return 'metal';
  if (stone.has(style)) return 'stone';
  if (clay.has(style)) return 'clay';
  if (['iceBear', 'iceStag', 'iceGnome', 'icePillar', 'iceChest', 'iceBlock',
    'igloo', 'snowBank', 'snowman', 'snowPair', 'snowTrio', 'snowCap', 'snowHat'].includes(style)) return 'ice';
  if (style === 'frozenChest' || style === 'frostVine') return 'ice';
  if (style === 'festiveFir' || style === 'lemonTree' || fungi.has(style)) return 'plant';
  if (style === 'crystal' || style === 'crystalCluster' || style === 'wine') return 'glass';
  if (style === 'hay' || style === 'wheat') return 'plant';
  return 'wood';
}

export function sceneryLook(style, wide = 0.75, deep = 0.75, pose = 0) {
  if (style === 'armchair') return { kind: 'prop', model: style, style, wide: 0.544, deep: 0.5, fixed: true, pose,
    dark: [60, 35, 30], mid: [128, 81, 53], light: [217, 201, 181], brass: [185, 136, 74] };
  if (style.startsWith('sea')) return { kind: 'prop', model: 'scenery', style, wide, deep, fixed: true, pose,
    dark: [32, 55, 86], mid: [59, 93, 137], light: [121, 164, 202] };
  return { kind: 'prop', model: 'scenery', style, wide, deep, fixed: true, pose,
    dark: [65, 39, 27], mid: [132, 84, 48], light: [196, 146, 80] };
}
