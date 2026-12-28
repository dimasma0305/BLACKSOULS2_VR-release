// A roaming event still owns one interpreter and one map icon. Its visible
// members are independent targets until Battle Processing takes ownership.
export function fieldBodies(symbol) {
  return symbol.bodies || (symbol.enemy ? [symbol.enemy] : []);
}

export function fieldEnemies(combat) {
  const out = [];
  for (const s of combat?.symbols?.values() || []) {
    if (s.bodies) out.push(...s.bodies);
    else if (s.enemy) out.push(s.enemy);
  }
  return out;
}

// Narrow the candidate list once per ray before sampling terrain along it.
// Keep the original vertical and obstruction tests at each sample.
export function alongRay(targets, origin, dir, range, tile, margin) {
  const flat = dir.x * dir.x + dir.z * dir.z;
  const pos = origin.clone();
  return targets.filter(e => {
    const p = e.worldPos(pos), x = p.x - origin.x, z = p.z - origin.z;
    const t = flat ? Math.max(0, Math.min(range, (x * dir.x + z * dir.z) / flat)) : 0;
    const r = (e.hr || 0) * tile + margin;
    return (x - t * dir.x) ** 2 + (z - t * dir.z) ** 2 <= r * r;
  });
}

export function clearFieldBodies(s) {
  for (const e of fieldBodies(s)) {
    e.fieldSymbol = null;
    e.marker?.dispose();
    e.remove();
  }
  s.bodies = null;
  s.enemy = null;
}

// Only actual spell contact can wake an ordinary group. Looking at a
// target, preparing a spell or checking the radius must not start a fight.
export function spellContact(combat, e) {
  if (e.battle) return true;
  const s = e.fieldSymbol;
  if (!s?.ordinary || !e.alive || e.hidden || e.offStage || e.untargetable || e.puppet) return false;
  if (!s.engaged) combat.engage(s.ev, true);
  return s.engaged;
}

// Do not infer the result of a branch, variable troop, boss script or a
// staged fight. The original event still decides which battle to start.
export function fixedEncounter(ev, troopId) {
  const battles = ev.list.filter(c => c.code === 301);
  const c = battles[0];
  return battles.length === 1 && !c.indent && c.parameters[0] === 0 && c.parameters[1] === troopId;
}

// Common respawning encounter: roll one variable, then test each distinct
// value for a fixed troop. Recognize only complete, mutually exclusive tables.
// Never execute scripts, write variables or evaluate quest conditions here.
export function rollEncounter(list, troops) {
  const start = list.findIndex(c => ![108, 408, 117].includes(c.code));
  const roll = list[start];
  if (roll?.code !== 122 || roll.indent) return null;
  const [id, end, op, type, lo, hi] = roll.parameters;
  if (id !== end || op !== 0 || type !== 2 || !Number.isInteger(lo) || !Number.isInteger(hi) || hi < lo) return null;
  const choices = new Map(), checks = new Set();
  let i = start + 1;
  while (i < list.length && list[i].code !== 0) {
    const check = list[i++], fight = list[i++];
    if (check.code !== 111 || check.indent || fight?.code !== 301 || fight.indent !== 1 || fight.parameters[0] !== 0) return null;
    const [kind, variable, operand, value, compare] = check.parameters, troopId = fight.parameters[1];
    if (kind !== 1 || variable !== id || operand !== 0 || compare !== 0 || !Number.isInteger(value) ||
        value < lo || value > hi || choices.has(value) || !troops[troopId]?.members?.some(m => !m.hidden)) return null;
    checks.add(check);
    choices.set(value, troopId);
    while (list[i]?.indent > 0) {
      if (list[i].code === 301) return null;
      i++;
    }
    if (list[i++]?.code !== 412) return null;
  }
  if (choices.size !== hi - lo + 1 || i < list.length - 1) return null;
  const value = lo + Math.floor(Math.random() * choices.size);
  return { roll, checks, value, troopId: choices.get(value) };
}

// Search open tiles close to the event, including along a narrow corridor.
// Only read the map grid here: the map is still loading its event objects.
export function groupSpots(map, x, y, count) {
  const spots = [[x, y]], grid = map?.grid;
  if (count <= 1 || !grid?.passable) return spots;
  const seen = new Set([y * grid.w + x]);
  for (let i = 0; i < spots.length && spots.length < count; i++) {
    const [cx, cy] = spots[i];
    for (const [dx, dy, d] of [[1, 0, 6], [-1, 0, 4], [0, 1, 2], [0, -1, 8]]) {
      const nx = cx + dx, ny = cy + dy, key = ny * grid.w + nx;
      if (!grid.valid(nx, ny) || seen.has(key) || Math.hypot(nx - x, ny - y) > 3 ||
          !grid.passable(cx, cy, d) || !grid.passable(nx, ny, 10 - d)) continue;
      seen.add(key);
      spots.push([nx, ny]);
      if (spots.length === count) break;
    }
  }
  return spots;
}
