import { gardenSheet, silkSheet } from './silk.js';
import { lutwidge, works } from './mill.js';
import { manor, chains } from './manor.js';
import { hallSheet } from './frost-hall.js';
import { quadSheet } from './quad.js';
import { naveSheet, naveFixture, fitNave } from './nave.js';
import { spireFixture, fitSpire } from './spire-fixtures.js';
import { frostlineFixture, fitFrostline } from './frostline-fixtures.js';
import { entertainFixture, fitEntertain } from './entertain-fixtures.js';
import { giantFixture, fitGiant } from './giant-fixtures.js';
import { boroughFixture, fitBorough } from './borough-fixtures.js';
import { treatsFixture, fitTreats } from './treats-fixtures.js';
import { phantomFixture, fitPhantom } from './phantom-fixtures.js';
import { pageantFixture, fitPageant } from './pageant-fixtures.js';
import { depthsFixture, fitDepths } from './depths-fixtures.js';
import { nurseryFixture, fitNursery } from './nursery-fixtures.js';
import { marinaFixture, fitMarina } from './marina-fixtures.js';
import { cavernsFixture, fitCaverns } from './caverns-fixtures.js';
import { academyFixture, fitAcademy } from './academy-fixtures.js';
import { wildwoodFixture, fitWildwood } from './wildwood-fixtures.js';
import { sweetFixture, fitSweet } from './sweet-fixtures.js';
import { tavernFixture, fitTavern } from './tavern-fixtures.js';
import { thicketFixture, fitThicket } from './thicket-fixtures.js';
import { expressFixture, fitExpress } from './express-fixtures.js';
import { gourdFixture, fitGourd } from './gourd-fixtures.js';
import { lodgingFixture, fitLodging } from './lodging-fixtures.js';
import { coveFixture, fitCove } from './cove-fixtures.js';
import { LIBRARY_ART } from './scenery-catalog.js';
import { folioFixture, fitFolio } from './folio-fixtures.js';
import { azureFixture, fitAzure } from './azure-fixtures.js';
import { oysterFixture, fitOyster } from './oyster-fixtures.js';
import { houseFixture, fitHouse } from './house-fixtures.js';
import { cabinets, foundryFixture, stacks, machines } from './foundry.js';

// Exposed south faces are authored from the front, one 32px tile per course.
// Keep every fitting inside its own column so a broken neighbour leaves a
// closed end, and no second collision or quest target is created.
const pipes = new Map();
// Directions are the open ports of each fitting. The second value is the
// height of the horizontal centre line in source pixels, measured from top.
for (const [y, entries] of [
  [10, { E: [48], EW: [49, 50, 64, 98], EWS: [51, 66], WS: [52], WN: [63], EWN: [72, 75],
    EWNS: [73, 76], ES: [74], W: [77], WNS: [79], EN: [103], ENS: [114] }],
  [16, { ES: [54], E: [56, 105], W: [57, 108], WN: [62], EWS: [70, 90], WNS: [78],
    EWNS: [80, 84], EW: [83, 85, 99], WS: [86], EN: [87], EWN: [96, 115], ENS: [112],
    NS: [53, 58, 59, 61, 65, 67], S: [68], N: [69, 100] }],
  [24, { ES: [55], EN: [60], EWS: [71, 89], E: [81, 106], WN: [82], EWNS: [88, 92],
    EW: [91, 93, 101], W: [94, 107], WNS: [95], EWN: [97], WS: [102], ENS: [113] }],
  [8, { E: [104], W: [109] }],
]) {
  for (const [ports, ids] of Object.entries(entries)) for (const id of ids) pipes.set(id, { ports, y: y / 32 });
}

// Frame, inset, top, sill and arch rise, measured in source pixels.
// Wider windows occupy two columns, so the middle seam has no jamb.
const casements = new Map();
for (const [first, inset, top, sill, rise = 0, width = 1, rows = 2] of [
  [1, 8, 26, 27], [3, 5, 13, 17], [6, 2, 11, 9],
  [16, 3, 1, 30, 8], [17, 3, 1, 30, 8], [18, 3, 6, 18, 13],
  [19, 8, 14, 18, 9], [20, 10, 16, 6, 6], [21, 2, 1, 30], [22, 6, 1, 24, 0, 2],
  [32, 4, 8, 18], [33, 8, 8, 18, 0, 2], [35, 6, 16, 18],
  [36, 6, 10, 30], [37, 8, 14, 17, 0, 2], [48, 2, 13, 11, 9],
  [49, 2, 5, 30, 11], [50, 4, 7, 30, 11], [51, 7, 11, 11, 9],
  [52, 10, 19, 6, 5], [64, 3, 4, 26, 15], [65, 4, 4, 30, 17, 2, 4],
  [67, 8, 11, 30, 10, 2, 4], [69, 9, 17, 30, 8, 2, 3],
]) {
  for (let row = 0; row < rows; row++) for (let col = 0; col < width; col++)
    casements.set(first + row * 8 + col, {
      l: col === 0 ? inset / 32 : 0, r: col === width - 1 ? 1 - inset / 32 : 1,
      top: row === 0 ? top / 32 : 0, bottom: row === rows - 1 ? sill / 32 : 1,
      arch: row === 0 ? rise / 32 : 0, stone: first === 18 || first === 64 || first === 65,
    });
}

export function wallFixture(sheet, tile) {
  const k = tile & 255;
  const borough = boroughFixture(sheet, k);
  if (borough) return borough;
  const treats = treatsFixture(sheet, k);
  if (treats) return treats;
  const phantom = phantomFixture(sheet, k);
  if (phantom) return phantom;
  const pageant = pageantFixture(sheet, k);
  if (pageant) return pageant;
  const depths = depthsFixture(sheet, k);
  if (depths) return depths;
  const nursery = nurseryFixture(sheet, k);
  if (nursery) return nursery;
  const marina = marinaFixture(sheet, k);
  if (marina) return marina;
  switch (sheet) {
    case 'City_TileC':
      if ([150, 158, 165, 167, 173, 175].includes(k)) return 'river window';
      break;
    case quadSheet:
      if (k === 238) return 'hanging sign';
      if (k >= 216 && k <= 242 && k % 8 <= 2) return 'balcony course';
      break;
    case hallSheet:
      if (k === 224 || k === 232) return 'winter banner';
      if ([1, 3, 44, 226].includes(k)) return 'ice frieze';
      break;
    case chains:
      if (k === 25) return 'wall shackle';
      break;
    case manor:
      if ([4, 5, 12, 13].includes(k)) return 'knight relief';
      if (k === 36) return 'wall shackle';
      if (k === 84 || k === 85) return 'beast mask';
      if ([188, 189, 190, 196, 197, 198, 205, 206].includes(k)) return 'manor standard';
      if ([57, 58, 65, 66, 73, 74, 81, 82].includes(k)) return 'recessed cage';
      break;
    case works:
      if ([10, 67, 68, 75, 76, 77, 78, 85, 86].includes(k)) return 'mill grille';
      if ([83, 84, 90, 91, 157].includes(k)) return 'mill control';
      if ([189, 190, 191, 197, 198, 199, 205, 206, 207].includes(k)) return 'mill girder';
      if ([131, 132, 133, 139, 140, 141, 231, 239].includes(k)) return 'mill mesh';
      if ([154, 155, 162, 163, 240, 241, 248, 249].includes(k)) return 'mill glass';
      if ([117, 118, 119, 125, 218, 250, 251, 252].includes(k)) return 'mill plates';
      if ([20, 23, 28, 31, 39, 47, 69, 70, 80, 81].includes(k)) return 'mill fracture';
      break;
    case lutwidge:
      if ([59, 67, 75, 83, 91].includes(k)) return 'town ladder';
      if ([112, 113, 114, 120, 122].includes(k)) return 'town lintel';
      if ([150, 151, 158].includes(k)) return 'window planter';
      if (k >= 128 && k <= 175 && k !== 159) return 'town sash';
      if (k >= 179 && k <= 183 || k >= 187 && k <= 191) return 'town oculus';
      if ([195, 196, 199, 203, 204, 205, 206, 207, 215].includes(k)) return 'inn bracket';
      if ([7, 14, 15, 23, 37, 46, 47, 54, 55, 94, 95, 159, 254, 255].includes(k)) return 'town ledge';
      break;
    case 'do2':
      if (k === 83) return 'root arch';
      break;
    case '地中海Tile_C':
      if (k >= 240 && k <= 242 || k === 248 || k === 250) return 'plaster portal';
      if (k === 59 || k === 67) return 'azure door';
      if (k === 144 || k === 145 || k === 152 || k === 153) return 'blue shutters';
      if (k === 191 || k === 198 || k === 199 || k === 206 || k === 207) return 'coastal vine';
      if (k === 108 || k === 118 || k === 119) return 'coastal slit';
      break;
    case '古い羊の店２':
      if ([192, 193, 194, 195, 196, 200, 202, 203, 204, 206, 207, 208, 210, 211, 212, 214, 215].includes(k))
        return 'gift trim';
      break;
    case 'TileE_interior2':
      if (casements.has(k)) return 'casement';
      if ([2, 10, 39, 47, 53, 61].includes(k)) return 'midnight pane';
      if ([98, 106, 114, 122].includes(k)) return 'ribbed column';
      break;
    case 'TileE_exterior':
      if (casements.has(k)) return 'casement';
      if ([53, 54, 55, 61, 62, 63, 79, 105, 113, 114, 116].includes(k)) return 'broken casing';
      break;
    case gardenSheet:
      if (k === 48 || k === 56) return 'flower window';
      if (k === 51 || k === 59) return 'garden portal';
      if (k === 156 || k === 164) return 'trailing vine';
      break;
    case silkSheet:
      if (k >= 152 && k <= 183 || [198, 199, 206, 207, 214, 215, 222, 223].includes(k)) return 'web strands';
      break;
    case '食肉園 (7)':
      if (k === 198 || k === 199 || k === 230) return 'diamond light';
      if (k === 206 || k === 207 || k === 214 || k === 215) return 'round light';
      if (k >= 192 && k <= 197) return 'biscuit mould';
      break;
    case 'do8':
      if (k === 196) return 'carrion flower';
      break;
    case 'クイーン・ランド4':
      if ([18, 19, 20, 21, 26, 27, 28, 29].includes(k)) return 'sweet shelf';
      if ([32, 43, 44, 46, 47, 50, 58, 222, 230].includes(k)) return 'shop sign';
      if ([90, 92, 98, 100, 106, 108, 109, 110, 114, 116, 117, 118, 124, 132,
        140, 141, 148, 149].includes(k)) return 'castle panel';
      break;
    case 'クイーン・ランド６':
      if ([13, 14, 21, 22].includes(k)) return 'fair pennants';
      break;
    case 'Dungeon_C':
      if (k >= 208 && k <= 223) return 'stage curtain';
      break;
    case 'VXTileD':
      if (k === 4 || k === 12) return 'stage curtain';
      if (k === 20) return 'pendulum clock';
      if (k === 205) return 'pinned letter';
      if (k === 47 || k === 55) return 'barred hatch';
      if (k === 129 || k === 137) return 'library shelves';
      if ([103, 110, 127].includes(k)) return 'chapel fixture';
      if ([180, 188, 181, 189, 196, 197, 204, 236, 237].includes(k)) return 'hung artwork';
      if ([213, 214, 215, 221, 222, 223, 234, 239].includes(k)) return 'tool rack';
      if ([134, 142, 229, 230, 231, 235, 238].includes(k)) return 'stock shelf';
      if ([246, 247, 254, 255].includes(k)) return 'armor rack';
      if ([128, 131, 132, 136, 139, 140, 150, 158, 166, 81, 82, 89, 90, 97, 98,
        83, 84, 85, 91, 92, 93, 99, 100, 101, 164, 172, 194, 202, 198, 199, 206, 207].includes(k))
        return 'recessed furnishing';
      if ([65, 74, 75, 117, 120, 122, 165, 187, 195, 203, 212, 219, 220, 225].includes(k))
        return 'display ledge';
      break;
    case naveSheet: return naveFixture(k);
    case 'City_TileE-2 (2)':
    case '時計塔':
    case 'evilcastle_C': return spireFixture(sheet, k);
    case '雪国 (2)':
    case '雪国 (3)':
    case '雪国 (4)':
    case 'ウィンターベル':
    case 'ウィンターベル (11)':
    case 'かまくらTile':
    case '雪仕様吊橋タイル': return frostlineFixture(sheet, k);
    case 'クインランド (3)':
    case 'クインランド (2)': return entertainFixture(sheet, k);
    case '巨大部屋-4':
    case '巨大部屋-2':
    case '巨大部屋-3':
    case '巨大部屋-1':
    case 'フリッセル (4)': return giantFixture(sheet, k);
    case 'オックス・ウォード (2)':
    case 'オックス・ウォード (3)':
    case 'オックス・ウォード':
    case '本棚':
    case 'ラドウィッジ下層': return academyFixture(sheet, k);
    case 'do10':
    case '名無しの森 (3)':
    case '名無しの森':
    case 'do7':
    case '名無しの森 (2)': return wildwoodFixture(sheet, k);
    case '食肉園 (8)': return sweetFixture(sheet, k);
    case 'tileb_interior': return tavernFixture(sheet, k);
    case 'do8':
    case '雪国 (10)': return thicketFixture(sheet, k);
    case 'RoyalTileset-TileE':
    case '廃駅３': return expressFixture(sheet, k);
    case 'かぼちゃの家Ｂ':
    case 'オイスターＢ': return gourdFixture(sheet, k);
    case 'ラドウィッジ下層 (4)':
    case 'クリミア (4)': return lodgingFixture(sheet, k);
    case 'PirateShipInv-Cove': return coveFixture(k);
    case LIBRARY_ART: return folioFixture(k);
    case '地中海Tile_B': return azureFixture(k);
    case 'オイスターＣ': return oysterFixture(k);
    case 'Inside_B':
      if (k >= 144 && k <= 159) return 'stage curtain';
      if (k === 160 || k === 168) return 'pendulum clock';
      if (k === 166 || k === 167) return 'landscape';
      if (k === 35 || k === 43) return 'chapel glass';
      if (k === 38 || k === 46) return 'barred hatch';
      return houseFixture(k);
    case 'tilec_interior':
      if (k === 119 || k === 127) return 'stone angel';
      if ([3, 4, 11, 12].includes(k)) return 'stag trophy';
      if ([13, 21, 20, 28, 29, 37].includes(k)) return 'castle pennant';
      if (k === 66) return 'armorial shield';
      if (k >= 132 && k <= 159 && k % 8 >= 4) return 'carved arcade';
      if ([180, 187, 188, 195, 196, 197, 203, 204, 205].includes(k)) return 'gilded altarpiece';
      if (k >= 224) return 'castle gallery';
      break;
    case 'Inside_C':
      if (k >= 25 && k <= 31) return 'bottle ledge';
      if ([10, 11, 17, 18, 19, 46, 47, 53, 87, 102].includes(k)) return 'pantry shelf';
      if ([123, 129, 132, 133, 136].includes(k)) return 'tool hooks';
      if (k === 191 || k === 199) return 'cracked pier';
      if ([203, 211, 212, 219, 220].includes(k)) return 'brass boiler';
      break;
    case 'クリミア (6)':
      if ([186, 187, 194, 195, 202, 203].includes(k)) return 'hospital screen';
      if ([6, 7, 14, 15].includes(k)) return 'ward shutter';
      if ([160, 161, 168, 169, 176, 177].includes(k)) return 'ward lift';
      if ([38, 39, 46, 47, 86, 87, 94, 95, 101, 109, 151, 159].includes(k)) return 'ward sash';
      if ([130, 131, 138, 139].includes(k)) return 'ward porthole';
      if ([184, 185, 192, 193, 200, 201, 188, 189, 196, 197, 204, 205].includes(k)) return 'ward blind';
      if (k === 210 || k === 211) return 'ward air grille';
      if (k === 20 || k === 28 || k === 68 || k === 76) return 'ward utilities';
      if ([21, 29, 81, 82, 89, 90, 85, 93, 198, 199, 206, 207, 208, 209, 216, 217, 224, 225, 240, 248].includes(k)) return 'ward frame';
      break;
    case 'ウィンターベル (1)':
      if (k === 201) return 'town ladder';
      if (k === 222 || k === 238 || k === 250) return 'shop plaque';
      if (k === 22 || k === 63 || k === 79 || k === 87) return 'snow vent';
      break;
    case 'ウィンターベル (10)':
      if (k === 176) return 'winter flower box';
      if (k >= 128 && k <= 188 && ![176, 184].includes(k))
        return k === 149 || k === 157 ? 'winter breach' : 'winter window';
      if ([200, 201, 202, 203, 208, 209, 210, 211, 212, 220].includes(k)) return 'winter breach';
      break;
    case 'ウィンターベル (7)':
      if ([40, 41, 48, 49, 56, 57].includes(k)) return 'timber brace';
      if ([44, 45, 46, 52, 53, 54].includes(k)) return 'snow shelf';
      break;
    case 'きのこTile03':
      if ([167, 175, 183, 221, 222, 223, 230, 231, 238, 239].includes(k) || k >= 240) return 'shelf fungus';
      break;
    case 'do5':
      if (k === 57 || k === 65) return 'vein mesh';
      // Only the jambs can support roots. The middle can be open sky.
      if ([40, 42, 48, 50, 56, 58, 64, 66, 45, 47, 53, 55].includes(k)) return 'ossuary rim';
      if ([67, 68, 75, 76].includes(k)) return 'bone arch';
      break;
    case '少女の悪夢':
      if ([176, 177, 184, 185].includes(k)) return 'chained door';
      if ([210, 211, 218, 219].includes(k)) return 'vault wheel';
      if (k === 186) return 'wailing mask';
      if ([196, 197, 204, 205].includes(k)) return 'watching eye';
      break;
    case 'クイーン・ランド (5)':
      if (k === 247 || k === 255) return 'theater banner';
      if ([5, 6, 13, 14, 21, 22, 29, 30].includes(k)) return 'bunting';
      break;
    case 'クリミア (5)':
      if ([220, 221, 228, 229, 196, 197].includes(k)) return 'carton rack';
      if (k === 17 || k === 18) return 'flower spray';
      if (k === 163 || k === 164) return 'wall rubble';
      if (k === 165) return 'work boots';
      if (k === 173 || k === 181 || k === 189) return 'electrical conduit';
      if (k === 146 || k === 147 || k === 154 || k === 155) return 'ward bulletin';
      if (k === 81 || k === 89) return 'ornate guard';
      if (k === 91 || k === 194) return 'ward plate';
      if ([0, 1, 8, 9, 16, 24].includes(k)) return 'trailing vine';
      if (k >= 148 && k <= 151 || k >= 156 && k <= 159) return 'locker';
      if (k >= 76 && k <= 79 || k >= 84 && k <= 87) return 'boarded wall';
      if (k >= 92 && k <= 95 || k >= 100 && k <= 103) return 'iron guard';
      if (k === 172 || k === 180) return 'extinguisher';
      break;
    case 'VXTileE':
      if (k === 214 || k === 215) return 'web strands';
      if ([48, 49, 50, 56, 57, 58, 64, 72].includes(k)) return 'mine entrance';
      if ([176, 177, 178, 179, 180, 184, 185, 186, 187, 188, 193, 195, 196, 201, 208, 210].includes(k))
        return 'crypt masonry';
      if ([244, 245, 252, 253].includes(k)) return 'crypt books';
      if ([223, 231, 239, 247, 243, 251].includes(k)) return 'crypt cabinet';
      if (k === 114) return 'mine timber';
      if (k === 255) return 'pinned paper';
      break;
    case 'VXTileB':
      if ([2, 3, 4, 11].includes(k)) return 'shop plaque';
      if (k === 156 || k === 42) return 'garden bracket';
      if (k === 224 || k === 232) return 'shrine relief';
      break;
    case 'mapc_01':
      if (k === 238) return 'porthole';
      if (k === 5 || k === 6) return 'quay sconce';
      if (k === 207 || k === 215) return 'ship helm';
      if (k === 231) return 'ship vent';
      if (k === 153 || k === 161) return 'hull ladder';
      if (k === 116 || k === 117) return 'mooring pin';
      if (k === 222 || k === 230 || k === 218 || k === 219) return 'rigging block';
      if (k === 44 || k === 46 || k === 52 || k === 54 || k === 60 || k === 62) return 'stair jamb';
      if ([21, 22, 23, 49, 112, 113, 120, 121, 122, 123, 124, 125, 130, 131, 132, 133, 134, 138, 139, 140,
        141, 142, 143, 146, 147, 148, 149, 150, 151, 156, 158, 159, 164, 166, 167, 221, 224, 225, 226,
        227, 228, 232, 233, 234, 235, 236, 241, 242, 243, 244, 249, 250, 251, 252].includes(k)) return 'ship siding';
      if (k === 16 || k === 17) return 'repair boards';
      if (k === 18) return 'ship fitting';
      if (k === 20) return 'twin coils';
      break;
    case 'ビリングズゲート':
      if ([64, 65, 72, 73].includes(k)) return 'tackle rack';
      if ([7, 15, 75, 164, 165].includes(k)) return 'ship fitting';
      if ([39, 47].includes(k)) return 'hook post';
      break;
    case machines:
    case stacks:
      return foundryFixture(sheet, k) || null;
    case cabinets:
      if (pipes.has(k)) return 'pipe';
      if ([24, 25, 32, 33].includes(k)) return 'hanging basin';
      if (k === 9) return 'mirror';
      if (k === 17) return 'iron washstand';
      return foundryFixture(sheet, k) || null;
    case 'クインランド':
      if ([133, 134, 141, 142].includes(k)) return 'gold proscenium';
      if (k === 71) return 'palace sconce';
      break;
    case 'FW_Horror_Tile-C':
      if ([6, 14, 22, 199].includes(k)) return 'ward smear';
      if (k === 13 || k === 21) return 'ward cord';
      if (k === 173) return 'ward note';
      if (k === 150) return 'tool hooks';
      if ([51, 53, 54, 55, 59, 61, 62, 63, 66, 68, 69, 70, 71, 74, 76, 77, 78, 79].includes(k)) return 'inset cabinet';
      if ([134, 135, 142, 143].includes(k)) return 'ward chain';
      if ([144, 145, 152, 153, 216, 217, 218, 219].includes(k)) return 'ward portrait';
      if ([162, 163, 164, 170, 171, 172].includes(k)) return 'ward mirror';
      if (k === 226 || k === 234) return 'blade rack';
      if (k === 148 || k === 156) return 'ward boards';
      if ([37, 39, 45, 47].includes(k)) return 'barred panel';
      if (k === 38 || k === 46) return 'prison slit';
      if (k === 67 || k === 75) return 'wall effigy';
      if (k === 158) return 'tool hooks';
      if (k >= 16 && k <= 19 || k >= 24 && k <= 27 || k >= 32 && k <= 36 || k >= 40 && k <= 44) return 'ward window';
      break;
    case 'Outside_C':
      if (k === 112 || k === 113 || k === 120 || k === 121) return 'ogive';
      if (k === 114 || k === 122) return 'wall aperture';
      break;
    case 'Outside_B':
    case 'Dungeon_B': {
      if (sheet === 'Dungeon_B' && [112, 113, 114, 115, 116, 118, 120, 121, 122, 123, 124, 126].includes(k))
        return 'mine supports';
      if (sheet === 'Outside_B') {
        if (k === 6) return 'shop plaque';
        if (k === 87) return 'wall fern';
        if (k === 199) return 'vent';
        if ([33, 38, 39, 42, 43, 45, 46, 47].includes(k)) return 'village window';
        if ([50, 51, 52, 54, 58, 59, 60, 62].includes(k)) return 'village arch';
        if (k === 48 || k === 57) return 'flower window';
        if (k === 55 || k === 63) return 'timber hood';
        if (k === 36 || k === 44) return 'painted glass';
      }
      const frame = sheet === 'Outside_B' ? k : k + 40;
      if ([196, 197, 198, 204, 205, 206].includes(frame)) return 'fracture';
      if (frame === 207) return 'vent';
      if ([192, 193, 200, 201].includes(frame)) return 'climber';
      if ([194, 202].includes(frame)) return 'trailing vine';
      if (frame === 195 || frame === 203) return 'wall fern';
      if (sheet === 'Dungeon_B') return cavernsFixture(sheet, k);
      break;
    }
    case 'VXTileC':
      if (k === 39 || k === 47) return 'parish doorway';
      if ([42, 132, 140, 148, 156, 164, 165, 172, 173].includes(k)) return 'parish window';
      if ([134, 135, 142, 143, 150, 151, 158, 159, 166, 167].includes(k)) return 'bay window';
      if ([69, 70, 77, 78].includes(k)) return 'hanging pennant';
      if ([29, 85, 86, 93, 94, 114].includes(k)) return 'dormer trim';
      if ([118, 126, 211, 215, 223].includes(k)) return 'parish sill';
      if ([168, 169, 170, 176, 177, 178, 184, 186].includes(k)) return 'garden lattice';
      if (k >= 180 && k <= 183 || k >= 188 && k <= 191) return 'shutter';
      if ([75, 76, 84].includes(k)) return 'trailing vine';
      break;
  }
  return null;
}

// Local coordinates: right, down and out from the wall, in tile units.
// Emit directly into the existing atlas batch, with no per-object meshes.
export function fitWall(kind, tile, corners, emit, color, original, patina) {
  const k = tile & 255;
  const [x0, y0, z0] = corners[0], width = corners[3][0] - x0, height = y0 - corners[1][1];
  const point = (x, y, z) => [x0 + width * x, y0 - height * y, z0 + width * z];
  function face(mat, a, b, c, d) {
    const u = b[0] - a[0], v = b[1] - a[1], w = b[2] - a[2];
    const p = c[0] - a[0], q = c[1] - a[1], r = c[2] - a[2];
    const nx = v * r - w * q, ny = w * p - u * r, nz = u * q - v * p;
    const len = Math.hypot(nx, ny, nz);
    const light = 0.76 + (0.27 * ny + 0.16 * nz - 0.12 * nx) / len;
    emit(mat, [a, b, c, d], [light, light, light, light], [nx / len, ny / len, nz / len]);
  }
  // A tapered, capped four-sided section. Positive depth starts at the
  // wall for mounted brackets, further forward for rods held in the air.
  function bar(mat, x, y, X, Y, radius, back, front, tip = radius, seam = false) {
    const len = Math.hypot(X - x, Y - y), dx = (Y - y) / len, dy = (x - X) / len;
    // The two halves of a wide arch terminate on the column boundary.
    const start = seam && x === 0 ? 0 : dx * radius, end = seam && X === 1 ? 0 : dx * tip;
    // Slanted casing sections meet at a horizontal cut. Square the end
    // there so neither section sticks into the neighbouring damage cell.
    const startY = seam && (y === 0 || y === 1) ? 0 : dy * radius;
    const cap = z => [point(x + start, y + startY, z), point(x - start, y - startY, z),
      point(X - end, Y - dy * tip, z), point(X + end, Y + dy * tip, z)];
    const a = cap(back), b = cap(front);
    face(mat, ...b);
    if (back > 0) face(mat, a[3], a[2], a[1], a[0]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      face(mat, b[i], a[i], a[j], b[j]);
    }
  }
  function loop(mat, x, y, rx, ry, w, z, count = 12, band = null) {
    const step = Math.PI * 2 / count;
    const at = (i, scale, depth) => point(x + scale * rx * Math.cos(i * step), y + scale * ry * Math.sin(i * step), depth);
    const inner = 1 - w / rx;
    for (let i = 0; i < count; i++) {
      const paint = band && i % 3 === 1 ? band : mat;
      const a = at(i, 1, z), b = at(i + 1, 1, z), c = at(i + 1, inner, z), d = at(i, inner, z);
      const A = at(i, 1, z - w), B = at(i + 1, 1, z - w), C = at(i + 1, inner, z - w), D = at(i, inner, z - w);
      face(paint, a, d, c, b);
      face(paint, a, b, B, A);
      face(paint, d, D, C, c);
      face(paint, A, B, C, D);
    }
  }
  if (kind && oysterFixture(k) === kind) return fitOyster(kind, k, color, original, bar, loop);
  if (kind && azureFixture(k) === kind) return fitAzure(kind, k, color, original, bar, loop);
  if (kind && folioFixture(k) === kind) return fitFolio(kind, k, color, original, bar);
  if (kind && coveFixture(k) === kind) return fitCove(kind, k, color, original, bar, loop);
  if (kind?.startsWith('lodging ')) return fitLodging(kind, k, color, original, bar, loop);
  if (kind?.startsWith('gourd ')) return fitGourd(kind, k, color, original, bar, loop);
  if (['royal crest', 'royal pennant', 'royal curtain', 'carriage clock', 'station dial', 'station pinion', 'station grille'].includes(kind)) return fitExpress(kind, k, color, original, bar, loop);
  if (kind?.startsWith('thicket ')) return fitThicket(kind, k, color, original, bar, loop);
  if (kind?.startsWith('tavern ')) return fitTavern(kind, k, color, original, bar, loop);
  if (kind?.startsWith('sweet ')) return fitSweet(kind, k, color, original, bar, loop);
  if (kind?.startsWith('wildwood ')) return fitWildwood(kind, k, color, original, bar, loop);
  if (kind?.startsWith('academy ')) return fitAcademy(kind, k, color, original, bar, loop);
  if (kind?.startsWith('giant ')) return fitGiant(kind, k, color, original, bar, loop);
  if (kind?.startsWith('borough ')) return fitBorough(kind, k, color, original, bar, loop);
  if (kind?.startsWith('treats ')) return fitTreats(kind, k, color, original, bar, loop);
  if (kind?.startsWith('phantom ')) return fitPhantom(kind, k, color, original, bar, loop);
  if (kind?.startsWith('pageant ')) return fitPageant(kind, k, color, original, bar, loop);
  if (kind?.startsWith('depths ')) return fitDepths(kind, k, color, original, bar, loop);
  if (kind?.startsWith('nursery ')) return fitNursery(kind, k, color, original, bar, loop);
  if (kind?.startsWith('marina ')) return fitMarina(kind, k, color, original, bar, loop);
  if (kind?.startsWith('caverns ')) return fitCaverns(kind, k, color, original, bar, loop);
  if (kind?.startsWith('entertain ')) return fitEntertain(kind, k, color, original, bar, loop);
  if (kind?.startsWith('frostline ')) return fitFrostline(kind, k, color, original, bar, loop);
  if (kind?.startsWith('spire ')) return fitSpire(kind, k, color, original, bar, loop);
  if (kind === 'lancet' || kind === 'rose' || kind === 'arched light')
    return fitNave(k, color, original, bar, loop);
  if (kind && kind !== 'wine cabinet' && kind !== 'library shelves' && houseFixture(k) === kind)
    return fitHouse(kind, k, color, original, bar, loop);
  if (kind === 'ward shutter') {
    const casing = color(66, 61, 55), lip = color(102, 96, 90);
    original([0.021, 0.021]);
    const edge = k % 2 ? 0.955 : 0.045;
    bar(casing, edge, 0, edge, 1, 0.044, 0, 0.118);
    const rim = k < 8 ? 0.05 : 0.95;
    bar(lip, 0, rim, 1, rim, 0.044, 0, 0.083);
    for (let j = 1; j <= 5; j++) bar(casing, 0, j / 6, 1, j / 6, 0.011, 0.02, 0.04);
    if (k >= 14) bar(lip, k % 2 ? 0.1 : 0.65, 0.74, k % 2 ? 0.35 : 0.9, 0.74, 0.028, 0.02, 0.092);
    return;
  } else if (kind === 'ward lift') {
    // The left tile is mostly clear. Keep the two original call buttons
    // beside the cab and leave the event's floor number above the doors.
    original([0.018, 0.018]);
    const trim = color(84, 81, 77);
    if (k === 160 || k === 161) {
      bar(trim, k === 160 ? 0.825 : 0, 0.94, 1, 0.94, 0.05, 0, 0.092);
    } else if (k % 2) {
      for (const x of [0.034, 0.966]) bar(trim, x, k === 169 ? 0.016 : 0, x, 1, 0.03, 0, 0.097);
      bar(color(53, 51, 49), 0.5, k === 169 ? 0.17 : 0, 0.5, 1, 0.009, 0.018, 0.024);
      const rim = k === 169 ? 0.085 : 0.956;
      bar(trim, 0, rim, 1, rim, 0.04, 0, 0.124);
    } else if (k === 168 || k === 176) {
      bar(trim, 0.882, 0, 0.882, 1, 0.043, 0, 0.092);
      if (k === 168) {
        bar(trim, 0.674, 0.31, 0.674, 0.61, 0.066, 0, 0.075);
        loop(color(183, 172, 139), 0.674, 0.46, 0.048, 0.048, 0.022, 0.095, 8);
      }
    }
    return;
  } else if (kind === 'ward sash' || kind === 'ward porthole') {
    const port = kind === 'ward porthole', dark = k >= 101 && !port;
    const frame = dark ? color(90, 72, 62) : color(180, 186, 189);
    const upper = k === 38 || k === 39 || k === 86 || k === 87 || k === 101 || k === 151 || k === 130 || k === 131;
    const narrow = k === 86 || k === 87 || k === 94 || k === 95;
    const low = k === 46 || k === 47 ? 0.43 : narrow ? 0.618 : 0.953;
    const start = k === 151 ? 0.287 : 0;
    original([0.026, 0.026]);
    for (const x of narrow ? [0.126, 0.84] : [0.037, 0.963]) bar(frame, x, start, x, upper ? 1 : low, 0.034, 0, 0.089);
    const y = upper ? start + 0.039 : low;
    bar(frame, narrow ? 0.076 : 0, y, narrow ? 0.908 : 1, y, 0.038, 0, upper ? 0.095 : 0.164);
    if (port && upper) loop(frame, 0.5, 0.72, 0.232, 0.244, 0.031, 0.087);
    return;
  } else if (kind === 'ward air grille') {
    original([0.022, 0.022]);
    for (const y of [0.43, 0.55, 0.67])
      bar(color(67, 66, 63), 0.015, y, 0.985, y, 0.024, 0.02, 0.09);
    return;
  } else if (kind === 'ward blind') {
    const blue = k % 8 >= 4, rod = blue ? color(77, 68, 96) : color(156, 146, 123);
    original([0.022, 0.066, 0.039, 0.081, 0.026, 0.038, 0.022]);
    const l = blue && !(k % 2) ? 0.32 : 0, r = blue && k % 2 ? 0.63 : 1;
    if (k < 192) bar(rod, l, blue ? 0.39 : 0.63, r, blue ? 0.39 : 0.63, 0.033, 0, 0.106);
    else if (k >= 200) bar(rod, l, 0.47, r, 0.47, 0.02, 0.012, 0.091);
    else {
      const x = k % 2 ? r - 0.03 : l + 0.03;
      bar(rod, x, 0, x, 1, 0.019, 0, 0.087);
    }
    return;
  } else if (kind === 'ward utilities' || kind === 'ward frame') {
    const utility = kind === 'ward utilities';
    original(utility ? [0.008, 0.071, 0.074, 0.008] : [0.009, 0.046, 0.046, 0.009]);
    if (k === 216 || k === 217 || k === 224 || k === 225) {
      const frame = color(106, 83, 51), rim = k < 224 ? 0.068 : 0.185;
      const x = k % 2 ? 0.47 : 0.34;
      bar(frame, x, k < 224 ? rim : 0, x, k < 224 ? 1 : rim, 0.038, 0, 0.085);
      bar(frame, k % 2 ? 0 : x, rim, k % 2 ? x : 1, rim, 0.033, 0, 0.09);
    } else if (utility) {
      const iron = color(73, 79, 71);
      if (k === 28) for (const y of [0.19, 0.41, 0.63]) bar(iron, 0.15, y, 0.88, y, 0.02, 0.048, 0.099);
      else if (k === 20) bar(iron, 0.13, 0.64, 0.91, 0.64, 0.042, 0, 0.102);
      else bar(iron, 0.47, k === 68 ? 0.63 : 0, 0.47, 1, 0.064, 0, 0.079);
    } else if (k === 198 || k === 199 || k === 206 || k === 207) {
      const brass = color(150, 118, 60), right = k % 2, top = k < 206;
      bar(brass, right ? 0.03 : 0.97, top ? 0.32 : 0.68, right ? 0.59 : 0.41, top ? 0.96 : 0.04, 0.036, 0, 0.073);
    } else {
      const split = k === 81 || k === 82 || k === 89 || k === 90;
      const high = k === 21 || k === 81 || k === 82 || k === 85 || k === 208 || k === 209 || k === 240;
      const y = high ? k === 21 ? 0.223 : 0.046 : 0.467;
      const l = split && k % 2 ? 0.45 : 0.04, r = split && !(k % 2) || k === 209 ? 0.55 : 0.96;
      bar(color(92, 86, 77), l, y, r, y, 0.032, 0, high ? 0.074 : 0.108);
    }
    return;
  } else if (kind === 'parish doorway') {
    const trim = color(74, 46, 28), stud = color(163, 119, 74);
    for (const x of [0.058, 0.942]) {
      bar(trim, x, k === 39 ? 0.514 : 0, x, 1, 0.043, 0, 0.103);
      bar(stud, x, 0.731, x, 0.817, 0.029, 0.098, 0.131);
    }
    if (k === 39) bar(trim, 0.015, 0.501, 0.985, 0.501, 0.051, 0, 0.142);
    return;
  } else if (kind === 'parish window' || kind === 'bay window') {
    const bay = kind === 'bay window', right = bay && k % 2;
    const frame = color(81, 53, 33), rim = color(137, 113, 84);
    const depth = bay ? 0.159 : 0.048;
    if (bay) original(right ? [0.159, 0.161, 0.159, 0.019] : [0.019, 0.159, 0.161, 0.159]);
    else original([0.026, 0.048, 0.026]);
    const upper = [132, 134, 135, 148, 150, 151].includes(k);
    const lower = [140, 142, 143, 156, 158, 159, 166, 167].includes(k);
    const a = lower ? 0 : 0.139, b = upper ? 1 : 0.854;
    for (const x of [0.164, 0.836]) {
      const z = bay && (right ? x > 0.5 : x < 0.5) ? 0.105 : depth;
      bar(frame, x, a, x, b, 0.024, 0, z + 0.032);
    }
    if (!upper) bar(rim, 0.071, b, 0.929, b, 0.042, 0, depth + 0.065);
    return;
  } else if (kind === 'hanging pennant') {
    original([0.024, 0.074, 0.033, 0.082, 0.035]);
    const x = k % 2 ? 0.824 : 0.176;
    bar(color(128, 79, 33), x, 0, x, 1, 0.022, 0, 0.089);
    return;
  } else if (kind === 'dormer trim') {
    original([0.018, 0.072, 0.115, 0.072, 0.018]);
    const left = k === 85 || k === 93;
    if (k === 114) loop(color(129, 92, 63), 0.5, 0.475, 0.28, 0.282, 0.037, 0.154);
    else bar(color(82, 48, 31), left ? 0.978 : 0.022, 0.137, left ? 0.242 : 0.758, 0.942, 0.023, 0.011, 0.138);
    return;
  } else if (kind === 'parish sill') {
    original([0.031, 0.084, 0.031]);
    const y = k === 118 ? 0.89 : k === 126 ? 0.274 : 0.654;
    bar(color(112, 77, 43), 0.084, y, 0.916, y, 0.032, 0, 0.129);
    return;
  } else if (kind === 'lift surround') {
    original([0.028, 0.043, 0.028]);
    const col = k % 8;
    if (col !== 1) {
      const u = col ? 0.879 : 0.121;
      bar(color(84, 54, 28), u, 0, u, 1, 0.103, 0, 0.16);
      for (const y of [0.1, 0.9]) bar(color(185, 139, 77), u, y, u, y + 0.048, 0.024, 0.16, 0.191);
    } else bar(color(40, 29, 22), 0.5, 0, 0.5, 1, 0.015, 0.03, 0.085);
    return;
  } else if (kind === 'cabinet') {
    const iron = color(63, 48, 39), wear = color(149, 117, 81);
    original([0.076, 0.092, 0.092, 0.076]);
    for (const x of [0.021, 0.979]) bar(iron, x, 0, x, 1, 0.021, 0, 0.116);
    if ([164, 165, 166, 186, 187, 188, 38].includes(k)) {
      for (const y of [0.31, 0.791]) bar(iron, 0.041, y, 0.959, y, 0.026, 0.091, 0.17);
    } else if ([10, 11, 12, 13, 34, 35, 37, 136, 137, 141, 142, 143, 160].includes(k)) {
      const x = k === 10 || k === 34 || k === 136 ? 0.864 : 0.148;
      bar(wear, x, 0.172, x, 0.564, 0.025, 0.088, 0.173);
    }
    return;
  } else if (kind === 'ribbed duct') {
    original([0.008, 0.132, 0.207, 0.235, 0.207, 0.132, 0.008]);
    for (const x of [0.139, 0.861]) bar(color(119, 78, 39), x, 0, x, 1, 0.027, 0.058, 0.155);
    return;
  } else if (kind === 'tap') {
    original([0.015, 0.016]);
    const bronze = color(164, 89, 38);
    bar(bronze, 0.5, 0.446, 0.5, 0.713, 0.043, 0, 0.198);
    bar(bronze, 0.35, 0.453, 0.65, 0.453, 0.022, 0.063, 0.148);
    return;
  } else if (kind === 'observation slot' || kind === 'mesh screen') {
    const mesh = kind === 'mesh screen', top = mesh ? k === 246 : k < 232;
    const metal = mesh ? color(57, 73, 56) : color(88, 58, 37);
    original([0.015, 0.018, 0.015]);
    const y = mesh ? top ? 0.046 : 0.928 : top ? 0.592 : 0.414;
    bar(metal, 0.028, y, 0.972, y, 0.041, 0, 0.111);
    for (const x of [0.061, 0.939]) bar(metal, x, top ? y : 0, x, top ? 1 : y, 0.034, 0, 0.098);
    if (mesh) for (let i = 0; i < 4; i++) {
      const u = 0.217 * i;
      bar(metal, 0.079 + u, 0.084, 0.265 + u, 0.932, 0.012, 0.025, 0.061);
      bar(metal, 0.265 + u, 0.084, 0.079 + u, 0.932, 0.012, 0.025, 0.061);
    }
    return;
  } else if (['service panel', 'vent cover', 'switch box', 'level sign'].includes(kind)) {
    const metal = color(103, 77, 48);
    original([0.041, 0.057, 0.057, 0.041]);
    if (kind === 'vent cover') {
      const top = k === 212 ? 0.638 : 0.092, bottom = k === 220 ? 0.422 : 0.887;
      for (let y = top; y <= bottom; y += 0.116) bar(metal, 0.121, y, 0.889, y, 0.022, 0.038, 0.107);
    } else if (kind === 'service panel') {
      for (const x of [0.082, 0.918]) bar(metal, x, 0.071, x, 0.929, 0.026, 0, 0.073);
    } else if (kind === 'switch box') bar(metal, 0.49, 0.415, 0.533, 0.629, 0.042, 0.042, 0.173);
    else bar(metal, 0.095, 0.706, 0.905, 0.706, 0.026, 0, 0.093);
    return;
  } else if (kind === 'steel band' || kind === 'service frame') {
    original([0.031, 0.041, 0.031]);
    const edge = color(101, 70, 40);
    if (kind === 'steel band') {
      const y = k >= 248 ? 0.435 : 0.566;
      bar(edge, 0, y, 1, y, 0.027, 0, 0.087);
    } else {
      const x = k % 2 ? 0.869 : 0.126;
      bar(edge, x, 0.01, x, 0.99, 0.037, 0, 0.098);
    }
    return;
  } else if (kind === 'balcony course') {
    const ash = color(113, 102, 85), trim = color(178, 159, 123);
    original([0.012, 0.019, 0.012]);
    if (k % 8 !== 1) {
      const x = k % 8 ? 0.836 : 0.164;
      bar(ash, x, 0.001, x, 0.999, 0.074, 0, 0.102);
      bar(trim, x, 0.001, x, 0.999, 0.028, 0.099, 0.137);
    }
    if (k < 232 || k >= 240) {
      bar(ash, 0, 0.172, 1, 0.172, 0.084, 0, 0.147);
      bar(trim, 0, 0.113, 1, 0.113, 0.041, 0.133, 0.166);
    } else bar(ash, 0, 0.976, 1, 0.976, 0.023, 0, 0.062);
    return;
  } else if (kind === 'hanging sign') {
    original([0.072, 0.076, 0.072]);
    const brass = color(169, 112, 43);
    bar(brass, 0.017, 0.351, 0.976, 0.351, 0.043, 0, 0.095);
    for (const x of [0.236, 0.746]) bar(brass, x, 0.385, x, 0.493, 0.018, 0.015, 0.108);
    return;
  } else if (kind === 'castle gallery') {
    const top = !(k & 8), f = k & ~8;
    const bronze = color(138, 87, 43), bevel = color(203, 151, 71);
    const [first, last] = f === 224 || f === 225 ? [224, 225] :
      f >= 228 && f <= 230 ? [228, 230] : f === 244 || f === 245 ? [244, 245] : [f, f];
    const left = f === first, right = f === last;
    const inset = f === 231 ? 0.151 : f === 226 || f === 227 ? 0.105 : 0.032;
    const l = left ? inset : 0, r = right ? 1 - inset : 1;
    const y = top ? 0.137 : 0.837;
    if (f >= 240 && f < 244) {
      // The small unframed portraits have different silhouettes. Keep
      // the painted outline and lift only the carved centre of the frame.
      original([0.014, 0.064, 0.094, 0.064, 0.014]);
      bar(bronze, 0.471, 0.461, 0.529, 0.461, 0.036, 0, 0.047);
    } else if (f >= 246) {
      original([0.042, 0.077, 0.101, 0.077, 0.042]);
      for (const x of [0.056, 0.944]) bar(bronze, x, top ? 0.412 : 0, x, top ? 1 : 0.782, 0.044, 0, 0.121);
      if (!top) bar(bevel, 0.012, 0.802, 0.988, 0.802, 0.038, 0, 0.135);
    } else {
      original([0.046, 0.046]);
      for (const x of [l, r]) if (x > 0 && x < 1)
        bar(bronze, x, 0.001, x, 0.999, 0.029, 0, 0.082);
      bar(bronze, l, y, r, y, 0.042, 0, 0.094);
      bar(bevel, l, y, r, y, 0.012, 0.09, 0.11);
    }
    return;
  } else if (kind === 'carved arcade') {
    const wood = color(65, 38, 24), gilt = color(156, 97, 49);
    const left = !(k & 1), x = left ? 0.061 : 0.939;
    original([0.036, 0.047, 0.036]);
    bar(wood, x, 0, x, 1, 0.058, 0, 0.142);
    bar(gilt, x, 0, x, 1, 0.013, 0.141, 0.159);
    if (k < 140) {
      bar(wood, 0, 0.297, 1, 0.297, 0.087, 0, 0.127);
      bar(gilt, x, 0.781, 1 - x, 0.445, 0.037, 0, 0.103);
    } else if (k >= 156) {
      for (const u of [0.253, 0.5, 0.747]) bar(wood, u, 0.239, u, 0.96, 0.04, 0, 0.106);
      for (const v of [0.221, 0.937]) bar(wood, 0, v, 1, v, 0.052, 0, 0.162);
    }
    return;
  } else if (kind === 'gilded altarpiece') {
    const gilt = color(179, 127, 58);
    original([0.044, 0.099, 0.124, 0.099, 0.044]);
    if (k === 180 || k === 187 || k === 188) {
      bar(gilt, 0.5, 0.147, 0.5, 0.886, 0.024, 0, 0.144);
      bar(gilt, 0.382, 0.414, 0.618, 0.414, 0.02, 0, 0.149);
    } else {
      for (const x of [0.047, 0.953]) bar(gilt, x, 0, x, 1, 0.039, 0, 0.116);
      if (k >= 203) bar(gilt, 0.004, 0.893, 0.996, 0.893, 0.067, 0, 0.162);
    }
    return;
  } else if (kind === 'stag trophy') {
    const horn = color(202, 175, 132), hide = color(105, 70, 43);
    const left = k & 1, u = t => left ? t : 1 - t;
    original([0.006, 0.078, 0.159, 0.214, 0.267].map((z, j, a) => left ? z : a[4 - j]));
    if (k < 8) {
      bar(horn, u(0.903), 0.953, u(0.226), 0.38, 0.056, 0.051, 0.199, 0.029);
      for (const x of [0.251, 0.522, 0.748])
        bar(horn, u(x), 0.222 + x * 0.811, u(x + 0.048), 0.516 * x, 0.029, 0.082, 0.195, 0.01);
    } else {
      bar(hide, u(0.896), 0.009, u(0.9), 0.771, 0.097, 0.008, 0.229);
    }
    return;
  } else if (kind === 'castle pennant' || kind === 'armorial shield') {
    const brass = color(175, 127, 69);
    if (k === 66) {
      original([0.011, 0.131, 0.173, 0.131, 0.011]);
      bar(brass, 0.408, 0.506, 0.592, 0.506, 0.041, 0, 0.192);
    } else {
      original([0.017, 0.096, 0.031, 0.079, 0.039, 0.105, 0.015]);
      if (k === 13 || k === 20 || k === 29 || k === 37) bar(brass, 0.007, 0.066, 0.993, 0.066, 0.039, 0, 0.123);
      else bar(brass, 0.387, 0.116, 0.613, 0.116, 0.019, 0, 0.038);
    }
    return;
  } else if (kind === 'winter banner') {
    original([0.016, 0.044, 0.092, 0.063, 0.021, 0.062, 0.094, 0.046, 0.019]);
    const silver = color(142, 185, 233);
    if (k === 224) bar(silver, 0.073, 0.046, 0.927, 0.046, 0.042, 0, 0.113);
    else for (const x of [0.29, 0.71]) bar(silver, x, 0.29, 0.5, 0.591, 0.016, 0.021, 0.099);
    return;
  } else if (kind === 'ice frieze') {
    const pale = color(149, 205, 255), blue = color(58, 108, 192);
    original([0.035, 0.119, 0.148, 0.123, 0.035]);
    bar(blue, 0, 0.952, 1, 0.952, 0.048, 0, 0.172);
    if (k === 226) {
      for (const x of [0.17, 0.83]) {
        bar(pale, x, 0.91, x, 0.406, 0.051, 0, 0.162);
        bar(pale, x, 0.406, 0.5, 0.088, 0.052, 0, 0.162);
      }
    } else if (k === 44) bar(pale, 0, 0.17, 1, 0.17, 0.063, 0, 0.178);
    else bar(pale, k === 1 ? 0.07 : 0.93, 0.917, k === 1 ? 0.93 : 0.07, 0.08, 0.051, 0, 0.169);
    return;
  } else if (kind === 'knight relief') {
    original([0.015, 0.076, 0.136, 0.123, 0.073, 0.015]);
    const at = k < 8 ? 0.024 : 0.976;
    bar(color(70, 72, 77), 0.298, at, 0.702, at, 0.023, 0, 0.16);
    return;
  } else if (kind === 'wall shackle') {
    const metal = color(97, 94, 103);
    bar(color(47, 42, 53), 0.5, 0.289, 0.5, 0.661, 0.184, 0, 0.073);
    loop(metal, 0.5, 0.57, 0.173, 0.214, 0.038, 0.179);
    bar(metal, 0.5, 0.242, 0.5, 0.434, 0.069, 0.064, 0.212);
    return;
  } else if (kind === 'beast mask') {
    const bronze = color(85, 76, 83);
    original([0.019, 0.087, 0.16, 0.198, 0.16, 0.087, 0.019]);
    for (const d of [-1, 1]) {
      bar(bronze, 0.5 + d * 0.228, 0.399, 0.5 + d * 0.359, 0.178, 0.069, 0.046, 0.151, 0.009);
      bar(color(k === 84 ? 183 : 132, 55, 48), 0.5 + d * 0.086, 0.477, 0.5 + d * 0.206, 0.418,
        0.019, 0.141, 0.188);
    }
    loop(bronze, 0.5, 0.764, 0.118, 0.118, 0.028, 0.219);
    return;
  } else if (kind === 'recessed cage') {
    // The cell cuts through two columns. Close every rail at the seam.
    const side = k % 2, material = color(68, 64, 65);
    if (k === 81 || k === 82) {
      bar(material, 0, 0.046, 1, 0.046, 0.046, 0, 0.188);
    } else if (k === 57 || k === 58) {
      original([0.022, 0.072, 0.022]);
      bar(material, 0, side ? 0.87 : 0.489, 1, side ? 0.489 : 0.87, 0.037, 0, 0.141, 0.046, true);
      bar(material, 0, 0.901, 1, 0.901, 0.048, 0, 0.231);
    } else {
      original([0.015, 0.043, 0.015]);
      for (let i = 0; i < 5; i++) {
        const x = 0.1 + i * 0.2, r = Math.abs(x - side);
        const z = 0.26 - r * r * 0.172;
        bar(material, x, 0, x, 1, 0.024, z - 0.056, z);
      }
      bar(material, 0, 0.913, 1, 0.913, 0.046, 0, 0.269);
    }
    return;
  } else if (kind === 'village window') {
    const wood = color(89, 54, 31), sill = color(137, 89, 53);
    const narrow = k === 42 || k === 43, high = k === 38 || k === 39;
    const top = narrow ? 0.161 : high ? 0.61 : 0.11, bottom = narrow ? 0.581 : high ? 1 : 0.837;
    const left = narrow ? 0.116 : high ? 0.17 : 0.093;
    original([0.035, 0.035]);
    for (const x of [left, 1 - left]) bar(wood, x, top, x, bottom, 0.029, 0, 0.061);
    if (!high) bar(sill, left - 0.042, bottom, 1 - left + 0.042, bottom, 0.038, 0, 0.112);
    if (k === 33 || k === 46) {
      bar(wood, 0.085, 0.788, 0.915, 0.788, 0.077, 0, 0.182);
      for (let j = 0; j < 6; j++) {
        const u = 0.141 + j * 0.14;
        bar(color(69, 99, 32), u, 0.76, u + 0.054, 0.598 + 0.071 * (j % 2), 0.051, 0.106, 0.209, 0.072);
      }
    }
    return;
  }
  if (kind === 'village arch') {
    const top = k < 58, stone = color(99, 87, 70), trim = color(126, 113, 93);
    original([0.016, 0.044, 0.016]);
    for (const sign of [-1, 1]) {
      const x = 0.5 + sign * 0.438;
      bar(stone, x, top ? 0.84 : 0, x, top ? 1 : 0.97, 0.046, 0, 0.096);
      if (top) {
        const end = i => [0.5 + sign * 0.438 * Math.cos(i * Math.PI / 10), 0.84 - 0.429 * Math.sin(i * Math.PI / 10)];
        for (let j = 0; j < 5; j++) bar(j % 2 ? trim : stone, ...end(j), ...end(j + 1), 0.056, 0, 0.111);
      }
    }
    if (!top) bar(trim, 0.016, 0.936, 0.984, 0.936, 0.041, 0, 0.148);
    if (k === 54 || k === 62) for (const x of [0.222, 0.406, 0.591, 0.777])
      bar(color(52, 46, 44), x, top ? 0.64 : 0, x, top ? 1 : 0.887, 0.024, 0, 0.076);
    return;
  }
  if (kind === 'town sash') {
    const half = k < 160, right = k % 2, lower = k % 16 >= 8;
    const narrow = [146, 147, 154, 155].includes(k), rose = k === 167;
    const inset = half ? narrow ? 0.5 : 0.25 : k === 163 || k === 171 ? 0.25 : rose || k === 175 ? 0.125 : 0.032;
    const x0 = half && right ? 0 : inset, x1 = half && !right ? 1 : 1 - inset;
    const edge = lower ? 0.478 : rose ? 0.095 : 0.526;
    const trim = color(86, 52, 30), sill = color(129, 78, 41);
    original([0.034, 0.034]);
    for (const x of [x0 + 0.019, x1 - 0.019]) bar(trim, x, edge, x, lower ? 0 : 1, 0.018, 0, 0.072);
    bar(sill, x0, edge, x1, edge, 0.026, 0, lower ? 0.117 : 0.078);
    if (narrow) bar(trim, x0 + 0.046, lower ? 0.319 : 0.724, x1 - 0.033, lower ? 0.319 : 0.724, 0.021, 0, 0.079);
    return;
  }
  if (kind === 'town oculus') {
    const edge = [183, 191].includes(k), lower = k > 184;
    const r = edge ? 0.226 : k === 182 || k === 190 ? 0.289 : 0.351;
    const trim = color(93, 68, 45);
    original([0.018, 0.046, 0.051, 0.046, 0.018]);
    // One arc per course. Neither half survives a strike on the column.
    const at = i => [0.5 - Math.cos(i * Math.PI / 8) * r, (lower ? 0.007 : 0.993) +
      (lower ? r - 0.071 : -r - 0.093) * Math.sin(i * Math.PI / 8)];
    for (let i = 0; i < 8; i++) {
      const [x, y] = at(i), [u, v] = at(i + 1);
      bar(trim, x, y, u, v, 0.022, 0, 0.082, 0.022, true);
    }
    return;
  }
  if (kind === 'snow vent') {
    original([0.03, 0.118, 0.118, 0.03]);
    const rim = color(180, 207, 236);
    if (k === 22) {
      bar(rim, 0.105, 0.826, 0.914, 0.826, 0.063, 0, 0.17);
      bar(color(62, 59, 73), 0.135, 0.225, 0.884, 0.225, 0.051, 0, 0.141);
    } else {
      for (const x of [0.291, 0.709]) bar(rim, x, 0, x, k === 87 ? 0.436 : 1, 0.043, 0, 0.143);
    }
    return;
  }
  if (kind === 'town ladder') {
    const metal = k < 70, paint = metal ? color(88, 91, 92) : color(149, 99, 45);
    for (const x of [0.233, 0.767]) bar(paint, x, 0, x, 1, 0.041, 0.044, 0.129);
    for (const y of [0.161, 0.5, 0.839]) bar(paint, 0.185, y, 0.815, y, 0.031, 0.082, 0.151);
    for (const x of [0.233, 0.767]) bar(paint, x, 0.44, x, 0.557, 0.048, 0, 0.09);
    return;
  }
  if (kind === 'town lintel' || kind === 'window planter' || kind === 'town ledge') {
    const timber = color(91, 55, 31);
    if (kind === 'town lintel') {
      original([0.048, 0.055, 0.048]);
      if (k < 120) bar(timber, 0, 0.149, 1, 0.149, 0.084, 0, 0.147);
      if (k !== 113) {
        const x = k === 112 || k === 120 ? 0.816 : 0.184;
        bar(timber, x, k < 120 ? 0.219 : 0, x, 1, 0.052, 0, 0.114);
      }
    } else if ([46, 47, 54, 55, 37].includes(k)) {
      original([0.027, 0.14, 0.088, 0.151, 0.029]);
      bar(color(52, 75, 42), 0.47, 0.002, 0.49, 0.998, 0.024, 0, 0.07);
    } else {
      const y = kind === 'window planter' ? 0.754 : k === 159 ? 0.812 : 0.901;
      original([0.034, 0.091, 0.112, 0.083, 0.045]);
      bar(timber, k === 159 ? 0.386 : 0.002, y, 0.998, y, 0.044, 0, 0.165);
    }
    return;
  }
  if (kind === 'inn bracket') {
    original([0.131, 0.138, 0.131]);
    const metal = color(49, 46, 39);
    bar(metal, 0.107, 0.143, 0.893, 0.143, 0.033, 0, 0.171);
    for (const x of [0.231, 0.769]) bar(metal, x, 0.146, x, 0.339, 0.018, 0.108, 0.158);
    return;
  }
  if (kind === 'mill fracture') {
    original([0.009, 0.016, 0.009]);
    const chip = color(62, 48, 42);
    for (const x of [0.337, 0.68]) bar(chip, x, 0.314, 0.479, 0.476, 0.018, 0, 0.022, 0.008);
    return;
  }
  if (kind === 'mill girder') {
    const x = k % 8 === 5 ? 0.282 : k % 8 === 6 ? 0.5 : 0.718;
    original([0.041, 0.041]);
    for (const sign of [-1, 1]) {
      const u = x + sign * 0.229;
      bar(color(85, 57, 38), u, 0, u, 1, 0.039, 0, 0.139);
    }
    return;
  }
  if (kind === 'mill glass' || kind === 'mill grille' || kind === 'mill mesh' || kind === 'mill plates' || kind === 'mill control') {
    const iron = color(76, 65, 54), steel = color(114, 99, 76);
    original(kind === 'mill control' ? [0.024, 0.099, 0.024] : [0.041, 0.041]);
    if (kind === 'mill grille') {
      const y = k === 10 || k === 67 || k === 68 ? 0.766 : k === 75 || k === 76 ? 0.228 : 0.699;
      if (k === 10) bar(iron, 0.267, 0.602, 0.722, 0.602, 0.021, 0, 0.066);
      else for (let j = -1; j <= 1; j++) bar(iron, 0, y + 0.142 * j, 1, y + 0.142 * j, 0.018, 0, 0.077);
    } else if (kind === 'mill control') {
      const x = k === 157 ? 0.542 : 0.496;
      bar(iron, x, 0.32, x, 0.529, 0.047, 0, 0.121);
      bar(steel, x - 0.073, 0.519, x + 0.073, 0.519, 0.025, 0, 0.134);
    } else if (kind === 'mill mesh') {
      for (const u of [0.25, 0.75]) {
        bar(iron, u, 0.012, u - 0.235, 0.5, 0.012, 0, 0.055);
        bar(iron, u - 0.235, 0.5, u, 0.988, 0.012, 0, 0.055);
        bar(iron, u, 0.012, u + 0.235, 0.5, 0.012, 0, 0.055);
        bar(iron, u + 0.235, 0.5, u, 0.988, 0.012, 0, 0.055);
      }
    } else if (kind === 'mill glass') {
      const lower = k === 162 || k === 163 || k >= 248, y = lower ? 0.514 : k < 200 ? 0.033 : 0.536;
      bar(iron, 0, y, 1, y, 0.028, 0, lower ? 0.113 : 0.078);
      for (const x of [0.05, 0.5, 0.95]) bar(steel, x, y, x, lower ? 0 : 1, 0.018, 0, 0.065);
    } else {
      for (const u of [0.069, 0.931]) bar(iron, u, 0, u, 1, 0.026, 0, 0.063);
    }
    return;
  }
  if (kind === 'root arch') {
    // The dark tunnel gradient remains on the lintel below the roots.
    const bark = color(89, 56, 27), knot = color(132, 86, 36);
    for (const sign of [-1, 1]) {
      const x = u => 0.5 + sign * u;
      bar(bark, x(0.016), 0.086, x(0.23), 0.236, 0.075, 0, 0.143, 0.098);
      bar(knot, x(0.216), 0.21, x(0.389), 0.553, 0.092, 0, 0.122, 0.078);
      bar(bark, x(0.381), 0.51, x(0.467), 0.978, 0.084, 0, 0.106, 0.027);
      bar(bark, x(0.273), 0.314, x(0.446), 0.232, 0.045, 0, 0.097, 0.016);
      for (let j = 0; j < 3; j++) {
        const u = 0.187 + j * 0.072;
        bar(j === 1 ? color(153, 95, 26) : color(159, 132, 48),
          x(u), 0.18, x(u + 0.07), 0.054 + j * 0.018, 0.039, 0.043, 0.16, 0.009);
      }
    }
    return;
  }
  if (kind === 'plaster portal') {
    // Keep each jamb and the crown in its own breakable column. The
    // painted gradient leads into the original transfer tile (249).
    const stone = color(217, 221, 210), trim = color(166, 182, 182);
    if (k === 241) {
      const ys = [0.265, 0.16, 0.098, 0.078, 0.098, 0.16, 0.265];
      for (let i = 0; i < 6; i++)
        bar(i % 2 ? stone : trim, i / 6, ys[i], (i + 1) / 6, ys[i + 1], 0.072, 0, 0.12, 0.072, true);
      bar(stone, 0.5, 0.001, 0.5, 0.187, 0.092, 0, 0.165, 0.064);
    } else {
      const left = k === 240 || k === 248, u = left ? 0.67 : 0.33;
      if (k >= 248) {
        bar(stone, u, 0, u, 1, 0.076, 0, 0.12);
        bar(trim, u, 0.82, u, 1, 0.123, 0, 0.17);
      } else {
        // Mirror the curve around the opening, clipping at the seam.
        const arc = [[0.67, 0.85], [0.71, 0.61], [0.82, 0.405], [1, 0.265]];
        if (!left) arc.reverse().forEach(p => { p[0] = 1 - p[0]; });
        for (let i = 0; i < 3; i++)
          bar(i % 2 ? trim : stone, ...arc[i], ...arc[i + 1], 0.072, 0, 0.12, 0.072, true);
        bar(stone, u, 0.82, u, 1, 0.076, 0, 0.12);
        bar(trim, u, 0.81, u, 0.93, 0.104, 0, 0.156);
      }
    }
    return;
  } else if (kind === 'river window') {
    const timber = color(71, 43, 25), oak = color(128, 86, 48);
    const upper = k === 150 || k === 165 || k === 167;
    original([0.027, 0.027]);
    for (const u of [0.051, 0.949]) bar(timber, u, 0, u, 1, 0.049, 0, 0.093);
    const y = upper ? 0.055 : 0.945;
    bar(oak, 0, y, 1, y, 0.052, 0, upper ? 0.13 : 0.191);
    if (!upper) for (const u of [0.162, 0.838]) bar(timber, u, 0.79, u, 0.905, 0.049, 0, 0.148);
    return;
  } else if (kind === 'blue shutters') {
    const navy = color(25, 54, 89), azure = color(61, 118, 160);
    const open = k >= 152, left = k % 2 === 0;
    const x = open === left ? 0 : 0.5;
    original(open ? left ? [0.143, 0.016, 0.016] : [0.016, 0.016, 0.143] : [0.018, 0.018]);
    for (const u of [x + 0.022, x + 0.478]) {
      const depth = open && Math.abs(u - 0.5) > 0.25 ? 0.164 : 0.054;
      bar(navy, u, 0.068, u, 0.934, 0.021, 0, depth);
    }
    for (let i = 0; i < 8; i++) {
      const y = 0.151 + i * 0.098;
      const at = u => open ? 0.037 + Math.abs(u - 0.5) * 0.25 : 0.047;
      const l = x + 0.031, r = x + 0.469;
      face(azure, point(l, y, at(l)), point(l, y + 0.042, at(l) + 0.021),
        point(r, y + 0.042, at(r) + 0.021), point(r, y, at(r)));
    }
    if (open) {
      const l = left ? 0.5 : 0, r = l + 0.5;
      bar(navy, l, 0.49, r, 0.49, 0.032, 0, 0.058);
      bar(navy, left ? 0.979 : 0.021, 0.069, left ? 0.979 : 0.021, 0.94, 0.021, 0, 0.06);
    }
    bar(color(184, 196, 191), open || !left ? 0 : 0.445, 0.944,
      open || left ? 1 : 0.555, 0.944, 0.039, 0, 0.158);
    return;
  } else if (kind === 'azure door') {
    const edge = color(48, 97, 131), stone = color(208, 214, 200);
    original([0.019, 0.019]);
    for (const u of [0.057, 0.943]) bar(stone, u, k === 59 ? 0.627 : 0, u, 1, 0.047, 0, 0.119);
    if (k === 59) {
      let x = 0.057, y = 0.627;
      for (let i = 1; i <= 10; i++) {
        const a = Math.PI * i / 10, u = 0.5 - 0.443 * Math.cos(a), v = 0.627 - 0.443 * Math.sin(a);
        bar(i === 5 || i === 6 ? color(170, 177, 158) : stone, x, y, u, v, 0.048, 0, 0.126);
        x = u; y = v;
      }
      bar(edge, 0.5, 0.204, 0.5, 0.657, 0.027, 0, 0.058);
    } else {
      for (const y of [0.187, 0.445, 0.823]) bar(edge, 0.11, y, 0.89, y, 0.026, 0, 0.052);
      bar(color(169, 134, 60), 0.784, 0.273, 0.784, 0.362, 0.036, 0, 0.104);
    }
    return;
  } else if (kind === 'coastal slit') {
    const l = k === 119 ? 0 : k === 108 ? 0.25 : 0.75, r = k === 118 ? 1 : l + (k === 108 ? 0.5 : 0.25);
    const trim = color(190, 199, 195);
    original([0.007, 0.007]);
    for (const x of [l, r]) if (x && x < 1) bar(trim, x, 0, x, 1, 0.042, 0, 0.083);
    bar(trim, Math.max(0, l - 0.063), 0.95, Math.min(1, r + 0.063), 0.95, 0.046, 0, 0.152);
    return;
  } else if (kind === 'coastal vine') {
    const stem = color(78, 62, 32);
    if (k === 198) {
      bar(stem, 0.463, 0.898, 0.45, 0.995, 0.017, 0, 0.052);
    } else {
      bar(stem, 0.45, k === 199 ? 0.224 : 0.012, 0.58, 0.53, 0.018, 0, 0.092);
      bar(stem, 0.58, 0.53, 0.45, 0.991, 0.021, 0, 0.072);
      for (const side of [-1, 1]) {
        bar(stem, 0.55, 0.65, 0.5 + 0.292 * side, 0.375, 0.022, 0, 0.11, 0.009);
        bar(color(49, 99, 42), 0.5 + 0.224 * side, 0.448, 0.5 + 0.37 * side, 0.311, 0.066, 0.086, 0.153, 0.004);
      }
    }
    original([0.066, 0.114, 0.083, 0.131, 0.062]);
    return;
  } else if (kind === 'gift trim') {
    // The windows share the wall's damage record and use the original glass.
    const oak = color(91, 56, 32), edge = color(183, 147, 99);
    original([0.011, 0.011]);
    if (k === 196) loop(edge, 0.5, 0.5, 0.481, 0.481, 0.041, 0.079, 16);
    else {
      const low = [208, 210, 211, 212, 214, 215].includes(k);
      const upper = [200, 202, 203, 204, 206, 207].includes(k);
      for (const x of [0.031, 0.969]) bar(oak, x, 0, x, 1, 0.029, 0, 0.07);
      if (!low) bar(edge, 0, 0.035, 1, 0.035, 0.033, 0, 0.097);
      if (!upper) bar(edge, 0, 0.953, 1, 0.953, 0.046, 0, 0.121);
    }
    return;
  } else if (kind === 'broken casing') {
    // These are fragments of the wall dressing in the Tea Party and
    // Clock Tower. Keep the gaps in the original and raise only the trim.
    const oak = color(81, 54, 27), rim = color(146, 107, 58);
    original([0.009, 0.009]);
    if (k === 53 || k === 61) {
      const top = k === 53;
      for (const side of [-1, 1])
        bar(oak, 0.5 + side * 0.21, top ? 1 : 0, 0.5 + side * 0.086, top ? 0.71 : 0.33, 0.032, 0, 0.102, 0.032, true);
      if (!top) bar(rim, 0.365, 0.34, 0.635, 0.34, 0.047, 0, 0.133);
    } else if (k === 54 || k === 62) {
      const y = k === 54 ? 0.63 : 0.21;
      bar(oak, 0.13, y, 0.87, y, 0.053, 0, 0.12);
      for (let i = 0; i < 3; i++) {
        const x = 0.251 + i * 0.25;
        bar(rim, x, y - 0.029, x, k === 54 ? 1 : 0, 0.106, 0, 0.085);
      }
    } else if (k === 55 || k === 63 || k === 79) {
      for (const x of k === 63 ? [0.5] : [0.143, 0.5, 0.857])
        bar(oak, x, k === 55 ? 0.216 : 0, x, k === 79 ? 0.38 : 0.95, 0.047, 0, 0.081);
    } else {
      const right = k === 114 || k === 116;
      const x = right ? 0.37 : 0.758, y = k === 105 ? 1 : k === 113 ? 0 : 0.5;
      bar(oak, x, y, x + (right ? 0.156 : -0.152), y + (k === 105 ? -0.42 : 0.362), 0.054, 0, 0.089, 0.019, true);
    }
    return;
  } else if (kind === 'ribbed column') {
    const shade = color(61, 51, 43), edge = color(116, 105, 88);
    original([0.041, 0.106, 0.157, 0.178, 0.157, 0.106, 0.041]);
    for (const x of [0.06, 0.94]) bar(shade, x, 0, x, 1, 0.043, 0, 0.118);
    for (const y of [0.238, 0.737]) bar(edge, 0, y, 1, y, 0.019, 0.038, 0.19);
    return;
  } else if (kind === 'midnight pane') {
    const head = k === 2 || k === 39 || k === 53, niche = k === 53 || k === 61;
    const x = niche ? 0.23 : k < 11 ? 0.047 : 0.162;
    const y = head ? (niche ? 0.51 : 0.43) : (niche ? 0.42 : 0.56);
    const frame = color(63, 54, 44), trim = color(152, 126, 84);
    original([0.016, 0.028, 0.016]);
    for (const u of [x, 1 - x]) {
      bar(frame, u, head ? y : 0, u, head ? 1 : y, 0.033, 0, 0.123);
      if (niche && head) bar(trim, u, y, 0.5, y - 0.13, 0.026, 0, 0.135);
    }
    if (!niche || !head) bar(trim, x, y, 1 - x, y, 0.035, 0, 0.134);
    return;
  } else if (kind === 'casement' || kind === 'garden portal') {
    const portal = kind === 'garden portal';
    const { l, r, top, bottom, arch, stone } = portal ?
      { l: 0.081, r: 0.919, top: k === 51 ? 0.431 : 0, bottom: k === 51 ? 1 : 0.59, arch: k === 51 ? 0.329 : 0 } :
      casements.get(k);
    const frame = portal ? color(153, 116, 61) : stone ? color(109, 99, 84) : color(75, 54, 36);
    const edge = portal ? color(212, 175, 108) : stone ? color(144, 132, 112) : color(130, 98, 59);
    if (!portal) original([0.011, 0.011]);
    for (const x of [l, r]) if (x > 0 && x < 1)
      bar(frame, x, top + arch, x, bottom, 0.029, 0, 0.088);
    if (arch) {
      const centre = l === 0 ? 0 : r === 1 ? 1 : 0.5;
      const angle = l === 0 || r === 1 ? Math.PI / 2 : Math.PI;
      const radius = Math.max(centre - l, r - centre);
      let x = l, y = top + arch;
      for (let i = 1; i <= 6; i++) {
        const a = (l === 0 ? Math.PI / 2 : 0) + angle * i / 6;
        const u = i === 6 ? r : centre - radius * Math.cos(a), v = top + arch * (1 - Math.sin(a));
        bar(i % 2 && stone ? edge : frame, x, y, u, v, 0.026, 0, 0.097, 0.026, true);
        x = u; y = v;
      }
    } else if (top) bar(frame, l, top, r, top, 0.027, 0, 0.083);
    if (bottom < 1) {
      bar(frame, l, bottom, r, bottom, 0.038, 0, 0.144);
      bar(edge, l, bottom - 0.031, r, bottom - 0.031, 0.012, 0.133, 0.151);
    }
    return;
  } else if (kind === 'web strands') {
    // The painted thread pattern continues across the joins. Match
    // the depth at both edges and tie the bowed centre to the wall.
    original([0.014, 0.071, 0.084, 0.046, 0.014]);
    const thread = color(155, 159, 160);
    bar(thread, 0.012, 0.012, 0.493, 0.498, 0.007, 0.01, 0.086);
    bar(thread, 0.493, 0.498, 0.988, 0.988, 0.007, 0.01, 0.086);
    return;
  } else if (kind === 'sweet shelf') {
    // Wall stock uses the cart artwork too. Keep the painted labels
    // above a bracketed shelf, replacing the suspended wheels.
    const oak = color(93, 57, 35), edge = color(177, 123, 51);
    if (k < 26) {
      original([0.029, 0.082, 0.029]);
      bar(edge, 0, 0.963, 1, 0.963, 0.034, 0, 0.167);
    } else {
      bar(oak, 0, 0.748, 1, 0.748, 0.059, 0, 0.284);
      bar(edge, 0, 0.724, 1, 0.724, 0.019, 0.276, 0.297);
      bar(oak, 0.5, 0.804, 0.5, 0.969, 0.083, 0, 0.161, 0.036);
      for (let i = 0; i < 3; i++) {
        const x = (i + 0.5) / 3, y = i === 1 ? 0.168 : 0.271;
        const paint = [color(130, 45, 54), color(65, 130, 129), color(177, 91, 107)][(k + i) % 3];
        bar(paint, x, 0.694, x, y, 0.122, 0.026, 0.236, 0.096);
        bar(edge, x, y, x, y - 0.067, 0.114, 0.011, 0.244);
        bar(color(227, 207, 157), x, 0.508, x, 0.389, 0.082, 0.234, 0.241);
      }
    }
    return;
  } else if (kind === 'castle panel') {
    const oak = color(65, 40, 32), gold = color(156, 110, 56);
    const top = [90, 92, 106, 108, 109, 110, 124, 140, 141].includes(k);
    original([0.048, 0.067, 0.048]);
    for (const x of [0.039, 0.961]) {
      if (k >= 140 && (k % 2 ? x < 0.5 : x > 0.5)) continue;
      bar(oak, x, 0, x, 1, 0.038, 0, 0.093);
      bar(gold, x, 0, x, 1, 0.009, 0.091, 0.103);
    }
    const y = top ? 0.034 : 0.966;
    bar(oak, 0, y, 1, y, 0.033, 0, 0.115);
    return;
  } else if (kind === 'shop sign' || kind === 'fair pennants') {
    original([0.014, 0.079, 0.102, 0.079, 0.014]);
    if (kind === 'fair pennants') bar(color(99, 67, 38), 0, 0.029, 1, 0.029, 0.017, 0, 0.106);
    else bar(color(115, 73, 43), 0.035, 0.949, 0.965, 0.949, 0.04, 0, 0.161);
    return;
  } else if (kind === 'diamond light' || kind === 'round light') {
    const rim = k >= 214 ? color(166, 178, 188) : color(142, 103, 61);
    const r = kind === 'diamond light' ? 0.455 : 0.413;
    original([0.008, 0.017, 0.008]);
    const count = kind === 'diamond light' ? 4 : 16;
    loop(color(43, 33, 28), 0.5, 0.5, r + 0.032, r + 0.032, 0.081, 0.082, count);
    loop(rim, 0.5, 0.5, r, r, 0.064, 0.123, count);
    bar(rim, 0.5, 0.5 - r, 0.5, 0.5 + r, 0.026, 0.016, 0.103);
    bar(rim, 0.5 - r, 0.5, 0.5 + r, 0.5, 0.023, 0.016, 0.095);
  } else if (kind === 'biscuit mould') {
    // Retain the original icing and faces over the curved mould.
    original([0.008, 0.041, 0.092, 0.103, 0.092, 0.041, 0.008]);
    bar(color(103, 52, 25), 0.038, 0.971, 0.962, 0.971, 0.029, 0, 0.16);
    bar(color(225, 166, 93), 0.038, 0.949, 0.962, 0.949, 0.011, 0.161, 0.169);
  } else if (kind === 'carrion flower') {
    const deep = color(79, 19, 34), red = color(165, 51, 58), pollen = color(250, 218, 164);
    original([0.01, 0.046, 0.01]);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3, u = Math.cos(a), v = Math.sin(a);
      const x = 0.5 + 0.337 * u, y = 0.5 + 0.337 * v;
      bar(red, 0.5 + 0.121 * u, 0.5 + 0.121 * v, x, y, 0.068, 0, 0.115, 0.14);
      bar(red, x, y, 0.5 + 0.426 * u, 0.5 + 0.426 * v, 0.14, 0, 0.115, 0.061);
      bar(pollen, x, y, x + 0.038 * u, y + 0.038 * v, 0.014, 0.114, 0.124);
    }
    bar(deep, 0.5, 0.371, 0.5, 0.629, 0.128, 0, 0.129);
    loop(deep, 0.5, 0.5, 0.213, 0.213, 0.116, 0.204);
    loop(red, 0.5, 0.5, 0.183, 0.183, 0.058, 0.247, 12, pollen);
  } else if (kind === 'stage curtain' || kind === 'hospital screen' || kind === 'manor standard') {
    // Keep the painted stripes and torn edges. Use the same fold
    // profile on every course, including stacked runs of drapery.
    const folds = [0.012, 0.069, 0.103, 0.082, 0.018, 0.072, 0.126, 0.078, 0.024, 0.068, 0.091, 0.063, 0.012];
    original(folds);
    const upper = kind === 'manor standard' ? k < 196 :
      k === 4 || k >= 208 && k <= 215 || k >= 144 && k <= 151 || k === 186 || k === 187;
    if (upper) {
      const rod = kind === 'hospital screen' ? color(159, 158, 146) : color(106, 66, 31);
      bar(rod, 0, 0.037, 1, 0.037, 0.034, 0, 0.135);
      for (const x of [1 / 6, 0.5, 5 / 6])
        bar(color(189, 157, 92), x, 0.001, x, 0.1, 0.018, 0.082, 0.151);
    } else {
      // Fold the edge back to the wall, leaving transparent tears open.
      const rim = color(89, 73, 62);
      for (const x of [0, 1]) {
        const a = x ? 0 : folds[0], b = x ? folds[0] : 0;
        face(rim, point(x, 0, a), point(x, 1, a), point(x, 1, b), point(x, 0, b));
      }
    }
    return;
  } else if (kind === 'stone angel') {
    original([0.007, 0.049, 0.134, 0.213, 0.272, 0.213, 0.134, 0.049, 0.007]);
    const granite = color(96, 86, 72);
    if (k === 127) {
      bar(granite, 0.024, 0.938, 0.976, 0.938, 0.06, 0, 0.317);
      bar(color(142, 130, 105), 0, 0.886, 1, 0.886, 0.023, 0, 0.338);
    } else {
      for (const x of [0.048, 0.952]) bar(granite, x, 0.81, x, 1, 0.041, 0, 0.094);
    }
    return;
  } else if (kind === 'brass boiler') {
    const brass = color(180, 115, 34), edge = color(246, 198, 89);
    if (k === 203) {
      original([0.014, 0.014, 0.09, 0.134, 0.09, 0.014, 0.014]);
      bar(brass, 0.5, 0, 0.5, 1, 0.101, 0, 0.158);
      bar(edge, 0.5, 0.09, 0.5, 0.14, 0.127, 0, 0.194);
    } else {
      original([0.021, 0.173, 0.238, 0.173, 0.021]);
      if (k % 2) bar(brass, 0.162, 0.9, 0.844, 0.9, 0.036, 0, 0.265);
      else loop(edge, 0.5, 0.48, 0.15, 0.151, 0.034, 0.252);
    }
    return;
  } else if (kind === 'cracked pier') {
    original([0.021, 0.117, 0.144, 0.093, 0.019]);
    bar(color(88, 89, 85), 0.075, 0.96, 0.92, 0.96, 0.038, 0, 0.163);
    return;
  } else if (kind === 'tool hooks' || kind === 'pantry shelf') {
    const hook = kind === 'tool hooks';
    original(hook ? [0.043, 0.096, 0.043] : [0.072, 0.221, 0.193, 0.072]);
    const y = hook ? 0.248 : 0.936;
    bar(color(98, 61, 38), 0.017, y, 0.983, y, 0.038, 0, hook ? 0.038 : 0.254);
    for (const x of [0.19, 0.81]) bar(color(128, 108, 73), x, y, x, y - 0.164, 0.021, 0, 0.064);
    return;
  } else if (kind === 'bottle ledge') {
    const shelf = color(103, 65, 42), glass = k >= 29 ? color(131, 72, 23) : color(134, 21, 48), label = color(228, 214, 180);
    const y = 0.832;
    bar(shelf, 0.016, y + 0.043, 0.984, y + 0.043, 0.043, 0, 0.342);
    if (k === 28) {
      // Spilled bottle. Its side must actually touch the plank.
      bar(glass, 0.25, y - 0.091, 0.563, y - 0.091, 0.091, 0.08, 0.262);
      bar(label, 0.32, y - 0.091, 0.457, y - 0.091, 0.092, 0.079, 0.263);
      bar(glass, 0.563, y - 0.091, 0.637, y - 0.091, 0.091, 0.081, 0.261, 0.038);
      bar(glass, 0.637, y - 0.091, 0.777, y - 0.091, 0.038, 0.133, 0.209);
    } else for (let i = 0; i < k % 4; i++) {
      const x = 0.5 + (i - (k % 4 - 1) / 2) * 0.25;
      bar(glass, x, y, x, 0.548, 0.088, 0.083, 0.259);
      bar(label, x, 0.77, x, 0.621, 0.089, 0.082, 0.26);
      bar(glass, x, 0.548, x, 0.482, 0.088, 0.084, 0.258, 0.036);
      bar(glass, x, 0.482, x, 0.379, 0.036, 0.135, 0.207);
      bar(color(188, 146, 62), x, 0.379, x, 0.351, 0.04, 0.131, 0.211);
    }
    return;
  } else if (kind === 'wine cabinet' || kind === 'library shelves') {
    const timber = color(100, 58, 29), lip = color(170, 122, 70);
    original([0.025, 0.087, 0.087, 0.025]);
    for (const x of [0.032, 0.968]) bar(timber, x, 0, x, 1, 0.031, 0, 0.153);
    const upper = k >= 52 && k <= 55 || k >= 68 && k <= 71 || k === 129;
    for (const y of upper ? [0.047, 0.578] : [0.46, 0.934]) {
      bar(timber, 0.011, y, 0.989, y, 0.045, 0, 0.176);
      bar(lip, 0.013, y - 0.016, 0.987, y - 0.016, 0.012, 0.17, 0.19);
    }
    return;
  } else if (kind === 'barred hatch' || kind === 'chapel glass') {
    const arch = kind === 'chapel glass', upper = k === 35 || k === 38 || k === 47;
    const l = arch ? 0.085 : k === 47 || k === 55 ? 0.045 : 0.186;
    const y = arch ? upper ? 0.81 : 0.52 : upper ? k === 47 ? 0.52 : 0.717 : k === 55 ? 0.282 : 0.199;
    const frame = color(65, 54, 44);
    original([0.017, 0.017]);
    for (const x of [l, 1 - l]) {
      bar(frame, x, upper ? y : 0, x, upper ? 1 : y, 0.033, 0, 0.074);
      if (arch && upper) bar(frame, x, y, 0.5, 0.393, 0.026, 0, 0.081);
    }
    if (!arch || !upper) bar(frame, l - 0.021, y, 1 - l + 0.021, y, 0.029, 0, 0.106);
    if (!arch) for (const x of [0.349, 0.5, 0.651])
      bar(color(88, 89, 89), x, upper ? y : 0, x, upper ? 1 : y, 0.019, 0.024, 0.079);
    return;
  } else if (kind === 'pinned letter') {
    original([0.011, 0.023, 0.015, 0.012, 0.037]);
    bar(color(83, 48, 24), 0.49, 0.303, 0.49, 0.353, 0.026, 0, 0.063);
    return;
  } else if (kind === 'landscape') {
    const gold = color(177, 122, 43), x = k === 166 ? 0.18 : 0.871;
    original([0.023, 0.023]);
    bar(gold, x, 0.12, x, 0.905, 0.033, 0, 0.107);
    for (const y of [0.127, 0.912]) bar(gold, k === 166 ? x : 0, y, k === 166 ? 1 : x, y, 0.036, 0, 0.104);
    return;
  } else if (kind === 'pendulum clock') {
    const oak = color(99, 55, 32);
    original([0.018, 0.103, 0.119, 0.103, 0.018]);
    if (k === 168) bar(oak, 0.332, 0.431, 0.732, 0.431, 0.038, 0, 0.152);
    else loop(oak, 0.523, k === 160 ? 0.617 : 0.342, 0.248, 0.242, 0.038, 0.14);
    return;
  } else if (kind === 'winter breach') {
    // Broken plaster and scorch marks follow the stone underneath.
    original([0.009, 0.023, 0.011, 0.018, 0.009]);
    return;
  } else if (kind === 'winter flower box') {
    // Project the painted flowers from the sill with a closed trough.
    // The brackets and rim are part of the same masonry damage range.
    const oak = color(89, 61, 42);
    for (const x of [0.21, 0.79]) bar(oak, x, 0.72, x, 0.94, 0.046, 0, 0.183);
    bar(oak, 0.04, 0.704, 0.96, 0.704, 0.119, 0, 0.221);
    bar(color(201, 220, 238), 0.02, 0.605, 0.98, 0.605, 0.037, 0, 0.25);
    original([0.06, 0.244, 0.264, 0.233, 0.055]);
    return;
  } else if (kind === 'snow shelf') {
    original([0.012, 0.012]);
    const y = k < 52 ? 0.89 : 0.22;
    bar(color(84, 58, 36), 0, y, 1, y, 0.066, 0, 0.165);
    bar(color(211, 228, 248), 0, y - 0.084, 1, y - 0.084, 0.037, 0, 0.177);
    return;
  } else if (kind === 'timber brace') {
    const wood = color(99, 72, 46), left = !(k & 1), x = left ? 0.264 : 0.736;
    original([0.012, 0.012]);
    bar(wood, x, 0, x, 1, 0.102, 0, 0.147);
    if (k < 42) bar(wood, x, 0.89, left ? 0.931 : 0.069, 0.105, 0.086, 0, 0.139);
    if (k >= 56) bar(color(121, 122, 141), x, 0.809, x, 0.944, 0.143, 0, 0.192);
    return;
  } else if (kind === 'garden lattice') {
    // The cut ends painted on masonry stay on the wall. Making them
    // standalone posts would replace the original load-bearing cell.
    const wood = color(105, 67, 42);
    original([0.012, 0.012]);
    if (k >= 184) {
      const x = k === 184 ? 0.123 : 0.877;
      bar(wood, x, 0, x, 1, 0.049, 0, 0.093);
    } else {
      const y = k < 176 ? 0.867 : 0.354;
      bar(wood, 0, y, 1, y, 0.049, 0, 0.083);
      for (const x of [0.246, 0.754]) bar(wood, x, k < 176 ? y : 0, x, 1, 0.036, 0, 0.066);
    }
    return;
  } else if (kind === 'winter window') {
    // Source artwork supplies the glass, frost and crossbars. A wide
    // opening has only one jamb per tile and no seam down the middle.
    const frame = color(75, 55, 45), sill = color(176, 191, 216);
    original([0.009, 0.026, 0.026, 0.009]);
    if (k === 144 || k === 152) {
      loop(frame, 0.5, k === 144 ? 0.762 : 0.216, 0.395, 0.198, 0.039, 0.072);
      return;
    }
    if (k === 148 || k === 156 || k === 150 || k === 158 || k === 151 || k === 159) {
      if (k >= 156) {
        const y = k === 156 ? 0.22 : 0.342;
        bar(sill, 0.262, y, 0.738, y, 0.04, 0, 0.127);
      } else for (const x of [0.31, 0.69]) bar(frame, x, 0.747, x, 1, 0.021, 0, 0.071);
      return;
    }
    const wideLeft = [129, 137, 133, 141, 161, 169, 177, 185, 163, 171, 179, 187, 165, 173, 181].includes(k);
    const wideRight = [130, 138, 134, 142, 162, 170, 178, 186, 164, 172, 180, 188, 166, 174, 182].includes(k);
    const inset = k === 131 || k === 139 ? 0.146 : k < 144 && (wideLeft || wideRight) ? 0.221 :
      [163, 164, 171, 172, 179, 180, 165, 166, 173, 174, 181, 182].includes(k) ? 0.263 : 0.113;
    const l = wideRight ? 0 : inset, r = wideLeft ? 1 : 1 - inset;
    const arch = k >= 145 && k <= 147 || k >= 160 && k <= 166;
    const head = k <= 135 ? (k <= 130 ? 0.193 : k === 132 ? 0.25 : 0.423) : arch ? 0.623 : 0;
    const foot = k >= 136 && k <= 143 ? (k === 140 ? 1 : 0.589) :
      k === 155 ? 0.423 : k === 168 ? 0.84 : k === 181 || k === 182 ? 0.678 : 1;
    if (head && !arch) bar(frame, l, head, r, head, 0.033, 0, 0.081);
    if (foot < 1) bar(sill, l, foot, r, foot, 0.047, 0, 0.127);
    for (const x of [l, r]) {
      if (!x || x === 1) continue;
      bar(frame, x, head, x, foot, 0.034, 0, 0.085);
      if (arch) {
        const apex = wideLeft ? 0.995 : wideRight ? 0.005 : 0.5;
        const mid = x + (apex - x) * 0.36;
        bar(sill, x, head, mid, 0.332, 0.036, 0, 0.104);
        bar(sill, mid, 0.332, apex, 0.165, 0.037, 0, 0.104, wideLeft || wideRight ? 0.006 : 0.037);
      }
    }
    return;
  } else if (kind === 'theater banner') {
    const gold = color(188, 136, 56);
    if (k === 247) bar(gold, 0.064, 0.047, 0.936, 0.047, 0.043, 0, 0.153);
    original([0.047, 0.091, 0.047, 0.109, 0.051, 0.099, 0.047]);
    return;
  } else if (kind === 'bunting') {
    original([0.021, 0.092, 0.073, 0.021]);
    return;
  } else if (kind === 'pipe') {
    const { ports, y } = pipes.get(k);
    const pipe = patina || color(122, 74, 52), flange = color(80, 52, 41), brass = color(170, 106, 66);
    // Octagonal barrel, with a narrow warm highlight along the upper bevel.
    function barrel(vertical, from, to, axis, radius, mat) {
      const edge = (at, i) => {
        const a = (i + 0.5) * Math.PI / 4;
        const side = axis + radius * Math.sin(a);
        return point(vertical ? side : at, vertical ? at : side, 0.153 + radius * Math.cos(a));
      };
      const ends = [from, to].map(v => Array.from({ length: 8 }, (_, i) => edge(v, vertical ? -i - 1 : i)));
      const [a, b] = ends;
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        face(mat === pipe && i === 6 ? brass : mat, a[i], a[j], b[j], b[i]);
      }
      for (const end of [a.slice().reverse(), b]) {
        for (let i = 1; i < 7; i += 2) face(flange, end[0], end[i], end[i + 1], end[i + 2]);
      }
    }
    const west = ports.includes('W'), east = ports.includes('E'), north = ports.includes('N'), south = ports.includes('S');
    const broken = k >= 104 && k <= 109;
    const x = broken ? (west ? 0.72 : 0.28) : 0.5;
    const cy = k === 65 ? 0.69 : k === 68 ? 0.34 : k === 69 ? 0.21 : k === 100 ? 0.74 : y;
    if (west || east) barrel(false, west ? 0.001 : x - 0.05, east ? 0.999 : x + 0.05, y, 0.114, pipe);
    if (north || south) barrel(true, north ? 0.001 : cy - 0.05, south ? 0.999 : cy + 0.05, x, 0.111, pipe);
    const valve = [58, 64, 65, 66, 72, 73, 80, 88, 89, 90].includes(k);
    if (valve || ports.length === 1 || ports.length > 2) {
      bar(flange, x - 0.12, cy, x + 0.12, cy, 0.125, -0.01, 0.27);
    } else {
      const vertical = north && south || !west && !east;
      const mid = vertical || west && east ? 0.5 : west ? 0.24 : 0.76;
      barrel(vertical, mid - 0.042, mid + 0.042, vertical ? x : y, 0.137, flange);
      if (!vertical) bar(flange, mid - 0.04, y, mid + 0.04, y, 0.074, -0.01, 0.09);
    }
    if (valve) {
      const red = color(171, 50, 25);
      loop(red, x, cy, 0.18, 0.18, 0.04, 0.328, 10);
      for (const sign of [-1, 1]) bar(red, x - 0.11, cy - sign * 0.11, x + 0.11, cy + sign * 0.11, 0.019, 0.297, 0.323);
      bar(brass, x - 0.04, cy, x + 0.04, cy, 0.043, 0.24, 0.342);
    } else if (broken || [53, 67, 98, 99, 101].includes(k)) {
      bar(color(30, 22, 21), x - 0.06, cy, x + 0.06, cy, 0.055, 0.21, 0.273, 0.038);
    }
    return;
  }
  const iron = color(114, 117, 120), dark = color(54, 47, 42), oak = color(126, 81, 42);
  if (kind === 'hung artwork') {
    if ([180, 181, 188, 189].includes(k)) {
      original([0.017, 0.073, 0.042, 0.086, 0.017]);
      if (k === 180 || k === 181) bar(iron, 0.034, 0.067, 0.966, 0.067, 0.031, 0, 0.102);
      else for (const x of [0.244, 0.756]) bar(dark, x, 0, x, 0.143, 0.017, 0, 0.052);
    } else {
      original([0.043, 0.055, 0.043]);
      const narrow = k === 196 || k === 204, l = narrow ? 0.268 : 0.084, r = 1 - l;
      for (const x of [l, r]) bar(oak, x, 0.121, x, 0.879, 0.027, 0, 0.089);
      for (const y of [0.125, 0.875]) bar(dark, l - 0.026, y, r + 0.026, y, 0.029, 0, 0.095);
    }
  } else if (kind === 'stock shelf' || kind === 'display ledge') {
    const y = kind === 'display ledge' ? 0.921 : 0.854;
    original([0.054, 0.118, 0.137, 0.118, 0.054]);
    bar(oak, 0.016, y, 0.984, y, 0.039, 0, 0.215);
    for (const x of [0.157, 0.843]) bar(dark, x, y, x, 0.992, 0.04, 0, 0.139);
    if (k >= 229 && k <= 231) {
      for (const x of [0.054, 0.946]) bar(dark, x, 0.354, x, y, 0.032, 0, 0.168);
    }
  } else if (kind === 'armor rack') {
    original([0.029, 0.093, 0.166, 0.093, 0.029]);
    for (const x of [0.127, 0.873]) bar(iron, x, 0, x, 1, 0.041, 0, 0.1);
    if (k >= 254) bar(dark, 0.023, 0.941, 0.977, 0.941, 0.052, 0, 0.206);
  } else if (kind === 'chapel fixture') {
    original([0.036, 0.09, 0.036]);
    const brass = color(179, 129, 58);
    if (k === 103) {
      bar(brass, 0.5, 0.072, 0.5, 0.999, 0.046, 0, 0.12);
      bar(brass, 0.064, 0.541, 0.936, 0.541, 0.046, 0, 0.12);
    } else {
      bar(iron, 0.134, 0.9, 0.866, 0.9, 0.049, 0, 0.158);
      if (k === 110) for (const x of [0.192, 0.5, 0.808])
        bar(brass, x, 0.339, x, 0.874, 0.017, 0.069, 0.107);
    }
  } else if (kind === 'tool rack') {
    original([0.043, 0.093, 0.102, 0.043]);
    if (k === 215 || k === 234) {
      for (const x of k === 215 ? [0.276, 0.74] : [0.5]) loop(oak, x, 0.458, 0.137, 0.307, 0.022, 0.118);
    } else {
      for (const x of [0.233, 0.767]) bar(iron, x, 0.368, x, 0.613, 0.026, 0, 0.114);
    }
  } else if (kind === 'recessed furnishing') {
    // The falling room projects furniture down the shaft. Give each
    // course depth without spawning floor props at the top of the shaft.
    original([0.064, 0.126, 0.126, 0.064]);
    if ([81, 82, 89, 90, 97, 98].includes(k)) {
      const x = k % 2 ? 0.139 : 0.861;
      bar(iron, x, 0, x, 1, 0.113, 0, 0.166);
    } else {
      const y = [83, 84, 85, 150, 164, 198, 199].includes(k) ? 0.052 : 0.948;
      bar(dark, 0, y, 1, y, 0.05, 0, 0.151);
      if (k === 132 || k === 139 || k === 140) {
        for (const j of [0.298, 0.592]) bar(oak, 0.03, j, 0.97, j, 0.022, 0.084, 0.154);
      }
    }
  } else if (kind === 'crypt books') {
    original([0.072, 0.089, 0.072]);
    const x = k % 2 ? 0.967 : 0.033;
    bar(dark, x, 0, x, 1, 0.031, 0, 0.162);
    for (const y of [0.31, 0.65, 0.97]) bar(oak, 0, y, 1, y, 0.024, 0, 0.18);
  } else if (kind === 'crypt cabinet') {
    const window = k === 223 || k === 231, machine = k === 239 || k === 247;
    original([0.021, 0.072, 0.021]);
    for (const x of [0.051, 0.949]) bar(machine ? iron : oak, x, 0, x, 1, 0.036, 0, 0.111);
    const y = [223, 239, 243].includes(k) ? 0.051 : 0.949;
    bar(dark, 0.009, y, 0.991, y, 0.047, 0, 0.142);
    if (window) bar(oak, 0.5, 0.009, 0.5, 0.991, 0.018, 0, 0.094);
    if (k === 247) for (const x of [0.32, 0.68]) bar(iron, x, 0.57, x, 0.68, 0.055, 0, 0.18);
  } else if (kind === 'mine timber') {
    original([0.092, 0.112, 0.092]);
    for (const y of [0.187, 0.51, 0.861]) bar(oak, 0, y, 1, y, 0.036, 0, 0.154);
    for (const x of [0.104, 0.896]) bar(dark, x, 0, x, 1, 0.041, 0, 0.177);
  } else if (kind === 'pinned paper') {
    original([0.013, 0.024, 0.037, 0.013]);
    bar(dark, 0.48, 0.217, 0.52, 0.217, 0.021, 0, 0.053);
  } else if (kind === 'crypt masonry') {
    const stone = color(69, 96, 90), trim = color(135, 162, 150);
    original([0.014, 0.08, 0.014]);
    if (k <= 178 || k === 208 || k === 210) {
      bar(stone, 0, 0.731, 1, 0.731, 0.107, 0, 0.117);
      bar(trim, 0, 0.826, 1, 0.826, 0.027, 0, 0.148);
    } else if (k === 184 || k === 186) {
      const x = k === 184 ? 0.052 : 0.948;
      bar(trim, x, 0.098, 0.51, 0.34, 0.045, 0, 0.148);
      bar(trim, 0.51, 0.34, 1 - x, 0.956, 0.045, 0, 0.148);
    } else {
      for (const x of [0.14, 0.86]) bar(stone, x, 0, x, 1, 0.058, 0, 0.125);
      if (k >= 195) bar(trim, 0, 0.894, 1, 0.894, 0.067, 0, 0.148);
    }
  } else if (kind === 'mine entrance') {
    original?.([0.013, 0.064, 0.013]);
    if (k === 49 || k === 64) bar(oak, 0, 0.912, 1, 0.912, 0.056, 0, 0.158);
    if (k === 57) bar(dark, 0, 0.053, 1, 0.053, 0.046, 0, 0.122);
    if (k === 48 || k === 50 || k === 56 || k === 58 || k === 72) {
      for (const x of k === 72 ? [0.082, 0.918] : [k === 48 || k === 56 ? 0.904 : 0.096])
        bar(dark, x, 0, x, 1, 0.067, 0, 0.136);
    }
  } else if (kind === 'shop plaque' || kind === 'garden bracket' || kind === 'shrine relief') {
    // Follow the exposed wall face. The same drawing can sit inside
    // a solid block, where a floor prop would spawn above the roof.
    original([0.018, 0.078, 0.108, 0.078, 0.018]);
    if (kind === 'shrine relief') {
      for (const x of [0.064, 0.936]) bar(dark, x, 0, x, 1, 0.052, 0, 0.124);
      const y = k === 224 ? 0.048 : 0.952;
      bar(iron, 0.02, y, 0.98, y, 0.044, 0, 0.154);
    } else {
      const sign = kind === 'shop plaque', y = sign ? 0.104 : 0.925;
      bar(oak, 0.025, y, 0.975, y, 0.051, 0, 0.134);
      for (const x of [0.098, 0.902]) bar(iron, x, y - 0.068, x, y + 0.068, 0.041, 0, 0.151);
    }
  } else if (kind === 'ship helm') {
    const bronze = color(186, 134, 62);
    if (k === 207) {
      bar(dark, 0.5, 0.42, 0.5, 1, 0.105, 0, 0.092);
      for (let i = 0; i < 4; i++) {
        const x = 0.47 * Math.cos(i * Math.PI / 4), y = 0.47 * Math.sin(i * Math.PI / 4);
        bar(oak, 0.5 - x, 0.5 - y, 0.5 + x, 0.5 + y, 0.029, 0.098, 0.162);
      }
      loop(bronze, 0.5, 0.5, 0.373, 0.373, 0.07, 0.176, 16);
      bar(bronze, 0.5, 0.427, 0.5, 0.573, 0.077, 0, 0.214);
    } else {
      bar(dark, 0.5, 0, 0.5, 0.775, 0.105, 0, 0.092);
      bar(oak, 0.1, 0.8, 0.9, 0.8, 0.13, 0, 0.17);
      bar(bronze, 0.053, 0.663, 0.947, 0.663, 0.035, 0, 0.186);
    }
  } else if (kind === 'ship vent' || kind === 'hull ladder') {
    const vent = kind === 'ship vent';
    for (const x of [0.148, 0.852]) bar(dark, x, 0, x, 1, 0.064, 0, 0.092);
    for (const y of [0.164, 0.5, 0.836])
      bar(vent ? iron : oak, 0.116, y, 0.884, y, vent ? 0.126 : 0.047, 0, 0.126);
  } else if (kind === 'rigging block') {
    const cord = color(174, 137, 92);
    if (k === 230) {
      for (const x of [0.424, 0.5, 0.576]) bar(cord, x, 0, x, 0.439, 0.024, 0.06, 0.113);
      bar(iron, 0.352, 0.386, 0.648, 0.386, 0.056, 0, 0.143);
    } else {
      bar(dark, 0.5, 0.048, 0.5, 0.638, 0.185, 0, 0.134);
      for (const x of [0.424, 0.5, 0.576]) bar(cord, x, 0.159, x, k === 222 ? 1 : 0.875, 0.024, 0.06, 0.155);
      for (const y of [0.143, 0.583]) bar(iron, 0.307, y, 0.693, y, 0.057, 0, 0.162);
    }
  } else if (kind === 'mooring pin') {
    bar(dark, 0.5, 0.206, 0.5, 0.844, 0.18, 0, 0.155);
    bar(iron, 0.165, 0.259, 0.835, 0.259, 0.121, 0, 0.185);
    if (k === 117) for (const y of [0.479, 0.614, 0.749])
      bar(color(188, 136, 73), 0.269, y, 0.731, y + 0.051, 0.061, 0, 0.193);
  } else if (kind === 'quay sconce') {
    const s = k === 5 ? 1 : -1, x = 0.5 + s * 0.271, lamp = 0.5 - s * 0.18;
    bar(dark, x, 0.123, x, 0.673, 0.077, 0, 0.118);
    bar(iron, x, 0.294, lamp, 0.294, 0.041, 0.082, 0.194);
    bar(dark, lamp, 0.291, lamp, 0.947, 0.102, 0.122, 0.242, 0.058);
    bar(color(233, 207, 137), lamp, 0.557, lamp, 0.837, 0.128, 0.118, 0.25, 0.097);
    bar(iron, lamp, 0.41, lamp, 0.558, 0.065, 0.083, 0.254, 0.177);
    for (const sign of [-1, 1]) bar(dark, lamp + sign * 0.115, 0.547, lamp + sign * 0.091, 0.867, 0.017, 0.111, 0.254);
  } else if (kind === 'stair jamb') {
    const x = k % 8 === 4 ? 0.789 : 0.211;
    bar(oak, x, 0, x, 1, 0.127, 0, 0.106);
    bar(dark, x, 0, x, 1, 0.044, 0.096, 0.116);
    for (const y of [0.095, 0.905]) bar(iron, x, y - 0.047, x, y + 0.047, 0.148, 0, 0.136);
  } else if (kind === 'ship siding') {
    // Keep each painted course on its own support. The top, sides and
    // transparent corners of a hull must still meet at the tile seam.
    original([0.015, 0.037, 0.043, 0.037, 0.015]);
    if (k >= 112 && k <= 121) {
      for (const x of [0.17, 0.5, 0.83]) bar(oak, x, 0, x, 1, 0.019, 0, 0.064);
      for (const y of [0.17, 0.5, 0.83]) bar(oak, 0, y, 1, y, 0.019, 0, 0.074);
    } else if (k === 224 || k === 232 || k === 221 || k === 159 || k === 167) {
      const x = k === 224 || k === 232 ? 0.913 : 0.084;
      bar(oak, x, 0, x, 1, 0.069, 0, 0.101);
    } else {
      bar(k <= 23 ? iron : oak, 0, 0.929, 1, 0.929, 0.04, 0, 0.086);
      for (const x of [0.083, 0.917]) bar(dark, x, 0.914, x, 0.944, 0.017, 0.085, 0.101);
    }
  } else if (kind === 'porthole') {
    const brass = color(176, 130, 67);
    original([0.012, 0.031, 0.046, 0.031, 0.012]);
    loop(dark, 0.5, 0.5, 0.443, 0.443, 0.095, 0.087, 16);
    loop(iron, 0.5, 0.5, 0.414, 0.414, 0.079, 0.129, 16);
    for (let i = 0; i < 8; i++) {
      const x = 0.5 + 0.376 * Math.cos(i * Math.PI / 4);
      const y = 0.5 + 0.376 * Math.sin(i * Math.PI / 4);
      bar(brass, x, y - 0.016, x, y + 0.016, 0.018, 0.124, 0.15);
    }
  } else if (kind === 'shelf fungus') {
    // Each shelf meets the wall in a half disc, with a cream lip
    // projecting over the darker underside.
    const ochre = color(155, 83, 26), lip = color(210, 151, 64), base = color(94, 47, 24);
    const palette = [base, ochre, base, lip, ochre, color(124, 61, 24), ochre];
    const shelf = (cx, cy, r) => {
      const arc = (i, size, h) => {
        const angle = i * Math.PI / 9;
        const reach = size * (1 + 0.067 * Math.sin(k + 5 * angle));
        const curl = 0.18 * Math.sin(k) * Math.cos(angle) + 0.09 * Math.sin(4 * angle + k);
        return point(cx + r * reach * Math.cos(angle), cy + r * (h + size * curl),
          -0.008 + 0.82 * r * reach * Math.sin(angle));
      };
      const profile = [[0.06, -0.15], [0.69, -0.12], [0.91, -0.03], [1, 0.08], [0.93, 0.18],
        [0.74, 0.25], [0.65, 0.27], [0.06, 0.45]];
      for (let i = 0; i < 9; i++) for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1], b = profile[j];
        face(palette[j - 1], arc(i, ...a), arc(i + 1, ...a),
          arc(i + 1, ...b), arc(i, ...b));
      }
    };
    shelf(0.47 + 0.052 * Math.sin(k), 0.57 + 0.063 * Math.cos(k), 0.387 - 0.017 * (k % 4));
    if (k % 3) shelf(k % 2 ? 0.688 : 0.32, 0.26, 0.25);
  } else if (kind === 'mine supports') {
    const cap = k < 120, col = k % 8;
    // Both courses are transparent between the posts. Even the open
    // centres (113/121) use the same stone backing as their neighbours.
    if (col !== 1 && col !== 6) {
      const x = col === 0 ? 0.223 : col === 2 ? 0.777 : 0.5;
      bar(oak, x, 0, x, 1, 0.218, 0, 0.162);
      bar(dark, x - 0.155, 0, x - 0.155, 1, 0.024, 0.161, 0.17);
      bar(iron, x, cap ? 0.19 : 0.78, x, cap ? 0.24 : 0.83, 0.038, 0.161, 0.193);
    }
    if (col !== 4) {
      const y = cap ? 0.097 : 0.903;
      bar(color(159, 113, 62), 0, y, 1, y, 0.095, 0, 0.199);
      bar(dark, 0, y + 0.068, 1, y + 0.068, 0.021, 0.198, 0.212);
    }
  } else if (kind === 'vein mesh') {
    original([0.008, 0.048, 0.014, 0.036, 0.008]);
    for (const sign of [-1, 1]) for (let i = 0; i < 3; i++) {
      const x = (i + 0.5) / 3, y = k === 57 ? 0.174 : 0.068;
      bar(color(89, 45, 44), x - sign * 0.12, y, x + sign * 0.116, 0.363, 0.027, 0, 0.085, 0.019);
      bar(color(66, 36, 41), x + sign * 0.116, 0.363, x - sign * 0.11, 0.621, 0.02, 0, 0.078);
    }
  } else if (kind === 'ossuary rim') {
    const left = k % 8 === 0 || k % 8 === 5;
    original(left ? [0.028, 0.131, 0.049, 0.015] : [0.015, 0.049, 0.131, 0.028]);
    const stem = color(58, 33, 42), vein = color(88, 43, 43);
    const at = x => left ? x : 1 - x;
    bar(stem, at(0.42), 0.06, at(0.33), 0.53, 0.047, 0.01, 0.143, 0.035);
    bar(stem, at(0.33), 0.51, at(0.48), 0.97, 0.039, 0.01, 0.143, 0.017);
    bar(vein, at(0.35), 0.55, at(0.67), 0.31, 0.024, 0.01, 0.148, 0.007);
  } else if (kind === 'bone arch') {
    original([0.014, 0.122, 0.173, 0.12, 0.014]);
    // Keep the painted skulls readable behind the branching roots.
    const root = color(67, 35, 39);
    for (const x of [0.225, 0.765]) {
      const d = k % 2 ? 1 : -1;
      bar(root, x, 0.976, x + d * 0.09, 0.706, 0.055, 0.026, 0.166, 0.031);
      bar(root, x + d * 0.09, 0.721, x - d * 0.015, 0.48, 0.031, 0.026, 0.166, 0.008);
      bar(root, x + d * 0.052, 0.815, x + d * 0.215, 0.58, 0.031, 0.026, 0.173, 0.008);
    }
  } else if (kind === 'chained door') {
    // The painting already includes a chain. Rebuild the boards behind
    // the links so the old chain cannot show through at an angle.
    const wood = color(124, 88, 46), edge = color(155, 116, 61);
    bar(dark, 0.5, 0, 0.5, 1, 0.5, 0, 0.012);
    for (let j = 0; j < 5; j++) {
      const u = (j + 0.5) / 5;
      bar(j % 2 ? wood : edge, u, 0, u, 1, 0.096, 0, 0.055);
    }
    const x = k % 2 ? 0.948 : 0.052;
    const end = k < 184 ? 0.046 : 0.954;
    bar(dark, x, 0, x, 1, 0.048, 0, 0.102);
    bar(iron, 0, end, 1, end, 0.036, 0, 0.108);
    bar(dark, 1 - x, 0, 1 - x, 1, 0.051, 0, 0.084);
    if (k < 184) {
      const u = k % 2 ? 0.173 : 0.827;
      bar(iron, u, 0.789, u, 0.998, 0.048, 0.041, 0.152);
    }
    for (let j = 0; j < 7; j++) {
      const cx = (j + 0.5) / 7;
      const slope = k < 184 ? 0.171 : -0.171;
      const y = (k < 184 ? 0.342 : 0.672) + (k % 2 ? cx - 1 : cx) * slope;
      bar(dark, cx - 0.068, y - slope / 14, cx + 0.068, y + slope / 14, 0.014, 0.076, 0.121);
      loop(iron, cx, y, 0.071, j % 2 ? 0.023 : 0.052, 0.026, 0.143, 8, dark);
    }
  } else if (kind === 'vault wheel') {
    // Each quarter stays in its wall's own index range.
    const right = k % 2, lower = k >= 218;
    original(right ? [0.17, 0.148, 0.096, 0.008] : [0.008, 0.096, 0.148, 0.17]);
    const at = a => [right ? 0.769 * Math.cos(a) : 1 - 0.769 * Math.cos(a),
      lower ? 0.769 * Math.sin(a) : 1 - 0.769 * Math.sin(a)];
    for (let i = 0; i < 8; i++)
      bar(iron, ...at(0.016 + i * 0.192), ...at(0.016 + (i + 1) * 0.192), 0.042, 0.014, 0.179);
    const h = right ? 0.061 : 0.939, v = lower ? 0.061 : 0.939;
    bar(dark, h, v, ...at(0.794), 0.06, 0.116, 0.205);
    bar(iron, right ? 0 : 1, v, right ? 0.143 : 0.857, v, 0.061, 0.164, 0.222);
  } else if (kind === 'wailing mask') {
    original([0.008, 0.106, 0.185, 0.231, 0.185, 0.106, 0.008]);
    const lip = color(75, 24, 43);
    loop(lip, 0.5, 0.62, 0.151, 0.172, 0.019, 0.232);
    for (const side of [-1, 1])
      bar(lip, 0.5 + side * 0.032, 0.215, 0.5 + side * 0.218, 0.293, 0.023, 0.167, 0.236);
  } else if (kind === 'watching eye') {
    original([0.008, 0.125, 0.222, 0.125, 0.008]);
    const rim = color(61, 28, 36);
    if (k === 196 || k === 204) {
      // The large eye straddles the seam between two wall courses.
      const top = k === 196;
      const edge = i => [0.5 - 0.39 * Math.cos(i * Math.PI / 8),
        (top ? 0.99 : 0.01) + (top ? -1 : 1) * 0.266 * Math.sin(i * Math.PI / 8)];
      for (let i = 0; i < 8; i++) bar(rim, ...edge(i), ...edge(i + 1), 0.027, 0.068, 0.229);
    } else loop(rim, 0.5, 0.5, 0.31, 0.213, 0.029, 0.226);
  } else if (kind === 'gold proscenium') {
    const top = k < 141, outer = k % 2 ? 0.082 : 0.918, inner = k % 2 ? 1 : 0;
    const oak = color(89, 53, 37), gilt = color(214, 161, 73);
    original([0.012, 0.012]);
    bar(oak, outer, 0, outer, 1, 0.078, 0, 0.107);
    bar(gilt, outer, 0, outer, 1, 0.026, 0.103, 0.125);
    if (top) {
      bar(oak, 0, 0.093, 1, 0.093, 0.08, 0, 0.116);
      bar(gilt, 0, 0.16, 1, 0.16, 0.024, 0.112, 0.142);
      for (let j = 0; j < 5; j++) {
        const a = (j + 0.5) / 5, x = outer + (inner - outer) * a;
        const h = 0.82 - 0.516 * Math.sqrt(a);
        bar(gilt, x, h, x, h + 0.11, 0.09, 0, 0.114);
      }
    }
  } else if (kind === 'palace sconce') {
    const gilt = color(181, 133, 68);
    original([0.012, 0.029, 0.013]);
    bar(dark, 0.412, 0.239, 0.412, 0.868, 0.072, 0, 0.103);
    bar(gilt, 0.412, 0.698, 0.412, 0.75, 0.059, 0.096, 0.243);
    bar(color(243, 191, 72), 0.412, 0.274, 0.412, 0.694, 0.099, 0.138, 0.286, 0.073);
    for (const y of [0.248, 0.691]) bar(gilt, 0.282, y, 0.542, y, 0.031, 0.112, 0.308);
  } else if (kind === 'inset cabinet') {
    const lower = !!(k & 8), closed = [51, 59, 66, 74].includes(k);
    const wood = color(76, 66, 56), lip = color(130, 117, 100);
    // Side panels meet across the course seam. The original contents sit
    // behind the shelf edge, not stretched around the entire wall cell.
    original(closed ? [0.125, 0.125] : [0.047, 0.047]);
    for (const x of [0.033, 0.967]) bar(wood, x, 0, x, 1, 0.032, 0, 0.148);
    const h = lower ? 0.95 : 0.05;
    bar(lip, 0, h, 1, h, 0.049, 0, 0.17);
    if (closed) {
      bar(iron, 0.497, 0, 0.497, 1, 0.013, 0, 0.133);
      for (const x of [0.414, 0.586]) bar(iron, x, lower ? 0 : 0.87, x, lower ? 0.13 : 1, 0.017, 0.116, 0.18);
    } else {
      for (const y of lower ? [0.475] : [0.526, 0.976]) bar(wood, 0.048, y, 0.952, y, 0.023, 0.031, 0.148);
    }
  } else if (kind === 'ward cord') {
    original([0.017, 0.017]);
    for (const x of [0.43, 0.52]) bar(color(102, 78, 51), x, 0, x, k === 13 ? 1 : 0.7, 0.034, 0, 0.075);
    if (k === 21) loop(dark, 0.475, 0.779, 0.093, 0.169, 0.033, 0.079);
  } else if (kind === 'ward smear') {
    // Preserve the artist's stain on the masonry without adding a new target.
    original([0.006, 0.006]);
    for (const x of [0.416, 0.494]) bar(color(79, 23, 26), x, 0.491, x, x + 0.187, 0.009, 0, 0.01, 0.003);
  } else if (kind === 'ward note') {
    original([0.023, 0.014, 0.018, 0.032]);
    bar(iron, 0.534, 0.194, 0.56, 0.24, 0.019, 0, 0.05);
  } else if (kind === 'ward chain') {
    original([0.018, 0.032, 0.018]);
    for (let j = 0; j < 6; j++) loop(iron, 0.494, 0.099 + 0.16 * j, j % 2 ? 0.039 : 0.065, 0.095, 0.018, 0.073, 8);
    bar(dark, 0.396, 0.051, 0.59, 0.051, 0.033, 0, 0.086);
  } else if (kind === 'ward portrait' || kind === 'ward mirror') {
    const mirror = kind === 'ward mirror', full = k >= 216;
    const rim = color(138, 93, 48), upper = !(k & 8);
    original([0.031, 0.031]);
    const l = full ? 0.111 : 0.064;
    for (const x of [l, 1 - l])
      bar(rim, x, full || upper ? 0.068 : 0, x, full || !upper ? 0.932 : 1, 0.026, 0, 0.065);
    if (full || upper) bar(rim, l - 0.026, 0.066, 1 - l + 0.026, 0.066, 0.033, 0, 0.078);
    if (full || !upper) bar(rim, l - 0.026, 0.934, 1 - l + 0.026, 0.934, 0.033, 0, 0.078);
    if (mirror) bar(iron, 0.457, upper ? 0.063 : 0.92, 0.543, upper ? 0.063 : 0.92, 0.034, 0.06, 0.097);
  } else if (kind === 'blade rack') {
    bar(dark, 0.132, 0.5, 0.132, 0.96, 0.044, 0, 0.069);
    for (const y of [0.578, 0.844]) {
      bar(iron, 0.138, y, 0.894, y, 0.048, 0.06, 0.099, 0.014);
      bar(dark, 0.06, y, 0.36, y, 0.046, 0.055, 0.128);
    }
  } else if (kind === 'ward boards') {
    const upper = k === 148;
    for (const d of [-1, 1]) bar(color(92, 58, 38), 0.5 + d * 0.31, upper ? 0.132 : 0.868,
      0.5 + d * 0.024, upper ? 0.982 : 0.018, 0.05, 0, d < 0 ? 0.08 : 0.111);
  } else if (kind === 'barred panel') {
    original([0.023, 0.023]);
    for (const x of [0.085, 0.915]) bar(iron, x, 0, x, 1, 0.032, 0, 0.072);
    bar(dark, 0.07, 0.5, 0.93, 0.5, 0.037, 0, 0.091);
  } else if (kind === 'prison slit') {
    const top = k === 38, start = top ? 0.743 : 0, end = top ? 1 : 0.262;
    original([0.009, 0.009]);
    for (const x of [0.312, 0.499, 0.686])
      bar(iron, x, start, x, end, 0.021, 0.012, 0.072);
    const h = top ? start : end;
    bar(dark, 0.193, h, 0.807, h, 0.044, -0.009, 0.104);
  } else if (kind === 'tool hooks') {
    original([0.013, 0.037, 0.014, 0.056, 0.026]);
    bar(dark, 0.036, 0.093, 0.925, 0.093, 0.032, -0.01, 0.082);
    for (const x of [0.147, 0.508, 0.905]) {
      bar(iron, x, 0.063, x, 0.111, 0.024, 0.079, 0.152);
      bar(iron, x, 0.04, x, 0.104, 0.024, 0.127, 0.156);
    }
  } else if (kind === 'wall effigy') {
    // Keep both courses at the same depth across the waist, including
    // where an adjacent figure is cropped by the upper edge of the wall.
    original([0.012, 0.051, 0.12, 0.208, 0.249, 0.208, 0.12, 0.051, 0.012]);
    if (k === 67) {
      bar(dark, 0.441, 0.294, 0.56, 0.294, 0.029, 0, 0.188);
      bar(iron, 0.356, 0.538, 0.644, 0.538, 0.041, 0, 0.16);
    } else {
      bar(dark, 0.328, 0.862, 0.672, 0.862, 0.051, -0.01, 0.309);
      bar(iron, 0.41, 0.907, 0.59, 0.907, 0.049, 0, 0.199);
    }
  } else if (kind === 'flower window' || kind === 'painted glass') {
    const garden = kind === 'flower window', upper = k === 48 || k === 36;
    const trim = garden ? color(112, 75, 36) : color(77, 67, 58);
    original([0.011, 0.015, 0.011]);
    for (const sign of [-1, 1]) {
      const l = garden ? 0.404 : 0.198, x = 0.5 + sign * l;
      const spring = garden ? 0.695 : 0.511;
      bar(trim, x, upper ? spring : 0.001, x, upper ? 0.998 : 0.494, 0.033, 0, 0.078);
      if (upper) {
        const mid = 0.5 + sign * l * 0.783;
        bar(trim, x, spring + 0.009, mid, spring - 0.169, 0.032, 0, 0.079);
        bar(trim, mid, spring - 0.159, 0.5, spring - 0.306, 0.032, 0, 0.079);
      }
    }
    if (garden) bar(oak, 0.5, upper ? 0.395 : 0.001, 0.5, upper ? 0.999 : 0.392, 0.022, 0, 0.055);
    if (!upper && !garden) bar(trim, 0.23, 0.494, 0.77, 0.494, 0.048, 0, 0.132);
    if (k === 56 || k === 57) {
      bar(oak, 0.083, 0.572, 0.917, 0.572, 0.082, 0, 0.246);
      bar(trim, 0.05, 0.519, 0.95, 0.519, 0.031, 0.208, 0.268);
      for (let i = 0; i < 9; i++) {
        const x = 0.094 + i * 0.101, h = 0.358 + 0.041 * (i % 3);
        bar(color(56, 95, 22), x, 0.516, x + (i % 2 ? 0.04 : -0.04), h - 0.046, 0.049, 0.099, 0.27, 0.016);
        bar(color(226, 218, 182), x, h, x + 0.025, h + 0.02, 0.035, 0.219, 0.296);
      }
    }
  } else if (kind === 'timber hood') {
    original([0.014, 0.014]);
    if (k === 55) {
      for (let j = 0; j < 6; j++) {
        const x = (j + 0.5) / 6;
        bar(j % 2 ? oak : color(143, 95, 46), x, 0.638, x, 0.943, 0.079, 0, 0.257);
      }
      bar(dark, 0.01, 0.941, 0.99, 0.941, 0.043, 0, 0.28);
    } else {
      for (const x of [0.119, 0.881]) bar(oak, x, 0.003, x, 0.304, 0.054, 0, 0.167, 0.026);
      bar(oak, 0.05, 0.345, 0.95, 0.345, 0.04, 0, 0.159);
    }
  } else if (kind === 'fracture') {
    const upper = k < 200;
    original([0.004, 0.014, 0.006, 0.021, 0.004]);
    const stone = color(73, 67, 66);
    for (const sign of [-1, 1]) {
      const x = 0.5 + sign * [0.032, 0.148, 0.279][k % 8 - 4];
      const h = upper ? 0.986 : 0.014, a = upper ? 0.683 : 0.317, l = x + sign * 0.073;
      bar(dark, x, h, l, a, 0.018, 0, 0.039, 0.014);
      bar(stone, l, a, l + sign * 0.113, upper ? 0.432 : 0.568, 0.014, 0, 0.053, 0.002);
    }
  } else if (kind === 'vent') {
    original([0.008, 0.008]);
    for (const h of [0.372, 0.5, 0.628]) bar(iron, 0.411, h, 0.589, h, 0.015, 0, 0.075);
  } else if (kind === 'electrical conduit') {
    for (const x of [0.319, 0.383, 0.446, 0.741]) {
      const stop = k === 189 ? 0.354 : 1;
      bar(iron, x, 0, x, stop, 0.024, 0, 0.068);
      bar(color(162, 161, 138), x + 0.007, 0, x + 0.007, stop, 0.008, 0.068, 0.077);
    }
    if (k === 189) {
      bar(dark, 0.208, 0.581, 0.935, 0.581, 0.341, 0, 0.161);
      bar(color(83, 82, 64), 0.251, 0.58, 0.892, 0.58, 0.293, 0.151, 0.193);
      bar(iron, 0.78, 0.531, 0.78, 0.673, 0.024, 0.193, 0.227);
    } else {
      const y = k === 173 ? 0.149 : 0.602;
      bar(dark, 0.243, y, 0.514, y, 0.045, 0, 0.091);
    }
  } else if (kind === 'ornate guard') {
    for (const y of (k === 81 ? [0.765, 0.944] : [0.72, 0.907])) bar(iron, 0, y, 1, y, 0.035, 0, 0.129);
    // Pin the scrolls to the wall even if the upper rail breaks away.
    bar(dark, 0.5, k === 81 ? 0.765 : 0, 0.5, k === 81 ? 1 : 0.907, 0.024, 0, 0.132);
    if (k === 89) {
      for (const d of [-1, 1]) {
        bar(dark, 0.5, 0.103, 0.5 + 0.449 * d, 0.72, 0.034, 0.056, 0.128);
        loop(iron, 0.5 + 0.271 * d, 0.234, 0.146, 0.135, 0.028, 0.128);
      }
    }
  } else if (kind === 'ward plate' || kind === 'ward bulletin') {
    const board = kind === 'ward bulletin';
    original(board ? [0.041, 0.062, 0.044] : [0.041, 0.109, 0.043]);
    if (board) {
      const x = k & 1 ? 0.966 : 0.034, y = k < 150 ? 0.032 : 0.61;
      bar(oak, x, 0, x, k < 150 ? 1 : 0.61, 0.032, 0, 0.073);
      bar(oak, 0, y, 1, y, 0.031, 0, 0.074);
    } else for (const x of [0.424, 0.764]) bar(iron, x, 0.225, x, 0.342, 0.017, 0, 0.121);
  } else if (kind === 'wall rubble' || kind === 'work boots') {
    original([0.015, 0.108, 0.169, 0.132, 0.018]);
    const y = kind === 'work boots' ? 0.94 : 0.772;
    bar(iron, 0.058, y, 0.942, y, 0.039, 0, 0.178);
    for (const x of [0.173, 0.794]) bar(dark, x, y, x, y + 0.06, 0.026, 0, 0.103);
  } else if (kind === 'flower spray') {
    original([0.031, 0.142, 0.073, 0.118, 0.024]);
    const stem = color(78, 84, 47);
    for (const x of [0.21, 0.5, 0.814]) {
      bar(stem, x, 0.033, x - 0.073, x, 0.017, 0, 0.05);
      bar(stem, x + 0.131, x * 0.58, x - 0.046, x * 0.45, 0.021, 0, 0.082);
    }
  } else if (kind === 'carton rack') {
    // The upper drawing is mostly transparent. The boxes sit on a
    // bracketed steel tray instead of hanging on the wallpaper.
    const tray = color(109, 110, 102), paper = color(201, 194, 170);
    const cardboard = color(134, 107, 74);
    for (const x of [0.046, 0.954]) {
      bar(iron, x, 0.005, x, 0.995, 0.028, -0.002, 0.048);
      bar(iron, x, 0.812, x, 0.939, 0.022, 0.04, 0.25);
    }
    bar(tray, 0, 0.792, 1, 0.792, 0.036, -0.002, 0.324);
    const tall = k === 228 || k === 229;
    for (const x of [0.27, 0.73]) {
      const short = (x === 0.27) === (k === 220);
      const h = tall ? 0.621 : short ? 0.314 : 0.472;
      const mat = tall || x === 0.73 ? cardboard : paper;
      bar(mat, x - 0.214, 0.756 - h / 2, x + 0.214, 0.756 - h / 2, h / 2, 0.052, 0.295);
      bar(tray, x - 0.214, 0.799 - h, x + 0.214, 0.799 - h, 0.012, 0.29, 0.304);
      bar(mat === paper ? iron : paper, x - 0.096, 0.659, x + 0.096, 0.659, 0.044, 0.29, 0.303);
    }
  } else if (kind === 'locker') {
    const frame = k % 8 >= 6 ? iron : color(73, 81, 64);
    const door = k % 8 >= 6 ? color(144, 145, 142) : color(98, 110, 84);
    const gap = color(32, 37, 31);
    bar(frame, 0.001, 0.5, 0.999, 0.5, 0.499, -0.002, 0.114);
    for (const x of [0.25, 0.75]) {
      const open = k === 157 && x < 0.5;
      bar(open ? gap : door, x - 0.224, 0.5, x + 0.224, 0.5, 0.47, 0.11, 0.138);
      if (open) {
        for (const y of [0.36, 0.68]) bar(frame, x - 0.219, y, x + 0.219, y, 0.022, 0.13, 0.171);
        bar(door, 0.438, 0.5, 0.476, 0.5, 0.464, 0.134, 0.307);
      } else {
        for (const y of [0.13, 0.188, 0.246, 0.867])
          bar(gap, x - 0.131, y, x + 0.131, y, 0.014, 0.134, 0.153);
        bar(dark, x + 0.141, 0.445, x + 0.141, 0.604, 0.031, 0.131, 0.185);
      }
    }
  } else if (kind === 'boarded wall') {
    for (const h of [0.16, 0.84]) bar(dark, 0.002, h, 0.998, h, 0.049, -0.01, 0.048);
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.5) / 6, worn = k === 85 && i > 0 && i < 5;
      const d = 0.08 + 0.01 * ((i + k) % 3);
      bar(i % 3 ? color(88, 76, 60) : color(103, 94, 79), x, 0.003, x, worn ? 0.46 + 0.05 * i : 0.997,
        0.078, 0.042, d, worn ? 0.021 : 0.079);
    }
  } else if (kind === 'iron guard') {
    const steel = color(44, 44, 45);
    for (const x of [0.033, 0.35, 0.65, 0.967]) bar(steel, x, 0.002, x, 0.998, 0.023, 0.045, 0.113);
    for (const y of k < 100 ? [0.044, 0.244] : [0.756, 0.956])
      bar(steel, 0.002, y, 0.998, y, 0.038, -0.002, 0.134);
  } else if (kind === 'extinguisher') {
    original([0.011, 0.025, 0.137, 0.146, 0.025, 0.011]);
    if (k === 172) bar(iron, 0.42, 0.818, 0.58, 0.818, 0.027, 0, 0.107);
    else bar(dark, 0.234, 0.809, 0.769, 0.809, 0.031, 0, 0.181);
  } else if (kind === 'repair boards') {
    for (const sign of [-1, 1]) {
      const y = k === 16 ? 0.48 : 0.48 + sign * 0.155;
      const rise = k === 16 ? sign * 0.217 : 0, depth = sign === 1 ? 0.074 : 0.131;
      bar(color(195, 139, 75), 0.1, y - rise, 0.9, y + rise, 0.082, depth - 0.075, depth);
      for (const s of [-1, 1]) {
        const x = 0.5 + s * 0.31, h = y + s * rise * 0.775;
        bar(dark, x - 0.02, h, x + 0.02, h, 0.02, depth - 0.002, depth + 0.01);
      }
    }
  } else if (kind === 'twin coils') {
    for (const x of [0.25, 0.75]) {
      bar(dark, x - 0.038, 0.123, x + 0.038, 0.123, 0.04, -0.01, 0.18);
      loop(color(178, 126, 58), x, 0.421, 0.159, 0.362, 0.046, 0.14);
      bar(oak, x + 0.104, 0.593, x + 0.088, 0.954, 0.021, 0.08, 0.131);
    }
  } else if (kind === 'tackle rack') {
    const right = k % 2, spear = k >= 72, post = right ? 0.57 : 0.43;
    bar(oak, post, 0.025, post, 0.975, 0.08, -0.015, 0.082);
    for (const h of [0.22, 0.71]) {
      bar(dark, post - 0.035, h + 0.063, post + 0.035, h + 0.063, 0.034, 0.06, 0.224);
      bar(iron, post - 0.035, h + 0.062, post + 0.035, h + 0.062, 0.02, 0.22, 0.233);
      bar(spear ? iron : oak, right ? 0.001 : 0.08, h, right ? 0.88 : 0.999, h, 0.036, 0.103, 0.176, right ? 0.016 : 0.036);
      if (!right) {
        bar(h < 0.5 && spear ? color(131, 38, 26) : dark, 0.075, h, 0.34, h, 0.055, 0.085, 0.193);
        for (const x of [0.1, 0.31]) bar(color(186, 137, 69), x, h - 0.056, x, h + 0.056, 0.015, 0.08, 0.2);
      }
      if (spear && right) {
        bar(iron, 0.72, h, 0.972, h, h < 0.5 ? 0.108 : 0.035, 0.091, 0.185, 0.005);
        if (h > 0.5) for (const sign of [-1, 1]) {
          bar(iron, 0.68, h, 0.8, h + sign * 0.15, 0.028, 0.11, 0.177);
          bar(iron, 0.78, h + sign * 0.15, 0.96, h + sign * 0.15, 0.043, 0.108, 0.179, 0.006);
        }
      } else if (!spear) {
        const line = color(65, 53, 38), side = right ? 1 : -1;
        const start = right ? 0.001 : 0.999;
        bar(line, start, h + 0.18, start + side * 0.52, h + 0.138, 0.011, 0.128, 0.147);
        bar(line, start + side * 0.52, h + 0.138, start + side * 0.8, h, 0.011, 0.128, 0.147);
        if (!right) loop(iron, 0.33, h + 0.1, 0.095, 0.095, 0.045, 0.18, 8);
      }
    }
  } else if (kind === 'ship fitting') {
    bar(dark, 0.462, k === 165 ? 0.54 : 0.104, 0.538, k === 165 ? 0.54 : 0.104, 0.035, -0.012, 0.205);
    if (k === 164) {
      loop(iron, 0.5, 0.125, 0.115, 0.115, 0.05, 0.15, 8);
      bar(iron, 0.5, 0.21, 0.5, 0.94, 0.048, 0.07, 0.163);
      bar(oak, 0.29, 0.33, 0.71, 0.33, 0.039, 0.055, 0.176);
      for (const sign of [-1, 1]) {
        bar(iron, 0.5, 0.884, 0.5 + sign * 0.305, 0.73, 0.061, 0.074, 0.151, 0.043);
        bar(iron, 0.5 + sign * 0.28, 0.735, 0.5 + sign * 0.36, 0.471, 0.086, 0.062, 0.16, 0.004);
      }
    } else if (k === 165) {
      for (let i = 0; i < 3; i++) {
        const a = i * 2 * Math.PI / 3 + 0.2;
        bar(iron, 0.5, 0.54, 0.5 + 0.424 * Math.sin(a), 0.54 - 0.424 * Math.cos(a), 0.042, 0.062, 0.142, 0.11);
      }
      loop(dark, 0.5, 0.54, 0.14, 0.14, 0.093, 0.21, 8);
    } else if (k === 75) {
      for (let i = 0; i < 3; i++) loop(i === 1 ? oak : color(195, 144, 64), 0.48 + 0.028 * i,
        0.52 - 0.022 * i, 0.202 - 0.02 * i, 0.443 - 0.02 * i, 0.047, 0.096 + 0.043 * i);
    } else {
      loop(k === 15 ? color(177, 56, 48) : color(66, 117, 149), 0.5, 0.5, 0.42, 0.42, 0.141, 0.18, 12, color(238, 228, 205));
    }
  } else if (kind === 'hook post') {
    bar(oak, 0.16, k === 39 ? 0.19 : 0.001, 0.16, 0.999, 0.137, -0.01, 0.19);
    if (k === 39) {
      bar(oak, 0.024, 0.24, 0.97, 0.24, 0.129, -0.01, 0.21);
      bar(oak, 0.15, 0.84, 0.76, 0.24, 0.07, 0, 0.2);
      bar(dark, 0.84, 0.29, 0.84, 0.6, 0.026, 0.055, 0.126);
      loop(dark, 0.8, 0.64, 0.103, 0.094, 0.036, 0.127, 8);
    } else bar(iron, 0.01, 0.857, 0.31, 0.857, 0.057, 0, 0.2);
  } else if (kind === 'climber') {
    const bark = color(100, 67, 29), leaf = color(60, 107, 31);
    // Both sheets share the same two courses. The woody stems meet at
    // identical points at the join even when the upper drawing is cropped.
    const crown = k < 160 || k >= 192 && k < 200;
    original([0.014, 0.058, 0.035, 0.061, 0.017]);
    for (const s of [-1, 1]) {
      const x = 0.5 + 0.217 * s, high = crown ? 0.189 : 0.051;
      const elbow = x + s * (crown ? 0.061 : -0.128);
      if (!crown) bar(bark, x, 0.001, x, 0.078, 0.041, 0, 0.092);
      bar(bark, x, high, elbow, 0.558, crown ? 0.021 : 0.041, -0.008, 0.087, 0.036);
      bar(bark, elbow, 0.53, x, 0.953, 0.035, 0, 0.092, 0.041);
      bar(bark, x, 0.941, x, 0.999, 0.041, 0, 0.094);
      bar(bark, elbow, 0.63, elbow - 0.213 * s, 0.327, 0.028, 0.013, 0.081, 0.009);
      if (!(k & 1)) {
        for (let j = 0; j < 4; j++) {
          const y = 0.291 + 0.183 * j, a = j % 2 ? -s : s;
          const start = x + (elbow - x) * (1 - Math.abs(y - 0.55) * 2);
          bar(leaf, start, y, start + a * 0.129, y - 0.124, 0.041, 0.063, 0.106, 0.006);
        }
      }
    }
  } else if (kind === 'wall fern') {
    const low = k === 203 || k === 163;
    const stem = low ? 0.968 : 0.403, lift = low ? 0.348 : -0.151;
    original([0.019, 0.098, 0.064, 0.111, 0.025]);
    for (let i = -3; i <= 3; i++) {
      const l = lift * (1.24 - Math.abs(i) * 0.17);
      const green = i % 2 ? color(65, 112, 48) : color(45, 82, 37);
      bar(green, 0.476 + i * 0.026, stem, 0.476 + i * 0.122, stem - l, 0.031, -0.004, 0.12, 0.004);
    }
  } else if (kind === 'trailing vine') {
    // Retain the exact leaf silhouettes, raising the outer sprays away
    // from the stem. Separately folded strips are emitted by the caller.
    bar(color(52, 69, 33), 0.5, 0.02, 0.45, 0.96, 0.012, -0.004, 0.065);
    original([0.085, 0.064, 0.122, 0.074, 0.1]);
  } else if (kind === 'iron washstand') {
    original([0.021, 0.109, 0.141, 0.109, 0.021]);
    bar(iron, 0.113, 0.254, 0.887, 0.254, 0.04, 0, 0.195);
    for (const x of [0.254, 0.746]) bar(dark, x, 0.264, x, 0.487, 0.032, 0, 0.139);
    bar(iron, 0.496, 0.439, 0.496, 0.76, 0.041, 0, 0.112);
  } else if (kind === 'hanging basin') {
    if (k < 32) bar(iron, 0.5, 0.84, 0.5, 0.999, 0.027, -0.006, 0.13);
    else {
      bar(dark, 0.5, 0.001, 0.5, 0.34, 0.033, -0.005, 0.12);
      loop(color(97, 53, 38), 0.5, 0.5, 0.279, 0.292, 0.062, 0.145);
      original([0.15, 0.197, 0.216, 0.197, 0.15]);
    }
  } else if (kind === 'wall aperture') {
    original([0.008, 0.008]);
    const stone = color(70, 98, 100);
    const arms = k === 122 ? [[0.5, 0.2, 0.5, 0.8], [0.22, 0.5, 0.78, 0.5]]
      : [[0.2, 0.14, 0.45, 0.14], [0.8, 0.14, 0.8, 0.35], [0.22, 0.78, 0.55, 0.78]];
    for (const [a, b, c, d] of arms) bar(stone, a, b, c, d, 0.022, -0.006, 0.073);
  } else {
    const gothic = kind === 'ogive', ward = kind === 'ward window', mirror = kind === 'mirror';
    const upper = gothic ? k < 120 : ward ? !(k & 8) : k < 188;
    const trim = gothic ? color(73, 117, 122) : ward ? color(74, 67, 56) : oak;
    // Frames come in two heights, both split at the joint between courses.
    const narrow = ward ? k < 32 : (k & 7) >= 6;
    const l = mirror ? 0.246 : !ward && !gothic && narrow ? 0.129 : 0.083;
    const head = mirror ? 0.45 : gothic ? 0.56 : narrow ? 0.534 : 0.388;
    const sill = gothic ? 0.76 : narrow ? ward ? 0.456 : 0.395 : ward ? 0.547 : 0.487;
    original([0.016, 0.016]);
    for (const side of [l, 1 - l]) {
      const start = upper ? head : 0.001;
      bar(trim, side, start, side, upper ? 0.999 : sill, 0.031, -0.006, 0.083);
      if (gothic && upper) {
        const middle = (side + 0.5) / 2;
        bar(trim, side, start, middle, 0.292, 0.039, 0, 0.09);
        bar(trim, middle, 0.292, 0.5, 0.073, 0.039, 0, 0.09);
      }
    }
    if (upper && (ward || mirror || !gothic && narrow)) bar(trim, l - 0.03, head, 1 - l + 0.03, head, 0.036, 0, 0.093);
    if (!upper) bar(trim, l - 0.04, sill, 1 - l + 0.04, sill, 0.049, 0, 0.126);
    if (ward && [18, 26, 35, 43].includes(k)) {
      for (const sign of [-1, 1]) {
        const h = upper ? (1 + head) / 2 : sill / 2;
        const offset = sign * (narrow ? 0.157 : 0.209);
        bar(iron, l, h - offset, 1 - l, h + offset, 0.014, 0.072, sign === 1 ? 0.111 : 0.091);
      }
    }
    if (gothic && !(k & 1)) for (const x of [0.31, 0.5, 0.69]) {
      bar(iron, x, upper ? 0.6 : 0.001, x, upper ? 0.999 : sill, 0.014, 0.02, 0.061);
    }
  }
}
