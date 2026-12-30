import * as THREE from 'three';

// Models revolve around local Y. The event supplies the phase, including
// when its move route stops, runs backwards or is restored by rewind.
const gear = (style, radius, teeth, height, upright = false) =>
  ({ kind: 'model', style, radius, teeth, height, upright, rotor: true });
const wheels = new Map([
  ['!$水車9', gear('towerWheel', 2.87, 36, 2.88, true)],
  ['!$水車14', gear('towerPinion', 1.79, 28, 1.8, true)],
  ['!$水車24', gear('buriedWheel', 2.86, 36, 0.26, true)],
  ['!歯車1', gear('largeCog', 2.1, 24, 0.89)],
  ['!歯車2', gear('smallCog', 1.34, 20, 0.66)],
  ['!歯刃', gear('sawBlade', 0.71, 16, 0.74, true)],
]);
const shapes = new Map([...wheels.values()].map(p => [p.style, p]));
const poses = new Map([...wheels.values()].map(wheel => [wheel, [0, 1, 2, 3].map(pose =>
  ({ ...wheel, pose, brace: wheel.style === 'towerWheel' || wheel.style === 'towerPinion' }))]));
export const clockworkStyle = style => shapes.has(style);

export function clockworkProfile(ch) {
  const wheel = wheels.get(ch.characterName);
  if (!wheel || ch.priorityType !== 1 || ch.through || ch.symbolId != null ||
      ch.moveRouteForcing || ch.acting) return null;
  const slot = ch.characterIndex || 0;
  const move = ch.moveType || ch.page?.move_type;
  if (wheel.style === 'sawBlade') {
    // Only the stopped blade is scenery. The moving hazard retains its
    // contact damage, animation frames, route and original event art.
    if (slot !== 5 || move || ch.stepAnime) return null;
  } else {
    if (ch.stepAnime || (wheel.upright ? slot !== 0 : slot > 3)) return null;
    if (move) {
      const route = ch.page?.move_route;
      if (move !== 3 || !route?.repeat || !route.list?.some(c => c.code >= 16 && c.code <= 19) ||
          !route.list.every(c => c.code === 0 || c.code >= 15 && c.code <= 19)) return null;
    }
  }
  if (ch.list?.some(c => ![0, 108, 408].includes(c.code))) return null;
  // Distinguish bare discs, spokes and the deeply recessed wheel.
  return poses.get(wheel)[wheel.upright ? ch.pattern : slot] || null;
}

export function placeClockwork(mesh, profile, direction) {
  const phase = (direction - 2) * Math.PI / (4 * profile.teeth);
  mesh.rotation.set(profile.upright ? Math.PI / 2 : 0, phase, 0);
  mesh.position.y += profile.height;
}

const rgb = n => new THREE.Color(n);
const brass = rgb(0xbd842c), bright = rgb(0xf2c568), bronze = rgb(0x865021), shade = rgb(0x442a17);
const iron = rgb(0x393035), blade = rgb(0x9e3032), edge = rgb(0xe5b59d);

// A fixed bearing and column behind the rotating face. The tower floor is
// open here, so the column continues down into the shaft below the walk.
export function axleStand(s, height, round) {
  const z = -height * 0.32;
  for (const side of [-1, 1]) {
    const x = side * 0.27;
    s.beam([x, height / 2 - 5, z], [0.103, height / 2 + 5, 0.124], iron);
    s.beam([x, height / 2 - 5, z + 0.129], [0.026, height / 2 + 5, 0.012], bronze);
  }
  for (let y = height; y > -10; y -= 1.64)
    s.beam([0, y, z], [0.414, 0.106, 0.155], shade);
  round(s, 0, height, z, [[0, -0.22, iron], [0.46, -0.22, bronze], [0.49, -0.17, bright],
    [0.49, 0.14, shade], [0.41, 0.18, brass], [0, 0.18, iron]], 12, new THREE.Matrix4().makeRotationX(Math.PI / 2));
}

export function clockwork(s, style, pose, round) {
  const { radius: r, teeth, upright } = shapes.get(style);
  const saw = style === 'sawBlade', hollow = upright && pose === 1;
  const metal = saw ? blade : pose === 2 ? bronze : brass, rim = saw ? edge : bright;
  const h = r * (saw ? 0.062 : upright ? 0.142 : 0.083);
  const ring = rows => round(s, 0, 0, 0, rows.map(([x, y, c]) => [x * r, y * h, c]), teeth);
  const radial = (n, i, distance, size, colour, y = 0, skew = 0) => {
    const a = 2 * Math.PI * i / n;
    s.beam([distance * r * Math.cos(a), y * h, -distance * r * Math.sin(a)], size, colour,
      new THREE.Matrix4().makeRotationY(a + skew));
  };
  ring([[0.72, -1, shade], [0.87, -1, metal], [0.91, -0.81, rim], [0.91, 0.81, shade],
    [0.87, 1, rim], [0.84, 1.02, bronze], [0.78, 1.02, metal], [0.76, 1.08, rim],
    [0.72, 1, metal], [0.72, -1, shade]]);
  for (let i = 0; i < teeth; i++)
    radial(teeth, i, 0.927, [r * 0.067, h * 0.83, r * 1.23 / teeth], metal, 0, saw ? -0.48 : 0);
  if (saw || !upright && pose === 0) ring([[0.19, -0.69, iron], [0.74, -0.69, metal],
    [0.74, 0.69, metal], [0.19, 0.69, metal], [0.19, -0.69, shade]]);
  else {
    const n = hollow ? 4 : pose === 2 ? 6 : 8;
    if (!hollow && upright) {
      ring([[0.21, -0.72, shade], [0.42, -0.72, metal], [0.42, 0.72, bronze],
        [0.39, 0.78, rim], [0.21, 0.78, metal]]);
      ring([[0.58, -0.7, shade], [0.73, -0.7, metal], [0.73, 0.74, metal],
        [0.6, 0.74, metal], [0.58, 0.61, shade], [0.58, -0.7, shade]]);
    }
    for (let i = 0; i < n; i++) {
      radial(n, i, 0.46, [0.3 * r, h * 0.69, r * (hollow ? 0.043 : 0.086)], metal);
      for (const face of [-1, 1]) radial(n, i, 0.8, [r * 0.026, h * 0.16, r * 0.026], shade, face);
    }
  }
  ring([[0, -1.6, shade], [0.22, -1.6, metal], [0.27, -1.1, rim], [0.27, 1.1, metal],
    [0.22, 1.6, rim], [0, 1.6, metal]]);
  // Horizontal gear shafts extend below the gantry. The wheel in the
  // snowfield is deliberately buried up to the axle.
  const axle = upright ? h * 2.62 : 10.9;
  round(s, 0, 0, 0, [[0, -axle, iron], [r * 0.115, -axle, iron], [r * 0.115, h * 2.34, iron],
    [r * 0.096, h * 2.51, rim], [0, h * 2.51, metal]], 12);
  s.beam([0, h * 2.52, 0], [r * 0.086, 0.011, r * 0.013], iron, new THREE.Matrix4().makeRotationY(0.68));
}
