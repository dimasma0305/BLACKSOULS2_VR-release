import * as THREE from 'three';
import { rampartHeight } from './ramparts.js';

const stone = [0x213236, 0x31494e, 0x456268, 0x527075, 0x729093].map(c => new THREE.Color(c));
const brick = [0x5f3827, 0x9c6137, 0xb57a47, 0xc08d58, 0xe2b980].map(c => new THREE.Color(c));
const dark = new THREE.Color(0x0d1419);

export function rampartTower(s, round, pose) {
  const gold = pose === 198, narrow = pose === 220, h = rampartHeight(pose);
  const r = narrow ? 0.64 : 1.294, n = gold ? 8 : narrow ? 10 : 16;
  const [mortar, shadow, wall, light, trim] = gold ? brick : stone;
  const lip = h - (gold ? 0.32 : 0.62), rows = Math.round((lip - 0.26) / 0.36);
  const pitch = (lip - 0.26) / rows;
  const profile = [[0, 0, shadow], [1.065, 0, shadow], [1.065, 0.168, wall], [1, 0.26, light]];
  for (let i = 0; i < rows; i++) {
    const top = 0.26 + (i + 1) * pitch;
    profile.push([1, top - 0.035, i % 2 ? wall : light], [0.983, top - 0.019, mortar], [1, top, shadow]);
  }
  profile.push([1.086, lip + 0.146, shadow], [1.086, lip + 0.32, light],
    [0.805, lip + 0.32, trim], [0.805, lip - 0.16, shadow], [0, lip - 0.16, mortar]);
  round(s, 0, 0, 0, profile.map(([scale, y, colour]) => [scale * r, y, colour]), n);

  for (let j = 0; j < n; j++) {
    const a = j * 2 * Math.PI / n, rot = new THREE.Matrix4().makeRotationY(a);
    const block = (d, y, half, color) => s.beam([Math.sin(a) * d, y, Math.cos(a) * d], half, color, rot);
    if (!gold && !(j % 2)) block(0.922 * r, h - 0.15, [r * 0.205, 0.15, r * 0.14], wall);
    if (j % (narrow ? 5 : n / 4)) continue;
    for (const y of pose === 228 ? [0.97, 2.36, 3.8] : [lip * 0.53]) {
      const w = gold ? 0.111 : r * 0.181;
      block(r * 0.967, y, [w + 0.084, 0.41, r * 0.047], shadow);
      block(r, y, [w, 0.33, 0.026], dark);
      block(r, y - 0.387, [w + 0.109, 0.052, 0.097], light);
      block(r, y + 0.387, [w + 0.085, 0.055, 0.056], trim);
    }
  }
}
