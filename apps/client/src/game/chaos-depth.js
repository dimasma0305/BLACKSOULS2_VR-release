// Chaos Dungeon checks depth after the transfer and layer increment. Generate
// commands for this arrival only, so the interpreter still owns undo, refresh,
// and the original localized increase event (284). Never edit the database.
const LAYER = 119, DEPTH = 117, DIFFICULTY = 60, RECORD = 866;
const CAP = 19, DEPTH_GATE_CLEARED = 860;
const add = (id, amount) => ({ code: 122, indent: 0, parameters: [id, id, 1, 0, amount] });

export function chaosDepthCommands(state, original) {
  // The hub can also start the separate Space-Time Dungeon.
  if (!state?.sw(675) || state.sw(676) || !original?.some(c => c.code === 117 && c.parameters[0] === 284))
    return original;

  const depth = state.v(DEPTH);
  const target = Math.min(Math.floor(state.v(LAYER) / 10), state.sw(DEPTH_GATE_CLEARED) ? CAP : 9);
  const gain = Math.min(target - depth, CAP - state.v(DIFFICULTY));
  if (gain <= 0) return [];

  // A suspended run or a jump can span several milestones. Apply all but
  // the final step silently. Event 284 adds one to both and announces once.
  const list = [];
  if (gain > 1) list.push(add(DIFFICULTY, gain - 1), add(DEPTH, gain - 1));
  const record = state.v(RECORD);
  const reached = Math.min(8, depth + gain);
  if (reached > record) list.push(add(RECORD, reached - record));
  list.push({ code: 117, indent: 0, parameters: [284] }, { code: 0, indent: 0, parameters: [] });
  return list;
}
