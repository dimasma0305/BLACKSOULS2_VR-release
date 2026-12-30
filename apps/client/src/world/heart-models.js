import { Color, Matrix4, Vector3 } from 'three';
import { forestMushroom } from './spore-models.js';

const rgb = hex => new Color(hex);
const paper = rgb(0xe3dec9), ink = rgb(0x262537), garnet = rgb(0xb42037);
const bark = rgb(0x533634), gold = rgb(0xeaab4a);
const yaw = a => new Matrix4().makeRotationY(a);
const roll = a => new Matrix4().makeRotationZ(a);

function card(s, x, y, z, size, angle, number) {
  const turn = yaw(angle).multiply(roll((number % 3 - 1) * 0.12));
  const stamp = (u, v, d, w, h, depth, color, diamond) => {
    const p = new Vector3(u, v, d).multiplyScalar(size).applyMatrix4(turn);
    s.beam([x + p.x, y + p.y, z + p.z], [w * size, h * size, depth * size], color,
      diamond ? turn.clone().multiply(roll(Math.PI / 4)) : turn);
  };
  stamp(0, 0, 0, 0.517, 0.71, 0.073, paper);
  const suit = number % 2 ? garnet : ink;
  // Inlay the pips through both faces so the back can be seen from
  // the upper path. The four edges carry a narrow gilt rim.
  for (const sign of [1, -1]) {
    stamp(sign * 0.486, 0, 0, 0.012, 0.674, 0.076, gold);
    stamp(0, sign * 0.672, 0, 0.498, 0.012, 0.076, gold);
    stamp(sign * 0.207, sign * 0.347, 0, 0.095, 0.095, 0.08, suit, true);
    if (number >= 4) stamp(-sign * 0.207, sign * 0.347, 0, 0.095, 0.095, 0.08, suit, true);
  }
  if (number % 2) stamp(0, 0, 0, 0.117, 0.117, 0.08, suit, true);
}

function sentry(s, round, pose) {
  for (const side of [-1, 1]) {
    s.beam([side * 0.231, 0.355, 0], [0.057, 0.32, 0.059], ink, roll(side * 0.14));
    s.beam([side * 0.285, 0.061, 0.057], [0.102, 0.061, 0.171], ink);
  }
  card(s, 0, 1.299, 0, 1, (pose - 4.5) * 0.155, 2 + pose % 4);
}

function orchard(s, round, pose, style) {
  const sweet = style === 'candyTree';
  const leaf = rgb(sweet ? 0x098695 : 0x287a47);
  const shade = leaf.clone().multiplyScalar(0.36);
  const light = leaf.clone().lerp(rgb(sweet ? 0x49e3db : 0x83c663), 0.59);
  s.lathe([[0, 0, bark], [0.54, 0, bark], [0.352, 0.38, bark], [0.274, 1.26, bark],
    [0.43, 1.86, bark], [0, 2.03, bark]], { sides: 12, lobes: a => 1 + 0.21 * Math.sin(a * 5) });
  for (let j = 0; j < 3; j++) {
    const r = [1.57, 1.34, 0.91][j], h = 1.97 + j * 0.98;
    s.lathe([[0, h - 0.87, shade], [r * 0.77, h - 0.57, shade], [r, h, leaf],
      [r * 0.81, h + 0.56, leaf], [r * 0.51, h + 0.78, light], [0, h + 0.9, light]],
    { sides: 20, lobes: a => 1 + 0.081 * Math.sin(a * 7 + j) + 0.055 * Math.cos(a * 3 - j) });
    const n = 6 - j;
    for (let i = 0; i < n; i++) {
      const a = 2 * Math.PI * i / n + j * 1.78;
      const x = Math.sin(a) * r, z = Math.cos(a) * r, y = h + 0.17 * Math.sin(i * 4);
      if ((i + j) % 2) {
        round(s, x * 0.89, y, z * 0.89, [[0, -0.46, shade], [0.38, -0.19, shade],
          [0.433, 0.08, leaf], [0.28, 0.364, light], [0, 0.46, light]], 7);
      } else if (sweet) {
        const jam = [garnet, gold, rgb(0xe55381)][(i + j) % 3];
        round(s, x, y, z, [[0, -0.33, garnet], [0.274, -0.171, jam], [0.329, -0.05, paper],
          [0.329, 0.05, paper], [0.274, 0.171, jam], [0, 0.33, jam]], 10, roll(a + 0.4));
      } else {
        // Pin each card to the crown, including the inward folds of a lobe.
        s.beam([x * 0.93, y, z * 0.93], [0.048, 0.045, r * 0.15], bark, yaw(a));
        card(s, x * 1.08, y, z * 1.08, 0.62, a, 2 + i % 4);
      }
    }
  }
}

function border(s, round, pose) {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, x = 0.47 * Math.cos(a), z = Math.sin(a) * 0.91;
    const h = 0.39 + 0.173 * (i % 3), c = [garnet, rgb(0xeb732a), rgb(0x633558)][(i + pose) % 3];
    round(s, x, 0, z, [[0, 0, paper], [0.092, 0, paper], [0.062, h, paper], [0.269, h, paper],
      [0.271, h + 0.07, c], [0.178, h + 0.243, c], [0, h + 0.29, paper]], 8);
  }
}

const caps = { roseSwirl: 0xc82154, scarletButton: 0xd43c23, blueSwirl: 0x597eba,
  orangeSwirl: 0xd94d26, rainbowSwirl: 0xb9517c };
function cap(s, round, pose, style) {
  forestMushroom(s, round, { form: style === 'scarletButton' ? 'spot' : 'spiral',
    color: caps[style], r: 0.703, lip: 0.969, rise: 0.68, stem: 0.24 }, 1);
}

export const heartModels = { cardTree: orchard, candyTree: orchard, gardenCard: sentry, capBorder: border,
  ...Object.fromEntries(Object.keys(caps).map(k => [k, cap])) };
