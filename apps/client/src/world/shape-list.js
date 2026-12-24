// Drawings whose outline says the wrong thing about their depth, set right by hand. One flat drawing cannot tell all of it: a
// chair seen from its side is no ball, a gallows is no pillow. Everything not named here goes by its outline (solidify.js
// formOf). Shapes: 'box' - its drawing on all four sides; 'round' - as if turned on a lathe; 'block' - cut out of a block, nearly
// a tile deep; 'board' - cut out of a board.
const TILES = {                                              // by the map's picture sheet: which of its 256 tiles
  VXTileD: { block: [108, 109, 124, 125] },                  // armchairs seen from the side
  City_TileD: { board: [230, 231, 238, 239, 246, 247, 254, 255, 251] },        // the gallows, the pillory
};
const SHEETS = {};                                           // by character sheet: 'name#index': shape
const byTile = new Map(Object.entries(TILES).flatMap(([sheet, shapes]) => Object.entries(shapes).flatMap(([shape, list]) => list.map(i => [`${sheet}:${i}`, shape]))));
// a tile of the sheets B to E, by the tileset's names
export const shapeOfTile = (id, names) => (id > 0 && id < 1024 ? byTile.get(`${names?.[5 + (id >> 8)]}:${id & 255}`) || null : null);
export const shapeOfSheet = (name, index) => SHEETS[`${name}#${index}`] || null;
// half as thick as they are, in pixels of a tile's 32
export const HALF = { block: 13, board: 4 };
