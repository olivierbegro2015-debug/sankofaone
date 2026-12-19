// Cahier UX ECH-01/02 : écart en jours entre aujourd'hui et une échéance, toujours affiché avec la date complète.
const DAY = 86_400_000;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export type DueLabel = { days: number; overdue: boolean };

/** Dates au format AAAA-MM-JJ, comparées en jours civils (sans heure ni fuseau). Date illisible → null. */
export function dueLabel(due: unknown, today: string): DueLabel | null {
  if (typeof due !== 'string' || !ISO.test(due) || !ISO.test(today)) return null;
  const a = Date.parse(`${due}T00:00:00Z`), b = Date.parse(`${today}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  const days = Math.round((a - b) / DAY);
  return { days, overdue: days < 0 };
}

type Item = { status: string; data: Record<string, unknown> };
const DONE = (s: string) => s === 'CLOSED';

/** En retard d'abord, puis l'échéance la plus proche, puis sans date ; ce qui est terminé passe en dernier. */
export function byUrgency(today: string) {
  const rank = (i: Item): [number, number] => {
    if (DONE(i.status)) return [3, 0];
    const d = dueLabel(i.data['dueDate'], today);
    return d === null ? [2, 0] : d.overdue ? [0, d.days] : [1, d.days];
  };
  return (x: Item, y: Item) => { const a = rank(x), b = rank(y); return a[0] - b[0] || a[1] - b[1]; };
}
