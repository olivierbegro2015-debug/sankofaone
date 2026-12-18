// Browser-safe: how a company is named in the company picker and how the treasury summary is dated.
type Biz = { id: string; name: string; legalForm?: string; country?: string };

/** Two companies with the same name are told apart by their legal form and country. */
export function businessLabel(b: Biz, all: readonly Biz[]): string {
  const same = all.filter(o => o.name.trim().toLowerCase() === b.name.trim().toLowerCase());
  if (same.length < 2) return b.name;
  const extra = [b.legalForm, b.country].filter(Boolean).join(' · ');
  const label = extra ? `${b.name} — ${extra}` : b.name;
  const clash = same.filter(o => [o.legalForm, o.country].filter(Boolean).join(' · ') === extra);
  return clash.length > 1 ? `${label} (${clash.findIndex(o => o.id === b.id) + 1})` : label;
}

/** Day of the most recent recorded operation, or '' when there is none. */
export function lastEntryDay(journal: readonly { date: string }[] | undefined): string {
  const last = (journal ?? []).map(e => e.date).filter(d => /^\d{4}-\d{2}-\d{2}/.test(d)).sort().pop();
  return last ? new Date(`${last.slice(0, 10)}T00:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
}
