// The bodies of solidify.js as three.js geometry, made once a drawing and kept: a character sheet's people and things, battle
// pictures, a companion's portrait. Setting solidArt (on unless turned off): off, all of it is flat pictures as before.
import * as THREE from 'three';
import { figureProfile, sculptFigure, sculptPainting } from '../world/painted-profiles.js';
import { sheetDesigns } from '../world/sculpt-cards.js';
import { paintedRelief } from '../world/painted-relief.js';
import { G } from '../core/globals.js';
import { HALF, shapeOfSheet } from '../world/shape-list.js';
import { drawnOnce, eyeOf, fourSides, frontOnly, hasFront } from '../world/face-list.js';
import { figureOf, hairOf, plainOf, sidesFrom } from '../world/figure.js';
import { alike, bodyMesh, cellsOf, formOf, fourSided, oneSided, skinMesh, sameColours, swell, thickOf, SEEN } from '../world/solidify.js';

export const solidArt = () => G.settings.solidArt !== false;
const KEEP = 700, FINEST = 64;                               // bodies kept; cells across the longer side of a sheet's frame
// drawings of what has no body: marks on the floor, light, smoke
const MARK = /足跡|footprint|魔法陣|hexagram|magic ?circle|血|blood|影|shadow|光|light(?!house)|smoke|煙|霧/i;
const made = new Map();
const keep = (key, make) => {
  let g = made.get(key);
  if (g !== undefined) { made.delete(key); made.set(key, g); return g; }
  g = make();
  made.set(key, g);
  if (made.size > KEEP) { const old = made.keys().next().value; made.get(old)?.dispose(); made.get(old)?.userData.skin?.dispose(); made.delete(old); }
  return g;
};

const pixels = (canvas, x, y, w, h) => {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  try {
    const px = canvas.getContext('2d', { willReadFrequently: true }).getImageData(x, y, w, h).data;
    // (the shadow painted beside a thing - black, half clear - lies on the ground: no part of it. As mapmesh.js isShadowPx)
    for (let k = 0; k < px.length; k += 4) if (px[k + 3] <= 200 && px[k] + px[k + 1] + px[k + 2] <= 120) px[k + 3] = 0;
    return { px, w, h, x, y };
  } catch { return null; }
};
const frameOf = (canvas, info, index, row, pattern) => {
  const bx = info.tile || info.single ? 0 : (index % 4) * 3, by = info.tile || info.single ? 0 : Math.floor(index / 4) * 4;
  return pixels(canvas, (bx + pattern) * info.fw, (by + row) * info.fh, info.fw, info.fh);
};
const mirrored = p => {
  const px = new Uint8ClampedArray(p.px.length);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) for (let k = 0, a = (y * p.w + x) * 4, b = (y * p.w + p.w - 1 - x) * 4; k < 4; k++) px[a + k] = p.px[b + k];
  return { ...p, px };
};
const filled = p => { let n = 0; for (let i = 3; i < p.px.length; i += 4) if (p.px[i] > SEEN) n++; return n / (p.w * p.h); };
// how much two outlines cover the same
const covers = (a, b) => { let both = 0, any = 0; for (let i = 3; i < a.px.length; i += 4) { const p = a.px[i] > SEEN, q = b.px[i] > SEEN; if (p && q) both++; if (p || q) any++; } return any ? both / any : 0; };

// what kind of body a sheet's drawing gets: 'person' - its rows are four sides of one; 'thing' - drawn once; null - none
const kinds = new Map();
export function bodyKind(name, canvas, info, index) {
  const key = `${name}#${index}`;
  if (kinds.has(key)) return kinds.get(key);
  let kind = null;
  const [front, left, right, back] = [0, 1, 2, 3].map(r => frameOf(canvas, info, index, r, 1));
  // (nothing of it can be read: the flat picture)
  if ([front, left, right, back].some(p => p && filled(p) > 0) && !MARK.test(name)) {
    kind = 'thing';
    const full = [front, left, right, back].every(p => p && filled(p) > 0.02);
    // (the two sides mirror each other, and the front is not just the side again)
    if (full && fourSides(name, index)) kind = 'person';
    else if (!info.object && full && !drawnOnce(name, index) && covers(left, mirrored(right)) > 0.55 && alike(left, mirrored(right)) > 0.3 && covers(front, mirrored(back)) > 0.45 &&
      sameColours(front, right) > 0.35 && alike(front, right) < 0.85) kind = 'person';
  } else if (!MARK.test(name) && [0, 2].some(n => [0, 1, 2, 3].some(r => { const p = frameOf(canvas, info, index, r, n); return p && filled(p) > 0; }))) kind = 'thing';     // (its middle step left empty)
  kinds.set(key, kind);
  return kind;
}

function geometryOf(mesh, sheetW, sheetH, at) {
  if (!mesh) return null;
  const g = new THREE.BufferGeometry(), n = mesh.uv.length / 2, uv = new Float32Array(n * 2);
  // (a hair inside its pixels: a face never shows a sliver of the clear ones beside it. The middle of each quad is known from
  // its corners, four in a row)
  for (let q = 0; q < n; q += 4) {
    const [ox, oy] = at[mesh.view[q]], u0 = mesh.uv[q * 2], v0 = mesh.uv[q * 2 + 1], u1 = mesh.uv[q * 2 + 4], v1 = mesh.uv[q * 2 + 5], in_ = 0.04, su = Math.sign(u1 - u0) * in_, sv = Math.sign(v1 - v0) * in_;
    [[u0 + su, v0 + sv], [u0 + su, v1 - sv], [u1 - su, v1 - sv], [u1 - su, v0 + sv]].forEach(([u, v], k) => { uv[(q + k) * 2] = (ox + u) / sheetW; uv[(q + k) * 2 + 1] = 1 - (oy + v) / sheetH; });
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(mesh.position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(mesh.normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(mesh.index);
  return g;
}
const stepFor = info => Math.max(1, Math.ceil(Math.max(info.fw, info.fh) / FINEST));
const sized = (g, w, h, fw, fh) => {
  g ||= new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3));       // (a frame left empty)
  g.scale(w / fw, h / fh, w / fw);
  g.parameters = { width: w, height: h };                    // (as the flat picture's: what asks how tall one is goes on so)
  g.computeBoundingSphere();
  return g;
};
// a frame of a sheet as a body w x h metres, standing on its frame's foot; its uv are the whole sheet's.
// how: 'person' (all four rows at once), 'thing', 'plate' (set in a wall: evenly thin), 'lying' (on the floor, its back flat)
const keyOf = (name, index, { how, row = 0, pattern = 1, w, h }) => {
  const still = how === 'thing' && frontOnly(name) === 'still';
  return `${name}#${index}/${how}/${how === 'person' || still ? '' : row}/${still ? 1 : pattern}/${w.toFixed(3)}/${h.toFixed(3)}`;
};
export function sheetBody(name, canvas, info, index, { how, row = 0, pattern = 1, w, h }) {
  return keep(keyOf(name, index, { how, row, pattern, w, h }), () => {
    if (isSmooth(name, { how }, index)) { const job = personJob(name, canvas, info, index, pattern, how, row); return sized(job && dressed(makeFigure(job.views, job.options)), w, h, info.fw, info.fh); }
    const step = stepFor(info), views = [frameOf(canvas, info, index, row, pattern)];
    if (views.some(v => !v)) return sized(null, w, h, info.fw, info.fh);
    const as = shapeOfSheet(name, index);
    let grid, box = null;
    if (how === 'thing' && (box = boxOf(views[0], step, as))) { if (hasFront(name)) box = plainBox(box, /door|扉|gate/i.test(name)); grid = fourSided(box, { step, square: true }); }
    else grid = oneSided(views[0], thickness(views[0], how, step, as), { step, flat: how === 'lying' });
    const mesh = grid && bodyMesh(grid), at = box ? [box.front, box.left, box.right, box.back].map(v => [v.x, v.y]) : [[views[0].x, views[0].y]];
    const own = box?.skin, g = sized(geometryOf(mesh, own?.w || canvas.width, own?.h || canvas.height, own?.at || at), w, h, info.fw, info.fh);
    if (own) g.userData.skin = skinTexture(own.px, own.w, own.h, THREE.NearestFilter);
    if (how === 'lying') g.rotateX(-Math.PI / 2).translate(0, 0.02, h / 2);
    return g;
  });
}
// a person, smooth, with a skin of its own (figure.js): not the sheet's picture but userData.skin goes on it
export const isSmooth = (name, { how }, index) => how === 'person' || how === 'thing' && !!(frontOnly(name) || sheetDesigns[name + '#' + index]);
const fineness = size => ({ step: Math.max(1, size / 56), fine: size <= 48 ? 4 : size <= 100 ? 2 : 1 });
function personJob(name, canvas, info, index, pattern, how, row) {
  if (how === 'thing') {
    const as = frontOnly(name);
    const ref = sheetDesigns[name + '#' + index]?.[2] ?? 1;
    const still = frameOf(canvas, info, index, Math.floor(ref / 3), ref % 3);
    const profile = still && figureProfile(still, name, index);
    const front = as === 'still' ? still : frameOf(canvas, info, index, row, pattern);
    if (profile && front) return { views: { front, back: plainOf(front) }, options: { profile } };
    return front && { views: sidesFrom(front, as === 'row 3' ? frameOf(canvas, info, index, 3, pattern) : as === 'hair' ? hairOf(front) : plainOf(front, 0.2, as !== 'fur')), options: { ...fineness(Math.max(front.w, front.h)), eye: { none: true } } };
  }
  const at = n => [0, 1, 2, 3].map(r => frameOf(canvas, info, index, r, n)), views = at(pattern);
  if (views.some(v => !v)) return null;
  const eye = eyeOf(name, index);
  // A walk may omit one direction (Mabel on map 375). Borrow just that
  // direction from rest. Deliberately empty poses must stay empty.
  const partial = pattern !== 1 && views.filter(v => filled(v) > 0).length === 3;
  const rest = pattern !== 1 && (partial || eye || sheetDesigns[name + '#' + index] || info.fw === 32 && info.fh === 32) ? at(1) : views;
  if (partial) for (let r = 0; r < views.length; r++) if (!filled(views[r]) && rest[r]) views[r] = rest[r];
  const [front, left, right, back] = views, size = Math.max(front.w, front.h);
  const [still, wasLeft, wasRight] = rest;
  const profile = still && figureProfile(still, name, index);
  return { views: { front, left, right, back }, options: { ...fineness(size), profile, lead: [-1, 0, 1][pattern] ?? 0, eye, like: { left: wasLeft, right: wasRight } } };
}
function makeFigure(views, options) {
  return options.profile ? sculptFigure(views.front, options.profile, options.lead, views.back) : figureOf(views, options);
}
function skinTexture(px, w, h, filter) {
  const t = new THREE.DataTexture(px, w, h);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = filter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
function dressed(m) {
  if (!m) return null;
  const g = new THREE.BufferGeometry();
  const list = (v, n) => (v instanceof Float32Array ? new THREE.BufferAttribute(v, n) : new THREE.Float32BufferAttribute(v, n));
  g.setAttribute('position', list(m.position, 3)); g.setAttribute('normal', list(m.normal, 3)); g.setAttribute('uv', list(m.uv, 2));
  g.setIndex(m.index instanceof Uint32Array ? new THREE.BufferAttribute(m.index, 1) : m.index);
  g.userData.skin = skinTexture(m.skin.px, m.skin.w, m.skin.h, m.skin.palette || m.skin.crisp ? THREE.NearestFilter : THREE.LinearFilter);
  if (m.skin.palette) {
    g.userData.skin.generateMipmaps = false;
    g.userData.skin.minFilter = THREE.NearestFilter;
    g.userData.plate = m.skin.plate;
  }
  return g;
}
// a person's body is made by a worker (figure-worker.js), so that the game never waits for one. askBody: the body, or null while it
// is on its way; bodyReady: a promise of it. Those who stand come first, then the two steps of each, before it takes one. Without
// workers it is made at once
const jobs = new Map(), waiting = [];
let workers = null, broken = typeof Worker === 'undefined';
const finish = (job, m) => { jobs.delete(job.key); job.done(keep(job.key, () => sized(dressed(m), job.w, job.h, job.info.fw, job.info.fh))); };
function hire() {
  const worker = new Worker(new URL('../world/figure-worker.js', import.meta.url), { type: 'module' });
  const one = { worker, job: null };
  worker.onmessage = ({ data }) => { const job = one.job; one.job = null; if (data.error) console.warn('body', job.key, data.error); finish(job, data.body || null); next(); };
  // (it could not be started at all)
  worker.onerror = e => { e.preventDefault?.(); broken = true; for (const o of workers) { o.worker.terminate(); if (o.job) waiting.push(o.job); o.job = null; } next(); };
  return one;
}
function next() {
  while (waiting.length) {
    const free = broken ? null : (workers ||= [hire(), hire()]).find(o => !o.job);
    if (!broken && !free) return;
    let at = waiting.findIndex(j => j.pattern === 1);
    if (at < 0) at = 0;
    const job = waiting.splice(at, 1)[0], work = personJob(job.name, job.canvas, job.info, job.index, job.pattern, job.how, job.row);
    if (!work) finish(job, null);
    else if (!free) finish(job, makeFigure(work.views, work.options));
    else { free.job = job; free.worker.postMessage({ id: job.key, ...work }); }
  }
}
export function bodyReady(name, canvas, info, index, as) {
  const { how, row = 0, pattern = 1, w, h } = as, key = keyOf(name, index, as);
  if (!isSmooth(name, as, index) || made.has(key)) return Promise.resolve(sheetBody(name, canvas, info, index, as));
  let job = jobs.get(key);
  if (!job) {
    job = { key, name, canvas, info, index, how, row, pattern, w, h };
    job.promise = new Promise(done => { job.done = done; });
    jobs.set(key, job); waiting.push(job);
    next();
  }
  return job.promise;
}
export function askBody(name, canvas, info, index, as) {
  if (!isSmooth(name, as, index) || broken || made.has(keyOf(name, index, as))) return sheetBody(name, canvas, info, index, as);
  bodyReady(name, canvas, info, index, as);
  return null;
}
// a crate, a chest, a shelf: its own drawing on all four sides, a tile deep at the most (of a wider one: as much of its end)
const boxOf = (p, step, as) => {
  const f = formOf(cellsOf(p, step), as);
  if (f?.kind !== 'box') return null;
  const x0 = f.x0 * step, x1 = Math.min(p.w, f.x1 * step), w = Math.min(x1 - x0, Math.max(30, (f.y1 - f.y0) * step * 0.6)) & ~1;
  const end = from => { const px = new Uint8ClampedArray(w * p.h * 4); for (let y = 0; y < p.h; y++) px.set(p.px.subarray((y * p.w + from) * 4, (y * p.w + from + w) * 4), y * w * 4); return { px, w, h: p.h, x: p.x + from, y: p.y }; };
  return { front: p, back: p, left: end(x1 - w), right: end(x0) };
};
// a box with a front (a chest, a screen): the rest of it is plain, painted with a picture of its own - its four sides one beside
// the other, the last row first, as textures are read. twice: a door is one from behind too
const plainBox = ({ front, left, right }, twice) => {
  const views = [front, plainOf(left), plainOf(right), twice ? front : plainOf(front)], w = views.reduce((n, v) => n + v.w, 0), h = front.h, px = new Uint8ClampedArray(w * h * 4), at = [];
  let x = 0;
  for (const v of views) {
    for (let y = 0; y < h; y++) px.set(v.px.subarray(y * v.w * 4, (y + 1) * v.w * 4), ((h - 1 - y) * w + x) * 4);
    at.push([x, 0]); x += v.w;
  }
  return { front: views[0], left: views[1], right: views[2], back: views[3], skin: { px, w, h, at } };
};
const thickness = (p, how, step, as) => {
  const c = cellsOf(p, step);
  if (how === 'thing' && HALF[as]) return Float32Array.from(c.on, v => v * HALF[as] / step);
  if (how === 'plate') return Float32Array.from(c.on, v => v * Math.max(1, 1.5 / step));
  return thickOf(c, how === 'lying' ? { share: 0.2, most: 6 / step, form: false } : { most: Math.max(16, p.w * 0.5) / step, as });
};
// Only the two matching, stationary halves get a common trunk. Keep
// the speaking tree's expression on the front and sample bark at the
// sides. A missing half must still use the ordinary event renderer.
export function trunkSection(names, lower, upper, k, size) {
  if (upper !== lower - 8 || lower >= 1024) return null;
  const sheet = names?.[5 + (lower >> 8)], frame = lower & 255;
  const face = sheet === '名無しの森 (2)' && frame === 183;
  if (!face && !(sheet === '名無しの森' && frame === 163)) return null;
  const radius = face ? 0.49 : 0.326;
  const geo = new THREE.CylinderGeometry((k ? radius * 0.94 : radius) * size,
    (k ? radius : radius * 1.25) * size, size, 24, 4, false, -Math.PI);
  const { uv, position } = geo.attributes;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    if (Math.abs(geo.attributes.normal.getY(i)) > 0.99) {
      uv.setXY(i, 0.4 + u * 0.2, 0.59 + v * 0.14);
      continue;
    }
    const side = Math.abs(u - 0.5), d = side < 0.2084 ? side * 2.25 : 0.467 - 0.107 * Math.abs(Math.sin(side * 24));
    const x = face ? 0.5 + Math.sign(u - 0.5) * d : 0.5 + Math.sin((u - 0.5) * 3 * Math.PI) * 0.214;
    uv.setXY(i, x, face ? v : k ? v * 0.76 : 0.124 + v * 0.876);
  }
  geo.computeVertexNormals();
  return geo.translate(0, size / 2, face ? 0.16 : 0);
}

// one tile's part of a picture put together from several (n across, tall up), as thick as the whole says it is there
export function pieceBody(tiles, n, tall, c, k, size, ts) {
  const w = n * ts, h = tall * ts, px = new Uint8ClampedArray(w * h * 4);
  for (const t of tiles) {
    const p = pixels(t.canvas, 0, 0, ts, ts), oy = (tall - 1 - t.k) * ts;
    if (p) for (let y = 0; y < ts; y++) px.set(p.px.subarray(y * ts * 4, (y + 1) * ts * 4), ((oy + y) * w + t.c * ts) * 4);
  }
  const all = thickOf(cellsOf({ px, w, h })), half = new Float32Array(ts * ts), own = pixels(tiles.find(t => t.c === c && t.k === k).canvas, 0, 0, ts, ts);
  for (let y = 0; y < ts; y++) for (let x = 0; x < ts; x++) half[y * ts + x] = all[((tall - 1 - k) * ts + y) * w + c * ts + x];
  const grid = own && oneSided(own, half);
  return sized(geometryOf(grid && bodyMesh(grid), ts, ts, [[0, 0]]), size, size, ts, ts);
}
// a drawing with nothing clear in it is a patch of floor, a rug, a pane: it has no outline to make a body of
export const isPatch = (canvas, info, index, row = 0, pattern = 1) => { const p = frameOf(canvas, info, index, row, pattern); const n = p ? filled(p) : 0; return n === 0 || n > 0.9; };

// a painting (battle picture) as a body w x h metres; a portrait with no outline: a panel as thick as a book. canvas: its picture
const paintings = new WeakMap();
export function paintingBody(canvas, w, h) {
  if (!canvas) return null;
  let mesh = paintings.get(canvas);
  if (mesh === undefined) {
    const p = pixels(canvas, 0, 0, canvas.width, canvas.height);
    mesh = null;
    if (p && filled(p) < 0.93) {
      mesh = sculptPainting(p);
      if (!mesh) {
        const size = Math.max(p.w, p.h), cell = Math.max(2, Math.ceil(size / 88));
        const s = swell(p, { round: 1.45, most: 0.6 });
        mesh = s && skinMesh(p, s, cell, Math.max(1, Math.round(size / 160)));
        if (mesh) paintedRelief(p, mesh, cell);
      }
    }
    else if (p) mesh = 'panel';
    paintings.set(canvas, mesh);
  }
  if (!mesh) return null;
  let g;
  if (mesh === 'panel') g = new THREE.BoxGeometry(w, h, Math.min(w, h) * 0.05).translate(0, h / 2, 0);
  else {
    g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(mesh.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(mesh.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(mesh.uv.map((v, i) => (i % 2 ? 1 - v / canvas.height : v / canvas.width)), 2));
    if (mesh.carved) g.userData.carved = true;
    if (mesh.coat) g.setAttribute('coat', new THREE.Float32BufferAttribute(mesh.coat, 4));
    g.setIndex(mesh.index);
    g.scale(w / canvas.width, h / canvas.height, w / canvas.width);
  }
  g.parameters = { width: w, height: h };
  return g;
}

// ---- which way one looks --------------------------------------------------------------------------
export const WAY = { 2: 0, 4: -Math.PI / 2, 6: Math.PI / 2, 8: Math.PI };       // the map's directions, as a turn about the upright
export const turned = (from, to) => { const d = (to - from) % (Math.PI * 2); return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d; };
// a step of a turn from one way to another: quick at first, never past it
export const turnTo = (now, to, dt, speed = 14) => (now === null || now === undefined ? to : now + turned(now, to) * Math.min(1, 1 - Math.exp(-speed * dt)));
// one drawn from the front alone follows who looks at it at a body's pace: go round it and its side shows, its back hardly ever
export const MOST_ASIDE = 1.05;
export function follow(now, to, dt, speed = 2.6) {
  if (now === null || now === undefined) return to;
  const d = turned(now, to), step = Math.max(-speed * dt, Math.min(speed * dt, d)), left = d - step;
  return to - Math.max(-MOST_ASIDE, Math.min(MOST_ASIDE, left));
}

// a drawing (RGBA) as a body with its colours in its corners, not a picture: for what is thrown about and laid down
// (combat/breakables.js). In its pixels, standing on 0. most: how thick at the most
export function paintedBody(p, most = 14) {
  const grid = oneSided(p, thickOf(cellsOf(p), { most })), mesh = grid && bodyMesh(grid);
  if (!mesh) return null;
  const g = new THREE.BufferGeometry(), col = [], c = new THREE.Color();
  // (the squares of a run are of different colours: each is cut to its pixels first)
  const pos = [], nrm = [], idx = [];
  for (let q = 0; q < mesh.uv.length / 2; q += 4) {
    const P = k => mesh.position.slice((q + k) * 3, (q + k) * 3 + 3), a = P(0), b = P(1), e = P(3), u0 = mesh.uv[q * 2], v0 = mesh.uv[q * 2 + 1], u1 = mesh.uv[q * 2 + 4];
    const n = Math.max(1, Math.abs(Math.round(u1 - u0))), dir = Math.sign(u1 - u0) || 1, side = 0.95;
    const l = [0, 1, 2].map(k => (e[k] - a[k]) / n);
    for (let i = 0; i < n; i++) {
      const u = dir > 0 ? u0 + i : u0 - 1 - i, o = (Math.floor(v0) * p.w + Math.floor(u)) * 4, m = pos.length / 3;
      c.setRGB(p.px[o] / 255, p.px[o + 1] / 255, p.px[o + 2] / 255, THREE.SRGBColorSpace).multiplyScalar(side);
      for (const [r, t] of [[a, i], [b, i], [b, i + 1], [a, i + 1]]) { pos.push(r[0] + l[0] * t, r[1] + l[1] * t, r[2] + l[2] * t); col.push(c.r, c.g, c.b); for (let k = 0; k < 3; k++) nrm.push(mesh.normal[q * 3 + k]); }
      idx.push(m, m + 1, m + 2, m, m + 2, m + 3);
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}
