/** Votes with mine toggled on or off for one place. Returns a new object; the input is left alone. */
export function toggleVote(
  votes: Record<string, string[]>,
  placeId: string,
  myId: string,
  on: boolean,
): Record<string, string[]> {
  const cur = votes[placeId] ?? [];
  const has = cur.includes(myId);
  if (on === has) return votes;
  return { ...votes, [placeId]: on ? [...cur, myId] : cur.filter((v) => v !== myId) };
}

export function voterLine(voters: string[], myId: string, names: Record<string, string>): string {
  if (!voters.length) return "No votes yet";
  return voters.map((v) => (v === myId ? "You" : (names[v] ?? "?"))).join(", ");
}
