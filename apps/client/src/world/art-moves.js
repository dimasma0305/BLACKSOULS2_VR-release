// How each of the game's weapon arts is struck: its strokes, one after another, which way each goes and what it looks like, what
// is seen beside them (a great weapon of light, thin cuts that open late, gusts, petals) and how long it is drawn back for.
// By the skill's own number, never its name; the others get the strokes of their kind (great-forms.js strokesOf). Looks alone: how
// often it strikes, how hard and for what stays the skill's own (combat/great-spells.js). What is seen, what the hand does
// (combat/deskswing.js), the ground and the walls all go by these same strokes. No drawing in here.
//   roll: the way of a stroke to one who looks along it (0: level, over 0: rising, -PI / 2: straight down); side -1: mirrored
//   look: how the blade's way is drawn (BLADE); k: how big; lean: how far it bows away from one; wait: s after the one before
const PI = Math.PI, DOWN = -PI / 2;
export const BLADE = { steel: 0, heavy: 1, saw: 2, dark: 3, wind: 4, flame: 5, thin: 6, thunder: 7 };
const S = (roll, side = 1, more = {}) => ({ roll, side, ...more });
export const ART_MOVES = {
  // Slaughter Axe: hacked in from the right, from the left, and the last with the whole weight, from overhead
  83: { draw: 0.1, every: 0.24, look: 'heavy', strokes: [S(-0.95, 1), S(-0.95, -1), S(DOWN, 1, { k: 1.3 })], spirits: [{ kind: 'axe', does: 'chop', each: true, size: 2.7 }], tint: [0xc22a1c, 0xffb080], shake: 0.7 },
  // Gigas Guillotine: the blade hangs over them, and falls
  84: { draw: 0.42, look: 'heavy', lines: [S(PI / 2)], spirits: [{ kind: 'guillotine', does: 'fall', size: 2.8, high: 2.3, yaw: 0.8, beyond: 3.2 }], tint: [0x59657e, 0xffd9c8], spouts: { n: 6, high: 3.2 }, shake: 1 },
  // Mow Down: the sword swung right round, twice, on two slants
  81: { spirits: [{ kind: 'greatsword', does: 'whirl', size: 2.7, turns: 1.5, time: 0.55 }], gust: true, shake: 0.5 },
  // Tackle: a shoulder with everything behind it, and the air struck before it
  85: { burst: 'ring', gust: true, shake: 0.7 },
  // Double Crash: two blows of the full weight, across one another
  89: { draw: 0.1, every: 0.3, look: 'heavy', strokes: [S(-1.12, 1, { k: 1.25 }), S(-1.12, -1, { k: 1.4 })], burst: 'ring', shake: 0.6 },
  // Zex Sturm: a storm of spears out of the air
  94: { every: 0.09, spirits: [{ kind: 'spear', does: 'fly', n: 7, size: 2.4 }], tint: [0x4a86ff, 0xfff0b0], glints: 'web', shake: 0.5 },
  // Aura Blade: the whole blade alight, and what burns on it goes on
  95: { draw: 0.18, look: 'flame', lines: [S(2.05, 1, { k: 1.25 }), S(2.2, 1, { k: 0.8, wait: 0.05 })], spirits: [{ kind: 'sword', does: 'chop', size: 2.8, ahead: 0.6 }], tint: [0x2f7cff, 0xd8f4ff] },
  // Armor Pierce: bored in, turning
  100: { drill: true, burst: 'ring', shake: 0.4 },
  // Immobilize: the arrow, and four more that nail the shadow to the ground
  101: { spirits: [{ kind: 'arrow', does: 'plant', n: 5, size: 1.5 }], burst: 'bind', tint: [0x9a6cff, 0xf0e6ff] },
  // Tsubame Gaeshi: down, and before it is down, up again: the swallow's turn
  103: { every: 0.17, look: 'thin', lines: [S(-2.25, 1), S(0.92, 1, { wait: 0.17, k: 1.2 })], motes: 'feather', tint: [0x2a5a9a, 0xeaf6ff] },
  // Blink: gone and through; the cuts open only afterwards
  104: { glints: 'web', late: 0.26, look: 'dark', spirits: [{ kind: 'katana', does: 'dash', n: 3, size: 1.9 }], tint: [0x6a20c8, 0xf0d8ff], shake: 0.4 },
  // Disarm: hooked from below, and what they held flies off, turning
  105: { look: 'steel', strokes: [S(0.95, 1, { span: 3.9 })], spirits: [{ kind: 'sword', does: 'toss', size: 1.5 }] },
  // Dislodge: the guard struck open
  106: { look: 'steel', strokes: [S(1.35, -1, { span: 3.4 })], spirits: [{ kind: 'shield', does: 'toss', size: 1.25 }] },
  442: { every: 0.18, look: 'steel', strokes: [S(0.95, 1, { span: 3.9 }), S(0.95, -1, { span: 3.9 })], spirits: [{ kind: 'sword', does: 'toss', size: 1.5 }, { kind: 'shield', does: 'toss', size: 1.25, side: -1, wait: 0.18 }] },
  // Spirit Disruption: five points of a star, and the star closes
  111: { every: 0.1, star: true, glints: 'star', tint: [0x38c8b0, 0xeafff6], shake: 0.3 },
  // Scrape Flesh: the teeth of the saw drawn to and fro
  117: { every: 0.1, seen: 3, look: 'saw', strokes: [S(-0.85, 1, { k: 1.05 }), S(0.7, -1, { k: 0.9 }), S(-1.1, 1, { k: 1.2 })], tint: [0xa8341c, 0xffc890] },
  // Behead: a scythe's two edges closing on the neck
  151: { draw: 0.16, look: 'dark', lines: [S(0.26, 1), S(-0.26, -1)], spirits: [{ kind: 'scythe', does: 'reap', size: 2.6 }], glints: 'neck', late: 0.2, tint: [0x4a0a18, 0xffd0c8] },
  // Iai: stillness; one hair of light; then the petals
  170: { draw: 0.24, look: 'thin', lines: [S(0.72, 1, { k: 1.6 })], glints: 'draw', motes: 'petal', tint: [0xff8ab0, 0xffffff] },
  // Kazenagi: three crescents of wind, fanned out
  171: { every: 0.09, look: 'wind', lines: [S(1.1, 1, { yaw: 0.24 }), S(PI / 2, 1, { wait: 0.09, k: 1.2 }), S(2.05, 1, { yaw: -0.24, wait: 0.18 })], motes: 'leaf', gust: true, tint: [0x4ac88a, 0xeafff0] },
  // Crimson Tragedy: four rakes that open like a flower
  317: { every: 0.13, look: 'dark', strokes: [S(-0.8, 1), S(-0.8, -1), S(0.8, 1), S(0.8, -1, { k: 1.15 })], glints: 'bloom', late: 0.4, motes: 'petal', tint: [0xc8102c, 0xffb4a8] },
  // Three Slashes: one, two, three - a triangle that shuts
  350: { every: 0.16, seen: 3, look: 'thunder', strokes: [S(-1.05, 1), S(0.05, -1, { y: -0.35 }), S(1.05, 1, { k: 1.2 })], glints: 'triangle', late: 0.42, tint: [0x7a4cff, 0xf4ecff] },
  // Pommel Bash: the sword turned round in both hands, and the heavy end brought down
  895: { draw: 0.2, spirits: [{ kind: 'pommel', does: 'fall', size: 2.6, high: 2.6, yaw: 0.3 }], burst: 'ring', shake: 0.8 },
  // Bisect: a blade of light as high as a house, brought down on the line
  896: { draw: 0.4, look: 'heavy', lines: [S(PI / 2, 1, { k: 1.3 })], spirits: [{ kind: 'greatsword', does: 'chop', size: 4.6, ahead: 2.4 }], spouts: { n: 7, high: 4.2 }, tint: [0xffb030, 0xfffbe8], shake: 1 },
};
// the way a blade is drawn where nothing says it, by the kind of blow and the skill's number: neighbours differ
const KINDS = { slash: ['steel', 'flame', 'wind', 'dark'], combo: ['steel', 'wind', 'thunder', 'steel'], cleave: ['heavy', 'heavy', 'flame'], claw: ['saw', 'dark', 'steel'], cut: ['steel', 'wind', 'flame'] };
export const moveOf = (form, id) => ART_MOVES[id] || (KINDS[form] ? { look: KINDS[form][(id * 5 + (id >> 3)) % KINDS[form].length], plain: true } : null);
// how long it is drawn back for before anything falls, and how long from one stroke to the next (every: the form's own)
export const drawn = s => (s.move?.draw || 0) * (s.quick ? 0.3 : 1);
export const beat = (s, every = 0.12) => s.move?.every ?? every;
