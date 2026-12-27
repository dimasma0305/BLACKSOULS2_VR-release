// Small things every spell of the cheat book is made with (cheat-magic.js, power-magic.js). me: the CheatMagic, s: a spell going on.
import * as THREE from 'three';
import { clamp01 } from '../world/great-forms.js';

export const R = () => Math.random() - 0.5, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), at3 = (p, up = 0) => V(p.x, (p.y || 0) + up, p.z);
export const every = (s, k, wait) => { if (s.t < (s[k] ??= 0)) return false; s[k] = Math.max(s[k] + wait, s.t - wait); return true; };
export const grown = (s, full = s.c.full) => clamp01(s.t / full);
// on its way through the air, in steps short enough to miss nothing: fn(p) says whether it ends there
export const fly = (me, s, dt, fn) => {
  const p = V(s.x, s.y, s.z), l = Math.hypot(s.v.x, s.v.y, s.v.z) * dt, n = Math.max(1, Math.ceil(l / 0.3));
  for (let i = 0; i < n; i++) { p.addScaledVector(s.v, dt / n); if (fn(p)) { me.put(s, p); return true; } }
  me.put(s, p); me.combat?.breach?.wake?.(p, s.r || 0.5);
  return false;
};
export const meet = (me, p, r) => me.body(p, r) || me.solid(p) || me.tall(p);
export const toHand = (me, s) => me.put(s, me.hand());
export const shoot = (me, s, a, speed) => { const h = V(s.x, s.y, s.z), to = a.p.clone().sub(h); if (to.lengthSq() < 1) to.copy(a.d); s.v = to.normalize().multiplyScalar(speed); s.goes = true; s.held = false; s.free = false; s.flew = s.t; };
