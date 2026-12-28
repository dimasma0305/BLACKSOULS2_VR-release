// Solo combat uses metres and simulation seconds. Only the wait AFTER
// recovery changes. Break, guard, attack markers and skill costs keep their
// own clocks. The last two profiles are for mobile bosses.
const ordinary = { speed: 0, cap: 5.25, shot: 12, pause: 0.50 };
const boss = { speed: 0.4, cap: 5.7, shot: 14, pause: 0.38, special: 0.78 };
const wounded = { speed: 0.8, cap: 6.1, shot: 14, pause: 0.26, special: 0.58 };

export function pursuitProfile(e) {
  if (!e.boss) return ordinary;
  return e.b.hp <= e.b.mhp * 0.5 ? wounded : boss;
}

// Count eligible openings, not frames. Keep a real release cue even on the
// fastest beat. The committed direction, original hit and skill stay intact.
export function bossFeint(e, plan) {
  if (!e.boss || e.style !== 'melee' || e.move || e.comboStep || e.countering || e.chosenForced ||
      e.quick || plan.shape !== 'sector' || plan.certain || plan.hits !== 1) return;
  e.feintBeat = ((e.feintBeat || 0) + 1) % 3;
  if (e.feintBeat !== 2) return;
  const swing = Math.max(0.75, e.timer0);
  plan.feint = { swing, hold: swing * 0.65, delay: 0.45 };
  e.timer = e.timer0 = swing + plan.feint.delay;
}

export function windupProgress(e, from = 0) {
  if (!e.timer0) return 1;
  const elapsed = e.timer0 - e.timer, f = e.plan?.feint;
  if (!f) return (elapsed - from) / Math.max(0.1, e.timer0 - from);
  return (elapsed - Math.min(f.delay, Math.max(0, elapsed - f.hold))) / f.swing;
}

export function pursuitSpeed(profile, agi, metres) {
  // Give ground back near the target. A sprint can outrun any ordinary
  // enemy, but walking backwards alone no longer keeps it away.
  const approach = Math.min(1, Math.max(0, (metres - 2) / 4));
  return Math.min(profile.cap, 3.05 + Math.min(1.5, Math.max(0, agi) / 80) + profile.speed + 1.45 * approach);
}

export function flankOffset(e, metres) {
  // The lead member keeps the direct route. Partners peel off on opposite
  // sides, then converge before the attack locks its direction.
  if (!e.memberIndex || e.boss || e.battle.enemies.length < 2 || metres <= 3) return 0;
  return (e.memberIndex % 2 ? 1 : -1) * Math.min(1.8, (metres - 3) * 0.55);
}
