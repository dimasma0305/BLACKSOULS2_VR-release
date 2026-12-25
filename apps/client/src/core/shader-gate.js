// The browser makes a shader the first time it is needed, and the whole game stood still for it: up to seconds, a big one on a
// busy computer. So each thing new to the scene has its shaders asked for before it is drawn, which costs nothing - they are
// made beside the game - and it is left out of the picture until they are there. What has been seen once is never left out again.
//
// Left out by its layers: nothing else here uses them, it holds for shadows and mirrors as well, and what hangs on it stays.
import * as THREE from 'three';

const SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };      // (as three turns them)
export class ShaderGate {
  // most: ms a frame for taking over what is done; now: a clock in ms
  constructor(renderer, { most = 4, now = () => performance.now() } = {}) {
    this.renderer = renderer; this.most = most; this.now = now;
    this.seen = new WeakMap();           // object -> the material it was drawn with
    this.waiting = new Map();            // object -> the material it waits for
    this.over = new WeakSet();           // programs taken over
    this.early = new Set();              // materials nothing in the scene wears yet
    this.shade = new WeakMap(); this.depths = new Map();      // object -> what its shadow is drawn with; one of each kind
  }
  get idle() { return !this.waiting.size && !this.early.size; }
  // what will be needed later: samples of it, never drawn
  ahead(samples, scene, camera) {
    this.renderer.compile(samples, camera, scene);
    const cast = [];
    samples.traverse(o => { if (o.material) { for (const m of of(o)) this.early.add(m); cast.push(o); } });
    for (const d of this.shadows(cast, scene, camera)) this.early.add(d);
  }

  // before each picture. unhurried: behind a black screen, where all may be taken over at once
  look(scene, camera, { unhurried = false } = {}) {
    const fresh = [];
    const visit = o => {
      if (!o.visible) return;
      const m = o.material;
      if (m && this.seen.get(o) !== m && this.waiting.get(o) !== m) fresh.push(o);
      for (const c of o.children) visit(c);
    };
    visit(scene);
    if (fresh.length) this.ask(fresh, scene, camera);
    if (!this.idle) this.take(unhurried ? Infinity : this.most);
  }
  ask(list, scene, camera) {
    // (compile wants a scene of what is new, and goes through all of the real one for its lights: once for them all)
    const drawn = list.filter(o => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && of(o).some(m => m.visible));
    if (drawn.length) { this.renderer.compile(those(drawn), camera, scene); this.shadows(drawn, scene, camera); }
    const now = new Set(drawn);
    for (const o of list) {
      if (now.has(o)) { this.waiting.set(o, o.material); o.layers.mask = 0; } else if (o.layers.mask === 0) o.layers.mask = 1;
      // (a material that is not shown yet is asked for when it is)
    }
  }
  // a shadow is drawn with a shader too, one three chooses when it first draws it (its getDepthMaterial): the same is asked for here
  shadows(list, scene, camera) {
    const r = this.renderer, asked = [], all = new Set();
    if (!r.shadowMap?.enabled) return all;
    for (const o of list) {
      if (!o.isMesh || !o.castShadow) continue;
      const m = of(o)[0], side = m.shadowSide ?? SIDE[m.side], cut = m.alphaTest > 0, k = [side, !!m.map, !!m.alphaMap, cut, !!o.isInstancedMesh, !!o.instanceColor, !!o.instancingMorph, !!o.isSkinnedMesh, !!o.geometry?.morphAttributes?.position].join();
      let d = o.customDepthMaterial;
      if (d) { if (all.has(d) || r.properties.get(d).programs) { this.shade.set(o, d); all.add(d); continue; } d.side = side; }
      else if ((d = this.depths.get(k))) { this.shade.set(o, d); all.add(d); continue; }
      else {
        const blank = this.blank ||= new THREE.DataTexture(new Uint8Array(4), 1, 1);
        d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side, map: m.map ? blank : null, alphaMap: m.alphaMap ? blank : null, alphaTest: m.alphaTest });
        this.depths.set(k, d);
      }
      this.shade.set(o, d); all.add(d); asked.push(Object.create(o, { material: { value: d } }));
    }
    if (!asked.length) return all;
    // (into a picture of its own, and without fog)
    const was = r.getRenderTarget(); r.setRenderTarget(this.target ||= new THREE.WebGLRenderTarget(1, 1));
    if (this.dim?.of !== scene) this.dim = { of: scene, scene: Object.create(scene, { fog: { value: null }, environment: { value: null } }) };
    try { r.compile(those(asked), camera, this.dim.scene); } finally { r.setRenderTarget(was); }
    return all;
  }
  take(ms) {
    const end = this.now() + ms, not = new Set();
    for (const [o, m] of this.waiting) {
      if (o.material === m && [...of(o), this.shade.get(o)].some(x => x && !this.done(x, not, end))) continue;
      this.waiting.delete(o); o.layers.mask = 1;
      if (o.material === m) this.seen.set(o, m);
    }
    for (const m of this.early) if (this.done(m, not, end)) this.early.delete(m);
  }
  done(material, not, end) {
    // (none: thrown away meanwhile)
    for (const p of this.renderer.properties.get(material).programs?.values() || []) {
      if (this.over.has(p)) continue;
      if (not.has(p) || this.now() > end || !p.isReady()) { not.add(p); return false; }
      p.getUniforms(); p.getAttributes(); this.over.add(p);              // (asked here, a few a frame, or the first drawing asks for all)
    }
    return true;
  }
}
const those = list => ({ traverse: f => list.forEach(f), traverseVisible: () => {} });
const of = o => (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean);
