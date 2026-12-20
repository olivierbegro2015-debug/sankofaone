// Lot B · ECH-04 : identical reminders are shown once with their number and their most recent date.
// Pure presentation rule: nothing is deleted or marked done.
export type NoteLike = { id: string; title: string; body: string; createdAt: string };
export type NoteGroup = { id: string; title: string; body: string; latest: string; count: number };

const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();

export function groupNotes(notes: NoteLike[]): NoteGroup[] {
  const groups = new Map<string, NoteGroup>();
  for (const n of notes) {
    const key = `${norm(n.title)}\u0000${norm(n.body)}`;
    const g = groups.get(key);
    if (!g) groups.set(key, { id: n.id, title: n.title, body: n.body, latest: n.createdAt, count: 1 });
    else { g.count += 1; if (n.createdAt > g.latest) { g.latest = n.createdAt; g.id = n.id; } }
  }
  return [...groups.values()].sort((a, b) => (a.latest < b.latest ? 1 : a.latest > b.latest ? -1 : 0));
}
