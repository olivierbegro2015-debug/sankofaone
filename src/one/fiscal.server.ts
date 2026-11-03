// Server-only: creates automatic tax obligations and sends due-date reminders (admin client, no user input).
import { fiscalDeadlines, FISCAL_RULESET_VERSION, REMINDER_DAYS } from './fiscal';

type Db = any;

export async function syncBusinessFiscal(db: Db, business: { id: string; country: string; legal_form: string }, now = new Date()) {
  const deadlines = fiscalDeadlines(business.country, business.legal_form, now, 3);
  if (!deadlines.length) return 0;
  const { data: existing } = await db.from('records').select('data').eq('business_id', business.id).eq('kind', 'obligations');
  const have = new Set((existing ?? []).map((r: any) => r.data?.source));
  const at = now.toISOString();
  const rows = deadlines.filter(d => !have.has(d.key)).map(d => ({
    id: crypto.randomUUID(), business_id: business.id, kind: 'obligations', title: d.title, status: 'OPEN',
    data: { dueDate: d.dueDate, responsible: d.authority, source: d.key, legalSource: d.source, ruleset: FISCAL_RULESET_VERSION, automatic: true, confirmed: d.confirmed },
    created_at: at, updated_at: at,
  }));
  if (!rows.length) return 0;
  const { error } = await db.from('records').insert(rows);
  if (error) throw error;
  await db.from('audit_events').insert(rows.map(r => ({ business_id: business.id, action: 'FISCAL_OBLIGATION_AUTO_CREATED', target_id: r.id }))).then(() => undefined, () => undefined);
  return rows.length;
}

export async function runFiscalAutomation(db: Db, now = new Date()) {
  const { data: businesses, error } = await db.from('businesses').select('id, country, legal_form');
  if (error) throw error;
  let created = 0, reminded = 0;
  for (const b of businesses ?? []) created += await syncBusinessFiscal(db, b, now);
  const today = now.toISOString().slice(0, 10);
  const { data: open } = await db.from('records').select('id, business_id, title, data').eq('kind', 'obligations').in('status', ['OPEN', 'IN_PROGRESS']);
  for (const r of open ?? []) {
    const due = r.data?.dueDate; if (!due) continue;
    const days = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000);
    const sent: number[] = Array.isArray(r.data.remindersSent) ? r.data.remindersSent : [];
    const step = REMINDER_DAYS.find(d => days <= d && days >= 0 && !sent.includes(d));
    if (step === undefined) continue;
    const { data: owners } = await db.from('memberships').select('user_id').eq('business_id', r.business_id).eq('role', 'OWNER');
    if (owners?.length) await db.from('notifications').insert(owners.map((o: any) => ({ user_id: o.user_id, business_id: r.business_id, title: days <= 1 ? 'Échéance fiscale demain' : `Échéance fiscale dans ${days} jours`, body: `${r.title} — à déclarer avant le ${due.split('-').reverse().join('/')}.` })));
    await db.from('records').update({ data: { ...r.data, remindersSent: [...sent, ...REMINDER_DAYS.filter(d => d >= step)] } }).eq('id', r.id);
    reminded++;
  }
  return { created, reminded };
}
