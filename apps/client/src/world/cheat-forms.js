// The cheat magic's rules: a book of spells that are not in BLACK SOULS II, for playing with the world. The idea of each comes
// from the public spell pages of Small Magic; no code, art or text of that game is in here. The game's own skills stay in lists of
// their own and are never mixed with these. combat/cheat-magic.js performs them, world/cheat-view.js draws them.
// No drawing and no game state in here. Places are world metres.
import { clamp01 } from './great-forms.js';

// way: how it is used - tap (a press), hold (gathered, then let go), pour (as long as it is held), draw (lines or signs in the
// air), turn (on and off). share: of the target's full HP, for each blow. wait: s till the next. element: the game's number for
// what it leaves on the ground (0: nothing). style: what waits in the hand (combat/shotlooks.js)
export const CHEATS = [
  { id: 'fire', icon: 96, way: 'hold', style: 'fire', element: 3, a: 0xff4a10, b: 0xffd080, share: 0.12, wait: 0.15, full: 1.2, speed: 22, least: 1.6, most: 5, dig: [0.7, 3.6], stone: [0.9, 4.2],
    name: '불', desc: '불덩이를 모아 던집니다 · 풀과 나무에 옮겨붙습니다', how: '누르고 있으면 커지고, 놓으면 날아갑니다' },
  { id: 'frost', icon: 97, way: 'pour', style: 'ice', element: 4, a: 0x4fa8e8, b: 0xeafaff, share: 0.012, wait: 0.1, range: 10, tick: 0.12,
    name: '서리', desc: '얼어붙는 숨을 내뿜어 땅과 호수를 얼리고 불을 끕니다', how: '누르고 있는 동안 뿜어집니다' },
  { id: 'wind', icon: 101, way: 'hold', hand: 'soul', style: 'wind', element: 0, a: 0x7f9a8c, b: 0xeefaf0, share: 0.08, wait: 0.3, full: 1.1, speed: 26, wide: [4.5, 9], far: [24, 42],
    name: '바람', desc: '땅을 쓸고 가는 돌풍 · 풀이 눕고, 나무가 뽑히고, 불길이 번집니다', how: '누르고 있을수록 넓고 멀리 갑니다' },
  { id: 'growth', icon: 102, way: 'pour', style: 'holy', element: 0, a: 0x7ad848, b: 0xfff0a0, share: 0, wait: 0.2, range: 16, reach: [1.6, 6], full: 4, tick: 0.35,
    name: '생장', desc: '부서지고 타버린 곳을 되살려 꽃밭으로 만듭니다 · 체력도 조금씩 찹니다', how: '누르고 있을수록 넓어집니다' },
  { id: 'explosion', icon: 96, way: 'hold', style: 'fire', element: 3, a: 0xff5418, b: 0xffe0a0, share: 0.35, wait: 1.2, full: 2.8, range: 60, reach: 10, dig: 8, stone: 11, trees: 22, fire: 8.5, rings: 6,
    name: '폭렬', desc: '하늘에 여섯 겹의 마법진을 쌓아 거대한 폭발을 부릅니다', how: '끝까지 누르고 있으면 터집니다 · 일찍 놓으면 사라집니다' },
  { id: 'singularity', icon: 103, way: 'hold', style: 'dark', element: 10, a: 0x7a3cff, b: 0xffc890, share: 0.3, wait: 0.8, full: 9, range: 40, size: [0.8, 3.6], reach: [8, 22], up: [0.4, 7], dig: 9.5,
    name: '특이점', desc: '검은 구멍을 열어 건물과 나무와 땅을 조각조각 삼키고, 한꺼번에 토해 냅니다', how: '누르고 있는 동안 자라고, 놓으면 터집니다' },
  { id: 'tornado', icon: 101, way: 'tap', hand: 'soul', style: 'wind', element: 0, a: 0x8f9a94, b: 0xe8f0ea, share: 0.05, wait: 2, life: 16, k: 3,
    name: '회오리', desc: '벼락과 함께 내려와 바라보는 곳으로 갑니다 · 불, 서리, 물을 휘감습니다', how: '한 번 누르고, 시선으로 이끕니다' },
  { id: 'time', icon: 98, way: 'turn', style: 'arcane', element: 0, a: 0x86a8d8, b: 0xf4f8ff, share: 0, wait: 0.2,
    name: '시간 정지', desc: '세상을 멈추고, 부서진 것을 되감습니다', how: '누르면 멈춤 · 누르고 있으면 되감기 · 다시 누르면 흐릅니다' },
  { id: 'cleave', icon: 131, way: 'draw', style: 'soul', element: 0, a: 0xbfe0ff, b: 0xffffff, share: 0.2, wait: 0.3, most: 3, far: 60, gap: 0.24, stay: 14, pause: 1.1,
    name: '절단', desc: '시간이 멎은 사이 선을 긋습니다 · 선이 지나는 모든 것이 잘립니다', how: '끌어서 선을 세 개까지 긋고, 가볍게 누르면 벱니다' },
  { id: 'gather', icon: 103, way: 'hold', style: 'earth', element: 0, a: 0xff7a30, b: 0xffe2b0, share: 0.45, wait: 1.5, full: 6, range: 60, high: 24, size: [0.4, 6.5], reach: [6, 26], dig: 15, stone: 19, trees: 34, fire: 14, hang: 0.9, fall: 0.8,
    name: '집결', desc: '땅과 나무와 돌을 하늘로 끌어 모아 운석으로 떨어뜨립니다', how: '누르고 있을수록 커지고, 놓으면 떨어집니다' },
  { id: 'zenith', icon: 102, way: 'hold', style: 'holy', element: 3, a: 0xff9a20, b: 0xfff6d0, share: 0.4, wait: 1.5, full: 3.5, range: 75, rise: 14, size: [0.3, 3], speed: 30, dig: 13, stone: 17, trees: 27, fire: 12,
    name: '천정', desc: '하늘로 떠올라 작은 태양을 키우고, 땅에 던집니다', how: '누르고 있으면 태양이 자라고, 놓으면 던집니다' },
  { id: 'doom', icon: 1, way: 'tap', style: 'blood', element: 0, a: 0xff1808, b: 0xffb070, share: 1.4, wait: 4, life: 13.5, reach: 34, boss: 0.45,
    name: '종말', desc: '하늘에 난 구멍이 세상을 통째로 삼킵니다 · 끝나면 모든 것이 처음대로 돌아옵니다', how: '한 번 누르면 멈출 수 없습니다' },
  { id: 'shrine', icon: 131, way: 'hold', style: 'blood', element: 0, a: 0xc01818, b: 0xffd8c8, share: 0.03, last: 0.12, wait: 2, reach: 22, life: 6.2, turn: 0.45,
    name: '사당', desc: '핏빛 어둠의 장막 안에서 칼날이 몰아칩니다', how: '짧게 누르면 큰 베기 여러 번 · 길게 누르면 칼날의 폭풍' },
  { id: 'gaze', icon: 103, way: 'hold', style: 'dark', element: 0, a: 0x6a1a90, b: 0xffd060, share: 0.07, wait: 0.8, range: 30, most: 9, beat: 1, reach: [3, 8.5], rise: 7,
    name: '응시', desc: '거대한 두 눈이 열려 그 아래 모든 것을 짓누릅니다', how: '짧게 누르면 한 번 · 누르고 있으면 점점 넓게 짓누릅니다' },
  { id: 'spear', icon: 98, way: 'hold', style: 'thunder', element: 5, a: 0x6fa8ff, b: 0xffffff, share: 0.4, wait: 0.7, full: 2.2, range: 75, speed: 62, rise: 4, dig: 7.5, stone: 9.5, trees: 16, rings: 7,
    name: '제우스의 창', desc: '번개의 창을 던져 꽂고, 그 위로 하늘이 내려칩니다', how: '누르고 있을수록 강해지고, 놓으면 던집니다' },
  { id: 'constellation', icon: 102, way: 'draw', style: 'holy', element: 0, a: 0xb89cff, b: 0xffffff, share: 0.012, wait: 0.4, most: 48, apart: 0.42, off: 3.4, every: 0.045, speed: 26,
    name: '성좌', desc: '빛의 원을 하늘에 그리면, 원마다 적을 쫓는 빛살이 쏟아집니다', how: '누른 채 둘러보며 원을 그리고, 놓으면 쏟아집니다' },
  { id: 'vermilion', icon: 96, way: 'tap', style: 'blood', element: 0, a: 0xff1c28, b: 0xffc0a0, share: 0.03, last: 0.2, wait: 0.085, every: 0.14, speed: 36, reach: 2.3, great: 7, count: 11, rest: 2.5,
    name: '주홍', desc: '붉은 빛을 연달아 쏩니다 · 열한 번째는 크게 터집니다', how: '여러 번 누르거나 누르고 있습니다' },
  { id: 'nadir', icon: 100, way: 'hold', style: 'thunder', element: 5, a: 0x2438c8, b: 0xa8d0ff, share: 0.4, wait: 1.2, full: 1.6, range: 60, rise: 14, dig: 13.5, stone: 16, trees: 27, rings: 5, short: 0.35,
    name: '나락', desc: '힘을 모아 높이 떠올라, 바라보는 땅으로 내리꽂힙니다', how: '짧게 누르면 도약 · 길게 누르고 놓으면 내리꽂힙니다' },
  { id: 'lightning', icon: 98, way: 'tap', style: 'thunder', element: 5, a: 0x8fb8ff, b: 0xffffff, share: 0.05, wait: 0.22, every: 0.3, range: 45, reach: 1.7,
    name: '번개', desc: '바라보는 곳에 바로 벼락이 떨어집니다', how: '누를 때마다 한 번' },
  { id: 'ward', icon: 160, way: 'hold', style: 'holy', element: 0, a: 0x60c8ff, b: 0xffffff, share: 0.1, wait: 0.25, reach: 1.45, least: 0.6, most: 8, parry: 0.28,
    name: '보호막', desc: '날아오는 것을 모두 막습니다 · 맞기 직전에 펼치면 되돌려 보냅니다', how: '누르고 있는 동안 펼쳐집니다' },
  { id: 'rampart', icon: 100, way: 'tap', style: 'earth', element: 0, a: 0xc89050, b: 0xf0dcb0, share: 0.04, wait: 0.6, range: 14, life: 14, n: 9, wide: 0.86, high: 2.7,
    name: '돌벽', desc: '땅에서 돌기둥이 솟아 적과 날아오는 것을 막습니다', how: '바라보는 곳에 솟아오릅니다' },
];
const BY_ID = new Map(CHEATS.map(c => [c.id, c]));
export const cheatOf = id => BY_ID.get(id) || null;
// a boss loses this much of what others do
export const BOSS = 0.4;
export const smooth = k => { k = clamp01(k); return k * k * (3 - 2 * k); };
// between two sizes, by how long it was held of `full` s
export const between = ([a, b], t, full) => a + (b - a) * smooth(t / full);

const len = v => Math.hypot(v[0], v[1], v[2]) || 1, unit = v => { const l = len(v); return [v[0] / l, v[1] / l, v[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// The flat sheet from an eye { x, y, z } through a line drawn before it, from the way a to the way b (unit vectors): a blade's way as
// great-forms.js planes gives it, `far` m long. fan: how much wider it grows for each m. Null: it is no line
export function sheetOf(eye, a, b, far = 60, gap = 0.24) {
  const angle = Math.acos(Math.max(-1, Math.min(1, dot(a, b))));
  if (!(angle > 0.03)) return null;
  const n = unit(cross(a, b)), f = unit([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), w = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], u = unit(w.map((v, i) => v - f[i] * dot(w, f)));
  const flat = Math.hypot(f[0], f[2]);
  if (flat < 0.12) return null;                       // (straight up or down: it meets nothing that stands)
  const d = [f[0] / flat, 0, f[2] / flat], side = u[0] * -d[2] + u[2] * d[0];
  return { wait: 0, x: eye.x, y: eye.y, z: eye.z, u, n, d, roll: Math.atan2(u[1], side || 1e-6), half: 60, from: 0.6, to: far, gap, open: 0, flat: Math.abs(n[1]) > 0.94, fan: Math.tan(Math.min(1.35, angle / 2)) / flat, slope: f[1] / flat };
}
// where such a sheet cuts the floor: { x, z, dx, dz } - the point of it nearest the eye's foot, and its way there -, or null (it is
// level, or passes too far off)
export function furrow(o, floor) {
  const flat = Math.hypot(o.n[0], o.n[2]);
  if (flat < 0.3) return null;
  const k = o.n[1] * (o.y - floor) / (flat * flat), dx = -o.n[2] / flat, dz = o.n[0] / flat, s = dx * o.d[0] + dz * o.d[2] < 0 ? -1 : 1;
  if (Math.abs(k * flat) > 14) return null;
  return { x: o.x + o.n[0] * k, z: o.z + o.n[2] * k, dx: dx * s, dz: dz * s };
}
// a blade's way at any slant ahead of an eye, `off` rad beside where one looks: from the way f, turned `roll` about it, w rad wide
export function slash(f, roll, w = 1.6, off = 0, up = 0) {
  const flat = Math.hypot(f[0], f[2]) || 1e-3, yaw = Math.atan2(f[0], f[2]) + off, pitch = Math.atan2(f[1], flat) + up;
  const g = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], r = unit([-g[2], 0, g[0]]), v = cross(r, g), c = Math.cos(roll), s = Math.sin(roll);
  const u = [0, 1, 2].map(i => r[i] * c + v[i] * s), k = Math.tan(Math.min(1.3, w / 2));
  return [unit(g.map((x, i) => x - u[i] * k)), unit(g.map((x, i) => x + u[i] * k))];
}
// how fast time is wound back (s for each second), the longer it is held the faster
export const winding = t => Math.min(240, 1.5 * 3 ** t);
// doom, by its time: what the sky, the pull and the dark are at (0-1), and whether it has all come back
export function doomAt(t) {
  return { sky: smooth(t / 1.8) * (1 - smooth((t - 10.6) / 1.4)), hole: smooth((t - 1.6) / 2.6) * (1 - smooth((t - 9.6) / 0.4)), pull: smooth((t - 2.2) / 5), lift: smooth((t - 6.4) / 2.6), dark: smooth((t - 8.5) / 0.9) * (1 - smooth((t - 10.4) / 1.6)), back: t >= 9.9 };
}

const BLOWS = new Map();
// the blow of a spell as the game knows blows: `share` of whoever it strikes. In no list of the game's
export const blowOf = (c, share) => {
  const k = `${c.id}:${share}`;
  if (!BLOWS.has(k)) BLOWS.set(k, { id: -1 - CHEATS.indexOf(c), name: c.name, description: '', icon_index: c.icon, note: '<絶対命中>', style: c.style, hand: c.hand || c.style, cheat: c, scope: 1, occasion: 0, speed: 0, success_rate: 100, repeats: 1, hit_type: 0, animation_id: 0, stype_id: 0, mp_cost: 0, tp_cost: 0, tp_gain: 0,
    required_wtype_id1: 0, required_wtype_id2: 0, effects: [], features: [], damage: { type: share > 0 ? 1 : 0, element_id: c.element, formula: `b.mhp*${share}`, variance: 0, critical: false } });
  return BLOWS.get(k);
};
export const cheatSkill = id => { const c = cheatOf(id); return c && blowOf(c, 0); };
