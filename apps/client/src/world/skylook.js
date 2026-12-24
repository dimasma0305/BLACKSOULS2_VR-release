// How the sky and the daylight over an outdoor map look with the richer scenery on (scenery.js): one palette for each kind
// of place (area-profiles.js), and one for the nights the original's own cool tone tells (its map note). Colours only -
// drawn by livingsky.js, and the sun or moon of it lights the map (atmosphere.js).
//   zenith, horizon: the sky overhead and at eye level (far ground fades into the horizon)
//   sun: its colour; up: how high it stands (degrees) - turn: where round the compass
//   cloud, shade: clouds in the light and under themselves; cover: how much of the sky they take (0-1)
//   stars, glow (nebula light) 0-1; ridge: the far hills' colour; tall: how high they rise (0 none)
//   light: how strong the sun or moon shines on the map; fill: what the open sky adds to it (over the area's own light)
const DAY = {
  zenith: 0x3b7cc6, horizon: 0xcde2ee, sun: 0xfff0cc, up: 47, turn: 38, cloud: 0xffffff, shade: 0x9db3cc, cover: 0.5,
  stars: 0, glow: 0, ridge: 0x6f8fa6, tall: 1, light: 1.75, fill: 0.84, night: false,
};
const PLACES = {
  town: {},
  forest: { zenith: 0x4a92c8, horizon: 0xd8ead2, sun: 0xffeab8, up: 42, cover: 0.44, ridge: 0x6d9583, tall: 1.2 },
  'spore-forest': { zenith: 0x35788e, horizon: 0xdde6b6, sun: 0xfff0b0, up: 40, cloud: 0xfbfbe2, shade: 0x8fae9e, cover: 0.52, ridge: 0x7c9a7c, tall: 1.1 },
  'fuming-forest': { zenith: 0x5a5088, horizon: 0xf2b083, sun: 0xffc188, up: 24, cloud: 0xffd9b8, shade: 0x8d6f8f, cover: 0.55, ridge: 0x7f6379, tall: 1.2 },
  snow: { zenith: 0x7fa6cd, horizon: 0xe6edf4, sun: 0xfff6e6, up: 36, cloud: 0xffffff, shade: 0xb4c3d4, cover: 0.58, ridge: 0xa9bccd, tall: 1.6, light: 1.35 },
  coast: { zenith: 0x2a76c0, horizon: 0xcfe9ee, up: 50, cover: 0.4, ridge: 0x86a9b8, tall: 0.35 },
  cemetery: { zenith: 0x474d72, horizon: 0xc9aeb0, sun: 0xffd9c0, up: 27, cloud: 0xe6cfd0, shade: 0x6e6a86, cover: 0.62, ridge: 0x6a627c, tall: 0.9, light: 1.35 },
  cosmic: { zenith: 0x05061a, horizon: 0x2a1c4c, sun: 0xd8d4ff, up: 52, cloud: 0x5a3f9a, shade: 0x1c1440, cover: 0.3, stars: 1, glow: 1, ridge: 0x1a1236, tall: 0, light: 1.05, fill: 0.9, night: true },
};
const NIGHT = {
  zenith: 0x081028, horizon: 0x33507e, sun: 0xcfdcff, up: 44, turn: -32, cloud: 0x6f86b4, shade: 0x1c2747, cover: 0.42,
  stars: 1, glow: 0.35, ridge: 0x1a2744, light: 0.95, fill: 0.86, night: true,
};

// the original's cool-night tone (its map note): told by its numbers, never by a name
export function nightNote(note = '') {
  const m = /<色調\s+(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)/i.exec(note);
  if (!m) return false;
  const [r, g, b] = m.slice(1).map(Number);
  return r <= -24 && g <= -24 && b >= Math.max(r, g) + 24;
}

// the look for a map's area (areaProfile), or null indoors
export function skyLook(profile, note = '') {
  if (!profile?.outdoor) return null;
  const place = PLACES[profile.kind] || {};
  const look = { ...DAY, ...place };
  return nightNote(note) && !look.night ? { ...look, ...NIGHT, tall: look.tall } : look;
}

// where the sun or moon stands: a unit vector { x, y, z }
export function sunDirection(look) {
  const up = look.up * Math.PI / 180, turn = look.turn * Math.PI / 180;
  return { x: Math.sin(turn) * Math.cos(up), y: Math.sin(up), z: Math.cos(turn) * Math.cos(up) };
}
