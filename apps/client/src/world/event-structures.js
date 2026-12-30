// These pictures live on multiple events, sometimes with a completely
// different subject on the next page. Match the current picture as a unit.
// Each row starts at a local sheet tile, crossing the 8-column seam at 128.
const rect = (first, w, h) => Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) =>
  first + 8 * j + i + ((first & 7) + i >= 8 ? 120 : 0)));
const statue = (start, style) => {
  const rows = rect(start, 3, 3);
  if (start === 6) rows[0][2] = null; // blank top corner on the dragon page
  rows.push([30, 31, start === 132 ? 158 : 152]);
  return { rows, style, priorities: [2, 2, 1, 1], depth: 2 };
};
const structures = new Map([
  ['かぼちゃの家Ｂ', [{ rows: [[94]], priorities: [1], depth: 1, style: 'writingDesk', under: 73 }]],
  ['地中海Tile_B', [{ rows: [[32], [40]], priorities: [2], depth: 1, style: 'seaLamp' }]],
  ['オイスターＣ', [{ rows: [[208], [216]], priorities: [1], depth: 1, style: 'tideIdol' }]],
  ['雪国 (10)', [{ rows: [[7], [15], [23]], priorities: [1, 1, 1], depth: 2, style: 'rockLedge', edge: true }]],
  ['PirateShipInv-Cove', [
    { rows: [[105]], priorities: [1], depth: 1, style: 'pierPost', lane: 1 },
    { rows: [[121]], priorities: [1], depth: 1, style: 'pierPost', lane: -1 },
  ]],
  ['クイーン・ランド (3)', [{ rows: [[36, 37]], priorities: [1], depth: 1, style: 'boardCrest' }]],
  ['ウィンターベル (7)', [
    // The left half of this tent is painted over a separate hoist.
    { rows: rect(110, 2, 3), priorities: [[0, 0], [1, 0], [1, 0]], depth: 2, style: 'ridgeTent', inset: true },
    { rows: Array.from({ length: 4 }, () => [11, 12, 13]), priorities: [2, 2, 2, 2],
      depth: 4, style: 'snowSpan', bridge: true },
    { rows: [[12], [12], [12]], priorities: [2, 2, 2], depth: 3, style: 'snowWalk', bridge: true },
  ]],
  ['オイスターＢ', [{ rows: rect(132, 4, 3), priorities: [2], depth: 2, style: 'wreckRight' }]],
  ['ラドウィッジ下層 (3)', [
    { rows: rect(212, 1, 3), priorities: [1], depth: 1, style: 'twinLantern' },
    { rows: [[165], [173]], priorities: [0, 1], depth: 1, style: 'shutter', wall: true },
  ]],
  ['名無しの森', [{ rows: [[160, 161]], priorities: [0], depth: 1, style: 'fallenTrunk' }]],
  ['クリミア (6)', [{ rows: [[167], [175]], priorities: [1, 1], depth: 1, style: 'telescope' }]],
  // The other half of this snowman is outside the non-looping map.
  ['雪国 (4)', [{ rows: [[50], [58], [66]], priorities: [1, 1, 1], depth: 2, style: 'snowHat', edge: true }]],
  ['リポン3', [statue(0, 'batStatue'), statue(3, 'angelStatue'), statue(6, 'dragonStatue'),
    statue(129, 'birdStatue'), statue(132, 'serpentStatue')]],
  ['Rural_TileD', [
    { rows: rect(0, 6, 6), priorities: [1, 1, 1, 1, 1, 1], depth: 6, style: 'logChapel' },
    { rows: [[245], [165]], priorities: [2, 1], depth: 1, style: 'stakeGate', cap: 'Rural_TileC' },
  ]],
  ['FW_Horror_Tile-C', [
    { rows: [[163], [170]], priorities: [1, 1], depth: 1, style: 'hauntedMirror' },
    { rows: [[162], [171]], priorities: [1, 1], depth: 1, style: 'emptyMirror' },
  ]],
  ['Inside_B', [
    { rows: [[244], [252]], priorities: [1, 1], depth: 1, style: 'bars' },
    // The two central cushions are below the player. Keep the aisle
    // accessible, even though the arm rests are solid.
    { rows: rect(181, 3, 2), priorities: [[1, 0, 1], [1, 0, 1]], depth: 1, style: 'throne' },
  ]],
  ['TileD_exterior1', [{ rows: rect(128, 3, 3), priorities: [2, 2, 1], depth: 1, style: 'collegeGate' }]],
  ['evilcastle_B', [
    { rows: rect(57, 2, 4), priorities: [1, 1], depth: 1, trail: 1, style: 'ironCage' },
    { rows: rect(67, 2, 2), priorities: [1], depth: 1, style: 'cauldron' },
    { rows: rect(94, 2, 3), priorities: [1], depth: 1, trail: 1, style: 'altarBook' },
  ]],
  ['6896940', [
    { rows: [[103], [111]], priorities: [1, 1], depth: 1, style: 'lostKnife' },
    { rows: rect(4, 3, 3), priorities: [1, 1, 1], depth: 1, style: 'familyPortrait' },
    { rows: rect(1, 3, 3), priorities: [1, 1, 1], depth: 1, style: 'changedPortrait' },
  ]],
  ['クインランド', [{ rows: rect(7, 2, 3), priorities: [1, 1, 1], depth: 1, style: 'palaceGate' }]],
  ['ウィンターベル (1)', [
    // The upper rail can be a tile or another event. The tile under
    // the lower rail belongs to the stall or standard in front of it.
    { rows: [[161], [169]], priorities: [1, 1], depth: 1, style: 'snowRail', rail: true },
    // Top corners are fixed tiles. The empty centre of the open gate
    // can have a transfer, and never belongs to the model.
    { rows: [[128, 129, 130], [136, 137, 138], [144, 145, 146]], priorities: [2, 2, 1],
      depth: 1, style: 'winterGate', arch: true },
    { rows: [[128, 132, 130], [139, 140, 141], [147, null, 149]], priorities: [2, 2, 1],
      depth: 1, style: 'winterArch', arch: true },
  ]],
]);
const candidates = new Map();
for (const [sheet, entries] of structures) {
  const ids = new Set();
  for (const { rows, priorities } of entries) for (const row of rows.slice(0, priorities.length))
    for (const tile of row) if (tile != null) ids.add(tile);
  candidates.set(sheet, ids);
}
candidates.set('evilcastle_E', new Set([24, 25]));
candidates.set('Rural_TileC', new Set([245]));
// The lower two events remain active and render the notices. Only the
// upper trim belongs to the inert assembly and can be cleared with it.
candidates.get('クイーン・ランド (3)').add(44).add(45);
export function noticePost(sheet, local, priority, list) {
  return sheet === 'クイーン・ランド (3)' && (local === 44 || local === 45) && priority === 1 &&
    list?.some(c => c.code === 101) && list.every(c => [0, 101, 401].includes(c.code));
}
export function structureFrame(names, t) {
  return t > 0 && t < 1024 && !!candidates.get(names?.[5 + (t >> 8)])?.has(t & 255);
}

// A still tile with no event commands may be an encounter enabled by
// its movement script. Keep the same exclusion as GameEvent.setupPage.
export const encounterTile = page => page?.move_route?.list?.some(c =>
  c.code === 45 && /enable_symbol_encount\(\d+\)/.test(c.parameters?.[0] || ''));

// Do not replace a partial drawing, a moved part, a talking bar or a
// scripted gate. Original events continue to own directional passage
// and changes to switches cause the ordinary view rebuild.
export function eventStructures(grid, events, pieces, occupied, overlays) {
  if (!events?.size) return;
  const names = grid.tileset.tileset_names;
  for (const [corner, first] of events) {
    if (!first.structure) continue;
    const offset = first.tile & ~255;
    const entries = structures.get(names[5 + (offset >> 8)]);
    match: for (const { rows, style, priorities, depth, arch, rail, edge, bridge, inset, lane, wall, cap, under, trail = 0 } of entries || []) {
      const dx = arch ? 1 : 0, dy = rail || inset || wall || cap ? 1 : 0;
      if (first.tile !== offset + rows[dy][dx]) continue;
      const x = corner % grid.w - dx, y = Math.floor(corner / grid.w) - dy;
      if (edge && (x !== 0 || (grid.map.scroll_type & 2))) continue;
      const w = rows[0].length, h = rows.length, foot = h - 1 - trail;
      if (!grid.valid(x, y) || !grid.valid(x + w - 1, y + h - 1)) continue;
      if (lane && (!grid.valid(x, y + lane) || grid.tile(x, y + lane, 2) !== offset + 117 ||
          !grid.anyPassable(x, y + lane))) continue;
      if (style === 'boardCrest' && ![0, 1].every(i => {
        const post = events.get(corner + grid.w + i);
        return post?.notice && post.tile === offset + 44 + i;
      })) continue;
      if (bridge && (!grid.valid(x, y + h) || y === 0 ||
          events.get(corner - grid.w)?.tile === first.tile || events.get(corner + grid.w * h)?.tile === first.tile ||
          w === 1 && (x === 0 || x + 1 === grid.w))) continue;
      const cells = [], pages = [], feet = [], fixed = [], cols = Array.from({ length: w }, () => []);
      for (let i = 0; i < w; i++) for (let j = h - 1; j >= 0; j--) {
        const a = x + i, b = y + j, k = a + b * grid.w, p = events.get(k), frame = rows[j][i];
        if (frame == null) {
          if (p) continue match;
          cols[i].push(0);
          continue;
        }
        const tile = cap && !j ? (names.indexOf(cap, 5) - 5) * 256 + frame : offset + frame;
        if (j >= priorities.length || inset && !priorities[j][i] || j === 0 && (wall || arch && i !== 1 || rail && !p)) {
          if (p || grid.tile(a, b, 2) !== tile || occupied.has(k)) continue match;
          fixed.push(k);
        } else {
          const priority = Array.isArray(priorities[j]) ? priorities[j][i] :
            arch && style === 'winterArch' && i === 1 ? 0 : priorities[j];
          if (!p?.structure || p.tile !== tile || p.priority !== priority) continue match;
          if (bridge && w === 1 && [k - 1, k + 1].some(n =>
            [offset + 11, offset + 13].includes(events.get(n)?.tile))) continue match;
          pages.push({ ...p, x: a, y: b, style });
        }
        cols[i].push(tile);
        cells.push([a, b]);
        if (inset ? i === 1 && j >= 1 : j === foot ||
            (style === 'wreckRight' || style === 'rockLedge') && j === foot - 1) feet.push([a, b]);
      }
      // The writing set rests on the counter in this very cell. A bare
      // counter still has its own model when the event is not present.
      if (under) {
        if (occupied.has(corner) || grid.tile(x, y, 2) !== offset + under) continue;
        fixed.push(corner);
        cols[0].unshift(offset + under);
      }
      // The hanging chain is supplied by a different sheet. Match both
      // links before consuming the cage, its blocked foot and floor shadow.
      if (style === 'ironCage') {
        const slot = names.indexOf('evilcastle_E', 5);
        if (!y || slot < 5) continue;
        for (let i = 0; i < w; i++) {
          const p = events.get(corner - grid.w + i);
          if (!p?.structure || p.tile !== (slot - 5) * 256 + 24 + i || p.priority !== 1) continue match;
          pages.push({ ...p, x: x + i, y: y - 1, style });
          cells.push([x + i, y - 1]);
          cols[i].push(p.tile);
        }
      }
      for (const k of fixed) occupied.add(k);
      overlays.push(...pages);
      pieces.push({ style, model: style === 'wreckRight' ? undefined : 'scenery', w, depth,
        x: x + (w - 1) / 2, y: y + foot - (depth - 1) / 2,
        cells, cols, feet, pages, lane, pose: lane, compound: true, fixedFeet: !!under || !!inset || foot >= priorities.length });
      break;
    }
  }
}
