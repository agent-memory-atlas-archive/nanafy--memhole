export function wholeTurns(conversations) {
  return conversations.flatMap(({ ts, turns }) => turns.map(([id, role, text]) => ({ id, role, text, ts })));
}
