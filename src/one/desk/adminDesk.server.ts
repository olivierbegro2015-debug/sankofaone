// Back-office Legalis Africa (administrateurs globaux) pour les guichets : grilles de frais et parts des agences.
// Appelé par adminRoutes après la vérification du rôle ; mêmes règles qu'avant le découpage de institution.server.ts.
import { notifyUsers } from '../notify.server';
import type { DeskCtx } from '../stateDesk.server';
import { settlementMatches, settlementRefError, tariffError } from './tariff';
import { readPages } from '../pagedRead';
import { event, now, str, toTariff, UUID } from './institution.server';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- same untyped row shape as institution.server.ts
type Row = any;

export async function adminDeskApi(ctx: DeskCtx, method: string, parts: string[], body: Row): Promise<unknown> {
  const { db, q, actor } = ctx;
  const fail: DeskCtx['fail'] = ctx.fail;
  if (parts[1] === 'desk-sharing') { const { adminSharingApi } = await import('./sharing.server'); return adminSharingApi(ctx, method, parts, body); }
  if (parts[1] === 'desk-tariffs' && method === 'GET') {
    const [tariffs, apps, due] = await Promise.all([
      q(db.from('desk_tariffs').select('*').in('status', ['PROPOSED', 'APPROVED']).order('proposed_at', { ascending: false }).limit(200)) as Promise<Row[]>,
      q(db.from('partner_applications').select('id, organization, country, profession, status').in('profession', ['gude_pme', 'cepici', 'agence_pme']).limit(500)) as Promise<Row[]>,
      // Paged: the data API returns at most 1000 rows per request, and the amount shown must be the whole amount due.
      readPages((a, b) => q(db.from('desk_charges').select('application_id, amount, status').eq('payer', 'AGENCY').order('id').range(a, b)) as Promise<Row[]>, 500_000),
    ]);
    const appName = new Map(apps.map(a => [a.id, a]));
    const settle = new Map<string, { due: number; dueCount: number; paid: number }>();
    for (const c of due) { const s = settle.get(c.application_id) ?? { due: 0, dueCount: 0, paid: 0 }; if (c.status === 'DUE') { s.due += c.amount; s.dueCount++; } else if (c.status === 'PAID') s.paid += c.amount; settle.set(c.application_id, s); }
    return {
      tariffs: tariffs.map(t => ({ ...toTariff(t), applicationId: t.application_id, organization: appName.get(t.application_id)?.organization ?? '', country: appName.get(t.application_id)?.country ?? '' })),
      settlements: [...settle.entries()].map(([id, s]) => ({ applicationId: id, organization: appName.get(id)?.organization ?? '', country: appName.get(id)?.country ?? '', ...s })),
    };
  }
  if (parts[1] === 'desk-tariffs' && parts[2] && parts[3] === 'decide' && method === 'POST') {
    const note = str(body.note);
    if (note.length < 2 || note.length > 2000) fail(400, 'INVALID_INPUT', 'Écris le motif de ta décision.');
    const t = await q(db.from('desk_tariffs').select('*').eq('id', parts[2]).maybeSingle()) as Row | null;
    if (!t || t.status !== 'PROPOSED') fail(409, 'INVALID_STATE', 'Cette proposition n’est plus en attente.');
    if (body.decision === 'APPROVED') {
      const err = tariffError({ mode: t.mode, lines: t.lines });
      if (err) fail(409, 'INVALID_STATE', err);
      const r = await db.rpc('approve_desk_tariff', { _id: t.id, _admin: actor.id, _note: note });
      if (r.error || r.data !== true) fail(409, 'INVALID_STATE', 'Validation impossible : la proposition a changé.');
    } else if (body.decision === 'REJECTED') {
      const rows = await q(db.from('desk_tariffs').update({ status: 'REJECTED', decided_by: actor.id, decided_at: now(), decision_note: note }).eq('id', t.id).eq('status', 'PROPOSED').select('id')) as Row[];
      if (!rows.length) fail(409, 'INVALID_STATE', 'Cette proposition n’est plus en attente.');
    } else fail(400, 'INVALID_INPUT', 'Choisis : valider ou refuser.');
    const app = await q(db.from('partner_applications').select('user_id').eq('id', t.application_id).maybeSingle()) as Row | null;
    if (app) await notifyUsers(db, [app.user_id], { title: body.decision === 'APPROVED' ? 'Grille de frais validée' : 'Grille de frais refusée', body: `${body.decision === 'APPROVED' ? 'Elle s’applique aux nouveaux dossiers.' : 'Motif'} : ${note}`, dedupeKey: `desk-tariff-decided:${t.id}` }).catch(() => []);
    return { ok: true };
  }
  if (parts[1] === 'desk-settlements' && parts[2] && method === 'POST') {
    const err = settlementRefError(body.reference);
    if (err) fail(400, 'INVALID_INPUT', err);
    if (!UUID.test(parts[2])) fail(400, 'INVALID_INPUT', 'Guichet invalide.');
    // Only the charges the administrator saw are settled: if the amount due changed since the screen was loaded, nothing is written.
    const dueNow = await readPages((a, b) => q(db.from('desk_charges').select('id, amount').eq('application_id', parts[2]).eq('payer', 'AGENCY').eq('status', 'DUE').order('id').range(a, b)) as Promise<Row[]>, 500_000);
    const check = settlementMatches(dueNow.map(c => Number(c.amount)), body.expectedCount, body.expectedAmount);
    if (!check) fail(409, 'STALE', 'Le montant à régler a changé depuis l’affichage. Recharge la page puis recommence.');
    const rows: Row[] = [];
    for (let i = 0; i < dueNow.length; i += 200) rows.push(...await q(db.from('desk_charges').update({ status: 'PAID', paid_at: now(), settlement_reference: str(body.reference), recorded_by: actor.id }).in('id', dueNow.slice(i, i + 200).map(c => c.id)).eq('status', 'DUE').select('id, census_id, amount')) as Row[]);
    for (const c of rows) await event(ctx, parts[2], c.census_id, 'AGENCY_SETTLED', { note: `Part de l’agence réglée · ${c.amount} · ${str(body.reference)}` });
    return { settled: rows.length, amount: rows.reduce((s, c) => s + c.amount, 0) };
  }
  return fail(404, 'NOT_FOUND', 'Point d’accès inconnu.');
}
