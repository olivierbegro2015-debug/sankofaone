// Server-only: creates automatic tax obligations and sends due-date reminders (admin client, no user input).
// Safe to run twice at the same time: obligations are unique per business and rule key (database index),
// and each reminder has a dedupe key per obligation, threshold and owner. Every scan is paginated.
import { deadlineToConfirm, fiscalDeadlines, fiscalReminderBody, FISCAL_RULESET_VERSION, REMINDER_DAYS } from './fiscal';
import { notifyUsers, ownersOf } from './notify.server';

type Db = any;
const PAGE = 500;

export async function syncBusinessFiscal(db: Db, business: { id: string; country: string; legal_form: string }, now = new Date()) {
  const deadlines = fiscalDeadlines(business.country, business.legal_form, now, 3);
  if (!deadlines.length) return 0;
  const { data: existing, error: readErr } = await db.from('records').select('data').eq('business_id', business.id).eq('kind', 'obligations');
  if (readErr) throw readErr;
  const have = new Set((existing ?? []).map((r: { data: { source?: unknown } | null }) => r.data?.source));
  const at = now.toISOString();
  let created = 0;
  for (const d of deadlines.filter(x => !have.has(x.key))) {
    const { error } = await db.from('records').insert({
      id: crypto.randomUUID(), business_id: business.id, kind: 'obligations', title: d.title, status: 'OPEN',
      data: { dueDate: d.dueDate, responsible: d.authority, source: d.key, legalSource: d.source, ruleset: FISCAL_RULESET_VERSION, automatic: true, confirmed: d.confirmed },
      created_at: at, updated_at: at,
    });
    if (!error) { created++; continue; }
    if (error.code === '23505') continue; // created by a concurrent run
    throw error;
  }
  return created;
}

/** Reminder threshold reached today: the tightest one (15 days, then 7 days, then 1 day). Missed thresholds are not replayed. */
export function reminderStep(days: number): number | undefined {
  if (days < 0) return undefined;
  const reached = REMINDER_DAYS.filter(d => days <= d);
  return reached.length ? Math.min(...reached) : undefined;
}

export async function runFiscalAutomation(db: Db, now = new Date()) {
  let created = 0, reminded = 0, errors = 0;
  for (let after = '00000000-0000-0000-0000-000000000000'; ;) {
    const { data: page, error } = await db.from('businesses').select('id, country, legal_form').gt('id', after).order('id', { ascending: true }).limit(PAGE);
    if (error) throw error;
    for (const b of page ?? []) { try { created += await syncBusinessFiscal(db, b, now); } catch (e) { errors++; console.error('fiscal sync', (e as Error).message); } }
    if (!page || page.length < PAGE) break;
    after = page[page.length - 1].id;
  }
  const today = now.toISOString().slice(0, 10);
  const upper = new Date(Date.parse(today) + Math.max(...REMINDER_DAYS) * 86_400_000).toISOString().slice(0, 10);
  for (let after = '00000000-0000-0000-0000-000000000000'; ;) {
    const { data: open, error } = await db.from('records').select('id, business_id, title, data').eq('kind', 'obligations').in('status', ['OPEN', 'IN_PROGRESS'])
      .gte('data->>dueDate', today).lte('data->>dueDate', upper).gt('id', after).order('id', { ascending: true }).limit(PAGE);
    if (error) throw error;
    for (const r of open ?? []) {
      const due = r.data?.dueDate; if (!due) continue;
      const days = Math.round((Date.parse(due) - Date.parse(today)) / 86_400_000);
      const step = reminderStep(days);
      const legacy: number[] = Array.isArray(r.data?.remindersSent) ? r.data.remindersSent : [];
      if (step === undefined || legacy.includes(step)) continue;
      try {
        const owners = await ownersOf(db, r.business_id);
        const date = String(due).split('-').reverse().join('/');
        const sent = await notifyUsers(db, owners, {
          businessId: r.business_id, dedupeKey: `fiscal:${r.id}:${step}`,
          title: days <= 0 ? 'Échéance fiscale aujourd’hui' : days === 1 ? 'Échéance fiscale demain' : `Échéance fiscale dans ${days} jours`,
          body: fiscalReminderBody(r.title, date, deadlineToConfirm(r.data)),
          alert: { type: 'tax_deadline', params: [r.title, date], key: `${r.id}:${step}` },
        });
        if (sent.length) reminded++;
      } catch (e) { errors++; console.error('fiscal reminder', (e as Error).message); }
    }
    if (!open || open.length < PAGE) break;
    after = open[open.length - 1].id;
  }
  return { created, reminded, fiscalErrors: errors };
}
