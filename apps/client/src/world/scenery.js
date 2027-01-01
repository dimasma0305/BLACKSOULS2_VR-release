import { bakeBounce, clearBounce } from './bounce-light.js';
// The richer scenery (설정 → 풍부한 풍경, on unless turned off): over the original's own maps, standing grass and flowers
// (meadow.js), a sky that moves (livingsky.js), a sun or moon that lights the land and throws shadows, water and ground that
// answer that light (surface.js), motes in the air, and land that goes on past the map's edge instead of stopping there.
// Looks only: where one can walk, what stands where, events and saves are not touched, and nothing here is the game's own art
// copied out - it is drawn from the installed game's tiles as the map is shown.
import * as THREE from 'three';
import { G } from '../core/globals.js';
import { areaProfile } from './area-profiles.js';
import { skyLook, sunDirection } from './skylook.js';
import { RICH, richSurface } from './surface.js';
import { Water } from './water.js';
import { isBridgeDeckTile } from './bridges.js';
import { Meadow, MEADOW, dice, groundPixels, lush, sow, sowBeds } from './meadow.js';
import { POND } from './debris.js';
import { Splashes } from './splash.js';
import { worldFx } from './worldfx.js';
import { pixelTexture } from '../data/assets.js';
import { TS, isA1, isWater, isWaterfall, isA2, isA5, isVisible } from './tiles.js';

const T = 1.5;                                                       // metres a tile (mapmesh.js)

export const SUN = { reach: 34, size: 2048, step: 5, far: 150 };     // m round the player its shadows cover; how far one goes before they are drawn anew
const NIGHT_SKIES = /star|cosm|moon|月|64380033/i;                   // (sky pictures of a night)

// what floats in the air of each kind of place: [colour, how many, size m, how fast it drifts, blinks]
const AIR = {
  day: [0xfff3c8, 60, 0.026, 0.12, 0], night: [0xc8ff8a, 70, 0.06, 0.16, 1], 'spore-forest': [0xe6ffb0, 170, 0.06, 0.1, 0],
  'fuming-forest': [0xffb070, 150, 0.045, 0.35, 0.4], cemetery: [0xc9c4ff, 70, 0.06, 0.08, 0.7], cosmic: [0xb9a6ff, 140, 0.055, 0.06, 0.8],
  library: [0xffe6b8, 70, 0.022, 0.04, 0], castle: [0xffe0b0, 60, 0.022, 0.05, 0], dream: [0xd8ccff, 110, 0.05, 0.07, 0.6],
};
export function airOf(profile, look) {
  if (profile.kind === 'snow') return null;                           // (its own snow)
  return AIR[profile.kind] || (look ? AIR[look.night ? 'night' : 'day'] : null);
}

let speck = null;
function speckTexture() {
  if (speck) return speck;
  const n = 32, data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const d = Math.hypot(x - 15.5, y - 15.5) / 15.5, k = (y * n + x) * 4;
    data[k] = data[k + 1] = data[k + 2] = 255; data[k + 3] = Math.round(255 * Math.max(0, 1 - d) ** 1.8);
  }
  speck = new THREE.DataTexture(data, n, n);
  speck.magFilter = speck.minFilter = THREE.LinearFilter;
  speck.needsUpdate = true;
  return speck;
}
// motes in a box of air that goes with the head: each keeps its place in the world and comes round again on the other side
class Motes {
  constructor(parent) {
    this.uniforms = { moteEye: { value: new THREE.Vector3() }, moteTime: { value: 0 }, moteDrift: { value: 0.1 }, moteBlink: { value: 0 } };
    const n = 180, at = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) { at.set([Math.random() * 16, Math.random() * 5, Math.random() * 16], i * 3); seed[i] = Math.random() * 40; }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
    this.geometry.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.material = new THREE.PointsMaterial({ map: speckTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>
        attribute float seed;
        uniform vec3 moteEye;
        uniform float moteTime, moteDrift, moteBlink;
        varying float vMote;`)
        .replace('#include <begin_vertex>', `
        vec3 box = vec3(16.0, 5.0, 16.0);
        vec3 way = position + vec3(sin(moteTime * 0.31 + seed), sin(moteTime * 0.47 + seed * 2.0) * 0.6, cos(moteTime * 0.27 + seed * 1.3)) * moteDrift * 4.0 + vec3(moteTime * moteDrift, 0.0, moteTime * moteDrift * 0.4);
        vec3 transformed = mod(way - moteEye, box) - box * 0.5 + moteEye;
        vec3 off = abs(transformed - moteEye) / (box * 0.5);
        vMote = (1.0 - smoothstep(0.7, 1.0, max(off.x, max(off.y, off.z)))) * smoothstep(0.4, 1.4, distance(transformed, moteEye));
        vMote *= mix(1.0, pow(0.5 + 0.5 * sin(moteTime * (0.8 + fract(seed)) + seed * 7.0), 3.0), moteBlink);`);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vMote;')
        .replace('#include <map_particle_fragment>', '#include <map_particle_fragment>\ndiffuseColor.a *= vMote;');
    };
    this.material.customProgramCacheKey = () => 'motes';
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.name = 'motes';
    this.points.frustumCulled = false; this.points.visible = false; this.points.renderOrder = 5;
    parent.add(this.points);
  }
  set(air) {
    this.points.visible = !!air;
    if (!air) return;
    const [color, count, size, drift, blink] = air;
    this.material.color.setHex(color); this.material.size = size;
    this.geometry.setDrawRange(0, Math.min(count, 180));
    this.uniforms.moteDrift.value = drift; this.uniforms.moteBlink.value = blink;
  }
  dispose() { this.points.removeFromParent(); this.geometry.dispose(); this.material.dispose(); }
}

// the ground a map's surroundings go on with, side by side (N, S, W, E): what that side's rim is laid with - sand, grass, the sea -
// else what most of the map is, and how high it lies. null: none that could go on (a drop, a patchwork)
export function landBeyond(grid, mesh) {
  const { w, h } = grid, tally = () => ({ all: 0, seen: new Map() }), whole = tally(), sides = [tally(), tally(), tally(), tally()];
  const paintedWater = new Set();
  for (const c of mesh.waters || []) if (isA5(c.id)) paintedWater.add(c.y * w + c.x);
  const add = (t, tile, water, lv) => {
    const e = t.seen.get(tile) || t.seen.set(tile, { tile, water, n: 0, levels: new Map() }).get(tile);
    e.n++; e.levels.set(lv, (e.levels.get(lv) || 0) + 1);
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const on = [whole, ...[y < 2, y >= h - 2, x < 2, x >= w - 2].flatMap((rim, i) => (rim ? [sides[i]] : []))];
    const id = mesh.backing?.has(x, y) ? mesh.backing.tile : grid.tile(x, y, 0);
    for (const t of on) t.all++;
    // (the sea, a lake: not a waterfall or what else moves there)
    const water = isWater(id) && !isWaterfall(id) || isA5(id) && paintedWater.has(y * w + x);
    if (!isVisible(id) || !(water || (isA2(id) && !isA1(id)) || isA5(id)) || mesh.isPit(x, y) || mesh.isSolid(x, y)) continue;
    // (an autotile's middle: the same ground whatever its edges here)
    const tile = isA5(id) ? id : id - (id - 2048) % 48, lv = Math.round(mesh.floorAt(x, y) * 4) / 4;
    for (const t of on) add(t, tile, water, lv);
  }
  const best = (t, share) => {
    const e = [...t.seen.values()].sort((a, b) => b.n - a.n)[0];
    return e && e.n >= t.all * share ? { tile: e.tile, water: e.water, level: [...e.levels].sort((a, b) => b[1] - a[1])[0][0] } : null;
  };
  const most = best(whole, 0.25);
  const out = sides.map(t => best(t, 0.3) || most);
  return out.some(Boolean) ? out : null;
}

// Continue dry rims with rolling ground. Sections share their corner
// vertices. The first row stays just under the original floor.
export function rimGeometry(w, h, x0, z0, x1, z1, hills) {
  const range = (a, b) => {
    const n = Math.min(64, Math.ceil((b - a) / 7));
    return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  };
  const xs = !hills ? [x0, x1] : x0 < 0 && x1 > w ?
    [...range(x0, 0.4).slice(0, -1), ...range(0.4, w - 0.4).slice(0, -1), ...range(w - 0.4, x1)] : range(x0, x1);
  const zs = hills ? range(z0, z1) : [z0, z1];
  const pos = [], uv = [], color = [], idx = [];
  for (const z of zs) for (const x of xs) {
    const d = Math.max(-x, -z, x - w, z - h);
    const lift = hills ? THREE.MathUtils.smoothstep(d, 0, 46) : 0;
    const roll = lift * (2.6 + 6 * lush(x / 9, z / 9) + 4 * lush(x / 4, z / 4));
    pos.push(x, roll, z);
    uv.push(x / T, -z / T);
    const shade = hills ? THREE.MathUtils.smoothstep(d, 0, 28) : 0;
    color.push(1 - shade * 0.74, 1 - shade * 0.65, 1 - shade * 0.28);
  }
  for (let j = 1; j < zs.length; j++) for (let i = 1; i < xs.length; i++) {
    const d = i + j * xs.length, b = d - xs.length;
    idx.push(b - 1, d - 1, b, b, d - 1, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// a place shut in, whatever its tiles are listed as: a good part of the map is drawn black or not at all - rock and roof round
// passages, no open land
export function shutIn(grid, pixels) {
  let dark = 0;
  for (let y = 0; y < grid.h; y++) for (let x = 0; x < grid.w; x++) {
    const px = pixels(x, y);
    if (!px) continue;
    let sum = 0;
    for (let i = 0; i < px.length; i += 68) sum += (px[i] + px[i + 1] + px[i + 2]) * px[i + 3] / 255;
    if (sum / (px.length / 68) < 24) dark++;
  }
  return dark > grid.w * grid.h * 0.3;
}

export class Scenery {
  constructor(scene, renderer = null) {
    this.scene = scene; this.renderer = renderer;
    this.sun = new THREE.DirectionalLight(0xffffff, 0);
    this.sun.name = 'sun'; this.sun.visible = false;
    this.sun.shadow.mapSize.set(SUN.size, SUN.size);
    Object.assign(this.sun.shadow.camera, { left: -SUN.reach, right: SUN.reach, top: SUN.reach, bottom: -SUN.reach, near: 1, far: SUN.far });
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.sun.shadow.intensity = 0.72;
    scene.add(this.sun, this.sun.target);
    this.motes = new Motes(scene);
    this.meadow = null; this.land = null; this.shut = false; this.look = null; this.revision = -1;
    this.at = new THREE.Vector3(); this.shaded = null; this.depths = [];
    this.gusts = [];
    if (renderer) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; }
  }
  get on() { return G.settings.scenery !== false; }
  // the look of the sky and light over a map: null indoors, or with the setting off
  lookOf(profile, map) {
    if (!this.on || this.shut) return null;
    const night = map?.parallax_show && NIGHT_SKIES.test(map.parallax_name || '') ? '<色調 -40,-40,0,0>' : map?.note;
    return skyLook(profile, night);
  }
  // the map's mesh is new: grass on it, land round it, what throws shadows (before a looping map is copied - main.js)
  dress(mesh, grid, { map, mapId = 0, loops = false } = {}) {
    this.strip(); this.shut = false;
    if (!this.on) return;
    const profile = areaProfile(map, { mapId, tileset: grid.tileset });
    const pixels = groundPixels(grid, mesh.drawer, mesh.border);
    this.shut = profile.outdoor && !map?.parallax_name && shutIn(grid, pixels);
    if (this.shut) profile.outdoor = false;
    bakeBounce(grid, pixels);
    const bare = new Set(mesh.lyingCells || []);
    // A bridge can sit over a shallow pool. Keep the water and its
    // simulation under the paving, but don't grow reeds through it.
    const deck = (x, y) => isBridgeDeckTile(grid.tile(x, y, 2), grid.tileset.tileset_names);
    for (const c of mesh.waters || []) if (isA5(c.id)) bare.add(c.x + c.y * grid.w);
    const tagged = (x, y) => grid.terrainTag(x, y) === 2;
    const beds = sowBeds(mesh.gardens || [], mesh.floorAt);
    const tufts = sow({ w: grid.w, h: grid.h, pixels, tagged, floorAt: mesh.floorAt, kind: profile.kind,
      max: Math.max(0, MEADOW.maxTufts - beds.length),
      open: (x, y) => (profile.outdoor || tagged(x, y)) && !isA1(grid.tile(x, y, 0)) && !mesh.isSolid(x, y) && !mesh.isPit(x, y) && !bare.has(x + y * grid.w) &&
        !deck(x, y) && !(profile.kind === 'snow' && !tagged(x, y)) });
    const land = profile.outdoor && !loops && !profile.openSky ? landBeyond(grid, mesh) : null;
    if (profile.outdoor) this.castFrom(mesh.group, !loops);
    this.fill(mesh, grid, pixels, land, loops);
    if (profile.outdoor && profile.kind !== 'snow') for (const r of this.water?.reeds((x, z) => lush(x / T + 40, z / T + 9), dice) || []) {
      if (deck(Math.floor(r.x / T), Math.floor(r.z / T))) continue;
      const k = dice(r.x * 90 | 0, r.z * 90 | 0, 5);
      tufts.push({ x: r.x / T, y: r.z / T, h: r.y / T, r: 74 + 60 * k, g: 96 + 38 * k, b: 40 + 12 * k, tall: 1.9 + 1.7 * dice(r.x * 90 | 0, r.z * 90 | 0, 6), turn: k * 40, flower: 0, rush: k > 0.76 });
    }
    if (tufts.length || beds.length) {
      this.meadow = new Meadow(tufts.concat(beds), grid);
      if (loops) mesh.meadow = this.meadow;
      mesh.group.add(this.meadow.group);
      this.revision = -1;
    }
    if (land) this.spreadLand(mesh, grid, land, profile);
    this.shaded = null;
  }
  // lakes and rivers with a bed and a shore (water.js)
  fill(mesh, grid, pixels, land, loops) {
    if (!mesh.waters?.length) return;
    const cv = document.createElement('canvas'), seen = new Map();
    cv.width = cv.height = TS;
    const ctx = cv.getContext('2d', { willReadFrequently: true }), look = id => {
      if (!seen.has(id)) {
        ctx.clearRect(0, 0, TS, TS);
        // A5 pond beds are individual pictures, not 48-frame autotiles.
        mesh.drawer.draw(ctx, isA1(id) ? id - (id - 2048) % 48 : id, 0, 0);
        let px = null;
        try { px = ctx.getImageData(0, 0, TS, TS).data; } catch { /* unreadable: left as it is */ }
        seen.set(id, px);
      }
      return seen.get(id);
    };
    const { w, h } = grid, wet = new Set(mesh.waters.map(c => c.x + c.y * w)), side = (x, y) => (y < 0 ? 0 : y >= h ? 1 : x < 0 ? 2 : 3);
    // (a map that goes round: its other side; else the land that goes on past its edge)
    const beyond = (x, y) => {
      if (loops) return wet.has((x + w) % w + (y + h) % h * w) ? 'water' : null;
      const l = land?.[side(x, y)];
      return l ? (l.water ? 'water' : { y: l.level * T, tone: [104, 98, 72] }) : null;
    };
    const water = new Water({ ...mesh, waters: mesh.waters.map(c => ({ ...c, pixels: look(c.id) })) }, grid, { pixels, ground: mesh.border?.ground, beyond, loops, renderer: this.renderer });
    if (!water.group) return;
    this.water = water;
    POND.at = (x, z) => water.at(x, z); POND.splash = (x, z, level, size, fast) => this.splash(x, z, level, size, fast);
    mesh.group.add(water.group);
  }
  spreadLand(mesh, grid, land, profile) {
    this.land = new THREE.Group();
    this.land.name = 'land-beyond';
    const mats = new Map(), W = grid.w * T, H = grid.h * T, B = 180;
    const hills = ['forest', 'spore-forest', 'fuming-forest', 'snow', 'cemetery'].includes(profile.kind) &&
      land.every(side => side && !side.water && side.level === land[0].level);
    const material = ({ tile, water }) => {
      if (mats.has(tile)) return mats.get(tile);
      const cv = document.createElement('canvas');
      cv.width = cv.height = TS;
      mesh.drawer.draw(cv.getContext('2d'), tile, 0, 0);
      const tex = pixelTexture(cv);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      const mat = worldFx(richSurface(new THREE.MeshLambertMaterial({ map: tex, vertexColors: true }), { water }), 'map');
      mats.set(tile, mat);
      return mat;
    };
    // (a little under the map's own edge, so no line of sky shows between)
    const E = 0.4;
    [[-B, -B, W + B, E], [-B, H - E, W + B, H + B], [-B, E, E, H - E], [W - E, E, W + B, H - E]].forEach(([x0, z0, x1, z1], i) => {
      if (!land[i]) return;
      if (land[i].water && this.water?.spread(x0 + (i === 3 ? 0.4 : 0), z0 + (i === 1 ? 0.4 : 0), x1 - (i === 2 ? 0.4 : 0), z1 - (i === 0 ? 0.4 : 0), land[i].level * T - 0.09)) return;
      const side = new THREE.Mesh(rimGeometry(W, H, x0, z0, x1, z1, hills), material(land[i]));
      side.position.y = land[i].level * T - 0.03;
      side.receiveShadow = true;
      this.land.add(side);
    });
    mesh.group.add(this.land);
  }
  castFrom(group, pictures) {
    group.traverse(o => {
      if (!o.isMesh || o.parent === this.land || o.material === this.meadow?.material || Array.isArray(o.material) || !o.material.isMeshLambertMaterial) return;
      const turning = o.material.userData.billboard, picture = turning || o.material.userData.picture;
      o.receiveShadow = !picture;
      if (picture && !pictures) return;
      o.castShadow = true;
      if (!turning) return;
      // (a picture that turns to the viewer throws the shadow it has facing the sun)
      const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: o.material.map, alphaTest: 0.5, side: THREE.DoubleSide });
      const from = this.sunFrom ||= { value: new THREE.Vector3() };
      depth.onBeforeCompile = shader => {
        shader.uniforms.sunFrom = from;
        shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 center;\nuniform vec3 sunFrom;')
          .replace('#include <begin_vertex>', `vec2 toSun = normalize(sunFrom.xz + vec2(0.0001, 0.0));
            vec3 transformed = center + vec3(toSun.y, 0.0, -toSun.x) * position.x + vec3(0.0, position.y, 0.0);`);
      };
      depth.customProgramCacheKey = () => 'billboard-shadow';
      o.customDepthMaterial = depth;
      this.depths.push(depth);
    });
  }
  // the light of this map (atmosphere.js, once the area is known)
  light(profile, look) {
    this.look = look;
    RICH.rich.value = this.on ? 1 : 0;
    RICH.richOpen.value = look ? 1 : 0;
    this.sun.visible = !!look; this.sun.castShadow = !!look && !!this.renderer;
    this.motes.set(this.on ? airOf(profile, look) : null);
    this.shaded = null;
    if (!look) { RICH.richSunAt.value.set(0.35, 0.8, 0.48); return; }
    const d = sunDirection(look);
    RICH.richSunAt.value.set(d.x, d.y, d.z);
    RICH.richSun.value.setHex(look.sun); RICH.richSky.value.setHex(look.zenith).lerp(new THREE.Color(look.horizon), 0.45); RICH.richLow.value.setHex(look.horizon);
    this.sun.color.setHex(look.sun);
    // (never so low that a wall's shadow covers a whole street)
    this.dir = new THREE.Vector3(d.x, Math.max(d.y, 0.62), d.z).normalize();
    (this.sunFrom ||= { value: new THREE.Vector3() }).value.copy(this.dir);
  }
  // magic going off (or a heavy blow landing) here: the grass round it is blown flat for a moment
  gust(at, r) { if (this.on && this.meadow) { if (this.gusts.length > 3) this.gusts.shift(); this.gusts.push({ x: at.x, y: at.y, z: at.z, r: Math.min(r, 8), t: 0 }); } }
  update(dt, head, { time = G.time, dim = 0, walkers = [], field = null, flow = 1 } = {}) {
    if (!this.on) return;
    RICH.richTime.value = time;
    if (head) this.motes.uniforms.moteEye.value.copy(head);
    this.motes.uniforms.moteTime.value = time;
    if (dt * flow > 0) this.spray?.update(dt * flow);
    this.water?.flow(dt * flow);
    if (this.meadow) {
      this.gusts = this.gusts.filter(g => (g.t += dt) < 0.9);
      const blown = this.gusts.map(g => ({ x: g.x, y: g.y, z: g.z, r: g.r * 1.5 * Math.sin(Math.min(1, g.t / 0.12) * Math.PI / 2) * (1 - g.t / 0.9) }));
      Meadow.frame(time, head, [...blown, ...walkers].slice(0, MEADOW.pushers));
      if (field && field.revision !== this.revision) { this.revision = field.revision; this.meadow.mark(field); }
    }
    if (!this.look || !head) return;
    this.sun.intensity = this.look.light * Math.max(0.35, 1 - dim * 2.6);
    // the shadows are of things that stand still: drawn once, and again when one has walked on a way
    if (!this.shaded || this.shaded.distanceTo(head) > SUN.step) {
      this.shaded = (this.shaded || new THREE.Vector3()).copy(head);
      this.sun.target.position.copy(head);
      this.sun.position.copy(head).addScaledVector(this.dir, SUN.far * 0.5);
      this.sun.target.updateMatrixWorld();
      if (this.renderer) this.renderer.shadowMap.needsUpdate = true;
    }
  }
  // something so big (m) fell in, so fast (m/s): rings, and drops thrown up
  splash(x, z, level, size, fast) {
    const force = Math.min(1, size * 1.6 * Math.min(1.5, fast / 4)), now = G.time || 0;
    if (force > 0.07) this.water?.ripple(x, z, force);
    if (now - (this.wetAt ?? -9) > 0.25) { this.wetAt = now; this.drops = 0; }
    if (fast < 0.6 || ++this.drops > 9) return;
    this.throwUp(x, z, level, force * 0.55, size * 0.5);
  }
  // the water itself thrown up (power 0-1.5, wide: m)
  throwUp(x, z, level, power, wide) {
    if (!this.on || !this.water) return;
    if (!this.spray) this.scene.add((this.spray = new Splashes()).group);
    this.spray.add(x, z, level, power, wide);
  }
  // (just before the picture is drawn - main.js)
  reflect(scene, camera, head) { if (this.on) this.water?.reflect(scene, camera, head); }
  invalidateLighting() {
    this.shaded = null;
    // Let multiple changes in a collapse share the next scheduled mirror.
    // A level change or a newly visible lake bypasses the schedule entirely.
    if (this.water) this.water.reflectedView = null;
  }
  strip() {
    clearBounce();
    this.water?.dispose(); this.water = null; POND.at = POND.splash = null; this.spray?.dispose(); this.spray = null;
    this.meadow?.dispose(); this.meadow = null;
    if (this.land) {
      this.land.removeFromParent();
      for (const side of this.land.children) { side.geometry.dispose(); side.material.map.dispose(); side.material.dispose(); }
      this.land = null;
    }
    for (const m of this.depths) m.dispose();
    this.depths = []; this.gusts = [];
  }
  clear() {
    this.strip(); this.look = null; this.shaded = null;
    this.sun.visible = false; this.motes.set(null); RICH.rich.value = 0; RICH.richOpen.value = 0;
  }
  dispose() { this.clear(); this.motes.dispose(); this.scene.remove(this.sun, this.sun.target); this.sun.dispose(); }
}
