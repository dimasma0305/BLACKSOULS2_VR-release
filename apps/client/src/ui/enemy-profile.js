import { $data } from '../data/data.js';
import { G } from '../core/globals.js';
import { fitLabel } from './battler-status.js';
import { hudFont, ribbon } from './desktop-hud.js';

// EnemyBattler.level is a formula compatibility value. Compare the form's
// base stats to the unscaled roster without reading the player's build.
function strength(hp, atk, def, mat, mdf, agi) {
  return 3 * Math.log1p(hp) + 3 * Math.log1p(Math.max(atk, mat)) +
    Math.log1p(def) + Math.log1p(mdf) + 2 * Math.log1p(agi);
}

let roster, scores, levels;
export function enemyLevelLabel(b) {
  const data = b.data;
  if (Number.isSafeInteger(data?.level) && data.level > 0) return `Lv ${data.level}`;
  if (!data?.params || !$data.enemies) return '';
  if (roster !== $data.enemies) {
    roster = $data.enemies;
    scores = roster.filter(d => d?.battler_name && d.params?.[0] > 0)
      .map(({ params: p }) => strength(p[0], p[2], p[3], p[4], p[5], p[6]))
      .filter(Number.isFinite).sort((a, b) => a - b);
    levels = new WeakMap();
  }
  if (scores.length < 2 || scores[0] === scores.at(-1)) return '';
  const table = G.scripts?.difficulty;
  const column = table ? G.state?.v(table.variable) || 0 : 0;
  const cached = levels.get(data);
  if (cached && cached.table === table && cached.column === column) return cached.label;
  // paramBase includes difficulty. Remove only the additional co-op HP.
  const score = strength(b.paramBase(0) / (b.coopK || 1), b.paramBase(2), b.paramBase(3),
    b.paramBase(4), b.paramBase(5), b.paramBase(6));
  let lo = 0, hi = scores.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (scores[mid] < score) lo = mid + 1;
    else hi = mid;
  }
  const label = `Lv ≈${1 + Math.round(98 * Math.min(1, lo / (scores.length - 1)))}`;
  levels.set(data, { table, column, label });
  return label;
}

const attributes = ['ATK', 'DEF', 'MAT', 'MDF', 'AGI', 'LUK'];
const number = n => n.toLocaleString('en-US');

// Sprite offsets are in the plane facing the camera. Only lift the artwork,
// keeping the original depth test, body position and aiming ray intact.
const plates = [];
const plateLayout = new WeakMap();
export function separateNameplates(enemies, camera) {
  plates.length = 0;
  for (const enemy of enemies) {
    const bar = enemy.bar;
    if (!bar?.center) continue;
    bar.center.y = 0.5;
    if (!camera?.isPerspectiveCamera || !bar.visible || !enemy.group.visible || plates.length >= 32) continue;
    if (!plates.length) camera.updateWorldMatrix(true, false);
    let row = plateLayout.get(bar);
    if (!row) plateLayout.set(bar, row = { point: bar.position.clone(), bar });
    const p = bar.getWorldPosition(row.point).applyMatrix4(camera.matrixWorldInverse);
    if (p.z >= -camera.near) continue;
    const sx = camera.projectionMatrix.elements[0] / -p.z, sy = camera.projectionMatrix.elements[5] / -p.z;
    row.x = p.x * sx;
    row.width = bar.scale.x * sx;
    row.height = bar.scale.y * sy;
    row.top = p.y * sy + row.height / 2;
    if (Math.abs(row.x) > 1 + row.width / 2 || row.top < -1 || row.top > 1) continue;
    plates.push(row);
  }
  plates.sort((a, b) => a.top - b.top);
  for (let i = 0; i < plates.length; i++) {
    const row = plates[i], original = row.top;
    const space = row.height * ((row.bar.userData.paintedHeight || 184) / 184 + 0.07);
    for (let j = 0; j < i; j++) {
      const other = plates[j];
      if (other.bottom < row.top && Math.abs(other.x - row.x) < (other.width + row.width) * 0.51)
        row.top = Math.max(row.top, other.top + space);
    }
    // Keep a crowded group close to its bodies and inside the viewport.
    row.top = Math.min(1, original + row.height * 1.8, row.top);
    row.bottom = row.top - space;
    row.bar.center.y -= (row.top - original) / row.height;
    // Keep the already placed rows ordered for the next upward scan.
    let j = i;
    while (j > 0 && plates[j - 1].top > row.top) { plates[j] = plates[j - 1]; j--; }
    plates[j] = row;
  }
  plates.length = 0;
}

// A single reusable surface for the target, including distant roaming enemies.
export class EnemyProfile {
  constructor(Panel, font, cleanName) {
    this.panel = new Panel(840, 216, 0.26);
    this.mesh = this.panel.mesh;
    this.font = hudFont(font);
    this.cleanName = cleanName;
    this.wait = 0;
  }
  hide() {
    this.mesh.visible = false;
    this.target = null;
    this.wait = 0;
  }
  update(dt, combat) {
    const old = this.target;
    if (old && (!old.alive || old.hidden || old.offStage || old.untargetable || !old.group?.visible ||
        !old.group.parent || !old.mesh?.visible || !old.mat?.visible || G.map?.transferring)) this.hide();
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.08;
    const enemy = this.target = combat.inspectEnemy();
    this.mesh.visible = !!enemy;
    if (!enemy) return;
    // A co-op guest receives host buff levels as display metadata. Evaluate
    // the regular stat getters on a view without mutating the puppet.
    const b = enemy.statusBuffs ? Object.create(enemy.b, { buffs: { value: enemy.statusBuffs } }) : enemy.b;
    const name = this.cleanName(b.name).trim(), level = enemyLevelLabel(b);
    const values = [b.hp, b.mhp, b.mp, b.mmp, b.atk, b.def, b.mat, b.mdf, b.agi, b.luk];
    const key = `${name}/${level}/${values.join('/')}`;
    if (this.key === key) return;
    this.key = key;
    const { panel, font } = this, { ctx } = panel;
    panel.clear();
    const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    const text = (label, x, y, size, color, align, width) => {
      ctx.font = `bold ${size}px ${font}`; ctx.textAlign = align; ctx.fillStyle = color;
      ctx.fillText(label, x, y, width);
    };
    ctx.textBaseline = 'middle';
    ribbon(ctx, 0, 0, 840, 216);
    const gold = '#f5d399', white = '#fff8ed';
    ctx.font = `bold 38px ${font}`;
    text(fitLabel(ctx, name, 610), 24, 34, 38, white, 'left', 610);
    text(level, 816, 34, 34, gold, 'right', 170);
    for (let i = 0; i < 2; i++) {
      const x = 24 + i * 408, v = values[i * 2], max = values[i * 2 + 1];
      const color = i ? '#84cfff' : '#ff9185';
      text(i ? 'MP' : 'HP', x, 82, 30, color, 'left', 58);
      text(`${number(v)} / ${number(max)}`, x + 384, 82, 32, white, 'right', 318);
      rect(x, 103, 384, 6, '#514846');
      rect(x, 103, 384 * Math.max(0, Math.min(1, v / Math.max(1, max))), 6, i ? '#4babe9' : '#dc4539');
    }
    // Pair physical and magical attack with their corresponding defense.
    for (let i = 0; i < 6; i++) {
      const x = 24 + Math.floor(i / 2) * 272, y = 141 + (i % 2) * 43;
      text(attributes[i], x, y, 29, gold, 'left', 72);
      text(number(values[i + 4]), x + 248, y, 33, white, 'right', 170);
    }
    panel.commit();
  }
}
