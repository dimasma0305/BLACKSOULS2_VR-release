// The sandbox: a place of its own to play with magic in (world/sandbox-map.js), apart from the story. One goes there from
// the title or from Mod tools with a copy of one's character that knows every spell, and comes back to the very spot one
// left. Nothing done there reaches the story: while it is open no save is written, no achievement counts, no way leads to
// another map, and a fall only puts one back at the start. All the magic that changes the world is on there, whatever the
// settings say (magicOn in core/globals.js). Not in co-op.
import { G } from '../core/globals.js';
import { $data, addOwnMap, dropOwnMap } from '../data/data.js';
import { resolveImage } from '../data/assets.js';
import { tr } from '../ui/i18n.js';
import { GameState } from './state.js';
import { normalizeMoveSpeed } from './movement-speed.js';
import { SANDBOX_MAP, SANDBOX_SHEETS, sandboxField, sandboxNote } from '../world/sandbox-map.js';
import { BUILDINGS, BUILDING_KINDS } from '../world/stones.js';
import { WEIGHT } from '../world/debris.js';
import { cheatOf } from '../game/skill-library.js';
import { greatForm } from './skilljudge.js';
import { StoneWorks } from '../combat/stoneworks.js';

const LEVEL = 50, FIRST_LOOK = 8;                      // a character made for it alone: its level, and who (by number)
export const CROWDS = [1, 3, 5];
// how light everything is in a dream; how many waves' monsters, and the rest between
const DREAM = 0.28, REST = 4, MOST = 14;
export const waveSize = n => Math.min(MOST, 2 + n);
// which of the monsters (the weakest first) come in wave n: from ever further up, a few kinds at once
export function waveMonsters(list, n, random = Math.random) {
  const top = Math.min(list.length, 2 + Math.ceil(n * 1.5)), low = Math.max(0, top - 6);
  return Array.from({ length: waveSize(n) }, () => list[low + Math.floor(random() * (top - low))]?.id).filter(Boolean);
}

// every skill a class or an item teaches, and those worn things grant: by the database's own numbers
export function everySkill(data = $data) {
  const ids = new Set();
  for (const c of data.classes || []) for (const l of c?.learnings || []) ids.add(l.skill_id);
  for (const it of data.items || []) for (const e of it?.effects || []) if (e.code === 43) ids.add(e.data_id);
  for (const list of [data.weapons, data.armors]) for (const it of list || []) for (const f of it?.features || []) if (f.code === 43) ids.add(f.data_id);
  return [...ids].filter(id => data.skills?.[id]?.name).sort((a, b) => a - b);
}
// the game's spells: what is cast (by magic, or for the good of someone) and costs MP - its enemies' too. Not the arts of a weapon
export function everySpell(data = $data) {
  return (data.skills || []).filter(s => s?.id > 7 && String(s.name || '').trim() && s.stype_id > 0 && s.scope > 0 && s.occasion !== 3 && s.mp_cost > 0 && !(s.required_wtype_id1 > 0) && (s.hit_type === 2 || s.scope >= 7)).map(s => s.id);
}
// what lies in the quick slots the first time: one spell of each kind there is, the greatest of it
// (of those that heal: one that truly does)
export function firstSpells(data = $data, form = id => greatFormOf(data.skills[id])) {
  const best = new Map(), rank = id => data.skills[id].mp_cost + (data.skills[id].damage?.type === 3 ? 1000 : 0), all = everySpell(data);
  for (const id of all) { const f = form(id); if (f && !(rank(best.get(f) ?? id) > rank(id))) best.set(f, id); }
  const order = ['hole', 'tornado', 'inferno', 'stars', 'thunder', 'glacier', 'moon', 'beam', 'rain', 'swarm', 'breath', 'nova', 'pillar', 'cleanse'];
  return [...best].filter(([f]) => order.includes(f)).sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0])).map(([, id]) => id).slice(0, 7).concat(best.get('garden') || []).filter((id, i, l) => l.indexOf(id) === i).slice(0, 8);
}
const greatFormOf = s => greatForm(s) || G.combat?.great?.form(s) || null;
// the monsters that have a name and a picture, one of each, the weakest first
export function everyMonster(data = $data, has = name => !!resolveImage('Graphics/Battlers', name)) {
  const seen = new Set(), out = [];
  for (const e of data.enemies || []) {
    const name = String(e?.name || '').replace(/\\[A-Za-z]+\[[^\]]*\]/g, '').trim(), look = `${name}|${e?.battler_name}`;
    if (!name || !e.battler_name || seen.has(look) || !has(e.battler_name)) continue;
    seen.add(look); out.push({ id: e.id, name, hp: e.params?.data?.[0] ?? e.params?.[0] ?? 0 });
  }
  return out.sort((a, b) => a.hp - b.hp || a.id - b.id);
}

// a copy of a story state fit for the sandbox: who one is and what one owns, none of what has happened
export function sandboxState(from) {
  const st = GameState.fromJSON(JSON.parse(JSON.stringify(from.toJSON())));
  st.switches = []; st.selfSwitches = new Map(); st.importedFrom = null;
  Object.assign(st.system, { saveDisabled: true, menuDisabled: false, encounterDisabled: false, formationDisabled: false, timer: { working: false, count: 0 }, stateTimers: {}, stealthSteps: 0, steamAchievements: [] });
  // (its own actors: party.members() are those of the game being played)
  const own = st.party.actors.map(id => st.actor(id)).filter(Boolean);
  for (const id of new Set([...everySkill(), ...everySpell()])) own[0]?.learnSkill(id);
  for (const m of own) m.clearStates();
  return st;
}
// for someone with no save yet
export function freshState() {
  const st = new GameState();
  st.newGame();
  const id = $data.actors[FIRST_LOOK]?.name !== undefined && $data.actors[FIRST_LOOK]?.character_name ? FIRST_LOOK : st.party.actors[0];
  st.party.actors = [id];
  const a = st.actor(id);
  if (a.level < LEVEL) a.changeLevel(LEVEL);
  a.name ||= tr('여행자');
  return st;
}

export class Sandbox {
  constructor({ works = combat => new StoneWorks(combat), has = name => !!resolveImage('Graphics/Tilesets', name) } = {}) {
    this.has = has;
    this.active = false; this.home = null; this.works = null; this.makeWorks = works;
    this.freeMagic = true; this.still = false; this.crowd = 1; this.sky = { time: 'day', weather: 'none' }; this.field = null;
    this.dream = false; this.weight = 1; this.wave = null; this.state = null; this.told = '';
    this.last = 0; this.back = 0; this.fired = 0; this.aimed = null;
  }
  // ---- what the rest of the game asks --------------------------------------------------------------------
  // magic costs its caster nothing
  free(battler = null) { return this.active && this.freeMagic && (!battler || !!G.state?.party?.members().includes(battler)); }
  // a way to a map that is not the sandbox leads nowhere from in here
  refuses(mapId) {
    if (!this.active || mapId === SANDBOX_MAP) return false;
    G.ui?.toast?.(tr('샌드박스에서는 다른 곳으로 갈 수 없습니다'));
    return true;
  }
  // why one cannot go there now ('' : one can)
  reason() {
    if (SANDBOX_SHEETS.some(n => n && !this.has(n))) return tr('게임의 야외 타일 그림을 찾지 못했습니다');
    if (G.coop?.active || G.coop?.phantom || G.coop?.role) return tr('협동 플레이에서는 쓸 수 없습니다');
    if (!G.state) return '';
    const m = G.map, c = G.combat;
    if (!m?.grid || m.transferring || m.interpreter?.running() || m.reservedCommon?.length || c?.inCombat || c?.playerDead || G.terrain?.set || G.state.system.menuDisabled) return tr('지금은 갈 수 없습니다 · 이야기나 전투가 끝난 뒤에 열 수 있습니다');
    return '';
  }

  // ---- in and out ----------------------------------------------------------------------------------------
  // from: whose character goes (the title: a save's, or a new one); without it the game being played, which waits
  enter(from = null) {
    if (this.active || this.reason()) return false;
    const story = G.state, pc = G.map?.playerChar;
    if (!story && !from) return false;
    if (story) {
      G.combat.reset();
      this.home = { state: story, mapId: G.map.mapId, x: pc.x, y: pc.y, dir: pc.direction || 2, moveSpeed: normalizeMoveSpeed(pc.moveSpeed), sound: G.audio?.snapshot?.() };
      this.quiet();
    } else this.home = null;
    const st = sandboxState(story || from);
    this.sky = { time: 'day', weather: 'none' }; this.still = false;
    this.lay();
    this.active = true; this.state = st; this.wave = null; this.dream = false; this.weigh(null);
    st.quickSlots = this.slots();
    const [x, y, dir] = this.field.start;
    G.enterWorld(st, { mapId: SANDBOX_MAP, x, y, dir, moveSpeed: 4 });
    return true;
  }
  // what one had in the quick slots here last time (the story's own are the story's)
  slots() {
    const kept = Array.isArray(G.settings?.sandboxSlots) ? G.settings.sandboxSlots.filter(e => e === null || e?.kind === 'item' || e?.kind === 'macro' || e?.kind === 'cheat' && !!cheatOf(e.id) || e?.kind !== 'cheat' && $data.skills?.[e?.id]) : null;
    const list = (kept?.some(Boolean) ? kept : firstSpells().map(id => ({ kind: 'skill', id }))).slice(0, 8);
    while (list.length < 8) list.push(null);
    return list.map(e => e && { ...e });
  }
  quiet() { G.map.interpreter?.clear(); G.map.reservedCommon = []; }
  lay() { this.field = sandboxField(this.sky); addOwnMap(SANDBOX_MAP, this.field.map, tr('샌드박스')); }
  // back to the story where one left it - or, come from the title, to the title
  leave() {
    if (!this.active) return false;
    const h = this.home;
    G.combat.reset({ keepState: true });
    this.quiet();
    this.drop();
    if (!h) { G.returnToTitle(); return true; }
    G.enterWorld(h.state, { mapId: h.mapId, x: h.x, y: h.y, dir: h.dir, moveSpeed: h.moveSpeed });
    if (h.sound) G.audio?.restore?.(h.sound);
    return true;
  }
  // it is over, wherever one goes from here (leave; another save loaded; the title)
  drop() {
    if (this.active && this.state?.quickSlots && G.settings) { G.settings.sandboxSlots = this.state.quickSlots.map(e => e && { kind: e.kind, id: e.id }); G.saveSettings?.(); }
    this.state = null; this.wave = null; this.dream = false; this.weigh(null); this.say(null); this.last = this.back = 0; this.aimed = null;
    this.active = false; this.home = null; this.field = null;
    this.works?.dispose(); this.works = null;
    dropOwnMap(SANDBOX_MAP);
  }

  // ---- the place -----------------------------------------------------------------------------------------
  // the field has just been loaded (main.js): its buildings go up
  onMap() {
    this.works?.dispose(); this.works = null;
    if (!this.active || G.map.mapId !== SANDBOX_MAP) return;
    this.mend();
    this.works = this.makeWorks(G.combat);
    for (const w of this.field.works) this.works.build(w.kind, w.x, w.y);
  }
  // all as it was at first: everything whole, no monsters, oneself well and at the start
  reset() {
    if (!this.active || G.map.transferring) return false;
    this.quiet(); this.mend(); this.lay(); this.wave = null; this.weigh(null);
    G.combat.reset({ keepState: true });
    const [x, y, dir] = this.field.start;
    G.map.mapId = -1;
    G.map.reserveTransfer(SANDBOX_MAP, x, y, dir, 0);
    return true;
  }
  mend() {
    for (const m of G.state.party.members()) { m.recoverAll(); m.tp = 100; }
    G.state.system.stateTimers = {};
  }
  // beaten here: up again at the start
  fall() {
    if (this.wave) this.endWaves();
    this.mend();
    G.combat.playerDead = false; G.combat.deathHandled = false;
    const [x, y, dir] = this.field.start;
    this.quiet();
    G.player.endAir?.(); G.player.teleportTo(x, y, dir);
    G.player.invuln = Math.max(G.player.invuln || 0, 3);
    G.ui?.toast?.(tr('쓰러졌습니다 · 시작한 곳에서 다시 일어납니다'));
  }
  // all that was broken, burnt, frozen or dug whole again, at once and wherever one stands
  whole() {
    const c = G.combat;
    c.breakables?.restore(-Infinity); c.breach?.undo(-Infinity, []); this.works?.restore(-Infinity); c.groundMagic?.field?.clear(); c.breach?.chunks?.clear();
    for (const b of [c.breakables?.debris, c.breach?.debris, this.works?.debris].filter(Boolean)) b.pull({ x: 0, y: 0, z: 0 }, 1e5, 0, 0, { eat: 1e5 });      // (what lies about, swept up)
    this.mend();
    G.audio?.playSe?.(G.seAt('Saint3', 80, 120));
  }
  // how much things weigh, and oneself: k, or null for what it is here
  weigh(k) { this.weight = WEIGHT.k = k ?? (this.active && this.dream ? DREAM : 1); }
  setDream(on) { this.dream = on; this.weigh(null); }
  setSky(change) {
    Object.assign(this.sky, change);
    if (!this.active || G.map.mapId !== SANDBOX_MAP) return;
    G.map.map.note = sandboxNote(this.sky);
    G.relight?.();
  }

  // ---- things to try magic on ----------------------------------------------------------------------------
  call(enemyId, n = this.crowd) {
    if (!this.active || !$data.enemies[enemyId] || G.combat.playerDead) return null;
    if (G.combat.enemies.filter(e => e.alive).length + n > 24) { G.ui?.toast?.(tr('몬스터가 너무 많습니다')); return null; }
    return this.send(Array(n).fill(enemyId));
  }
  send(ids) {
    const members = ids.map((id, i) => ({ enemy_id: id, x: 100 + i * 60, y: 200, hidden: false }));
    return G.combat.startBattle({ troop: { id: 0, name: '', members, pages: [] }, troopId: 0, canEscape: false, canLose: true, event: null, interpreter: null });
  }
  monsters() { return G.combat.enemies.filter(e => e.alive && !e.hidden).length; }
  dismiss() { for (const b of G.combat.battles) if (!b.done) b.finish(1); }
  // ---- waves: each more and stronger than the last, till one falls -------------------------------------------
  startWaves() { this.dismiss(); this.still = false; this.wave = { n: 0, wait: 1.5, list: everyMonster() }; if (!this.wave.list.length) this.wave = null; return !!this.wave; }
  endWaves() {
    const n = Math.max(0, this.wave.n - 1), best = G.settings?.sandboxBest || 0;
    this.wave = null;
    if (n > best && G.settings) { G.settings.sandboxBest = n; G.saveSettings?.(); }
    G.ui?.toast?.(tr('버틴 물결: {n} · 최고 기록: {best}', { n, best: Math.max(n, best) }), 0, '#ffd980', 6);
  }
  waves(dt) {
    const w = this.wave;
    if (this.monsters() > 0) return;
    if (w.n && !w.clear) { w.clear = true; w.wait = REST; this.mend(); }
    if ((w.wait -= dt) > 0) return;
    w.n++; w.clear = false;
    G.ui?.toast?.(tr('{n}번째 물결', { n: w.n }), 0, '#ffb080', 4);
    G.audio?.playSe?.(G.seAt('Bell3', 80, 80));
    if (!this.send(waveMonsters(w.list, w.n))) this.wave = null;
  }

  // a handful of buildings all over the place
  town(n = 6, random = Math.random) {
    let up = 0;
    const { width, height } = this.field.map, pc = G.map.playerChar;
    for (let k = 0; k < 260 && up < n; k++) {
      const kind = BUILDING_KINDS[Math.floor(random() * BUILDING_KINDS.length)], [w, h] = BUILDINGS[kind].size, x = 2 + Math.floor(random() * (width - w - 4)), y = 2 + Math.floor(random() * (height - h - 4));
      if (pc.fx > x - 2 && pc.fx < x + w + 1 && pc.fy > y - 2 && pc.fy < y + h + 1) continue;
      if (this.works?.fits(kind, x, y) && this.works.build(kind, x, y)) up++;
    }
    if (up) G.audio?.playSe?.(G.seAt('Earth3', 90, 90)); else G.ui?.toast?.(tr('여기에는 지을 자리가 없습니다'));
    return up;
  }
  // a building a few steps off, where one looks
  raise(kind) {
    const f = G.player.forward2D(), pc = G.map.playerChar, [w, h] = BUILDINGS[kind].size;
    for (let d = 3; d <= 11; d += 0.5) {
      const x = Math.round(pc.fx + f.x * (d + w / 2) - (w - 1) / 2), y = Math.round(pc.fy + f.z * (d + h / 2) - (h - 1) / 2);
      if (this.works?.fits(kind, x, y) && this.works.build(kind, x, y)) {
        G.audio?.playSe?.(G.seAt('Earth3', 80, 110));
        return true;
      }
    }
    G.ui?.toast?.(tr('여기에는 지을 자리가 없습니다'));
    return false;
  }

  // ---- at hand: the wheel changes the spell, G makes all whole, V lightens everything (PC); a spell let go comes back
  // into the hand, till one puts it away -----------------------------------------------------------------------
  keys(dt) {
    // (a cheat spell in the hand: it stays there and turns its own pages - cheat-magic.js)
    const cheat = G.combat.ready?.kind === 'cheat';
    if (cheat) this.last = this.back = 0;
    const input = G.input, c = G.combat, held = c.ready?.kind === 'skill' ? c.ready.obj : null;
    if (held) { this.last = held.id; this.fired = c.readyFired || 0; this.back = 0; }
    // (let go, not put away)
    else if (this.last && (c.readyFired || 0) !== this.fired) { this.fired = c.readyFired || 0; this.back = 0.35; }
    if (!input?.keyPressed || G.ui?.menuOpen || G.ui?.msg || input.typing?.()) return;
    if (this.back > 0 && (this.back -= dt) <= 0 && !c.ready && !c.held) c.useQuickEntry({ kind: 'skill', id: this.last });
    if (cheat) this.told = ''; else this.say(held);
    if (G.vr) return;
    if (input.keyPressed('KeyG')) { this.whole(); G.ui?.toast?.(tr('모든 것이 처음 그대로입니다')); }
    if (input.keyPressed('KeyV')) { this.setDream(!this.dream); G.ui?.toast?.(tr(this.dream ? '꿈속처럼 가벼워집니다' : '무게가 돌아옵니다')); }
    const turn = cheat ? 0 : Math.sign(input.mouse?.wheel || 0);
    if (turn) { input.mouse.wheel = 0; this.pick(turn); }
  }
  // the next of the game's spells, or the one before, into the hand
  pick(turn) {
    const c = G.combat, ids = this.aimed ||= everySpell().filter(id => $data.skills[id].scope <= 6), i = ids.indexOf(c.ready?.obj.id ?? this.last);
    if (!ids.length || c.quick?.isOpen) return;
    c.useQuickEntry({ kind: 'skill', id: ids[((i < 0 ? (turn > 0 ? -1 : 0) : i) + turn + ids.length) % ids.length] });
  }
  say(skill) {
    const name = String(skill?.name || '').replace(/\\[A-Za-z]+\[[^\]]*\]/g, '').trim(), text = name && [name, G.combat.great?.goes(skill) ? tr(G.vr ? '트리거를 누르고 있으면 커집니다' : '누르고 있으면 커집니다') : '', G.vr ? '' : tr('휠: 다음 마법')].filter(Boolean).join(' · ');
    if (text !== this.told) { this.told = text; G.ui?.setHint?.(text || null); }
  }

  update(dt, paused) {
    if (!this.active || G.map?.mapId !== SANDBOX_MAP) return;
    const flow = G.combat.cheat?.flow ?? 1;
    this.works?.update(dt * flow, paused || flow <= 0);
    if (!paused && !G.combat.playerDead) { if (this.wave) this.waves(dt * flow); this.keys(dt); }
    if (this.freeMagic && !G.combat.playerDead) for (const m of G.state.party.members()) { if (m.hp > 0) { m.mp = m.mmp; m.tp = 100; } }
  }
}
