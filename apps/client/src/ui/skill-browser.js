import * as THREE from 'three';
import { G } from '../core/globals.js';
import { $data } from '../data/data.js';
import { tr } from './i18n.js';
import { skillCostText } from './skill-cost.js';
import { withMenuSkillPreview } from '../combat/menu-weapon-skills.js';
import { CHEATS, cheatOf } from '../game/skill-library.js';
import { spellRow } from './cheat-menu.js';
import { hudFont } from './desktop-hud.js';
import { inkPanel, focusBand } from './gilded.js';

export const SKILL_TABS = ['favorites', 'all', 'cheats', 'weapon', 'attack', 'healing', 'buffs', 'debuffs'];
const LABELS = ['즐겨찾기', '전체', '치트 마법', '무기 기술', '공격', '회복', '강화', '약화'];
const positiveId = id => Number.isSafeInteger(id) && id > 0 && id <= 1_000_000;
const browserId = id => positiveId(id) || !!cheatOf(id);
export function skillBrowserPreferences(value) {
  const source = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const favorites = [...new Set((Array.isArray(source.favorites) ? source.favorites : [])
    .filter(id => positiveId(id) ? $data.skills?.[id] : cheatOf(id)))].slice(0, 256)
    .sort((a, b) => typeof a === 'number' && typeof b === 'number' ? a - b : Number(positiveId(b)) - Number(positiveId(a)));
  return { favorites, tab: SKILL_TABS.includes(source.tab) ? source.tab : favorites.length ? 'favorites' : 'all',
    query: typeof source.query === 'string' ? [...source.query].slice(0, 120).join('') : '', selectedId: browserId(source.selectedId) ? source.selectedId : 0 };
}
export function skillCategories(skill, combat, actor) {
  const enemy = skill.scope >= 1 && skill.scope <= 6, effects = skill.effects || [], damage = skill.damage?.type || 0;
  const categories = ['all'];
  const granted = actor?.weapons?.().some(weapon => (weapon?.features || []).some(feature => feature.code === 43 && feature.data_id === skill.id));
  if (combat?.isWeaponArt?.(skill) || granted || skill.required_wtype_id1 > 0 || skill.required_wtype_id2 > 0) categories.push('weapon');
  if (enemy && [1, 2, 5, 6].includes(damage)) categories.push('attack');
  const healing = effects.some(e => e.code === 22 || [11, 12].includes(e.code) && (e.value1 > 0 || e.value2 > 0)
    || e.code === 21 && ($data.states?.[e.data_id]?.features || []).some(f => f.code === 22 && [7, 8].includes(f.data_id) && f.value > 0));
  if (!enemy && ([3, 4].includes(damage) || healing)) categories.push('healing');
  if (!enemy && effects.some(e => [21, 22, 31, 33, 34].includes(e.code))) categories.push('buffs');
  if (enemy && effects.some(e => [21, 32, 33].includes(e.code))) categories.push('debuffs');
  return categories;
}
const normalized = text => String(text).normalize('NFKC').toLowerCase();
// Provenance is only presentation metadata. Combat independently rechecks bag
// ownership and equipment rules immediately before using a menu skill.
function sourceEquipment(actor) {
  const equipment = [];
  for (const kind of ['weapon', 'armor']) {
    const records = kind === 'weapon' ? $data.weapons : $data.armors;
    const eligible = item => !!item && (kind === 'weapon' || item.etype_id === 1);
    for (const item of kind === 'weapon' ? actor.weapons?.() || [] : actor.armors?.() || []) if (eligible(item)) equipment.push([kind, item]);
    for (const [id, count] of G.state?.party?.[kind === 'weapon' ? 'weapons' : 'armors'] || []) {
      if (Number.isFinite(count) && count > 0 && eligible(records?.[id])) equipment.push([kind, records[id]]);
    }
  }
  const sources = new Map();
  for (const item of new Map(equipment.map(([kind, item]) => [`${kind}:${item.id}`, item])).values()) {
    for (const feature of item.features || []) if (feature.code === 43) {
      const list = sources.get(feature.data_id) || [];
      if (!list.includes(item)) list.push(item);
      sources.set(feature.data_id, list);
    }
  }
  return sources;
}

export function paintSkillPanel(ctx, canvas) {
  const { width, height } = canvas;
  inkPanel(ctx, 0, 0, width, height);
}

export class SkillBrowser {
  constructor({ grid, ui, font, drawIcon, fitLabel, clean = String, assetRevision = () => 0 }) {
    Object.assign(this, { grid, ui, font, drawIcon, fitLabel, clean, assetRevision });
    grid.skillBrowser = this; this.session = null; this.searchInput = null; this.composing = false; this.blocked = false;
  }
  get active() { return !!this.session && this.session.mode === 'browser' && this.owns(); }
  get selectedId() { return this.grid.items?.[this.grid.index]?.id || 0; }
  owns() {
    const s = this.session, actor = G.state?.party?.leader();
    return !!s && s.state === G.state && s.map === G.map && s.mapId === G.map?.mapId && s.actor === actor
      && this.ui.menuOpen && this.ui.menuSection === 'skills' && !G.map?.transferring && !G.combat?.playerDead
      && !(actor.hp <= 0 && !actor.stateResist?.(1));
  }
  open({ selectedId } = {}) {
    const actor = G.state?.party?.leader(); if (!actor) return;
    if (!this.owns()) {
      this.close();
      const stored = G.settings?.skillBrowser?.[String(actor.id)];
      this.session = { actor, state: G.state, map: G.map, mapId: G.map?.mapId, prefs: skillBrowserPreferences(stored),
        original: { gridTop: this.grid.gridTop, cellH: this.grid.cellH, cols: this.grid.cols, rows: this.grid.rows,
          width: this.grid.panel.canvas.width, height: this.grid.panel.canvas.height, widthM: this.grid.panel.widthM,
          position: this.grid.panel.mesh.position.clone() }, mode: 'browser' };
    }
    this.blocked = false;
    this.session.mode = 'browser'; this.session.tabs = [{ label: tr('스킬'), items: [] }];
    this.grid.open(tr('스킬'), this.session.tabs, { tab: 0, index: 0,
      onSelect: () => this.useSelected(), onCancel: () => { this.close(); this.grid.close(); this.ui.reopenMain('skills'); } });
    if (browserId(selectedId)) this.session.prefs.selectedId = selectedId;
    this.rebuild(true); this.drawKey = null;
  }
  close() {
    const session = this.session; this.session = null; this.chain = null; this.hover = undefined; this.blurSearch();
    if (session && this.grid.tabs === session.tabs) {
      this.grid.gridTop = session.original.gridTop; this.grid.cellH = session.original.cellH;
      this.grid.cols = session.original.cols; this.grid.rows = session.original.rows;
      this.grid.panel.resize(session.original.width, session.original.height, session.original.widthM);
      this.grid.panel.mesh.position.copy(session.original.position);
      this.grid.hover = undefined; this.grid.scrollbar?.reset();
    }
  }
  suspend() { if (this.session) this.session.mode = 'assignment'; this.blurSearch(); }
  save() {
    if (!this.owns() || !positiveId(this.session.actor.id)) return;
    const saved = {}, old = G.settings?.skillBrowser;
    if (old && typeof old === 'object' && !Array.isArray(old)) for (const key of Object.keys(old).slice(0, 128)) {
      if (/^[1-9]\d{0,5}$/.test(key)) saved[key] = skillBrowserPreferences(old[key]);
    }
    saved[String(this.session.actor.id)] = skillBrowserPreferences(this.session.prefs);
    G.settings ||= {}; G.settings.skillBrowser = saved; G.saveSettings?.();
  }
  rows() {
    const { tab, query, favorites } = this.session.prefs;
    const rows = tab === 'cheats' ? [] : withMenuSkillPreview(this.session.actor, G.state?.party, () => this.previewRows());
    // Keep spell prices outside the temporary weapon preview. String spell
    // IDs never enter the native database or its Bonus Action queue.
    if (G.combat?.cheat && ['all', 'cheats', 'favorites'].includes(tab)) {
      const needle = normalized(query.trim());
      if (needle) this.spellIndex ||= new Map(CHEATS.map(c => [c.id,
        normalized([tr(c.name), tr(c.desc), tr(c.how), tr('치트 마법')].join('\n'))]));
      for (const c of CHEATS) {
        const favorite = favorites.includes(c.id);
        if (tab === 'favorites' && !favorite) continue;
        if (needle && !this.spellIndex.get(c.id).includes(needle)) continue;
        rows.push({ ...spellRow(c, this.chain), favorite });
      }
      if (favorites.length) rows.sort((a, b) => Number(b.favorite) - Number(a.favorite));
    }
    const slots = G.state.quickSlots;
    if (Array.isArray(slots)) for (const row of rows) {
      row.slot = slots.findIndex(e => e?.kind === (row.kind || 'skill') && e.id === row.id) + 1;
    }
    return rows;
  }
  previewRows() {
    const s = this.session, query = normalized(s.prefs.query.trim());
    const favorites = new Set(s.prefs.favorites);
    const known = new Set(s.actor.allSkills().map(skill => skill.id));
    const provenance = sourceEquipment(s.actor);
    const skills = G.combat?.menuSkills?.(s.actor) || s.actor.allSkills();
    return [...new Map(skills.filter(Boolean).map(skill => [skill.id, skill])).values()]
      .map(skill => {
        const status = this.status(skill), sources = [...(provenance.get(skill.id) || [])];
        if (status?.weapon && !sources.includes(status.weapon)) sources.push(status.weapon);
        return { skill, status, sources };
      })
      .filter(({ skill, status, sources }) => (s.prefs.tab === 'favorites' ? favorites.has(skill.id)
        : s.prefs.tab === 'weapon' && (status?.weapon || sources.length) || skillCategories(skill, G.combat, s.actor).includes(s.prefs.tab))
        && (!query || normalized(this.clean(`${skill.name}\n${skill.description || ''}\n${sources.map(weapon => weapon.name).join('\n')}`)).includes(query)))
      .sort((a, b) => Number(favorites.has(b.skill.id)) - Number(favorites.has(a.skill.id)) || a.skill.id - b.skill.id)
      .map(({ skill, status }) => {
        const effective = status?.skill || skill;
        const cost = skillCostText(s.actor, skill, status);
        const cooldown = G.combat?.skillCooling?.(effective) || 0;
        const reason = status?.reason || (cooldown > 0 ? tr('재사용 대기 {s}초', { s: cooldown.toFixed(1) }) : tr('사용 가능'));
        return { id: skill.id, text: skill.name, desc: skill.description, icon: skill.icon_index, enabled: true,
          available: !!status?.ok && !cooldown, favorite: favorites.has(skill.id), cost, reason,
          queueable: this.canQueue(effective),
          weapon: status?.weapon ? { id: status.weapon.id, name: status.weapon.name, icon: status.weapon.icon_index || 0 } : null,
          requiresSwap: !!status?.requiresSwap, borrowed: !known.has(skill.id) };
      });
  }
  status(skill) {
    const combat = G.combat, status = combat?.menuSkillUseStatus ? combat.menuSkillUseStatus(skill) : combat?.skillUseStatus?.(skill);
    if (!status?.ok) return status;
    if (this.chain?.released) return { ...status, ok: false, reason: tr('예약한 스킬을 사용하고 있습니다') };
    const effective = status.skill || skill, eligible = !!combat.bonusSkillEligible?.(effective, 'skill');
    const special = effective.id === 12 || combat.isBreakSkill?.(effective);
    if (this.chain?.queued > 0 && !this.canQueue(effective)) return { ...status, ok: false, reason: tr('이 스킬은 연속 사용에 추가할 수 없습니다') };
    if (this.canQueue(effective)) return this.chain.queued >= this.chain.capacity
      ? { ...status, ok: false, reason: tr('예약이 가득 찼습니다') } : status;
    const gated = !special && (eligible || combat.bonusFighting?.() || effective.scope >= 1 && effective.scope <= 6);
    if (gated && combat.playerActionReady && !combat.playerActionReady(eligible)) {
      const seconds = Math.max(0, (combat.playerActiveUntil || 0) - G.time, (combat.playerRecoveryUntil || 0) - G.time);
      return { ...status, ok: false, reason: tr('재사용 대기 {s}초', { s: seconds.toFixed(1) }) };
    }
    return status;
  }
  readChain() {
    const combat = G.combat, native = combat?.menuSkillChainStatus?.();
    const raw = native || combat?.bonusStatus?.();
    const remaining = raw?.remaining ?? raw?.count;
    if (!Number.isSafeInteger(remaining) || remaining < 0) return null;
    const skills = (Array.isArray(raw.skills) ? raw.skills : []).filter(skill => positiveId(skill?.id))
      .map(skill => ({ id: skill.id, name: String(skill.name || $data.skills?.[skill.id]?.name || ''),
        icon: Number.isSafeInteger(skill.icon) && skill.icon > 0 ? skill.icon : 0 }));
    const queued = Number.isSafeInteger(raw.queued) && raw.queued >= 0 ? raw.queued : skills.length;
    if (!remaining && !queued) return null;
    const capacity = Number.isSafeInteger(raw.capacity) && raw.capacity >= 0 ? raw.capacity : remaining;
    const fallback = Number.isSafeInteger(raw.icon) && raw.icon > 0 ? 0 : combat?.playerAttackSkill?.(this.session.actor)?.icon_index;
    const icon = Number.isSafeInteger(raw.icon) && raw.icon > 0 ? raw.icon : Number.isSafeInteger(fallback) && fallback > 0 ? fallback : 0;
    const seconds = value => Number.isFinite(value) ? Math.ceil(Math.max(0, value - 1e-9) * 10) / 10 : 0;
    return { remaining, queued, capacity, icon, skills, released: !!raw.released,
      planning: !!native && typeof combat.queueMenuSkill === 'function', ready: !!raw.ready,
      activeRemaining: seconds(raw.activeRemaining), recoveryRemaining: seconds(raw.recoveryRemaining) };
  }
  canQueue(skill) {
    return !!this.chain?.planning && !this.chain.released && this.chain.remaining > 0
      && skill?.id !== 12 && !G.combat?.isBreakSkill?.(skill) && !!G.combat?.bonusSkillEligible?.(skill, 'skill');
  }
  editChain(removeLast = false) {
    if (!this.active || !this.chain?.queued || this.chain.released) return;
    if (removeLast) G.combat?.removeMenuSkill?.(); else G.combat?.clearMenuSkillChain?.();
    this.rebuild(true); this.draw();
  }
  castChain() {
    if (!this.active || !this.chain?.planning || !this.chain.queued || this.chain.released
      || this.chain.queued > this.chain.capacity) return false;
    const used = !!this.ui.castSkillChain?.();
    if (this.active) { this.rebuild(true); this.draw(); }
    return used;
  }
  get footerHeight() { return this.chain ? 260 : 140; }
  rebuild(force = false) {
    if (!this.active) return;
    this.chain = this.readChain();
    const rows = this.rows(), signature = JSON.stringify(rows);
    if (!force && signature === this.rowsKey) return;
    this.rowsKey = signature;
    const id = this.selectedId || this.session.prefs.selectedId;
    this.session.tabs[0].items = rows;
    this.grid.index = Math.max(0, rows.findIndex(row => row.id === id));
    this.grid.hover = this.hover = undefined; this.drawKey = null;
  }
  update({ positionSearch = true } = {}) {
    if (!this.session) return false;
    if (!this.owns()) { this.close(); return false; }
    if (this.session.mode !== 'browser') return true;
    if (this.grid.tabs !== this.session.tabs || !this.grid.visible) { this.close(); return false; }
    this.rebuild();
    const key = JSON.stringify([this.rowsKey, this.chain, this.grid.index, this.grid.top, this.session.prefs, G.vr,
      this.grid.panel.canvas.width, this.grid.panel.canvas.height, this.assetRevision()]);
    if (key !== this.drawKey) { this.drawKey = key; this.draw(); }
    if (positionSearch) this.positionSearch();
    return true;
  }
  setTab(tab) {
    if (!this.active || !SKILL_TABS.includes(tab) || tab === this.session.prefs.tab) return;
    this.session.prefs.selectedId = this.selectedId; this.session.prefs.tab = tab;
    this.grid.top = 0; this.rebuild(true); this.session.prefs.selectedId = this.selectedId; this.save(); this.draw();
  }
  setQuery(query) {
    if (!this.active) return;
    const value = [...String(query)].slice(0, 120).join('');
    if (value === this.session.prefs.query) return;
    this.session.prefs.query = value; this.grid.top = 0; this.rebuild(true); this.session.prefs.selectedId = this.selectedId;
    if (this.searchInput && !this.composing) this.searchInput.value = value;
    this.save(); this.draw();
  }
  rememberSelection() {
    if (this.selectedId === this.session.prefs.selectedId) return;
    this.session.prefs.selectedId = this.selectedId; this.save();
  }
  toggleFavorite() {
    if (!this.active || !this.selectedId) return;
    const prefs = this.session.prefs, id = this.selectedId;
    prefs.favorites = prefs.favorites.includes(id) ? prefs.favorites.filter(value => value !== id) : [...prefs.favorites, id].slice(0, 256);
    prefs.selectedId = id; this.rebuild(true); this.save(); this.draw();
  }
  assignSelected() {
    const id = this.selectedId; if (!this.active || !id) return;
    const spell = cheatOf(id);
    if (!spell && !this.session.actor.allSkills().some(skill => skill.id === id)) {
      const status = this.status($data.skills?.[id]);
      this.ui.toast(tr('자동 교체는 스킬 메뉴에서만 됩니다. 퀵슬롯에 등록하려면 먼저 이 장비를 장착하세요'), status?.weapon?.icon_index);
      G.audio?.playSystemSe(3); return;
    }
    this.rememberSelection(); this.suspend(); this.grid.close();
    this.ui.showQuickPicker({ kind: spell ? 'cheat' : 'skill', id }, () => { if (this.owns()) this.ui.showSkills(); });
  }
  useSelected() {
    if (!this.active || this.searchFocused()) return false;
    const spell = cheatOf(this.selectedId);
    if (spell) {
      this.rememberSelection();
      const row = spellRow(spell, this.readChain());
      if (!row.enabled) {
        G.audio?.playSystemSe(3); this.ui.toast(row.reason); this.update(); return false;
      }
      if (!G.combat.cheat.take(spell.id)) return false;
      this.ui.closeMenu();
      return true;
    }
    const skill = $data.skills?.[this.selectedId], combat = G.combat;
    if (!skill) return false;
    this.rememberSelection();
    this.chain = this.readChain();
    const status = this.status(skill);
    if (!status?.ok) {
      G.audio?.playSystemSe(3); this.ui.toast(status?.reason || tr('지금은 쓸 수 없는 스킬입니다')); this.update(); return false;
    }
    const used = this.canQueue(status.skill || skill) ? !!combat.queueMenuSkill(skill) : !!combat.useSkillFromMenu(skill);
    if (this.active) { this.rebuild(true); this.draw(); }
    return used;
  }
  searchFocused() { return !!this.searchInput && document.activeElement === this.searchInput; }
  // What was typed in the field is no command of the menu: the next look at the input is left out. (Not "this frame" by G.frame,
  // which stands still while a menu holds the game: the menu then never listened again.)
  flushSearchInput() {
    G.input?.keys?.clear(); G.input?.keysPrev?.clear(); G.input?.tapped?.clear();
    // (the click beside the field that leaves it is meant for what it hits)
    if (G.input?.mousePresses & 1) return;
    G.input?.releaseMouse?.(); this.blocked = true;
  }
  focusSearch() {
    if (!this.active || G.vr) return;
    if (!this.searchInput) {
      const field = this.searchInput = document.createElement('input'); field.type = 'text'; field.maxLength = 240;
      field.setAttribute?.('aria-label', tr('스킬 검색')); field.autocomplete = 'off'; field.spellcheck = false;
      Object.assign(field.style, { position: 'fixed', zIndex: '10002', boxSizing: 'border-box', background: '#111016', color: '#fff',
        border: '1px solid #b9aa84', outline: 'none', padding: '2px 8px', fontFamily: this.font, display: 'none' });
      field.oncompositionstart = () => { this.composing = true; };
      field.oncompositionend = () => { this.composing = false; this.imeCommit = true; this.setQuery(field.value); };
      field.oninput = () => { if (!this.composing) this.setQuery(field.value); };
      field.onkeydown = event => {
        event.stopPropagation();
        if (event.isComposing || this.composing || event.keyCode === 229) return;
        if (event.key === 'Enter' || event.key === 'Escape') { event.preventDefault(); this.blurSearch(); }
      };
      field.onkeyup = event => { event.stopPropagation(); this.imeCommit = false; this.flushSearchInput(); };
      field.onblur = () => { field.style.display = 'none'; this.flushSearchInput(); };
      document.body.appendChild(field);
    }
    this.searchInput.value = this.session.prefs.query; this.searchInput.style.display = 'block';
    this.searchInput.placeholder = tr('스킬 검색 (/)'); this.positionSearch(); G.input?.releaseMouse?.(); this.flushSearchInput(); this.searchInput.focus();
  }
  blurSearch() { if (this.searchInput) { this.searchInput.style.display = 'none'; this.searchInput.blur(); } this.composing = false; }
  positionSearch() {
    if (!this.searchInput || this.searchInput.style.display === 'none') return;
    if (!this.active || G.vr) { this.blurSearch(); return; }
    const camera = this.ui.camera, panel = this.grid.panel, rect = G.input.dom?.getBoundingClientRect?.();
    if (!camera || !rect) return;
    panel.mesh.updateWorldMatrix(true, false); camera.updateWorldMatrix(true, false);
    const project = (x, y) => panel.mesh.localToWorld(new THREE.Vector3((x / 640 - 0.5) * panel.widthM,
      (0.5 - y / panel.canvas.height) * panel.heightM, 0.001)).project(camera);
    const a = project(24, this.searchY), b = project(556, this.searchY + 36);
    Object.assign(this.searchInput.style, { left: `${(rect.left || 0) + (a.x + 1) * rect.width / 2}px`,
      top: `${(rect.top || 0) + (1 - a.y) * rect.height / 2}px`, width: `${Math.max(1, (b.x - a.x) * rect.width / 2)}px`,
      height: `${Math.max(24, (a.y - b.y) * rect.height / 2)}px`, fontSize: '18px' });
  }
  handleInput(ray) {
    if (!this.active) return false;
    if (this.searchFocused()) { this.blocked = false; return true; }
    if (this.blocked) { this.blocked = false; return true; }
    const input = G.input;
    if (input.cancel() || input.menu()) { this.grid.onCancel?.(); return true; }
    if (!G.vr && input.keyPressed?.('Slash')) { this.focusSearch(); return true; }
    if (!G.vr && input.keyPressed?.('KeyF')) { this.toggleFavorite(); return true; }
    if (!G.vr && input.keyPressed?.('KeyQ')) { this.assignSelected(); return true; }
    const uv = ray && this.grid.panel.hit(ray), x = uv && uv.x * 640, y = uv && (1 - uv.y) * this.grid.panel.canvas.height;
    let hover = -1;
    // Controller confirmation checks the ray target before accepting the trigger.
    if (uv) this.ui.pointerTarget = true;
    const click = !!(uv && (G.vr ? input.confirm() : input.mousePressed?.(0)));
    if (uv) {
      const compact = !!this.ui.skillProfile?.compact;
      if (compact && y >= 8 && y <= 40 && click) {
        if (x >= 160 && x <= 196) this.stepTab(-1);
        else if (x >= 584) this.stepTab(1);
        return true;
      }
      if (!compact && y >= 44 && y < 116) {
        const col = Math.floor((x - 20) / 150), row = y >= 80 ? 1 : 0, tab = row * 4 + col;
        if (col >= 0 && col < 4 && tab < SKILL_TABS.length && click) this.setTab(SKILL_TABS[tab]);
        if (click) return true;
      }
      if (y >= this.searchY && y <= this.searchY + 36) {
        if (click) { if (G.vr || x >= 560) this.setQuery(''); else this.focusSearch(); return true; }
      }
      const H = this.grid.panel.canvas.height;
      if (this.chain && y >= H - 192 && y <= H - 152 && click) {
        if (x >= 20 && x <= 210) this.editChain(true);
        else if (x >= 220 && x <= 348) this.editChain();
        else if (x >= 358 && x <= 620) this.castChain();
        return true;
      }
      if (y >= this.grid.panel.canvas.height - 52) {
        if (click) {
          if (x >= 20 && x <= 209) this.toggleFavorite();
          else if (x >= 218 && x <= 411) this.useSelected();
          else if (x >= 420 && x <= 620) this.assignSelected();
          return true;
        }
      }
    }
    const scroll = this.grid.scrollbar?.update(ray, top => this.grid.scrollTo(top));
    if (scroll?.changed) { this.rememberSelection(); this.draw(); }
    if (scroll?.handled) return true;
    const dy = input.navY(), dx = input.navX();
    if (dx) { this.stepTab(dx); return true; }
    if (dy && this.grid.items.length) { this.grid.index = Math.max(0, Math.min(this.grid.items.length - 1, this.grid.index + dy)); this.rememberSelection(); this.draw(); }
    if (uv && !scroll?.over && x >= 20 && x < 594 && y >= this.grid.gridTop) {
      const row = Math.floor((y - this.grid.gridTop) / this.grid.cellH);
      if (row >= 0 && row < this.grid.rows && this.grid.items[this.grid.top + row]) hover = this.grid.top + row;
    }
    const moved = this.hover !== undefined && this.hover !== hover;
    if (hover >= 0 && (moved || click)) {
      this.grid.index = hover;
      if (click && x >= 540) { this.toggleFavorite(); return true; }
      if (click) this.rememberSelection();
      this.draw();
    }
    this.hover = hover;
    if (input.confirm()) { if (uv && hover < 0 && (G.vr || input.mousePressed?.(0))) return true; this.useSelected(); return true; }
    return false;
  }
  stepTab(dx) {
    this.setTab(SKILL_TABS[(SKILL_TABS.indexOf(this.session.prefs.tab) + dx + SKILL_TABS.length) % SKILL_TABS.length]);
  }
  draw() {
    if (!this.active) return;
    const p = this.grid.panel, { ctx, canvas } = p, compact = !!this.ui.skillProfile?.compact;
    this.searchY = compact ? 48 : 124;
    this.grid.gridTop = compact ? 96 : 200;
    this.grid.cellH = compact ? 96 : 76;
    this.grid.rows = Math.max(1, Math.floor((canvas.height - this.grid.gridTop - this.footerHeight) / this.grid.cellH));
    const layout = `${canvas.width}/${canvas.height}/${this.grid.gridTop}/${G.vr}`;
    if (layout !== this.hoverLayout) { this.hoverLayout = layout; this.hover = undefined; }
    this.grid.cols = 1;
    this.grid.top = Math.max(0, Math.min(this.grid.top, Math.max(0, this.grid.items.length - this.grid.rows)));
    if (this.grid.index < this.grid.top) this.grid.top = this.grid.index;
    if (this.grid.index >= this.grid.top + this.grid.rows) this.grid.top = this.grid.index - this.grid.rows + 1;
    p.clear(); paintSkillPanel(ctx, canvas);
    ctx.save(); ctx.textBaseline = 'middle';
    const selected = this.grid.items[this.grid.index];
    const spell = selected?.kind === 'cheat';
    const planning = !spell && this.chain?.planning && !this.chain.released && this.chain.remaining > 0;
    const gold = '#ebcd90', pale = '#f9f1df', muted = '#b8b4a8';
    const fill = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    const text = (label, x, y, size = 26, color = pale, room = 592, align = 'left', font = hudFont(this.font)) => {
      ctx.font = `${size}px ${font}`; ctx.fillStyle = color; ctx.textAlign = align;
      ctx.fillText(this.fitLabel(ctx, this.clean(label), room), x, y, room);
    };
    const button = (label, x, y, width, selected = false, enabled = true, size = 23, height = 40) => {
      if (selected && enabled) focusBand(ctx, x, y, width, height);
      else fill(x, y, width, height, enabled ? '#2b2d27' : '#211f1b');
      fill(x, y + height - 2, width, 2, selected ? '#f3d997' : '#706349');
      ctx.font = `${size}px ${hudFont(this.font)}`; ctx.textAlign = 'center';
      ctx.fillStyle = !enabled ? '#928e82' : selected ? '#fff5d9' : '#e6d8be';
      ctx.fillText(label, x + width / 2, y + height / 2, width - 12);
    };
    const prefs = this.session.prefs;
    if (compact) {
      text(tr('스킬'), 24, 25, 28, gold, 128);
      button('‹', 160, 8, 36, false, true, 28, 32);
      button('›', 584, 8, 36, false, true, 28, 32);
      text(tr(LABELS[SKILL_TABS.indexOf(prefs.tab)]), 390, 24, 26, gold, 360, 'center');
    } else {
      text(tr('스킬과 마법'), 24, 25, 31, gold, 405, 'left', hudFont(this.font));
      text(`${this.selectedId ? this.grid.index + 1 : 0} / ${this.grid.items.length}`, 612, 25, 23, muted, 156, 'right');
      SKILL_TABS.forEach((tab, i) => button(tr(LABELS[i]), 20 + i % 4 * 150, 44 + Math.floor(i / 4) * 36, 146,
        tab === prefs.tab, true, 23, 33));
    }
    if (!G.vr) {
      fill(20, this.searchY, 536, 36, '#0c0c0b');
      fill(20, this.searchY + 35, 536, 1, '#9e8b65');
      text(prefs.query || tr('스킬 검색 (/)'), 34, this.searchY + 18, 24, prefs.query ? pale : muted, 510);
      button('×', 560, this.searchY, 56, false, !!prefs.query, 26, 36);
    }
    if (!compact) {
      const hint = G.vr ? tr(planning ? '스틱: 선택 · A / 트리거: 예약 · B: 뒤로' : '스틱: 선택 · A / 트리거: 결정 · B: 뒤로')
        : tr(spell ? 'Enter: 준비 · F: 즐겨찾기 · Q: 퀵슬롯' : planning ? 'Enter: 예약 · F: 즐겨찾기 · Q: 퀵슬롯' : 'Enter: 사용 · F: 즐겨찾기 · Q: 퀵슬롯');
      if (G.vr && prefs.query) button(prefs.query + '   ×', 20, this.searchY, 596, false, true, 23, 36);
      text(hint, 24, 181, 21, muted);
    }
    this.grid.items.slice(this.grid.top, this.grid.top + this.grid.rows).forEach((row, index) => {
      const y = this.grid.gridTop + index * this.grid.cellH, h = this.grid.cellH - 4;
      const current = this.grid.top + index === this.grid.index;
      if (current) focusBand(ctx, 20, y, 574, h);
      else if (index % 2) fill(20, y, 574, h, 'rgba(218,201,163,.05)');
      this.drawIcon(ctx, row.icon || 0, 34, y + h / 2 - 22, 44);
      const mid = y + h / 2;
      const cost = row.cost || '';
      ctx.font = `24px ${hudFont(this.font)}`;
      const costWidth = Math.min(230, ctx.measureText(cost).width + 12);
      text(row.text, 92, mid - 14, 28, row.available ? pale : '#c7c1b7', 440 - costWidth);
      text(cost, 532, mid - 14, 24, row.available ? '#acdaef' : '#f4b49e', costWidth, 'right');
      const type = row.kind === 'cheat' ? (prefs.tab === 'cheats'
        ? row.available ? `${row.method} · ${row.recovery}` : '' : tr('치트 마법')) : row.weapon?.name;
      const note = [row.slot && `[${row.slot}]`, type, !row.available && row.reason].filter(Boolean).join(' · ');
      text(note || row.reason, 92, mid + 16, 22, row.available ? type ? gold : muted : '#ffb29e', 440);
      text(row.favorite ? '★' : '☆', 566, mid, 32, row.favorite ? '#ffdc83' : '#b8ac8d', 50, 'center');
    });
    this.grid.scrollbar?.draw(this.grid.gridTop, this.grid.rows * this.grid.cellH - 6, this.grid.top, this.grid.rows, this.grid.items.length, true);
    if (!this.grid.items.length) this.wrap(tr(this.session.prefs.tab === 'favorites' && !prefs.query ? '즐겨찾기가 없습니다. 스킬에서 별을 선택하세요' : '검색 결과 없음'), 592, 25)
      .forEach((line, index) => text(line, 24, this.grid.gridTop + 28 + index * 30, 25));
    if (this.chain) {
      const chain = this.chain, H = canvas.height;
      if (chain.icon) this.drawIcon(ctx, chain.icon, 24, H - 260, 28);
      const x = chain.icon ? 62 : 24;
      const status = tr('스킬 예약 {n}/{max}', { n: chain.queued, max: chain.capacity });
      text(`${tr('보너스 행동 ×{n}', { n: chain.remaining })} · ${status}`, x, H - 246, 25, '#e8d8a8', 616 - x);
      const last = chain.skills.at(-1), delay = chain.activeRemaining || (!chain.ready ? chain.recoveryRemaining : 0);
      let hint = chain.released ? tr('예약한 스킬을 사용하고 있습니다')
        : last ? tr('예약: {name}', { name: last.name })
          : tr(G.vr ? '스킬을 고른 뒤 사용 버튼을 누르세요' : '스킬을 고른 뒤 R을 닫으면 순서대로 사용합니다');
      if (delay > 0 && !chain.released) hint = `${tr('다음 행동까지 {s}초', { s: delay.toFixed(1) })} · ${hint}`;
      text(hint, 24, H - 216, 22, '#ddd');
      const controls = [[20, 190, '마지막 예약 취소'], [220, 128, '예약 지우기'], [358, 262, '스킬 {n}개 사용']];
      for (const [left, width, label] of controls) {
        const enabled = chain.planning && chain.queued > 0 && !chain.released && (left !== 358 || chain.queued <= chain.capacity);
        button(tr(label, { n: chain.queued }), left, H - 192, width, left === 358, enabled, 22);
      }
    }
    const description = selected?.desc || '';
    const descriptionLines = this.wrap(this.clean(description), 592, 24);
    this.summaryComplete = descriptionLines.length <= 2;
    descriptionLines.slice(0, 2).forEach((line, index) => text(line + (index === 1 && descriptionLines.length > 2 ? '…' : ''), 24,
      canvas.height - 122 + index * 32, 24, '#e1dcd0'));
    const footer = canvas.height - 48;
    button(`${selected?.favorite ? '★' : '☆'}  ${tr('즐겨찾기')}`, 20, footer, 189, !!selected?.favorite, !!selected);
    button(tr(spell ? '준비' : selected?.queueable ? '예약' : '사용'), 218, footer, 193, true, !!(spell ? selected.enabled : selected?.available));
    button(tr(selected?.borrowed ? '스킬 메뉴에서만 사용' : '퀵슬롯 지정'), 420, footer, 200, false, !!selected && !selected.borrowed);
    ctx.restore(); p.commit();
  }
  wrap(text, room, size) {
    const ctx = this.grid.panel.ctx; ctx.font = `${size}px ${hudFont(this.font)}`;
    const out = []; let line = '';
    for (const char of String(text)) {
      if (char === '\n') { out.push(line); line = ''; continue; }
      if (line && ctx.measureText(line + char).width > room) {
        const space = line.lastIndexOf(' ');
        const end = char !== ' ' && space > 0 ? space : line.length;
        out.push(line.slice(0, end).trimEnd());
        line = line.slice(end).trimStart();
      }
      if (line || char !== ' ') line += char;
    }
    if (line) out.push(line); return out;
  }
}
