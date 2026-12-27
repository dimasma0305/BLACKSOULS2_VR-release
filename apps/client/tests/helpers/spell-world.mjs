// A small drawn place with the real map rules, damage and the great spells, for their tests.
import * as THREE from 'three';
import { G } from '../../src/core/globals.js';
import { $data } from '../../src/data/data.js';

globalThis.addEventListener ||= () => {};
const { CombatSystem } = await import('../../src/combat/combat.js');
const { GreatSpells } = await import('../../src/combat/great-spells.js');
const { MapGrid, T } = await import('../../src/world/mapmesh.js');
const { GameMap } = await import('../../src/world/gamemap.js');
const { clearEdgeCache } = await import('../../src/world/collision.js');

const FLOOR = 2816, WALL = 2864;
// a drawn place (# wall, . floor) with the real map rules, damage and enemy movement
export function world(t, rows, { hp = 100000, settings = {} } = {}) {
  const old = { ...G }, data = { ...$data };
  t.after(() => { clearEdgeCache(); for (const k of Object.keys(G)) if (!(k in old)) delete G[k]; Object.assign(G, old); for (const k of Object.keys($data)) if (!(k in data)) delete $data[k]; Object.assign($data, data); });
  const w = rows[0].length, h = rows.length, cells = new Int16Array(w * h * 4), flags = new Int16Array(8192);
  cells.fill(FLOOR, 0, w * h); flags[0] = 16; flags[WALL] = 15;
  rows.forEach((r, y) => [...r].forEach((c, x) => { if (c === '#') cells[x + y * w] = WALL; }));
  const grid = new MapGrid({ width: w, height: h, data: { data: cells } }, { tileset_names: ['', '', '', '', '', '', '', '', ''], flags: { data: flags } });
  const map = Object.create(GameMap.prototype), pc = { fx: 1, fy: 1, direction: 2 };
  Object.assign(map, { grid, mapId: 7, loopX: false, loopY: false, eventList: [], playerChar: pc, blockedCells: null, transferring: false, interpreter: { on: false, running() { return this.on; }, waitMode: null } });
  map.tilesAt = () => undefined;
  const battler = (extra = {}) => ({ mat: 100, atk: 50, def: 0, mdf: 0, hp, mhp: hp, mp: 1000, mmp: 1000, mdr: 1, pdr: 1, grd: 1, states: [], isState: () => false, certainty: () => false, skillCanceled: () => false,
    featuresSet: () => [], featureObjects: () => [], elementRate(el) { return this.rates?.[el] ?? 1; }, atkElements: () => [], ...extra });
  const player = battler(), party = { leader: () => player }, said = [], struck = [];
  Object.assign($data, { states: [], skills: [], items: [] });
  const look = { x: 12, y: 5 };
  const rig = { teleportTo(x, y) { pc.fx = x; pc.fy = y; this.moves = (this.moves || 0) + 1; }, invuln: 0, canMove: () => true, forwardVec: () => new THREE.Vector3(look.x - pc.fx, 0, look.y - pc.fy).normalize(), aloft: () => false, headWorld: out => out.set((pc.fx + 0.5) * T, 1.6, (pc.fy + 0.5) * T) };
  Object.assign(G, { map, time: 1, vr: false, coop: null, terrain: null, arena: null, theater: null, sandbox: null, scenery: null, lift: null, breach: null, view: null, settings: { greatSpells: true, hitShake: false, ...settings },
    floorAt: () => 0, solidTopAt: (x, y) => (rows[y]?.[x] === '#' ? 2 : -Infinity), seAt: name => ({ name }), audio: { playSe() {}, playSystemSe() {} }, screen: { hurtFlash() {}, hitShake() {} }, input: { haptic() {} },
    ui: { toast: s => said.push(s) }, state: { party, system: {}, sw: () => false }, player: rig });
  clearEdgeCache();
  const combat = Object.assign(Object.create(CombatSystem.prototype), { root: new THREE.Group(), enemies: [], symbols: new Map(), puppets: new Map(), battles: [], projectiles: [], fx: [], fadingMarkers: [], ready: null,
    allies: { struckable: () => [] }, spawnGlow() {}, popup() {}, popupAtPlayer: s => said.push(s), slipHurt() {}, areaMark() {}, beginPlayerAction: () => ({}), finishPlayerAction() {}, cancelReady() { this.ready = null; }, readyUsable(obj) { this.ready = { obj, kind: 'big', fx: new THREE.Group() }; return true; }, inDuel: () => false });
  // (whatever lands, lands: chance is the game's own and tested there)
  combat.applyEnemyHit = (e, obj, from, o) => { const v = combat.computeDamage(player, e.b, obj, o.mult); e.b.hp -= v; struck.push({ e, v, el: obj.damage.element_id }); if (e.b.hp <= 0) e.alive = false; if (!e.battle) e.battle = {}; return v; };
  // (where one looks, for the spells that are led: a test sets it)
  combat.readyAim = () => ({ point: at(look.x, look.y), dir: new THREE.Vector3(look.x - pc.fx, 0, look.y - pc.fy).normalize(), origin: rig.headWorld(new THREE.Vector3()) });
  G.combat = combat;
  const views = [], shown = [];
  const great = combat.great = new GreatSpells(combat, { view: () => { const v = { update: (dt, live) => shown.push(live.map(s => s.form)), dispose() { v.gone = true; } }; views.push(v); return v; } });
  const enemy = (fx, fy, extra = {}) => { const e = { fx, fy, r: 0.3, hr: 0.3, h: 1.8, mesh: {}, alive: true, battle: {}, state: 'chase', timer: 0, knock: { x: 0, y: 0 }, b: battler(), drawBar() {}, ...extra };
    e.worldPos = out => out.set((e.fx + 0.5) * T, e.lift || 0, (e.fy + 0.5) * T); combat.enemies.push(e); return e; };
  const go = (s, paused = false, each = null) => { for (let k = 0; k < Math.round(s / 0.05); k++) { each?.(k); great.update(0.05, paused); } };
  const at = (x, y) => new THREE.Vector3((x + 0.5) * T, 0, (y + 0.5) * T);
  // a skill of the game's kind, and one let go at a place (or at someone)
  const skill = (id, extra = {}) => { const { damage, ...rest } = extra; return ($data.skills[id] = { id, name: `s${id}`, note: '', scope: 1, repeats: 1, hit_type: 2, mp_cost: 20, tp_cost: 0, occasion: 0, stype_id: 1, effects: [], animation_id: 0, success_rate: 100, tp_gain: 0, ...rest, damage: { type: 1, element_id: 0, formula: '100', variance: 0, critical: false, ...damage } }); };
  const cast = (obj, x, y, { enemy: e = null, foes = null, hold = 0 } = {}) => great.cast(obj, { from: rig.headWorld(new THREE.Vector3()), aim: { point: at(x, y), dir: at(x, y).sub(rig.headWorld(new THREE.Vector3())), enemy: e }, foes, hold });
  return { great, combat, player, pc, map, enemy, go, cast, skill, at, said, struck, views, rig, look, shown };
}
export const HALL = Array.from({ length: 13 }, (_, y) => (y === 0 || y === 12 ? '#'.repeat(20) : `#${'.'.repeat(18)}#`));
