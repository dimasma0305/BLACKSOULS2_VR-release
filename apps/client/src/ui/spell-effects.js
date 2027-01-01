// Which spells of the cheat book go on by themselves, and for how long: a line for each on the HUD (desktop-hud.js, the wrist in ui.js),
// in the menu's status list, in the spell list and on the quick slots. Only read here: combat/cheat-magic.js and its parts keep them.
import { G } from '../core/globals.js';
import { cheatOf } from '../game/skill-library.js';
import { cheatPrice } from '../combat/cheat-cost.js';
import { tr } from './i18n.js';

const ENDED = 4, SHORT = 5;          // (s: how long "Ended" is read, and from when on a time runs out)
const DEAD = '#beb8a7', WARN = '#ff9f90', GOOD = '#a9ecbd';
const stands = s => !!s && !s.gone && !s.spent;
const find = (me, id, fn = () => true) => me.live.filter(s => s.id === id && stands(s) && fn(s));
const seconds = n => tr('{s}초', { s: Math.max(1, Math.ceil(n)) });
const timed = (left, all) => ({ value: seconds(left), part: Math.min(1, Math.max(0, left / all)), low: left <= SHORT });
// what goes on for as long as it is paid for: `low` when the bar lasts only a few seconds more
function paid(c) {
  const { actor, upkeep, free } = cheatPrice(c);
  return free || !upkeep ? { value: tr('켜짐') } : { value: tr('MP {n}/초', { n: upkeep }), low: (actor?.mp ?? 0) < upkeep * SHORT };
}
// (the longest to go of several)
const last = (list, c) => { const left = Math.max(...list.map(s => s.life - s.t)); return list.length && left > 0 ? timed(left, Math.max(c.life, left)) : null; };

// In the order they are listed: what one's life hangs on first. Each: what there is to say, or nothing while it does not run.
const LINES = {
  return(me, c) {
    if (!me.oath) return null;
    // (each return pays for the next: with too little MP this one is the last)
    const { actor, free } = cheatPrice(c), next = Math.max(1, Math.floor(c.toll * (actor?.mcr ?? 1)));
    return free || (actor?.mp ?? 0) >= next ? { value: tr('준비됨') } : { value: tr('마지막 한 번'), low: true };
  },
  infinity: (me, c) => stands(me.limit) && paid(c),
  trance: (me, c) => stands(me.trance) && paid(c),
  echo: (me, c) => stands(me.echo) && paid(c),
  giant: (me, c) => find(me, 'giant').length && paid(c),
  time: (me, c) => me.still && paid(c),
  chamber(me, c) { const [s] = find(me, 'chamber'); return s && timed(c.most - s.t, c.most); },
  illusion: (me, c) => stands(me.mirage) && last([me.mirage], c),
  arise: me => { const n = Math.max(0, ...find(me, 'arise').map(s => s.list?.length || 0)); return n && { value: `×${n}` }; },
  bomb: me => me.armed.some(stands) && { value: tr('설치됨') },
  mark: me => { const n = me.knives.filter(stands).length; return n && { value: `×${n}` }; },
  pyre(me) { const [s] = find(me, 'pyre'), n = s ? [...s.on.keys()].filter(e => e.alive).length : 0; return s && (n || s.held || s.list.length) ? { value: n ? `×${n}` : tr('켜짐') } : null; },
  forge: me => { const n = find(me, 'forge', s => s.shapes?.some(p => !p.gone)).length; return n && { value: `×${n}` }; },
  rampart: (me, c) => last(find(me, 'rampart', s => s.list?.some(p => !p.gone)), c),
  warp: (me, c) => last(find(me, 'warp', s => s.gate), c),
  grove: (me, c) => last(find(me, 'grove', s => s.let !== undefined), c),
  bounce: (me, c) => last(find(me, 'bounce', s => s.at), c),
  // (not a help but its price: one lies there)
  explosion: (me, c) => me.down && { ...timed(me.downTill - me.castClock, c.down), low: true, name: tr('탈진') },
};
// these are only switched on and off: their quick slot says that they run in place of what they cost
const SWITCHED = new Set(['return', 'infinity', 'trance', 'echo', 'illusion', 'arise']);

export function activeSpell(id, me = G.combat?.cheat) {
  const c = LINES[id] && me?.live && cheatOf(id), r = c && LINES[id](me, c);
  return r ? { id, name: tr(c.name), icon: c.icon, color: `#${c.a.toString(16).padStart(6, '0')}`, low: false, part: null, ...r } : null;
}
export const activeSpells = (me = G.combat?.cheat) => Object.keys(LINES).map(id => activeSpell(id, me)).filter(Boolean);
export const switchedOn = id => SWITCHED.has(id) && !!activeSpell(id);

// The lines of the HUD. What has just ended is said for a few seconds more, whatever ended it: a key, an empty bar, a door.
export class SpellEffects {
  constructor() { this.was = new Map(); this.ended = new Map(); this.state = null; }
  update(time = G.time || 0) {
    // (another game: nothing of the last one ended)
    if (this.state !== G.state) { this.was.clear(); this.ended.clear(); this.state = G.state; }
    const now = activeSpells(), ids = new Set(now.map(r => r.id));
    for (const [id, r] of this.was) if (!ids.has(id) && id !== 'explosion') this.ended.set(id, { ...r, value: tr('끝남'), part: null, low: false, over: true, till: time + ENDED });
    for (const [id, r] of this.ended) if (ids.has(id) || time >= r.till || r.till > time + ENDED) this.ended.delete(id);
    this.was = new Map(now.map(r => [r.id, r]));
    return [...now, ...this.ended.values()];
  }
}
// (a bar moves with the seconds beside it, so that the panel is painted once a second at the most)
export const spellsKey = rows => rows.map(r => `${r.id}:${r.value}:${r.low}:${!!r.over}`).join('|');

export const SPELL_ROW = 40, SPELL_ROWS = 7;
export const spellRowsHeight = n => (n ? 30 + Math.min(n, SPELL_ROWS + (n === SPELL_ROWS + 1)) * SPELL_ROW + (n > SPELL_ROWS + 1 ? 28 : 0) : 0);
// from y down: a small heading, then icon, name and how it stands, with a bar for what has an end
export function paintSpellRows(ctx, rows, y, { width, font, drawIcon, fitLabel, size = 25 }) {
  const write = (text, x, at, room, px, color, align = 'left') => {
    ctx.font = `${px}px ${font}`; ctx.textAlign = align; const label = fitLabel(ctx, text, room);
    ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,0,0,0.92)'; ctx.strokeText(label, x, at); ctx.fillStyle = color; ctx.fillText(label, x, at);
  };
  ctx.textBaseline = 'middle';
  write(tr('지속 중인 마법'), 24, y + 14, width - 48, 20, '#e4c88b');
  const shown = rows.length > SPELL_ROWS + 1 ? rows.slice(0, SPELL_ROWS) : rows;
  shown.forEach((r, i) => {
    const top = y + 30 + i * SPELL_ROW, mid = top + 17;
    ctx.fillStyle = r.over ? '#6d675c' : r.color; ctx.fillRect(16, top + 3, 4, 28);
    ctx.globalAlpha = r.over ? 0.45 : 1; drawIcon(ctx, r.icon, 27, top + 2, 30); ctx.globalAlpha = 1;
    ctx.font = `${size}px ${font}`; const room = Math.min(190, ctx.measureText(r.value).width + 4);
    write(r.value, width - 24, mid, 190, size, r.over ? DEAD : r.low ? WARN : GOOD, 'right');
    write(r.name, 66, mid, width - 66 - 24 - room - 12, size, r.over ? DEAD : '#f2ebd9');
    if (r.part !== null) { ctx.fillStyle = '#221e1a'; ctx.fillRect(66, top + 33, width - 90, 3); ctx.fillStyle = r.low ? WARN : r.color; ctx.fillRect(66, top + 33, (width - 90) * r.part, 3); }
  });
  if (shown.length < rows.length) write(`+${rows.length - shown.length}`, width - 24, y + 30 + shown.length * SPELL_ROW + 12, 120, 20, '#beb8a7', 'right');
}
