// Drawings whose outline says the wrong thing about their depth, set right by hand. One flat drawing cannot tell all of it: a
// chair seen from its side is no ball, a gallows is no pillow. Everything not named here goes by its outline (solidify.js
// formOf). Shapes: 'box' - its drawing on all four sides; 'round' - as if turned on a lathe; 'block' - cut out of a block, nearly
// a tile deep; 'board' - cut out of a board.
const TILES = {                                              // by the map's picture sheet: which of its 256 tiles
  VXTileD: { block: [108, 109, 124, 125] },                  // armchairs seen from the side
  // (made as what they are - props.js)
  Outside_B: { 'model:well': [75], 'model:barrel': [77], 'model:cross': [78], 'model:grave': [79], 'model:pot': [80], 'model:tub': [81], 'model:tubful': [82], 'model:stump': [92],
    'model:rock': [95], 'model:boulder': [103], 'model:crate': [116], 'model:darkcrate': [124], 'model:bin': [118, 119, 126, 127], 'model:emptybin': [117, 125] },
  City_TileD: { board: [230, 231, 238, 239, 246, 247, 254, 255, 251] },        // the gallows, the pillory
};
const SHEETS = {};                                           // by character sheet: 'name#index': shape
const byTile = new Map(Object.entries(TILES).flatMap(([sheet, shapes]) => Object.entries(shapes).flatMap(([shape, list]) => list.map(i => [`${sheet}:${i}`, shape]))));
// a tile of the sheets B to E, by the tileset's names
export const shapeOfTile = (id, names) => (id > 0 && id < 1024 ? byTile.get(`${names?.[5 + (id >> 8)]}:${id & 255}`) || null : null);
export const shapeOfSheet = (name, index) => SHEETS[`${name}#${index}`] || null;
// half as thick as they are, in pixels of a tile's 32
export const HALF = { block: 13, board: 4 };
