import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { characterPropProfile, characterPropFrame, characterTableGeometry, eventPropMaterial } from '../src/entities/character-props.js';
import { eventMaterial, sceneryBarrier, tilePropProfile } from '../src/entities/event-scenery.js';
import { propModel } from '../src/world/props.js';
import { sceneryLook } from '../src/world/scenery-catalog.js';
import { CharacterSprite } from '../src/entities/sprites.js';
import { trunkSection } from '../src/entities/solid-bodies.js';
import { initAssets } from '../src/data/assets.js';
import { G } from '../src/core/globals.js';
import { T } from '../src/world/mapmesh.js';
import { sheetDesigns } from '../src/world/sculpt-cards.js';

test('tile props follow the active page, sheet and priority and leave scripted movement alone', () => {
  const names = [];
  names[6] = 'Inside_C';
  const e = { isEvent: true, tileId: 256 + 27, priorityType: 1, list: [{ code: 0 }] };
  assert.equal(tilePropProfile(e, names).style, 'wine');
  e.tileId++;
  assert.equal(tilePropProfile(e, names).style, 'brokenWine');
  for (const change of [{ moveType: 1 }, { acting: true }, { through: true }, { stepAnime: true },
    { priorityType: 2 }, { priorityType: 0 }, { symbolId: 1 }, { list: [{ code: 201 }] }, { tileId: 28 }])
    assert.equal(tilePropProfile({ ...e, ...change }, names), null);
  e.tileId = 256 + 113;
  assert.equal(tilePropProfile(e, names), null);
  e.list = [{ code: 101 }];
  assert.ok(tilePropProfile(e, names).interactive);
  names[6] = 'Inside_B';
  assert.equal(tilePropProfile(e, names), null);
});

test('stationary cushions have low geometry but no collision or damage barrier', () => {
  const names = [];
  names[5] = '地中海Tile_B';
  for (const tileId of [15, 22, 23]) {
    const e = { isEvent: true, page: {}, tileId, priorityType: 0, through: true, list: [{ code: 0 }] };
    const p = tilePropProfile(e, names);
    assert.equal(p.style, 'cushion');
    const model = propModel(sceneryLook(p.style, T / 2, T / 2, p.pose));
    assert.ok(model.high > 0 && model.high < 0.25);
    model.wood.dispose();
    assert.equal(sceneryBarrier(e), false);
    assert.equal(tilePropProfile({ ...e, through: false }, names), null);
    assert.equal(tilePropProfile({ ...e, list: [{ code: 101 }] }, names), null);
  }
});

test('the two trunk halves share a rim only on the original matching pages', () => {
  for (const [sheet, frame] of [['名無しの森', 163], ['名無しの森 (2)', 183]]) {
    const names = [];
    names[7] = sheet;
    const lower = 512 + frame;
    assert.equal(trunkSection(names, lower, lower - 7, 0, T), null);
    assert.equal(trunkSection([], lower, lower - 8, 0, T), null);
    const sections = [0, 1].map(k => trunkSection(names, lower, lower - 8, k, T));
    const rim = (geo, height) => {
      const p = geo.attributes.position, vertices = new Set();
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - height) < 1e-5)
        vertices.add([p.getX(i), p.getZ(i)].join(','));
      return vertices;
    };
    assert.ok(rim(sections[0], T).size > 12);
    assert.deepEqual(rim(sections[0], T), rim(sections[1], 0));
    for (const part of sections) part.dispose();
  }
});

function environment(t) {
  const saved = { ...G }, descriptors = Object.fromEntries(['document', 'Image'].map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  t.after(() => { Object.assign(G, saved); for (const [name, descriptor] of Object.entries(descriptors)) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor); else delete globalThis[name];
  } });
  Object.assign(G, { map: {}, combat: null, coop: null, floorAt: () => 0 });
  Object.defineProperty(globalThis, 'Image', { configurable: true, value: class {
    set src(url) { this.name = decodeURIComponent(url); this.width = this.name.includes('Map1_c') ? 96 : 384;
      this.height = this.name.includes('Map1_c') ? 384 : 512; queueMicrotask(() => this.onload()); }
  } });
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { createElement: () => {
    let name = '';
    const ctx = new Proxy({ drawImage(image) { name = image.name || ''; },
      getImageData(sx, sy, w, h) {
        const pixels = new Uint8ClampedArray(w * h * 4), fh = name.includes('Map1_c') ? 96 : 64;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const fx = (sx + x) % 32, fy = (sy + y) % fh;
          const bottom = name.includes('Map1_c') ? Math.floor((sx + x) / 32) === 1 ? 80 : 90
            : sx === 64 && sy === 320 ? 40 : 64;
          if (fx >= 2 && fx < 30 && fy >= 4 && fy < bottom) pixels.set([112, 128, 140, 255], (y * w + x) * 4);
        }
        return { data: pixels };
      },
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      createRadialGradient: () => ({ addColorStop() {} }),
    }, { get: (object, key) => key in object ? object[key] : () => {} });
    return { width: 0, height: 0, getContext: () => ctx };
  } } });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ files: ['!$Map1_c', '!Map1_b', 'Townfolk', '!蟹', '人形',
    ...Array.from({ length: 6 }, (_, i) => '!$_chest_' + (i + 1)), '!_switches', '!$水車9', '!歯刃',
    '!Map1_a', '!objtate', '!$巨人家', '!$地中海ベル01'].map(name => `Graphics/Characters/${name}.png`) }));
  return initAssets();
}
function character(name, index = 0, direction = 8, pattern = 1) {
  return { isEvent: true, id: 3, characterName: name, characterIndex: index, direction, pattern, tileId: 0,
    priorityType: 1, through: false, moveType: 0, stepAnime: false, directionFix: true, x: 27, y: 17, realX: 27, realY: 17,
    opacity: 255, page: {}, jumping: () => false };
}

test('cellar bottles hop on fixed ledges and follow their projected wall through damage and rewind', async t => {
  await environment(t);
  let removed = false, jumping = false;
  const names = [];
  names[6] = 'Inside_C';
  G.breach = { chaos: { removed: (x, y) => removed && x === 27 && y === 19 } };
  const jump = { code: 14, parameters: [0, 0] };
  const ch = { ...character(''), tileId: 283, moveType: 3, list: [{ code: 0 }],
    page: { move_route: { list: [jump, { code: 0 }] } }, jumping: () => jumping, jumpHeight: () => 8 };
  for (const tileId of [264, 265, 266, 267, 281, 282, 283]) for (const priorityType of [0, 1])
    assert.ok(tilePropProfile({ ...ch, tileId, priorityType }, names).ledge);
  jump.parameters[0] = 1;
  assert.equal(tilePropProfile(ch, names), null);
  jump.parameters[0] = 0;
  assert.equal(tilePropProfile({ ...ch, list: [{ code: 301 }] }, names), null);
  const sprite = new CharacterSprite(ch, new THREE.Group(), { tilesetNames: names, isWall: () => true, drawer: { draw() {} },
    spotOnSolid: () => ({ x: 27.5, y: 2, z: 20, side: 'S' }) });
  const place = () => sprite.place(new THREE.Vector3(40, 1.6, 36));
  await sprite.rebuild(sprite.graphicKey());
  place();
  const rest = sprite.mesh.position.clone();
  const shelf = sprite.bearing.geometry.getAttribute('position');
  let top = -Infinity;
  for (let i = 0; i < shelf.count; i++) if (shelf.getZ(i) > rest.z) top = Math.max(top, shelf.getY(i));
  assert.ok(Math.abs(top - rest.y) < 1e-6);
  jumping = true;
  place();
  assert.equal(sprite.mesh.position.z, rest.z);
  assert.equal(sprite.mesh.position.y, rest.y + T / 4);
  assert.equal(sprite.bearing.position.y, 0);
  removed = true;
  place();
  assert.equal(sprite.group.visible, false);
  removed = jumping = false;
  place();
  assert.ok(sprite.group.visible);
  assert.deepEqual(sprite.mesh.position, rest);
  sprite.dispose();
});

test('stationary scenery uses the selected frame and stays grounded without adding actors or animated overlays to Chaos', () => {
  const frames = [
    ['!$レモンの樹', 40, 'plant'], ['!$紅茶', 20, 'clay'], ['!$紅茶２', 80, 'clay'], ['!$_ido', 62, 'stone'],
    ['!$蒸気機関車信号', 21, 'metal'], ['!$ウィンターベル (12)', 60, 'wood'], ['!$ウィンターベル (11)', 40, 'metal'],
  ];
  for (const [i, codes] of [[80], [20], [20, 21, 61, 62, 81], [80], [20, 21, 22, 41], [40, 61]].entries())
    for (const code of codes) frames.push(['!$きのこ (' + (i + 1) + ')', code, 'plant']);
  for (const [name, code, surface] of frames) {
    const ch = character(name, 0, Math.floor(code / 10), code % 10);
    const profile = characterPropProfile(ch);
    assert.equal(profile?.kind, 'model', name);
    assert.equal(eventMaterial(ch).surface, surface);
    assert.ok(sceneryBarrier(ch));
    const { wood: g } = propModel(sceneryLook(profile.style, 0.75, 0.75, profile.pose));
    assert.ok(Math.abs(g.boundingBox.min.y) < 1e-5 && g.boundingBox.max.y > 0.8, profile.style);
    for (const attr of Object.values(g.attributes)) assert.ok(attr.array.every(Number.isFinite), profile.style);
    g.dispose();
    for (const opts of [{ characterIndex: 1 }, { priorityType: 2 }, { through: true }, { symbolId: 0 },
      { list: [{ code: 201 }] }, { stepAnime: true }, { moveRouteForcing: true }, { moveType: 3 }]) {
      assert.equal(characterPropProfile({ ...ch, ...opts }), null, name);
      assert.equal(sceneryBarrier({ ...ch, ...opts }), false, name);
    }
  }
  for (const ch of [character('!$紅茶', 0, 8, 1), character('!$_ido', 0, 2, 0), character('きのこ', 2, 8, 0),
    character('!$きのこ (3)', 0, 4, 1)]) assert.equal(characterPropProfile(ch), null);
});

test('snow and metal chests retain the same facing through all four lid poses and never become inert blockers', () => {
  for (const [name, index, yaw] of [['!$ウィンターベル (2)', 0, 0], ['!$ウィンターベル (3)', 0, Math.PI / 2],
    ['!$ウィンターベル (4)', 0, -Math.PI / 2], ['!$ウィンターベル (5)', 0, 0], ...[1, 4, 5, 7].map(i => ['!Chest', i, 0])]) {
    let closed;
    for (const dir of [2, 4, 6, 8]) {
      const ch = character(name, index, dir, 0);
      const p = characterPropProfile(ch);
      assert.equal(p.pose, dir / 2 - 1);
      assert.equal(p.yaw || 0, yaw);
      assert.equal(sceneryBarrier(ch), false);
      assert.deepEqual(characterPropProfile({ ...ch, moveRouteForcing: true }), p);
      const { wood, high } = propModel(sceneryLook(p.style, 0.75, 0.75, p.pose));
      if (dir === 2) closed = high;
      else assert.ok(high > closed);
      wood.dispose();
    }
  }
});

test('Sewer remains lie down, smoke stays animated and hanging art stays upright on through pages', async t => {
  await environment(t);
  G.settings = { ...G.settings, solidArt: true };
  const ch = character('!Map1_a', 2, 8), sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false });
  t.after(() => sprite.dispose());
  for (const index of [2, 3]) {
    ch.characterIndex = index;
    ch.direction = 8;
    assert.equal(sprite.layMode(), 'lie');
    assert.equal(ch.priorityType, 1);
    ch.direction = 2;
    assert.equal(sprite.layMode(), 'stand');
  }
  Object.assign(ch, character('!_篝火', 4, 6));
  assert.doesNotMatch(sprite.graphicKey(), /\/3d/);
  Object.assign(ch, character('!$_ぶた3', 0, 2), { through: true });
  assert.equal(sprite.layMode(), 'stand');
  assert.doesNotMatch(sprite.graphicKey(), /\/3d/);
  assert.equal(ch.through, true);
  for (const name of ['!$貪食ミミック', '!$アイアンメイデン', '!$処刑ギロチン', '!$割れる花瓶']) {
    Object.assign(ch, character(name, 0, 2, 1));
    for (const through of [false, true]) {
      ch.through = through;
      assert.equal(sprite.layMode(), 'stand');
      assert.doesNotMatch(sprite.graphicKey(), /\/3d/);
      assert.equal(sceneryBarrier(ch), false);
    }
  }
  ch.direction = 8;
  assert.equal(sprite.layMode(), 'lie', 'the shattered vase is a floor drawing');
});

test('chest lids rise during scripted turns, levers change sides and moving lookalikes stay distinct', async t => {
  await environment(t);
  G.settings = { ...G.settings, solidArt: true };
  const ch = character('!$_chest_1', 0, 2, 0);
  const sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false });
  t.after(() => sprite.dispose());
  const update = async direction => {
    ch.direction = direction;
    const key = sprite.graphicKey();
    await sprite.rebuild(key);
    assert.ok(sprite.propGeometry, key);
    return sprite.mesh.geometry.boundingBox;
  };
  const closed = await update(2);
  ch.acting = ch.moveRouteForcing = true;
  const open = await update(8);
  assert.ok(open.max.y > closed.max.y + 0.4 && open.min.y >= 0);
  for (let i = 2; i <= 6; i++) {
    ch.characterName = '!$_chest_' + i;
    const shut = await update(2);
    const profile = characterPropProfile(ch);
    assert.equal(profile.style, i >= 4 ? 'giltChest' : 'chest');
    assert.equal(profile.yaw, [0, Math.PI / 2, -Math.PI / 2][(i - 1) % 3]);
    assert.ok(profile.interactive);
    assert.ok((await update(8)).max.y > shut.max.y + 0.4);
  }
  ch.moveType = 3;
  assert.equal(characterPropProfile(ch), null);
  Object.assign(ch, character('!_switches', 1, 2, 0));
  const right = await update(2), left = await update(8);
  assert.ok(right.max.x > left.max.x && left.min.x < right.min.x);
  ch.pattern = 2;
  assert.equal(characterPropProfile(ch), null);
});

test('clockwork follows turn commands without rebuilding the wheel or rotating its support', async t => {
  await environment(t);
  G.settings = { ...G.settings, solidArt: true };
  const ch = character('!$水車9', 0, 2, 1);
  ch.moveType = 3;
  const list = [16, 15, 17, 18, 19, 0].map(code => ({ code }));
  ch.page = { move_type: 3, move_route: { repeat: true, list } };
  const sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false });
  t.after(() => sprite.dispose());
  const key = sprite.graphicKey();
  await sprite.rebuild(key);
  assert.ok(sceneryBarrier(ch));
  assert.equal(eventMaterial(ch).surface, 'metal');
  const wheel = sprite.mesh, support = sprite.bearing;
  for (const direction of [2, 6, 8, 4, 2]) {
    ch.direction = direction;
    sprite.place(new THREE.Vector3());
    assert.equal(sprite.graphicKey(), key);
    assert.equal(sprite.mesh, wheel);
    assert.equal(wheel.rotation.x, Math.PI / 2);
    assert.equal(wheel.rotation.y, (direction - 2) * Math.PI / 144);
    assert.equal(wheel.position.y, 2.88);
    assert.equal(support.rotation.y, 0);
  }
  for (const code of [1, 12, 14, 27, 45]) {
    list[0].code = code;
    assert.equal(sceneryBarrier(ch), false);
  }
  Object.assign(ch, character('!歯刃', 5, 8, 0));
  assert.ok(sceneryBarrier(ch));
  await sprite.rebuild(sprite.graphicKey());
  assert.equal(support.parent, null);
  ch.moveType = 3;
  assert.equal(sceneryBarrier(ch), false);
  assert.equal(sprite.isScenery(characterPropProfile(ch)), false);
});

test('stationary cloister bells follow the wall through damage and rewind while animated pages keep their sheets', async t => {
  await environment(t);
  G.settings = { ...G.settings, solidArt: true };
  const ch = { ...character('!$地中海ベル01', 0, 8, 2), priorityType: 2, list: [{ code: 0 }] };
  const mount = { x: 27, y: 18, base: 1 };
  G.view = { mesh: { bellMountAt: (x, y) => x === 27 && y === 17 && mount } };
  const entry = { broken: false };
  G.combat = { breakables: { key: p => p, state: new Map([[mount, entry]]) } };
  const sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false, spotOnSolid: () => null });
  t.after(() => sprite.dispose());
  await sprite.rebuild(sprite.graphicKey());
  sprite.place(new THREE.Vector3());
  assert.ok(sprite.propGeometry && sprite.group.visible);
  assert.equal(sprite.group.position.z, 18.5 * T - 0.927);
  assert.equal(sprite.group.position.y, T + 2.19);
  for (const broken of [true, false]) {
    entry.broken = broken;
    sprite.place(new THREE.Vector3());
    assert.equal(sprite.group.visible, !broken);
  }
  for (const [k, value] of [['stepAnime', true], ['x', 14], ['priorityType', 1], ['pattern', 1],
    ['list', [{ code: 205 }]], ['moveType', 3]]) {
    const old = ch[k];
    ch[k] = value;
    assert.equal(sprite.isScenery(sprite.profile()), false);
    ch[k] = old;
  }
});

test('wall fixtures face outwards while beds request floor placement after a page change', async t => {
  await environment(t);
  G.settings = { ...G.settings, solidArt: true };
  const ch = character('!_switches', 0, 4, 0);
  const sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false,
    spotOnSolid: (x, y, lying) => lying ? null : { side: 'E', x, y: 0, z: y } });
  t.after(() => sprite.dispose());
  for (const frame of [['!_switches', 0, 4, 0], ['!Map1_a', 0, 8, 1], ['!objtate', 1, 4, 1]]) {
    Object.assign(ch, character(...frame));
    await sprite.rebuild(sprite.graphicKey());
    sprite.place(new THREE.Vector3());
    assert.ok(sprite.propGeometry);
    if (frame[0] === '!objtate') {
      assert.equal(sprite.mesh.rotation.y, 0);
      assert.equal(sprite.spot, null);
      assert.ok(sprite.mesh.geometry.boundingBox.max.z > 1);
    } else {
      assert.equal(sprite.mesh.rotation.y, Math.PI / 2);
      assert.ok(sprite.mesh.geometry.boundingBox.min.z <= -0.05);
      if (ch.characterName === '!_switches') assert.ok(sprite.mesh.position.y > 1);
    }
  }
});

test('Backyard joins the two live battle drawings without changing the event coordinates or opacity', async t => {
  await environment(t);
  G.settings = { ...G.settings, solidArt: true };
  const roof = character('!$巨人家', 0, 2), base = character('!$巨人家', 0, 4);
  Object.assign(base, { id: 4, y: 21, realY: 21, opacity: 156 });
  G.map.eventList = [roof, base];
  G.floorAt = (x, y) => y === 21 ? -1 : 3;
  const sprites = G.map.eventList.map(e => new CharacterSprite(e, new THREE.Group(), { isWall: () => false }));
  t.after(() => sprites.forEach(s => s.dispose()));
  for (const s of sprites) {
    assert.equal(sceneryBarrier(s.ch), false);
    await s.rebuild(s.graphicKey());
    s.place(new THREE.Vector3(3, 2, 1));
  }
  const [a, b] = sprites;
  assert.equal(a.group.position.z, b.group.position.z);
  assert.equal(a.group.position.y - b.group.position.y, a.info.fh / 32 * T);
  assert.equal(a.mesh.rotation.y, b.mesh.rotation.y);
  assert.equal(b.mesh.material.opacity, 156 / 255);
  assert.equal(roof.y, 17);
  base.erased = true;
  a.place(new THREE.Vector3());
  assert.equal(a.group.position.y, 3);
});

test('inspected fixture frames build finite geometry and keep interactive pages separate', () => {
  for (const [name, index, direction, pattern, style] of [
    ['!objtate', 0, 8, 0, 'vent'], ['!objtate', 0, 6, 1, 'washstand'], ['!objtate', 2, 8, 0, 'ruinedBed'],
    ['!Map1_a', 6, 8, 0, 'ironBath'], ['!Map1_a', 7, 4, 1, 'hangingTools'], ['!Map1_a', 6, 2, 0, 'linenRail'],
    ['!Other3', 0, 8, 2, 'candelabrum'], ['!Other_illust_5', 4, 2, 2, 'camera'],
    ['!Other_illust_5', 4, 2, 0, 'telescope'], ['!看板', 6, 4, 0, 'notice'], ['!$処刑', 0, 8, 0, 'boundCross'],
  ]) {
    const ch = character(name, index, direction, pattern);
    const profile = characterPropProfile(ch);
    assert.equal(profile?.style, style);
    const { wood } = propModel(sceneryLook(style, 0.75, 0.75, profile.pose));
    assert.ok(wood.boundingBox.max.y > 0.5);
    for (const attr of Object.values(wood.attributes)) assert.ok(attr.array.every(Number.isFinite), style);
    wood.dispose();
    assert.equal(sceneryBarrier({ ...ch, list: [{ code: 101 }] }), false);
    assert.equal(sceneryBarrier(ch, new Set([ch.id])), false);
  }
});

test('catalogued NPCs skip the 3D bake even on object-prefixed sheets', t => {
  const settings = G.settings;
  G.settings = { ...settings, solidArt: true };
  const ch = character(''), sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false });
  t.after(() => { G.settings = settings; sprite.dispose(); });
  for (const slot of Object.keys(sheetDesigns)) {
    const split = slot.lastIndexOf('#');
    ch.characterName = slot.slice(0, split); ch.characterIndex = Number(slot.slice(split + 1));
    if (sprite.isCorpseGraphic() || characterPropProfile(ch)) continue;
    assert.doesNotMatch(sprite.graphicKey(), /\/3d/, slot);
  }
});

test('destructible scenery samples debris colour before combat and reuses the selected frame', async t => {
  await environment(t);
  const ch = character('!Map1_b', 1);
  const sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false });
  await sprite.rebuild(sprite.graphicKey());
  const look = eventMaterial(ch);
  assert.deepEqual(look.colours[0], [112, 128, 140]);
  assert.equal(look, eventPropMaterial(ch, sprite.bodyCanvas, sprite.info));
  assert.equal(eventMaterial({ ...ch }).surface, 'wood', 'the serializable event contains no cached pixels');
  const pixels = Uint8ClampedArray.from(Array(16).fill([128, 80, 41, 255]).flat());
  const tile = eventPropMaterial({}, { getContext: () => ({ getImageData: () => ({ data: pixels }) }) }, { tile: true, fw: 4, fh: 4 });
  assert.equal(tile.surface, 'wood');
  assert.deepEqual(tile.colours[0], [128, 80, 41]);
  sprite.dispose();
});

test('NPCs sample the original sheet from every side and keep scripted poses, even with 3D props', async t => {
  await environment(t);
  G.settings = { ...G.settings, solidArt: true };
  const ch = character('Townfolk', 5, 2), sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false });
  t.after(() => sprite.dispose());
  for (const [name, index] of [['Townfolk', 5], ['!蟹', 4], ['人形', 6]]) {
    ch.characterName = name; ch.characterIndex = index;
    const key = sprite.graphicKey();
    assert.doesNotMatch(key, /\/3d/);
    await sprite.rebuild(key);
    assert.equal(sprite.mesh.geometry.type, 'PlaneGeometry');
    assert.equal(sprite.mesh.material.map, sprite.sheetTex);
    assert.equal(sprite.sheetTex.magFilter, THREE.NearestFilter);
    assert.deepEqual(sprite.sheetTex.repeat.toArray(), [1 / 12, 1 / 8]);
    for (const [dx, dz, row] of [[0, 5, 0], [5, 0, 1], [-5, 0, 2], [0, -5, 3]]) {
      ch.pattern = row % 3;
      sprite.place(new THREE.Vector3((ch.x + 0.5) * T + dx, 1.6, (ch.y + 0.5) * T + dz));
      assert.equal(sprite.mesh.rotation.y, Math.atan2(dx, dz));
      assert.deepEqual(sprite.sheetTex.offset.toArray(), [(index % 4 * 3 + ch.pattern) / 12, 1 - (5 + (name === '人形' ? 0 : row)) / 8]);
    }
    assert.equal(ch.direction, 2);
    assert.equal(ch.priorityType, 1);
  }
  for (const name of ['!Door', '!Chest', '!Map1_b']) {
    ch.characterName = name;
    assert.match(sprite.graphicKey(), /\/3d/);
  }
});

test('only the verified torture rack and bed frames become tables; hanging shackles and upright instruments remain intact', () => {
  for (const direction of [2, 4, 6, 8]) assert.equal(characterPropProfile(character('!$Map1_c', 0, direction, 1))?.kind, 'table');
  for (const pattern of [0, 2]) assert.equal(characterPropProfile(character('!$Map1_c', 0, 8, pattern)), null);
  assert.equal(characterPropProfile(character('!Map1_b', 1, 8, 1))?.kind, 'table');
  assert.equal(characterPropProfile(character('!Map1_b', 6, 4, 1))?.kind, 'grounded');
  assert.equal(characterPropProfile(character('!Map1_b', 1, 2, 1))?.kind, 'grounded', 'upper cupboard frames stay upright');
  assert.equal(characterPropProfile(character('!$UnrelatedMap1_c')), null);
  assert.equal(characterPropProfile({ ...character('!Map1_b', 4), stepAnime: true }), null);
});

test('table geometry uses the exact selected source frame, lies horizontally and has floor-reaching solid supports', async t => {
  await environment(t);
  const ch = character('!$Map1_c'), parent = new THREE.Group();
  const sprite = new CharacterSprite(ch, parent, { isWall: () => false });
  await sprite.rebuild(sprite.graphicKey()); sprite.place(new THREE.Vector3(40, 1.6, 28));
  assert.equal(sprite.mode, 'prop'); assert.equal(sprite.propGeometry, true); assert.equal(sprite.mesh.material.vertexColors, true);
  const geometry = sprite.mesh.geometry; geometry.computeBoundingBox(); const box = geometry.boundingBox;
  assert.ok(Math.abs(box.min.y) < 1e-6, 'the supports must reach the floor');
  assert.ok(box.max.y > 0.65 && box.max.y < 0.71);
  assert.ok(box.max.z - box.min.z > 3.4, 'the long rack lies along the floor instead of standing four metres high');
  assert.deepEqual(geometry.userData.frame, [32, 288, 32, 96]);
  const before = sprite.group.position.clone();
  sprite.place(new THREE.Vector3(-40, 1.6, -28));
  assert.equal(sprite.mesh.rotation.y, 0); assert.deepEqual(sprite.group.position, before); assert.equal(sprite.mesh.geometry, geometry);
  assert.equal(ch.priorityType, 1); assert.equal(ch.through, false); sprite.dispose();
});

test('freestanding tables reject projected wall mounts but retain real tabletop support height', async t => {
  await environment(t); G.floorAt = () => 0.25;
  const ch = character('!$Map1_c'), mapInfo = { isWall: () => true,
    spotOnSolid: () => ({ x: 27.5, z: 18, y: 2, side: 'S', ground: false }) };
  const sprite = new CharacterSprite(ch, new THREE.Group(), mapInfo);
  await sprite.rebuild(sprite.graphicKey()); sprite.place(new THREE.Vector3(40, 1.6, 28));
  assert.equal(sprite.spot, null); assert.equal(sprite.group.position.y, 0.25);
  mapInfo.spotOnSolid = () => ({ x: 27.5, z: 17.5, y: 0.5, side: 'top', ground: false });
  sprite.spotX = undefined; sprite.place(new THREE.Vector3(40, 1.6, 28));
  assert.equal(sprite.group.position.y, 0.75, 'existing support units remain metres per tile'); sprite.dispose();
});

test('static props ground the selected short frame instead of the lowest unrelated frame, while wall mounts remain hanging', async t => {
  await environment(t);
  const ch = character('!Map1_b', 4, 4, 2), sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false });
  await sprite.rebuild(sprite.graphicKey()); sprite.place(new THREE.Vector3(40, 1.6, 28));
  assert.equal(sprite.mode, 'stand'); assert.equal(sprite.footDrop, 0, 'the old all-frame margin includes full-height neighbouring props');
  assert.ok(Math.abs(sprite.mesh.position.y + 1.125) < 1e-6, 'the selected 24 empty bottom rows no longer float');
  ch.pattern = 1; sprite.place(new THREE.Vector3(40, 1.6, 28)); assert.equal(sprite.mesh.position.y, 0, 'a full-height selected frame keeps its original base');
  ch.pattern = 2; sprite.mapInfo.spotOnSolid = () => ({ x: 27.5, y: 1, z: 18, side: 'S', ground: false });
  sprite.spotX = undefined; sprite.place(new THREE.Vector3(40, 1.6, 28));
  assert.equal(sprite.mesh.position.y, 0, 'wall pictures must not be shifted down to the ground'); sprite.dispose();
});

test('table frame/page changes rebuild and dispose original geometry without changing event interaction state', async t => {
  await environment(t); const ch = character('!$Map1_c'), sprite = new CharacterSprite(ch, new THREE.Group(), { isWall: () => false });
  await sprite.rebuild(sprite.graphicKey()); const old = sprite.mesh.geometry; let disposed = false; old.addEventListener('dispose', () => { disposed = true; });
  ch.pattern = 0; await sprite.rebuild(sprite.graphicKey()); sprite.place(new THREE.Vector3(40, 1.6, 28));
  assert.equal(disposed, true); assert.equal(sprite.mode, 'stand'); assert.equal(sprite.propGeometry, false);
  assert.ok(sprite.mesh.material.map, 'the original hanging-shackle frame keeps its artwork');
  assert.equal(ch.priorityType, 1); assert.equal(ch.pattern, 0); sprite.dispose();
});

test('empty or unreadable table frames fall back without fabricating artwork', () => {
  assert.equal(characterTableGeometry(null, 0.65, 1.5 / 32), null);
  const frame = characterPropFrame(character('!$Map1_c'), { getContext: () => ({ getImageData: () => { throw new Error('unreadable'); } }) },
    { single: true, fw: 32, fh: 96 });
  assert.equal(frame, null);
});
