// Back-office steering statistics (pure, testable). Delays measured from creation to last update.
type Row = { id?: string; title?: string; status?: string; business_id?: string; created_at?: string; updated_at?: string; amount?: number | string };
export const STALE_DAYS = 7;
const OPEN = ['DRAFT', 'IN_REVIEW', 'APPROVED', 'DEPOSIT_REPORTED'];
const days = (a: string | undefined, b: number) => (b - Date.parse(a ?? '')) / 864e5;

export function steeringStats(records: Row[], payments: Row[], bizCountry: Map<string, string>, now = Date.now()) {
  const done = records.filter(r => r.status === 'OFFICIAL_PROOF_RECORDED' && r.created_at && r.updated_at);
  const avgDays = done.length ? Math.round(done.reduce((s, r) => s + days(r.created_at, Date.parse(r.updated_at ?? '')), 0) / done.length * 10) / 10 : null;
  const stale = records.filter(r => OPEN.includes(r.status ?? '') && r.updated_at && days(r.updated_at, now) > STALE_DAYS)
    .map(r => ({ id: r.id, title: r.title ?? 'Dossier', status: r.status, country: bizCountry.get(r.business_id ?? '') ?? '??', idleDays: Math.floor(days(r.updated_at, now)) }))
    .sort((a, b) => b.idleDays - a.idleDays);
  const rev: Record<string, number> = {};
  for (const p of payments) if (p.status === 'PAID') { const c = bizCountry.get(p.business_id ?? '') ?? '??'; rev[c] = (rev[c] ?? 0) + Number(p.amount); }
  const started = records.length, finished = records.filter(r => r.status === 'OFFICIAL_PROOF_RECORDED').length;
  return { avgDays, completionRate: started ? Math.round(finished / started * 100) : 0, stale, revenueByCountry: Object.entries(rev).map(([key, amount]) => ({ key, amount })).sort((a, b) => b.amount - a.amount) };
}
