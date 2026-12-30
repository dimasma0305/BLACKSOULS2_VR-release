import { F, isA1, isVisible } from './tiles.js';

// Ground-level drawings only. Keep the authored flower colours and bed
// positions even in snow, on bare paths and under non-green lighting.
const grass = 0x709342, reed = 0x397755, snow = 0xc6d7a9;
const patch = (species, color, count, height, spread, leaves = grass) =>
  ({ species, color, count, height, spread, leaves });
const small = patch('rosette', grass, 2, 0.65, 0.16);
const tuft = patch('rosette', 0x71983b, 3, 1.16, 0.17);
const weeds = patch('grass', 0x789736, 10, 0.71, 0.38);
const white = patch('daisy', 0xfff6df, 5, 1.12, 0.25);
const yellow = patch('daisy', 0xffc636, 5, 1.18, 0.26);
const rose = patch('poppy', 0xe6593e, 4, 1.27, 0.19);
const sprig = color => patch('frond', color, 2, 1.19, 0.11);
const kelp = color => patch('frond', color, 5, 1.52, 0.27);
const gardens = new Map([
  ['名無しの森', {
    54: patch('rosette', 0x648435, 1, 1.37, 0.06),
    135: patch('daisy', 0xf3f6ff, 5, 0.97, 0.337),
    143: patch('daisy', 0xf78483, 4, 1.29, 0.233),
    151: patch('daisy', 0x85a4ef, 4, 1.27, 0.245),
    158: patch('rosette', 0x8caa42, 3, 1.21, 0.14),
    159: patch('poppy', 0xe84d5f, 3, 0.78, 0.117),
    165: patch('rosette', 0x6a973a, 5, 1.47, 0.214),
    167: patch('poppy', 0xc574be, 4, 0.81, 0.358),
  }],
  ['名無しの森 (2)', { 1: patch('rosette', 0xad823f, 2, 1.23, 0.112) }],
  ['クイーン・ランド (5)', Object.fromEntries([0xe63533, 0xf99b33, 0xf9d443, 0x95d369,
    0x83dfff, 0xb276ef, 0xf38abb, 0xf9eed1].flatMap((color, i) =>
    [128, 136, 152].map((start, j) => [start + i, patch('daisy', color, j === 1 ? 3 : 7, 1.1, j === 1 ? 0.11 : 0.31)])))],
  ['VXTileB', {
    32: small, 33: tuft, 34: patch('rosette', 0x517332, 5, 1.59, 0.22),
    35: patch('rosette', 0x568539, 6, 0.94, 0.3), 36: white, 37: yellow,
    125: patch('grass', 0x557b39, 12, 1.91, 0.28),
  }],
  ['Outside_B', {
    88: small, 89: tuft, 90: weeds, 91: patch('rosette', 0x98b94c, 5, 0.73, 0.26),
    96: patch('daisy', 0xffce44, 3, 0.94, 0.15), 97: white, 98: rose, 99: yellow,
    152: patch('rosette', snow, 2, 0.72, 0.15), 153: patch('rosette', snow, 3, 1.28, 0.19),
    154: patch('grass', snow, 10, 0.95, 0.36), 155: patch('rosette', snow, 4, 0.78, 0.27),
    183: patch('rosette', 0x91833a, 3, 1.14, 0.18),
    186: patch('poppy', 0xe86837, 9, 1.34, 0.35), 187: patch('grass', 0xcbae6d, 9, 1.96, 0.26),
  }],
  ['ウィンターベル (6)', { 58: patch('daisy', 0x97beff, 6, 1.18, 0.24, 0x597439) }],
  ['オイスターＢ', {
    70: sprig(reed), 71: kelp(reed), 76: sprig(0xbb8237), 77: kelp(0xbb8237),
    78: sprig(0xb53d37), 79: kelp(0xb53d37),
  }],
]);

export function gardenTile(grid, x, y, tile) {
  if (!tile || tile >= 1024) return null;
  const style = gardens.get(grid.tileset.tileset_names[5 + (tile >> 8)])?.[tile & 255];
  if (!style || grid.flag(tile) & (F.ALL | F.STAR | F.LADDER)) return null;
  const a = grid.tile(x, y, 0), b = grid.tile(x, y, 1);
  return (isVisible(a) || isVisible(b)) && !isA1(a) && !isA1(b) ? style : null;
}
