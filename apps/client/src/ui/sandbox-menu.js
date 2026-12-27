// The menu's 샌드박스 (game/sandbox.js): the way in, and once there the monsters, the buildings, the sky, the reset and the
// way back.
import { G } from '../core/globals.js';
import { tr } from './i18n.js';
import { CROWDS, everyMonster } from '../game/sandbox.js';
import { TIMES, WEATHERS } from '../world/sandbox-map.js';
import { BUILDING_KINDS } from '../world/stones.js';

const BANDS = [['약한 몬스터', 3000], ['보통 몬스터', 15000], ['강한 몬스터', 60000], ['아주 강한 몬스터', Infinity]];
const NAMES = { tower: '돌탑', spire: '큰 탑', wall: '돌벽과 문', hut: '나무 오두막', keep: '작은 성', pyramid: '피라미드', colonnade: '기둥 회랑', chess: '거울 나라의 체스', table: '다과회 식탁', ruin: '무너진 방', day: '낮', night: '밤', none: '맑음', rain: '비', storm: '폭풍', snow: '눈' };

// (never made: its methods are UI's own - mixed into it in ui.js)
export class SandboxMenuPart {
  showSandbox(selected = 'monsters') {
    const box = G.sandbox;
    if (!box) return;
    this.menuSection = 'sandbox';
    this.grid.close();
    const leader = box.active && G.state?.party?.leader?.();
    const on = v => tr(v ? '켬' : '끔');
    const items = !box.active ? [
      { text: tr('샌드박스로 가기'), id: 'enter', enabled: !box.reason(), desc: box.reason() || tr('모든 마법을 쓸 수 있는 별도의 장소입니다 · 이야기와 세이브는 그대로이고, 나오면 지금 이 자리로 돌아옵니다') },
    ] : [
      { text: tr('몬스터 부르기'), id: 'monsters', right: String(box.monsters() || ''), desc: tr('바라보는 쪽에 나타납니다') },
      { text: tr('몬스터가 가만히 있음'), id: 'still', right: on(box.still) },
      { text: tr('몬스터 모두 보내기'), id: 'dismiss', enabled: box.monsters() > 0 },
      { text: box.wave ? tr('몬스터 물결 멈추기') : tr('몬스터 물결'), id: 'waves', right: G.settings.sandboxBest ? tr('최고 {n}', { n: G.settings.sandboxBest }) : '', desc: tr('물리칠 때마다 더 많고 강한 몬스터가 옵니다 · 쓰러지면 끝납니다') },
      { text: tr('자유 마법'), id: 'free', right: on(box.freeMagic), desc: tr('MP와 TP가 줄지 않고, 재사용 대기와 무기 조건이 없습니다') },
      { text: tr('플레이어 능력치'), id: 'playerStats', enabled: !!leader && !G.coop?.active,
        right: leader ? 'Lv ' + leader.level : '', desc: this.statSaveHint() },
      { text: tr('건물 세우기'), id: 'build', desc: tr('바라보는 쪽 몇 걸음 앞에 세웁니다') },
      { text: tr('꿈속의 무게'), id: 'dream', right: on(box.dream), desc: tr('플레이어와 부서진 조각이 천천히 떨어집니다') },
      { text: tr('시간'), id: 'time', right: tr(NAMES[box.sky.time]) },
      { text: tr('날씨'), id: 'weather', right: tr(NAMES[box.sky.weather]) },
      { text: tr('부서진 것 모두 고치기'), id: 'whole', right: G.vr ? '' : 'G', desc: tr('몬스터와 플레이어의 자리는 그대로입니다') },
      { text: tr('처음 상태로 되돌리기'), id: 'reset', desc: tr('부서진 것이 모두 되돌아오고, 몬스터가 사라지고, 시작한 곳에 섭니다') },
      { text: tr('샌드박스에서 나가기'), id: 'leave', desc: box.home ? tr('이야기의 떠나온 자리로 돌아갑니다') : tr('타이틀로 돌아갑니다') },
    ];
    this.list.open(tr('샌드박스'), [...items, { text: '‹ ' + tr('뒤로'), id: 'back' }], {
      index: Math.max(0, items.findIndex(i => i.id === selected)),
      onSelect: (_i, it) => this.onSandbox(it.id),
      onCancel: () => this.reopenMain('sandbox'),
    });
  }
  onSandbox(id) {
    const box = G.sandbox, next = (list, v) => list[(list.indexOf(v) + 1) % list.length];
    switch (id) {
      case 'enter': if (box.reason()) { this.showSandbox('enter'); break; } this.closeMenu(); box.enter(); break;
      case 'monsters': this.showSandboxMonsters(); break;
      case 'still': box.still = !box.still; this.showSandbox(id); break;
      case 'dismiss': box.dismiss(); this.closeMenu(); break;
      case 'free': box.freeMagic = !box.freeMagic; this.showSandbox(id); break;
      case 'playerStats': if (box.active) this.showPlayerStats(() => this.showSandbox(id)); break;
      case 'waves': if (box.wave) box.endWaves(); else if (!box.startWaves()) { this.showSandbox(id); break; } this.closeMenu(); break;
      case 'dream': box.setDream(!box.dream); this.showSandbox(id); break;
      case 'whole': this.closeMenu(); box.whole(); break;
      case 'build': this.showSandboxBuildings(); break;
      case 'time': box.setSky({ time: next(TIMES, box.sky.time) }); this.showSandbox(id); break;
      case 'weather': box.setSky({ weather: next(WEATHERS, box.sky.weather) }); this.showSandbox(id); break;
      case 'reset': this.closeMenu(); box.reset(); break;
      case 'leave': this.closeMenu(); box.leave(); break;
      default: this.reopenMain('sandbox'); break;
    }
  }
  showSandboxBuildings() {
    this.list.open(tr('건물 세우기'), [...BUILDING_KINDS.map(id => ({ text: tr(NAMES[id]), id })), { text: tr('마을 하나'), id: 'town', desc: tr('여기저기에 여러 건물을 한꺼번에 세웁니다') }], {
      onSelect: (_i, it) => { this.closeMenu(); if (it.id === 'town') G.sandbox.town(); else G.sandbox.raise(it.id); },
      onCancel: () => this.showSandbox('build'),
    });
  }
  showSandboxMonsters(index = 0) {
    const all = this.sandboxMonsters ||= everyMonster();
    let low = 0;
    const bands = BANDS.map(([name, high]) => { const list = all.filter(m => m.hp >= low && m.hp < high); low = high; return { name, list }; });
    this.list.open(tr('몬스터 부르기'), [
      { text: tr('한 번에 {n}마리', { n: G.sandbox.crowd }), id: 'crowd' },
      ...bands.map(b => ({ text: tr(b.name), right: String(b.list.length), band: b, enabled: b.list.length > 0 })),
    ], {
      index,
      onSelect: (i, it) => {
        if (it.band) { this.showSandboxBand(it.band, i); return; }
        G.sandbox.crowd = CROWDS[(CROWDS.indexOf(G.sandbox.crowd) + 1) % CROWDS.length];
        this.showSandboxMonsters(0);
      },
      onCancel: () => this.showSandbox('monsters'),
    });
  }
  showSandboxBand(band, from) {
    this.list.open(tr(band.name), band.list.map(m => ({ text: m.name, id: m.id, right: `HP ${m.hp}` })), {
      onSelect: (_i, it) => { this.closeMenu(); G.sandbox.call(it.id); },
      onCancel: () => this.showSandboxMonsters(from),
    });
  }
}
