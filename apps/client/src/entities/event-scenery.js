import { scenerySurface } from '../world/scenery-catalog.js';
import { clockworkProfile } from '../world/clockwork.js';
import { noticePost } from '../world/event-structures.js';

const sheetName = ch => String(ch.characterName || '').replace(/^[!$]+/, '');

// A change to a nonblocking page during a battle animation doesn't lay
// the drawing on the floor. The original sheet supplies the moving parts.
const scriptedArt = new Map([
  ['揺れる風船', 'swaying balloons'], ['!$揺れる風船', 'swaying balloons'],
  ['!$アイアンメイデン', 'battle trap'], ['!$処刑ギロチン', 'battle trap'],
  ['!$貪食ミミック', 'battle actor'], ['!$割れる花瓶', 'vase animation'],
  ['!$_トランプ兵2', 'battle actor'], ['!$_トランプ兵3', 'battle actor'],
  ['!$_蛇神', 'battle actor'], ['!$_蛇', 'battle actor'], ['!$フラミンゴ', 'animal'],
  ['!$夜回り', 'battle actor'], ['!$_kuti', 'moving entrance'], ['!_secrets', 'moving entrance'],
  ['!$Shadow-Mirror-Parts1(Ace)', 'mirror layer'], ['!$Shadow-Mirror(Ace)', 'mirror layer'],
  ['!$幽霊船', 'ship backdrop'], ['!$目玉_1', 'eye overlay'], ['!$地中海ベル01', 'bell overlay'],
  ['!$巨人家', 'paired battle actor'],
  ['!$地中海ベル02', 'bell overlay'],
  ['!$風車', 'windmill sails'],
]);
export function originalEventRole(name) {
  return scriptedArt.get(name) || (/^!\$_ぶた[23]?$/.test(name) ? 'hanging art' : null);
}

export function preserveEventArt(name) {
  return name === '!_篝火' || name === '!Flame' || name === '!Other2' || !!originalEventRole(name);
}

// Mixed sheets have several unrelated functions. Preserve only the specific
// pages where the original picture is itself a cue, pickup or floor detail.
export function originalFrameRole(ch) {
  const { characterName: name, characterIndex: i, direction: d, pattern: p, priorityType: priority } = ch;
  if (priority === 2) {
    if (caps.has(name)) return 'canopy overlay';
    if (name === '!Other3' && !i && d === 8 && p === 1) return 'item selection';
  }
  if (priority === 0) {
    if (name === '!$_リフト' && ch.through) return 'lift platform';
    if (name === '!Other3' && (i === 2 && d === 8 && p === 1 || i === 3 && d === 6 && p))
      return 'floor interaction';
    if (name === '!Map1_a' && p === 1 && (i === 5 && (d === 4 || d === 6) || i === 3 && d === 2))
      return 'floor detail';
  }
  if (name === '!Other_illust_5') {
    if (i === 4 && d === 2 && p === 1) return 'portrait';
    if (i === 1 && d === 6 && p === 1 && ch.through) return 'floating skulls';
  }
  return null;
}

export function remainsOnFloor(ch) {
  return ch.characterName === '!Map1_a' && ch.direction === 8 && [2, 3].includes(ch.characterIndex);
}

export const doorSheet = name => /door|ドア|扉|門|gate/i.test(name || '');

// Use the exact object sheets. Sailors, ship interiors and the ghost ship
// backdrop are different drawings, even when their names contain "boat".
const boats = new Map([['!$_boat', 'boat'], ['!$_boat2', 'sail'], ['$boat_PirateShip2', 'dinghy']]);

// Tile events use the current tileset slot, not the map's database ID.
// They can change without changing sheets (for example, the bell rubble).
const tileProps = new Map([
  ['地中海Tile_C', { 134: 'blueRail' }],
  ['ウィンターベル (10)', { 204: 'snowRubble' }],
  ['Inside_C', { 27: 'wine', 28: 'brokenWine' }],
  ['ウィンターベル (7)', { 239: 'snowStairs' }],
  ['FW_Horror_Tile-C', { 220: 'testTubes', 221: 'microscope' }],
  ['リポン', { 1: 'offering', 2: 'offering', 3: 'offering', 4: 'offering' }],
  ['名無しの森', { 115: 'waterLily', 120: 'reedClump', 121: 'riverStone', 122: 'riverStone', 123: 'waterLily', 91: 'reedClump' }],
  ['雪国 (10)', { 31: 'roadStone' }],
  ['PirateShipInv-Cove', { 102: 'sailorBones' }],
  ['PirateShipB', { 16: 'deckCrate' }],
  ['地中海Tile_D', { 14: 'flowers' }], ['クインランド', { 108: 'flowers' }],
  ['オイスターＣ', { 173: 'shell' }],
  ['かぼちゃの家Ｂ', { 94: 'writingSet', 104: 'pumpkin', 110: 'pumpkin' }],
  ['食肉園 (7)', { 33: 'pumpkin' }], ['地中海Tile_E', { 248: 'openCask' }],
]);

export function tilePropProfile(ch, names) {
  const t = ch.tileId;
  if (!ch.isEvent || !(t > 0 && t < 1024) || ch.stepAnime || ch.symbolId != null ||
      ch.moveRouteForcing || ch.acting) return null;
  const sheet = names?.[5 + (t >> 8)], local = t & 255;
  // The cellar's bottles jump in place. Leave any route with real
  // displacement, commands or a battle page to the original event.
  const move = ch.moveType || ch.page?.move_type;
  if (move === 3 && sheet === 'Inside_C' && (local >= 25 && local <= 27 || local >= 8 && local <= 11) &&
      (ch.priorityType === 1 || ch.priorityType === 0) && !ch.through && !ch.list?.some(c => c.code)) {
    const route = ch.page?.move_route?.list;
    if (route?.length === 2 && route[1].code === 0 && route[0].code === 14 &&
        route[0].parameters?.[0] === 0 && route[0].parameters[1] === 0)
      return { kind: 'model', style: 'wine', pose: local, wall: true, ledge: true };
  }
  if (move) return null;
  if (ch.through) {
    if (sheet === '地中海Tile_B' && ch.priorityType === 0 && [15, 22, 23].includes(local) &&
        !ch.list?.some(c => c.code)) return { kind: 'model', style: 'cushion', pose: local };
    return null;
  }
  if (!ch.list?.some(c => c.code)) {
    if (sheet === 'tilec_interior' && local === 164 && ch.priorityType === 1)
      return { kind: 'model', style: 'wingRelief', wall: true };
    if (sheet === '食肉園 (8)' && local === 183 && ch.priorityType === 0)
      return { kind: 'model', style: 'chocolate' };
    if (sheet === 'VXTileB' && local === 33 && ch.priorityType === 0)
      return { kind: 'model', style: 'reedClump', pose: local };
  }
  if (noticePost(sheet, local, ch.priorityType, ch.list))
    return { kind: 'model', style: 'boardPost', pose: local, interactive: true };
  if (ch.priorityType === 2 && sheet === '廃駅' && (local === 61 || local === 62) &&
      !ch.list?.some(c => c.code)) return { kind: 'model', style: 'stationClock', wall: true, pose: local };
  if (ch.priorityType === 1 && sheet === 'VXTileB' && local === 41)
    return { kind: 'model', style: 'notice', pose: 2, interactive: true };
  if (ch.priorityType === 1 && sheet === 'Inside_C' && local === 113 && ch.list?.some(c => c.code === 101))
    return { kind: 'model', style: 'bear', interactive: true };
  const style = tileProps.get(sheet)?.[local];
  if (!style || ch.priorityType !== (style === 'snowStairs' ? 0 : 1) ||
      ch.list?.some(c => ![0, 108, 408].includes(c.code))) return null;
  return { kind: 'model', style, pose: local };
}

export function boatRole(e, sceneActors) {
  if (!boats.has(e.characterName) || !e.isEvent || e.tileId || !e.page || e.erased || e.through ||
    e.priorityType !== 1 || e.opensWith || e.symbolId != null || e.moveRouteForcing || e.acting ||
    sceneActors?.has(e.id) || e.trigger !== 0 || !e.list?.length) return null;
  const move = e.moveType || e.page.move_type;
  if (e.list.every(c => [0, 108, 408].includes(c.code))) {
    if (!move) return 'moored';
    if (move === 3 && e.characterName === '$boat_PirateShip2') return 'drifting';
  }
  // These boarding pages remain interactive even when only the keel remains.
  // Never run the transfer ourselves or give a scripted boat a walkable tile.
  if (!move && e.characterName === '!$_boat' && e.list.some(c => c.code === 201) &&
    e.list.every(c => [0, 201, 221, 222, 250, 117].includes(c.code))) return 'ferry';
  return null;
}

// The large caps on upper-priority pages are part of the painted backdrop.
// Only freestanding frames use these profiles. The unprefixed names are actors.
const caps = new Map([
  ['!$きのこ (1)', { 80: 'redButton' }], ['!$きのこ (4)', { 80: 'purpleButton' }],
  ['!$きのこ (2)', { 20: 'scarletCap' }],
  ['!$きのこ (3)', { 20: 'blueBud', 21: 'scarletCap', 61: 'yellowCap', 62: 'blueCap', 81: 'greenCap' }],
  ['!$きのこ (5)', { 20: 'brownCap', 21: 'orangeCap', 22: 'rubyCap', 41: 'umberCap' }],
  ['!$きのこ (6)', { 40: 'whiteCap', 61: 'violetCap' }],
]);

function stationaryModel(name, index, direction, pattern) {
  const frame = direction * 10 + pattern;
  if (name === '!Map1_a') {
    if (index === 6 && frame === 80 || index === 5 && frame === 40)
      return { kind: 'model', style: 'ironBath', pose: index === 6 ? 1 : 0 };
    if (index === 5 && frame === 21 || index === 6 && frame === 20)
      return { kind: 'model', style: 'linenRail', wall: true, pose: index };
    if (index === 1 && [41, 42].includes(frame) || index === 2 && [40, 61, 62].includes(frame) ||
        index === 4 && frame === 62) return { kind: 'table', height: 0.86 };
    if (index === 4 && frame === 81 || index === 5 && frame === 80)
      return { kind: 'model', style: 'redPail' };
    if (index === 0 && [22, 41, 60, 62, 80, 81, 82].includes(frame) || index === 1 && frame === 80)
      return { kind: 'model', style: 'supplyShelf', wall: true, pose: index ? 3 : pattern };
    if (index === 7 && frame === 41) return { kind: 'model', style: 'hangingTools', wall: true };
  }
  if (name === '!Map1_b' && index === 2 && frame === 41) return { kind: 'model', style: 'drawers' };
  if (name === '!objtate') {
    if (!index && frame === 61) return { kind: 'model', style: 'washstand', wall: true };
    if (!index && [60, 80].includes(frame)) return { kind: 'model', style: 'vent', wall: true, pose: direction };
    if (index === 1 && frame === 41) return { kind: 'model', style: 'wardBed' };
    if (index === 2 && frame === 80) return { kind: 'model', style: 'ruinedBed' };
  }
  if (name === '!Other3' && index === 6 && frame === 80) return { kind: 'model', style: 'drawers' };
  if (name === '!Other3' && !index && frame === 82) return { kind: 'model', style: 'candelabrum' };
  if (index) return null;
  const style = caps.get(name)?.[frame];
  if (style) return { kind: 'model', style, pose: name === '!$きのこ (2)' ? 1 : 0 };
  if (name === '!$レモンの樹' && frame === 40) return { kind: 'model', style: 'lemonTree' };
  if (name === '!$_ido' && frame === 62) return { kind: 'model', style: 'ruinedWell' };
  if (name === '!$蒸気機関車信号' && frame === 21) return { kind: 'model', style: 'semaphore', yaw: Math.PI / 2 };
  if (name === '!$紅茶' && frame === 20) return { kind: 'model', style: 'blackTeaSet' };
  if (name === '!$紅茶２' && [20, 21, 80].includes(frame)) return { kind: 'model', style: 'whiteTeaSet' };
  if (name === '!$ウィンターベル (12)' && frame === 60) return { kind: 'model', style: 'snowLantern' };
  if (name === '!$ウィンターベル (11)' && frame === 40) return { kind: 'model', style: 'blueBrazier' };
  return null;
}

export function characterPropProfile(ch) {
  if (!ch.isEvent || ch.tileId > 0) return null;
  const boat = boats.get(ch.characterName);
  if (boat) return { kind: 'boat', style: boat };
  const rotor = clockworkProfile(ch);
  if (rotor) return rotor;
  const name = sheetName(ch), index = ch.characterIndex || 0, pattern = ch.pattern < 3 ? ch.pattern : 1;
  if (ch.characterName === '!$処刑' && !index && ch.direction === 8 && !ch.through && ch.symbolId == null &&
      !ch.stepAnime && !ch.moveType && (ch.priorityType === 0 && pattern === 2 || ch.priorityType === 1 && !pattern))
    return { kind: 'model', style: 'boundCross', pose: pattern };
  // A chest's direction drives its lid. Keep the original event in charge
  // of loot and switches, including pages that have no commands left.
  const parasol = ch.characterName === '!$パラソル' && !index;
  if ((ch.priorityType === 1 || (parasol && ch.priorityType === 2)) && !ch.through && !ch.stepAnime && !ch.moveType && !ch.page?.move_type &&
      ch.symbolId == null && [2, 4, 6, 8].includes(ch.direction)) {
    // The three sheets in each set face front, right and left. The row
    // animates the hinge independently of the direction the lock faces.
    const chest = !index && /^!\$_chest_([1-6])$/.exec(ch.characterName);
    if (chest) {
      const variant = Number(chest[1]) - 1;
      return { kind: 'model', style: variant < 3 ? 'chest' : 'giltChest', pose: (ch.direction - 2) / 2,
        yaw: [0, Math.PI / 2, -Math.PI / 2][variant % 3], interactive: true };
    }
    const winter = !index && /^!\$ウィンターベル \(([2-5])\)$/.exec(ch.characterName);
    if (winter) return { kind: 'model', style: winter[1] === '5' ? 'frozenChest' : 'snowChest',
      yaw: ({ 2: 0, 3: Math.PI / 2, 4: -Math.PI / 2, 5: 0 })[winter[1]],
      pose: (ch.direction - 2) / 2, interactive: true };
    if (ch.characterName === '!Chest' && [1, 4, 5, 7].includes(index))
      return { kind: 'model', style: ({ 1: 'blueChest', 4: 'chest', 5: 'steelChest', 7: 'scarletChest' })[index],
        pose: (ch.direction - 2) / 2, interactive: true };
    if (ch.characterName === '!_switches' && index === 1 && !pattern)
      return { kind: 'model', style: 'lever', pose: (ch.direction - 5) / 3, interactive: true };
    if (ch.characterName === '!_switches' && !index && pattern < 2 && [2, 4].includes(ch.direction))
      return { kind: 'model', style: 'toggle', wall: true, pose: pattern, interactive: true };
    if (ch.characterName === '!看板' && !pattern && (index === 2 && ch.direction === 6 ||
        index === 6 && [2, 4].includes(ch.direction)))
      return { kind: 'model', style: 'notice', pose: ch.direction, interactive: true };
    if (!index && ch.characterName === '!$Map1_ｄ' && ch.direction === 2 && !pattern)
      return { kind: 'model', style: 'ruinedWell', interactive: true };
    const scripted = ch.list?.some(c => ![0, 108, 408].includes(c.code));
    if (scripted && ch.characterName === '!$きのこ (4)' && !index && ch.direction === 8 &&
        !pattern && ch.list.some(c => c.code === 121))
      return { kind: 'model', style: 'purpleButton', interactive: true };
    if (ch.characterName === '!Other3' && index === 6 && ch.direction === 2 && !pattern && scripted)
      return { kind: 'model', style: 'gate', interactive: true };
    if (ch.characterName === '!Other_illust_5' && index === 4 && ch.direction === 2 && pattern !== 1)
      return { kind: 'model', style: pattern === 2 ? 'camera' : 'telescope', interactive: !!scripted };
    if (!ch.acting && !ch.moveRouteForcing && !ch.opensWith && !scripted) {
      const model = stationaryModel(ch.characterName, index, ch.direction, pattern);
      if (model) return model;
      if (ch.characterName === '!$vardo' && !index) return { kind: 'model', style: 'wagon',
        yaw: ({ 2: 0, 4: -Math.PI / 2, 6: Math.PI / 2, 8: Math.PI })[ch.direction] };
      if (parasol) return { kind: 'model', style: 'parasol' };
      if (ch.characterName === '$雪だる' && !index) return { kind: 'model', style: 'snowman', pose: ch.direction };
      if (ch.characterName === '!Other3' && index === 6 && ch.direction === 2 && !pattern)
        return { kind: 'model', style: 'gate' };
      if (ch.characterName === '!$大砲' && !index) {
        if (ch.direction === 8 && pattern <= 1) return { kind: 'model', style: 'cannon', pose: -Math.PI / 2 };
        if (ch.direction === 2 && !pattern) return { kind: 'model', style: 'cannon', pose: Math.PI };
        if (ch.direction === 6 && pattern === 2) return { kind: 'model', style: 'cannon', pose: -Math.PI / 2 };
      }
    }
  }
  if (name === 'Map1_c' && index === 0 && pattern === 1) return { kind: 'table', height: 0.65 };
  if (name === 'Map1_b' && [0, 1].includes(index) && [6, 8].includes(ch.direction)) return { kind: 'table', height: 0.55 };
  if ((name === 'Map1_b' && [0, 1, 4, 6].includes(index) || name === '三角木馬')
    && !ch.stepAnime && !ch.moveType) return { kind: 'grounded' };
  // Original full-sheet inspection: these slots contain freestanding physical
  // props. Their selected drawings have different transparent bottom margins;
  // using another frame's lowest pixel leaves them hovering above their support.
  // Do not extend this to mixed flame, window, noose or wall-altar slots.
  const stationary = /^[!$]*!/.test(ch.characterName || '') && ch.priorityType === 1
    && !ch.stepAnime && !ch.moveType && !ch.through;
  // Other3 slot4 is rocks/posts with water-ripple animation, not a hovering
  // creature. All three frames share a waterline within each direction row.
  if (name === 'Other3' && index === 4 && /^[!$]*!/.test(ch.characterName || '')
    && ch.priorityType === 1 && !ch.moveType && !ch.through) return { kind: 'grounded' };
  if (stationary && ((name === 'vardo' || name === 'パラソル') && index === 0
    || name === 'Other3' && [1, 2, 3].includes(index)
    || name === 'Map1_a' && [1, 3, 5].includes(index))) return { kind: 'grounded' };
  return null;
}

// These contact pages are the trap itself. A matching sprite on a switch,
// cutscene actor or any other command list must keep its original behavior.
// The pendulum toggles Through mid-swing, even while the blade is visible.
export function bladeTrap(e, sceneActors) {
  if (e.characterName !== '$振り子' && e.characterName !== '!歯刃') return false;
  if (!e.page?.move_route?.repeat || e.moveType !== 3 || e.trigger !== 2 || e.priorityType !== 1 ||
      e.erased || e.tileId || e.symbolId != null || e.acting || e.moveRouteForcing || sceneActors?.has(e.id)) return false;
  const list = e.list;
  if (e.characterName === '$振り子') {
    // Atrium and Chaos Dungeon signal the pendulum hit via switch 94.
    const p = list?.[0]?.parameters;
    return e.characterIndex === 0 && list?.length === 2 && list[0].code === 121 && list[1].code === 0 &&
      p?.[0] === 94 && p[1] === 94 && p[2] === 0;
  }
  // Sick Clock Tower plays a sound, flashes, removes HP and calls event 56.
  return e.characterIndex === 5 && list?.length === 5 && list[0].code === 250 && list[1].code === 224 &&
    list[2].code === 311 && list[2].parameters?.[2] === 1 && list[3].code === 117 &&
    list[3].parameters?.[0] === 56 && list[4].code === 0;
}

// The ! prefix controls foot placement. Several people and animals use it,
// so only accept the same physical props the renderer knows how to ground.
// Leave scene stand-ins, operable doors, chests and pickup commands alone.
export function sceneryBarrier(e, sceneActors) {
  if (bladeTrap(e, sceneActors)) return true;
  if (boats.has(e.characterName)) return !!boatRole(e, sceneActors);
  const profile = characterPropProfile(e);
  const physical = profile && !profile.interactive && (e.priorityType === 1 ||
    (e.priorityType === 2 && profile.style === 'parasol'));
  return !!(e.page && !e.erased && !e.through && !e.opensWith && e.symbolId == null &&
    (profile?.rotor || !e.moveType && !e.page.move_type) && !e.moveRouteForcing && !e.acting && !sceneActors?.has(e.id) &&
    (e.tileId > 0 || physical) &&
    !(e.list || []).some(c => c.code !== 0 && c.code !== 108 && c.code !== 408));
}

// Lower-layer tile events can have their own directional passage flags.
// A star or passable overlay has no body to remove. Its floor stays live.
export function tileBarrier(e, grid) {
  if (e.priorityType !== 0 || !(e.tileId > 0)) return false;
  const flags = grid.flag(e.tileId);
  return !(flags & 0x10) && !!(flags & 0x0f);
}

// Art belongs to the live sprite. Never attach a canvas, a cache or a damage
// flag to the serializable RPG Maker event.
const materials = new WeakMap();
export function rememberEventMaterial(e, material) {
  if (material) materials.set(e, { tile: e.tileId, name: e.characterName, index: e.characterIndex, material });
  else materials.delete(e);
}
export function eventMaterial(e) {
  const look = materials.get(e);
  if (bladeTrap(e)) return { surface: 'metal', colours: look?.name === e.characterName ? look.material.colours :
    [[52, 54, 66], [115, 123, 143], [189, 196, 208]] };
  const profile = characterPropProfile(e);
  if (profile?.kind === 'model') return { surface: scenerySurface(profile.style),
    colours: look?.name === e.characterName ? look.material.colours : [[103, 101, 96], [160, 161, 161]] };
  if (look && look.tile === e.tileId && look.name === e.characterName && look.index === e.characterIndex) return look.material;
  return e.tileId ? { surface: 'stone', colours: [[107, 99, 85], [142, 131, 116]] }
    : { surface: 'wood', colours: [[122, 79, 49], [166, 116, 79]] };
}
