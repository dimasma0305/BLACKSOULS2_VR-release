import { bookDestruction, destructionOf } from './destruction-library.js';
import { userRules } from './userrules.js';
import { randomTargetCount, usableRepeats } from '../combat/usable-counts.js';
export { waveOf } from './destruction-library.js';

// Native IDs resolve against the current database. Book entries live separately.
// All prices and formulas are evaluated against the live actor at use time.
const WAYS = new Set(['tap', 'hold', 'pour', 'draw', 'turn']);
const positive = n => Number.isFinite(n) && n > 0;
const price = n => Number.isInteger(n) && n > 0;

export function defineSpells(rows) {
  const ids = new Set();
  return Object.freeze(rows.map(c => {
    const check = (ok, field) => { if (!ok) throw new Error('Invalid spell ' + c.id + ' (' + field + ')'); };
    check(typeof c.id === 'string' && /^[a-z][a-z0-9_-]*$/.test(c.id) && !ids.has(c.id), 'unique id');
    ids.add(c.id);
    check(WAYS.has(c.way) && positive(c.wait), 'cast mode and recovery');
    check(c.every === undefined || (c.way === 'tap' && positive(c.every)), 'repeat interval');
    check(c.volleyInterval === undefined || positive(c.volleyInterval), 'volley interval');
    check(price(c.mp) && (c.upkeep === undefined || price(c.upkeep)), 'MP');
    check(!c.all || !c.upkeep, 'all MP and upkeep');
    check(!c.payOnFull || (c.way === 'hold' && positive(c.full) && !c.upkeep), 'full charge');
    check(!c.stopsTime || c.way === 'turn', 'time toggle');
    check(Number.isFinite(c.share) && c.share >= 0 && Number.isInteger(c.element) && c.element >= 0, 'damage');
    check(c.opening === undefined || (positive(c.full) && positive(c.opening) && c.opening <= c.share), 'opening');
    for (const key of ['last', 'knock', 'pass', 'squeeze']) {
      if (c[key] !== undefined) check(c.share > 0 && positive(c[key]), key);
    }
    check(c.name && c.desc && c.how && c.style && price(c.icon), 'book entry');
    if (c.wave !== undefined || c.waveGain !== undefined) {
      check(Array.isArray(c.wave) && c.wave.length === 3 && c.wave.every(positive) &&
        (c.waveGain === undefined || positive(c.waveGain)), 'wave');
    }
    for (const value of Object.values(c)) if (Array.isArray(value)) Object.freeze(value);
    return Object.freeze({ ...c, destruction: bookDestruction(c) });
  }));
}

// way: how it is used - tap (a press), hold (gathered, then let go), pour (as long as it is held), draw (lines or signs in the
// air), turn (on and off). share: relative power of each blow. wait: s till the next. element: the game's number for
// what it leaves on the ground (0: nothing). style: what waits in the hand (combat/shotlooks.js)
// mp buys a cast, including the first second. upkeep buys each further second
// of sustained magic. Prices account for area, duration and repeat hits. all: it takes whatever MP is left, `mp` at least.
// aims false: no mark on the floor where one looks.
export const CHEATS = defineSpells([
  { id: 'fire', mp: 10, icon: 96, way: 'hold', style: 'fire', element: 3, a: 0xff4a10, b: 0xffd080, share: 7.5, opening: 1.2, wait: 0.15, full: 1.2, speed: 22, least: 1.6, most: 5, dig: [0.7, 3.6], stone: [0.9, 4.2],
    name: '불', desc: '불덩이를 모아 던집니다 · 풀과 나무에 옮겨붙습니다', how: '누르고 있으면 커지고, 놓으면 날아갑니다' },
  { id: 'frost', mp: 4, upkeep: 4, icon: 97, way: 'pour', style: 'ice', element: 4, a: 0x4fa8e8, b: 0xeafaff, share: 0.72, wait: 0.1, range: 10, tick: 0.12,
    name: '서리', desc: '얼어붙는 숨을 내뿜어 땅과 호수를 얼리고 불을 끕니다', how: '누르고 있는 동안 뿜어집니다' },
  { id: 'wind', mp: 8, icon: 101, way: 'hold', hand: 'soul', style: 'wind', element: 0, a: 0x7f9a8c, b: 0xeefaf0, share: 7.8, opening: 1.3, wait: 0.3, full: 1.1, speed: 26, wide: [4.5, 9], far: [24, 42],
    name: '바람', desc: '땅을 쓸고 가는 돌풍 · 풀이 눕고, 나무가 뽑히고, 불길이 번집니다', how: '누르고 있을수록 넓고 멀리 갑니다' },
  { id: 'growth', mp: 6, upkeep: 4, icon: 102, way: 'pour', style: 'holy', element: 0, a: 0x7ad848, b: 0xfff0a0, share: 0, wait: 0.2, range: 16, reach: [1.6, 6], full: 4, tick: 0.35,
    name: '생장', desc: '부서지고 타버린 곳을 되살려 꽃밭으로 만듭니다 · 체력도 조금씩 찹니다', how: '누르고 있을수록 넓어집니다' },
  { id: 'explosion', payOnFull: true, mp: 32, icon: 96, way: 'hold', style: 'fire', element: 3, a: 0xff5418, b: 0xffe0a0, share: 24, wait: 1.2, full: 2.8, range: 60, reach: 10, wave: [34, 1.4, 5], kindle: 13.2, fire: 8.5, rings: 6,
    name: '폭렬', desc: '하늘에 여섯 겹의 마법진을 쌓아 거대한 폭발을 부릅니다', how: '끝까지 누르고 있으면 터집니다 · 일찍 놓으면 사라집니다' },
  { id: 'singularity', wave: [9, 1, 4], waveGain: 26, mp: 36, upkeep: 5, icon: 103, way: 'hold', style: 'dark', element: 10, a: 0x7a3cff, b: 0xffc890, share: 56, opening: 2.8, wait: 0.8, full: 9, range: 40, size: [0.8, 3.6], reach: [8, 22], up: [0.4, 7], dig: 9.5,
    name: '특이점', desc: '검은 구멍을 열어 건물과 나무와 땅을 조각조각 삼키고, 한꺼번에 토해 냅니다', how: '누르고 있는 동안 자라고, 놓으면 터집니다' },
  { id: 'tornado', mp: 42, icon: 101, way: 'tap', hand: 'soul', style: 'wind', element: 0, a: 0x8f9a94, b: 0xe8f0ea, share: 2.4, wait: 2, life: 16, k: 3,
    name: '회오리', desc: '벼락과 함께 내려와 바라보는 곳으로 갑니다 · 불, 서리, 물을 휘감습니다', how: '한 번 누르고, 시선으로 이끕니다' },
  { id: 'time', aims: false, stopsTime: true, mp: 25, upkeep: 6, icon: 98, way: 'turn', style: 'arcane', element: 0, a: 0x86a8d8, b: 0xf4f8ff, share: 0, wait: 0.2,
    name: '시간 정지', desc: '세상을 멈추고, 부서진 것을 되감습니다', how: '누르면 멈춤 · 누르고 있으면 되감기 · 다시 누르면 흐릅니다' },
  { id: 'cleave', sever: true, blade: true, aims: false, mp: 22, icon: 131, way: 'draw', style: 'soul', element: 0, a: 0xbfe0ff, b: 0xffffff, share: 5, wait: 0.3, most: 3, far: 60, gap: 0.24, stay: 14, pause: 1.1,
    name: '절단', desc: '공격력이 높을수록 강해집니다 · 쓰러진 적은 그은 선을 따라 잘립니다', how: '끌어서 선을 세 개까지 긋고, 가볍게 누르면 벱니다' },
  { id: 'gather', wave: [18, 1.5, 6], waveGain: 28, mp: 40, upkeep: 5, icon: 103, way: 'hold', style: 'earth', element: 0, a: 0xff7a30, b: 0xffe2b0, share: 45, opening: 4.55, wait: 1.5, full: 6, range: 60, high: 24, size: [0.4, 6.5], reach: [6, 26], dig: 15, fire: 14, hang: 0.9, fall: 0.8,
    name: '집결', desc: '땅과 나무와 돌을 하늘로 끌어 모아 운석으로 떨어뜨립니다', how: '누르고 있을수록 커지고, 놓으면 떨어집니다' },
  { id: 'zenith', wave: [16, 1.4, 5.5], waveGain: 26, mp: 48, icon: 102, way: 'hold', style: 'holy', element: 3, a: 0xff9a20, b: 0xfff6d0, share: 30, opening: 4.2, wait: 1.5, full: 3.5, range: 75, rise: 14, size: [0.3, 3], speed: 30, fire: 12,
    name: '천정', desc: '하늘로 떠올라 작은 태양을 키우고, 땅에 던집니다', how: '누르고 있으면 태양이 자라고, 놓으면 던집니다' },
  { id: 'doom', aims: false, mp: 90, icon: 1, way: 'tap', style: 'blood', element: 0, a: 0xff1808, b: 0xffb070, share: 24, wait: 4, life: 13.5, reach: 34,
    name: '종말', desc: '하늘에 난 구멍이 세상을 통째로 삼킵니다 · 끝나면 모든 것이 처음대로 돌아옵니다', how: '한 번 누르면 멈출 수 없습니다' },
  { id: 'shrine', sever: true, blade: true, aims: false, mp: 44, icon: 131, way: 'hold', style: 'blood', element: 0, a: 0xc01818, b: 0xffd8c8, share: 1.35, last: 3, wait: 2, reach: 22, life: 6.2, turn: 0.45,
    name: '사당', desc: '핏빛 어둠의 장막 안에서 칼날이 몰아칩니다', how: '짧게 누르면 큰 베기 여러 번 · 길게 누르면 칼날의 폭풍' },
  { id: 'gaze', wave: [6, 0.6, 1.4], waveGain: 11, mp: 10, upkeep: 6, icon: 103, way: 'hold', style: 'dark', element: 0, a: 0x6a1a90, b: 0xffd060, share: 5.6, wait: 0.8, range: 30, most: 9, beat: 1, reach: [3, 8.5], rise: 7,
    name: '응시', desc: '거대한 두 눈이 열려 그 아래 모든 것을 짓누릅니다', how: '짧게 누르면 한 번 · 누르고 있으면 점점 넓게 짓누릅니다' },
  { id: 'spear', wave: [10, 1, 3.4], waveGain: 18, mp: 34, icon: 98, way: 'hold', style: 'thunder', element: 5, a: 0x6fa8ff, b: 0xffffff, share: 13.2, wait: 0.7, full: 2.2, range: 75, speed: 62, rise: 4, rings: 7,
    name: '제우스의 창', desc: '번개의 창을 던져 꽂고, 그 위로 하늘이 내려칩니다', how: '누르고 있을수록 강해지고, 놓으면 던집니다' },
  { id: 'constellation', aims: false, mp: 30, icon: 102, way: 'draw', style: 'holy', element: 0, a: 0xb89cff, b: 0xffffff, share: 0.64, wait: 0.4, most: 48, apart: 0.42, off: 3.4, volleyInterval: 0.045, speed: 26,
    name: '성좌', desc: '빛의 원을 하늘에 그리면, 원마다 적을 쫓는 빛살이 쏟아집니다', how: '누른 채 둘러보며 원을 그리고, 놓으면 쏟아집니다' },
  { id: 'vermilion', wave: [20, 1, 3.6], mp: 3, icon: 96, way: 'tap', style: 'blood', element: 0, a: 0xff1c28, b: 0xffc0a0, share: 0.7, last: 4, wait: 0.085, every: 0.14, speed: 36, reach: 2.3, great: 7, count: 11, rest: 2.5,
    name: '주홍', desc: '붉은 빛을 연달아 쏩니다 · 열한 번째는 크게 터집니다', how: '여러 번 누르거나 누르고 있습니다' },
  { id: 'nadir', wave: [14, 1.3, 5], waveGain: 26, mp: 42, icon: 100, way: 'hold', style: 'thunder', element: 5, a: 0x2438c8, b: 0xa8d0ff, share: 16, opening: 3.5, wait: 1.2, full: 1.6, range: 60, rise: 14, rings: 5, short: 0.35,
    name: '나락', desc: '힘을 모아 높이 떠올라, 바라보는 땅으로 내리꽂힙니다', how: '짧게 누르면 도약 · 길게 누르고 놓으면 내리꽂힙니다' },
  { id: 'lightning', mp: 5, icon: 98, way: 'tap', style: 'thunder', element: 5, a: 0x8fb8ff, b: 0xffffff, share: 1.8, wait: 0.22, every: 0.3, range: 45, reach: 1.7,
    name: '번개', desc: '바라보는 곳에 바로 벼락이 떨어집니다', how: '누를 때마다 한 번' },
  { id: 'ward', aims: false, mp: 5, upkeep: 3, icon: 160, way: 'hold', style: 'holy', element: 0, a: 0x60c8ff, b: 0xffffff, share: 1.1, wait: 0.25, reach: 1.45, least: 0.6, most: 8, parry: 0.28,
    name: '보호막', desc: '날아오는 것을 모두 막습니다 · 맞기 직전에 펼치면 되돌려 보냅니다', how: '누르고 있는 동안 펼쳐집니다' },
  { id: 'rampart', mp: 12, icon: 100, way: 'tap', style: 'earth', element: 0, a: 0xc89050, b: 0xf0dcb0, share: 2.8, wait: 0.6, range: 14, life: 14, n: 9, wide: 0.86, high: 2.7,
    name: '돌벽', desc: '땅에서 돌기둥이 솟아 적과 날아오는 것을 막습니다', how: '바라보는 곳에 솟아오릅니다' },
  // ---- ten powers of the kind the tales of heroes and villains have (combat/power-magic.js) - blade: it goes by ATK
  { id: 'void', mp: 46, aims: false, icon: 103, way: 'hold', style: 'dark', element: 0, a: 0x7a22ff, b: 0xf0c8ff, share: 15, wait: 1.2, full: 1.6, range: 62, speed: 27, size: [0.8, 3.1],
    name: '허식', desc: '끌어당기는 힘과 밀어내는 힘을 하나로 합쳐, 지나는 길의 모든 것을 흔적도 없이 지웁니다', how: '누르고 있으면 두 힘이 자라고, 놓으면 합쳐져 날아갑니다' },
  { id: 'armory', mp: 8, upkeep: 5, aims: false, icon: 131, way: 'pour', style: 'holy', element: 0, a: 0xffa820, b: 0xfff2b0, blade: true, share: 0.2, wait: 0.4, range: 60, speed: 46, most: 46, stay: 3,
    name: '무한의 병기고', desc: '가진 무기들의 환영이 허공에서 쏟아집니다 · 무기를 많이 모을수록 강해집니다', how: '누르고 있는 동안 바라보는 곳으로 쏟아집니다' },
  { id: 'flash', sever: true, mp: 20, aims: false, icon: 98, way: 'hold', style: 'thunder', element: 5, a: 0xffc820, b: 0xfffbe0, blade: true, share: 6.5, wait: 0.5, full: 0.7, range: 40, reach: [8, 26], hush: 0.5,
    name: '섬광 발도', desc: '눈보다 빠르게 내달립니다 · 칼을 거두는 순간 지나온 길의 모든 것이 갈라집니다', how: '누르고 있을수록 멀리 가고, 놓으면 내달립니다' },
  { id: 'mind', wave: [5, 0.8, 2.4], waveGain: 15, mp: 8, upkeep: 3, aims: false, icon: 101, way: 'hold', hand: 'soul', style: 'arcane', element: 0, a: 0x28d8a8, b: 0xd8fff0, share: 3, wait: 0.35, range: 45, speed: 30,
    name: '염동력', desc: '탑의 꼭대기든 나무든 바위든 적이든 마음으로 붙잡아 휘두르고 던집니다', how: '바라보고 누르면 붙잡고, 둘러보며 휘두르고, 놓으면 던집니다' },
  { id: 'arise', mp: 38, aims: false, icon: 1, way: 'tap', style: 'dark', element: 0, a: 0x6a28ff, b: 0xc8a0ff, share: 0.75, wait: 1.2, life: 45, range: 24, keep: 120, most: 6, speed: 5.2, beat: 1.1,
    name: '일어나라', desc: '쓰러진 적이 그림자 병사로 일어나 함께 싸웁니다 · 아무도 없으면 자신의 그림자가 일어납니다', how: '한 번 누르면 가까이 쓰러진 적이 여섯까지 일어납니다' },
  { id: 'punch', wave: [14, 1.4, 5], waveGain: 34, mp: 60, aims: false, icon: 100, way: 'hold', style: 'earth', element: 0, a: 0xffd890, b: 0xffffff, blade: true, share: 20, wait: 2, full: 1.2, reach: 66, speed: 75,
    name: '진심 펀치', desc: '힘을 모을수록 강해지는 한 방 · 구름이 갈라지고 앞에 남는 것이 없습니다', how: '누르고 있으면 힘을 모으고, 놓으면 내지릅니다' },
  { id: 'infinity', mp: 8, upkeep: 4, aims: false, icon: 160, way: 'hold', style: 'arcane', element: 0, a: 0x3f86ff, b: 0xe8f8ff, share: 2.8, wait: 0.35, reach: 4.6, stop: 1.15,
    name: '무한', desc: '다가오는 모든 것이 끝없이 느려져 닿지 못합니다 · 놓으면 온 곳으로 되돌아갑니다', how: '누르고 있는 동안 아무것도 닿지 않습니다' },
  { id: 'mark', mp: 8, icon: 98, way: 'tap', style: 'thunder', element: 5, a: 0xffc830, b: 0xffffe0, share: 2.4, wait: 0.3, range: 60, speed: 44, life: 25,
    name: '뇌신의 표식', desc: '표식을 새긴 칼을 던지고, 순식간에 그 자리로 옮겨 갑니다', how: '한 번 누르면 던지고, 다시 누르면 칼이 있는 곳으로 갑니다' },
  { id: 'return', mp: 40, aims: false, icon: 103, way: 'tap', style: 'dark', element: 0, a: 0x6a18a0, b: 0xe0a8ff, share: 0, wait: 1.5, life: 60, back: 5, least: 0.3,
    name: '사망귀환', desc: '일 분 안에 쓰러지면 몇 초 전으로 돌아가 깨어납니다 · 이야기의 진행은 그대로 남습니다', how: '한 번 누르면 맹세가 일 분 동안 이어집니다' },
  { id: 'illusion', mp: 30, aims: false, icon: 102, way: 'tap', style: 'arcane', element: 0, a: 0x9a7cff, b: 0xe8f4ff, share: 0, wait: 1.5, life: 12, reach: 18,
    name: '완전한 환영', desc: '적들이 서로를 당신으로 보고 저희끼리 싸웁니다 · 보스는 속지 않습니다', how: '한 번 누르면 둘레의 적이 환영에 빠집니다' },
  // ---- eight wonders (combat/wonder-magic.js)
  { id: 'beam', mp: 52, aims: false, icon: 102, way: 'hold', style: 'holy', element: 9, a: 0x58a8ff, b: 0xf4fbff, share: 0.9, wait: 1.6, full: 1.8, range: 70, turn: 2.4,
    name: '종언의 빛', desc: '모은 빛을 한 줄기로 쏟아 냅니다 · 닿는 땅은 녹고 건물은 뚫립니다 · 천천히 시선을 따라옵니다', how: '누르고 있을수록 굵고 길게 이어지고, 놓으면 쏟아집니다' },
  { id: 'tide', mp: 30, aims: false, icon: 99, way: 'hold', style: 'water', element: 6, a: 0x1c6f8c, b: 0xdff6fa, share: 15, wait: 1.2, full: 1.5, speed: 13, wide: [4.5, 11], tall: [2, 5], far: [16, 42], sea: 1.3,
    name: '대해일', desc: '바다를 일으켜 적과 나무를 쓸어 갑니다 · 불을 끄고 땅을 적십니다 · 호수 곁에서는 더 커집니다', how: '누르고 있을수록 높고 넓어지고, 놓으면 밀려갑니다' },
  { id: 'grove', mp: 34, icon: 102, way: 'hold', style: 'earth', element: 0, a: 0x5fae38, b: 0xe6ffa8, share: 10, squeeze: 1, wait: 1.2, full: 1.4, range: 45, reach: [3.5, 11], trees: [3, 13], bind: 4.5, life: 20,
    name: '수해', desc: '태고의 나무들이 땅을 뚫고 솟아 적을 휘감습니다 · 불이 닿으면 타 버려 적이 풀려납니다', how: '누르고 있을수록 숲이 넓어지고, 놓으면 솟아오릅니다' },
  { id: 'dragon', wave: [9, 1, 3.4], waveGain: 17, mp: 24, upkeep: 6, aims: false, icon: 96, way: 'hold', style: 'dark', element: 3, a: 0x7a1cff, b: 0xffb0f0, share: 23, pass: 1.5, beat: 0.45, wait: 1, full: 4, range: 55, speed: 17, dive: 36,
    name: '흑염룡', desc: '검은 불꽃의 용이 바라보는 곳으로 날며 물어뜯습니다 · 오래 날수록 마지막 폭발이 커집니다', how: '누르고 있는 동안 시선으로 이끌고, 놓으면 내리꽂힙니다' },
  { id: 'zero', mp: 26, upkeep: 5, aims: false, icon: 97, way: 'hold', style: 'ice', element: 4, a: 0x58b8f0, b: 0xf0fcff, share: 23, wait: 1.4, full: 2.8, most: 7, reach: [3.5, 16],
    name: '절대영도', desc: '자신을 중심으로 모든 것을 얼리고, 한꺼번에 깨뜨립니다 · 오래 얼린 적일수록 크게 다칩니다', how: '누르고 있을수록 넓게 얼고, 놓으면 산산이 부서집니다' },
  { id: 'heaven', sever: true, blade: true, mp: 42, aims: false, icon: 131, way: 'hold', style: 'holy', element: 9, a: 0xffc860, b: 0xffffff, share: 16, wait: 1.6, full: 1.5, reach: [14, 46], wide: 2.6,
    name: '개천검', desc: '하늘에 닿는 검을 세워 한 줄로 내려칩니다 · 길게 뻗지만 폭이 좁습니다', how: '누르고 있을수록 검이 자라고, 놓으면 내려칩니다' },
  { id: 'petals', blade: true, mp: 8, upkeep: 5, aims: false, icon: 101, way: 'pour', hand: 'soul', style: 'wind', element: 0, a: 0xff7ab0, b: 0xfff0f6, share: 0.8, beat: 0.16, wait: 0.35, range: 40, speed: 22, reach: 2.1,
    name: '천 개의 꽃잎', desc: '칼날 같은 꽃잎이 바라보는 곳에서 휘몰아칩니다 · 날아오는 것도 베어 냅니다', how: '누르고 있는 동안 시선으로 이끌고, 놓으면 흩날립니다' },
  { id: 'drift', wave: [7, 1, 3], waveGain: 17, mp: 26, upkeep: 5, icon: 100, way: 'hold', style: 'arcane', element: 0, a: 0x6f8cff, b: 0xe8f0ff, share: 23, wait: 1.2, full: 3, most: 8, range: 45, reach: [4, 12],
    name: '무중력', desc: '땅과 나무와 적이 두둥실 떠오르고, 다시 한꺼번에 떨어집니다', how: '누르고 있는 동안 떠오르고, 놓으면 내리꽂힙니다' },
  // ---- ten legends (combat/legend-magic.js) - toll: MP for each blow it stops or slips
  { id: 'rift', mp: 46, aims: false, icon: 100, way: 'hold', style: 'earth', element: 0, a: 0x9fc4d8, b: 0xffffff, share: 20, wait: 1.8, full: 1.6, far: [16, 46], fan: 0.42,
    name: '천지균열', desc: '허공을 때려 금을 냅니다 · 땅이 갈라지고 건물이 넘어지고, 온 세상이 기웁니다', how: '누르고 있으면 힘을 모으고, 놓으면 허공을 때립니다' },
  { id: 'giant', sever: true, mp: 34, upkeep: 5, toll: 6, aims: false, icon: 160, way: 'turn', style: 'arcane', element: 0, a: 0x6f8fc8, b: 0xffe6a8, share: 4, wait: 1, full: 0.8, reach: 12,
    name: '수호 거신', desc: '빛의 거신이 몸을 감싸고 섭니다 · 공격을 막을 때마다 MP를 쓰고, 건물만 한 검을 휘두릅니다', how: '한 번 누르면 섭니다 · 짧게 누르면 휘두르고, 길게 누르면 내려칩니다' },
  { id: 'trance', mp: 22, upkeep: 3, toll: 4, aims: false, icon: 102, way: 'tap', style: 'holy', element: 0, a: 0xaab8d8, b: 0xffffff, blade: true, share: 1.4, wait: 0.6, range: 4.5,
    name: '무아', desc: '몸이 스스로 공격을 피하고 되받아칩니다 · 피할 때마다 MP를 쓰고, 손은 자유롭습니다', how: '한 번 누르면 시작되고, 다시 누르면 끝납니다' },
  { id: 'bounce', mp: 28, aims: false, icon: 101, way: 'hold', hand: 'soul', style: 'wind', element: 0, a: 0xff6a8a, b: 0xfff4e8, share: 8.5, knock: 0.8, wait: 1.1, full: 1.4, range: 34, speed: 46, size: [0.5, 2.2], reach: [5, 13], life: 6.5,
    name: '고무 세상', desc: '늘어나는 거대한 주먹을 날립니다 · 맞은 곳은 고무가 되어 모든 것이 튀어 오릅니다', how: '누르고 있으면 주먹이 커지고, 놓으면 날아갑니다' },
  { id: 'bomb', mp: 9, aims: false, icon: 96, way: 'hold', style: 'fire', element: 3, a: 0xff5a7a, b: 0xffd8c0, share: 2, wait: 0.3, full: 0.4, range: 32, most: 6, life: 45,
    name: '폭탄의 손길', desc: '바라보는 것을 폭탄으로 바꿉니다 · 여섯 개까지 두었다가 한꺼번에 터뜨립니다', how: '짧게 누르면 폭탄을 심고, 길게 누르면 모두 터집니다' },
  { id: 'chamber', sever: true, mp: 26, upkeep: 4, aims: false, icon: 131, way: 'turn', style: 'arcane', element: 0, a: 0x40b8d8, b: 0xe8fcff, blade: true, share: 2, wait: 1, full: 1.4, reach: [6, 15], most: 14, many: 6,
    name: '절개의 방', desc: '방 안의 모든 것을 아프지 않게 가르고 자리를 바꿉니다 · 방이 닫히면 모든 상처가 한꺼번에 돌아옵니다', how: '누르고 있으면 방이 넓어집니다 · 짧게 누르면 베고, 길게 누르면 자리를 바꿉니다' },
  { id: 'pyre', mp: 12, upkeep: 6, aims: false, icon: 96, way: 'pour', style: 'dark', element: 10, a: 0xb0204a, b: 0xffb8c8, share: 1.8, wait: 0.6, range: 34, stay: 8, cling: 6, beat: 0.5, most: 26,
    name: '꺼지지 않는 불', desc: '바라보는 곳에 검은 불이 붙습니다 · 물 위에서도 타오르고, 다 탈 때까지 꺼지지 않습니다', how: '누르고 있는 동안 바라보는 곳에 불이 붙습니다' },
  { id: 'rail', speed: 260, mp: 30, aims: false, icon: 98, way: 'hold', style: 'thunder', element: 5, a: 0xffa040, b: 0xe8f4ff, share: 12, wait: 1.1, full: 1, range: 75, far: 90,
    name: '뇌전의 동전', desc: '동전 하나를 번개로 쏘아 냅니다 · 가로막는 모든 건물을 일직선으로 꿰뚫습니다', how: '누르고 있으면 전기가 모이고, 놓으면 쏩니다' },
  { id: 'forge', mp: 24, icon: 100, way: 'hold', style: 'earth', element: 0, a: 0xffc040, b: 0xfff0c0, share: 4.5, wait: 0.9, half: 0.5, full: 1.3, range: 30, fist: 5.5, shots: 4, life: 7,
    name: '연성', desc: '땅이 원하는 모양으로 일어섭니다 · 가시, 거대한 주먹, 그리고 대포', how: '짧게 누르면 가시 · 조금 누르면 주먹 · 오래 누르면 대포' },
  { id: 'march', mp: 70, aims: false, icon: 1, way: 'tap', style: 'earth', element: 0, a: 0xff6a30, b: 0xffd8b0, share: 3.5, wait: 3, many: 5, tall: 13, indoors: 4.5, far: 48,
    name: '거인의 행진', desc: '거인들이 등 뒤에서 나타나 나란히 걸어갑니다 · 밟히는 것은 무엇이든 무너집니다', how: '한 번 누르면 바라보는 쪽으로 걸어갑니다' },
  // ---- three laws (combat/law-magic.js) - warp's toll: the doors; echo's: each move that comes round again, part: at how much of its strength
  { id: 'crush', wave: [12, 1.1, 1.8], waveGain: 34, mp: 48, icon: 103, way: 'hold', style: 'dark', element: 0, a: 0x4a2a9a, b: 0xd8c8ff, share: 20, wait: 2, full: 2.2, range: 55, deep: [0.8, 1.5], tall: 34, stay: 1.8,
    name: '하늘의 무게', desc: '하늘이 통째로 내려앉아 넓은 땅을 납작하게 누릅니다 · 건물은 꼭대기부터 무너집니다', how: '누르고 있을수록 넓어지고, 놓으면 내려앉습니다' },
  { id: 'warp', mp: 10, toll: 16, icon: 102, way: 'hold', style: 'arcane', element: 0, a: 0x2f6bff, b: 0xe0f4ff, share: 3.5, wait: 0.35, full: 0.45, range: 60, burst: 2.6, life: 40,
    name: '접힌 공간', desc: '바라보는 곳으로 순식간에 옮겨 갑니다 · 또는 두 곳을 잇는 문을 엽니다', how: '짧게 누르면 옮겨 가고, 길게 누르면 두 개의 문이 열립니다' },
  { id: 'echo', mp: 24, upkeep: 4, toll: 3, aims: false, icon: 101, way: 'tap', style: 'holy', element: 0, a: 0xffb040, b: 0xfff4d0, share: 0, wait: 0.6, echoes: 3, part: 0.6, gap: 0.32, slow: 0.8,
    name: '되풀이되는 순간', desc: '당신의 모든 공격이 세 번 더 되풀이됩니다 · 되풀이되는 공격마다 MP를 씁니다', how: '한 번 누르면 시작되고, 다시 누르면 끝납니다' },
]);
const BY_ID = new Map(CHEATS.map(c => [c.id, c]));
export const cheatOf = id => BY_ID.get(id) || null;
export const spellType = c => destructionOf(c).type;
// Keep a quick release useful without granting the damage of a long hold.
export const chargedShare = (c, fraction) => c.opening + (c.share - c.opening) * Math.max(0, Math.min(1, fraction));
const BLOWS = new Map();
// One share is a reference strike, before guard and elemental rates. Half
// comes from the better offensive stat and half from the spell's 80/20 mix.
// Keep live stats in the formula for delayed hits, burns and stat changes.
// Split sustained attacks into per-hit shares in the catalogue above.
export const blowOf = (c, share) => {
  if (cheatOf(c?.id) !== c || !Number.isFinite(share) || share < 0) throw new Error('Invalid spell hit');
  const k = `${c.id}:${share}`;
  if (BLOWS.has(k)) return BLOWS.get(k);
  const blade = spellType(c) === 1;
  const specialty = blade ? '4*a.atk+a.mat' : '4*a.mat+a.atk';
  const stats = '(5*Math.max(a.atk,a.mat)+' + specialty + ')';
  const defense = blade ? 'b.def' : 'b.mdf';
  // At high ATK a flat deduction barely touches a swing, while a divisor
  // used to remove most of a spell. Keep the better curve at either extreme.
  const formula = `Math.max(${stats}*40/(100+${defense}),${stats}*0.4-2*${defense})*${share}`;
  BLOWS.set(k, { id: -1 - CHEATS.indexOf(c), name: c.name, description: '', icon_index: c.icon, note: '<絶対命中>', style: c.style, hand: c.hand || c.style, cheat: c, scope: 1, occasion: 0, speed: 0, success_rate: 100, repeats: 1, hit_type: spellType(c), animation_id: 0, stype_id: 0, mp_cost: c.mp, tp_cost: 0, tp_gain: 0,
    required_wtype_id1: 0, required_wtype_id2: 0, effects: [], features: [], damage: { type: share > 0 ? 1 : 0, element_id: c.element, formula, variance: 0, critical: false } });
  return BLOWS.get(k);
};
export const cheatSkill = id => { const c = cheatOf(id); return c && blowOf(c, 0); };

// Resolve saved IDs afresh after a database or character change.
export function skillOf(kind, id, skills) {
  if (kind === 'cheat') return cheatSkill(id);
  return kind === 'skill' && Number.isInteger(id) && id > 0 ? skills?.[id] || null : null;
}

export function skillCosts(actor, skill, { free = false, resuming = false } = {}) {
  const c = skill.cheat;
  const cost = s => actor?.skillMpCost?.(s) ?? Math.floor((s.mp_cost || 0) * (actor?.mcr ?? 1));
  if (!c) return free ? { hp: 0, mp: 0, tp: 0 } :
    { hp: actor?.skillHpCost?.(skill) ?? 0, mp: cost(skill), tp: skill.tp_cost || 0 };
  const least = free || c.stopsTime && resuming ? 0 : Math.max(1, cost(skill));
  const mp = c.all && !free ? Math.max(least, Math.floor(actor?.mp || 0)) : least;
  const upkeep = c.upkeep && !free ? Math.max(1, cost({ mp_cost: c.upkeep })) : 0;
  return { hp: 0, mp, tp: 0, least, upkeep };
}

export function canPay(actor, { hp, mp, tp }) {
  return !!actor && actor.mp >= mp && (!tp || actor.tp >= tp) && (!hp || actor.hp > hp);
}

export function spend(actor, { hp, mp, tp }) {
  // Forced event actions can spend resources even when normal selection is blocked.
  if (mp) actor.mp = Math.max(0, actor.mp - mp);
  if (tp) actor.tp = Math.max(0, (actor.tp || 0) - tp);
  if (hp) actor.hp = Math.max(1, actor.hp - hp);
}

// Shared by the leader and companions, including automatic actions which need
// no learned-skill check. The caller supplies its own unpaused cooldown clock.
export function nativeBlock(actor, skill, cooling) {
  if (!actor || !skill || skill.cheat) return 'invalid';
  if (actor.skillSealed?.(skill.id) || actor.skillTypeUsable?.(skill) === false) return 'sealed';
  if (!(actor.skillCostPayable?.(skill) ?? canPay(actor, skillCosts(actor, skill)))) return 'cost';
  return cooling > 0 ? 'cooldown' : null;
}

export function scaleNativeDamage(skill) {
  return skill.__class === 'RPG::Skill' && destructionOf(skill).damaging && !/\ba\s*\./.test(skill.damage.formula);
}

// A paid attack ties up the hands for 0.9 s. Bring weaker conventional
// attacks towards a per-cast budget, sharing it across repeats and random
// targets. Keep authored finishers, fixed damage and resource tricks intact.
export function paidAttackDamage(value, actor, target, skill, cooldown = 0) {
  if (!(value > 0) || skill.__class !== 'RPG::Skill' || !(skill.id > 1) ||
      !(skill.scope >= 1 && skill.scope <= 6) || ![1, 5].includes(skill.damage.type) ||
      !(skill.mp_cost > 0 || skill.tp_cost > 0 || actor.skillHpCost?.(skill) > 0)) return value;
  const formula = skill.damage.formula;
  if (!/\ba\.(atk|mat)\b/.test(formula) || /\b[ab]\.(m?hp|m?mp|tp)\b/.test(formula)) return value;
  const magic = /\ba\.mat\b/.test(formula) && !/\ba\.atk\b/.test(formula);
  const power = 0.5 * Math.max(actor.atk, actor.mat) + (magic ? 0.4 * actor.mat + 0.1 * actor.atk : 0.4 * actor.atk + 0.1 * actor.mat);
  const defense = (magic ? target.mdf : target.def) || 0;
  const strike = Math.max(4 * power - 2 * defense, 400 * power / (100 + defense));
  const hits = usableRepeats(skill) * randomTargetCount(skill.scope);
  // Other attacks are available during a private cooldown. Reward some
  // of the wait as burst damage without pricing it as forced inactivity.
  const budget = strike * (4.5 + Math.min(3, cooldown * 0.5)) / hits;
  return value + 0.9 * Math.max(0, budget - value);
}

// Bosses keep their own defences and control immunity. The same contact
// always creates the same skill, regardless of which enemy it lands on.
export function enemyBlow(c, share) {
  return blowOf(c, +share.toFixed(4));
}

export const recoveryOf = c => c.every || c.wait;

// The same database skill can be used by a monster, so decide on contact
// rather than changing the damage record. Respect explicit rule-editor opt-outs.
export const ATTACK_CRIT_BONUS = 0.08;
export function skillCanCrit(skill) {
  if (skill?.damage?.type !== 1 && skill?.damage?.type !== 5) return false;
  if (skill.cheat) return cheatOf(skill.cheat.id) === skill.cheat && skill.cheat.share > 0;
  return skill.__class === 'RPG::Skill' && skill.id > 1 && skill.scope >= 1 && skill.scope <= 6 &&
    userRules().skills[skill.id]?.damage?.critical !== false;
}

// Both grips use the same initial delay and heavy threshold. The clock also
// drives the weapon glow, so it must stay continuous before the threshold.
export const meleeCharge = seconds => Math.max(0, Math.min(1, seconds - 0.15));
export const heavyCharge = charge => charge >= 0.35 ? Math.min(1, charge) : 0;

// Interpolate 35%, 50%, 75% and 100% charge at 2.5, 3.25, 4.5 and 6 strikes.
export function chargedBlow(charge) {
  const q = heavyCharge(charge);
  if (!q) return 1;
  return q <= 0.75 ? 0.75 + 5 * q : 6 * q;
}

export function registerEffects(effects) {
  for (const c of CHEATS) {
    const effect = effects[c.id];
    if (!effect?.form || !(effect.begin || effect.step || effect.release)) throw new Error('Missing spell effect ' + c.id);
  }
  for (const id of Object.keys(effects)) if (!cheatOf(id)) throw new Error('Unknown spell effect ' + id);
  return Object.freeze(effects);
}
