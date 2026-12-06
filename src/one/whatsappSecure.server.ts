import type { SupabaseClient } from '@supabase/supabase-js';
import { readWaDraft } from './whatsappNative';
import { needsWaPin } from './whatsappPin';

type Out = { reply: string; clear: boolean };
const message = (e: unknown) => (e && typeof e === 'object' && 'message' in e && typeof (e as { message: unknown }).message === 'string' ? (e as { message: string }).message : 'Action impossible pour le moment.');

/** Runs a ready signature or FNE transmission after the personal WhatsApp secret code, through the unchanged engine rules. */
export async function runPinnedAction(db: SupabaseClient<any>, userId: string, answers: Record<string, string>, pin: string, base: string): Promise<Out> {
  const draft = readWaDraft(answers);
  if (!draft || draft.userId !== userId || draft.phase !== 'ready' || !draft.businessId || !needsWaPin(draft.feature, draft.values)) return { reply: 'Aucune démarche n’attend de code. Écris MENU.', clear: false };
  const { verifyWaPin } = await import('./whatsappPin.server');
  const check = await verifyWaPin(db, userId, pin);
  if (check === 'none') return { reply: 'Tu n’as pas encore de code secret WhatsApp. Choisis-le dans ton compte → Paramètres → WhatsApp, ou confirme la démarche dans ton compte.', clear: false };
  if (check === 'locked') return { reply: 'Trop d’essais : le code est bloqué 30 minutes. Tu peux confirmer dans ton compte.', clear: false };
  if (check === 'wrong') return { reply: 'Code incorrect. Rien n’a été signé ni envoyé. Réessaie ou écris ANNULER.', clear: false };
  const { data: u, error } = await db.auth.admin.getUserById(userId);
  if (error || !u.user?.email) return { reply: 'Ton compte n’a pas pu être vérifié. Rien n’a été fait.', clear: false };
  const meta = (u.user.user_metadata ?? {}) as Record<string, unknown>;
  const name = [meta['first_name'], meta['last_name']].filter(v => typeof v === 'string' && v).join(' ') || String(meta['full_name'] ?? u.user.email);
  const { createEngine } = await import('./engine.server');
  const engine = createEngine(db, { id: userId, name, email: u.user.email });
  const bid = draft.businessId;
  try {
    if (draft.feature === 'documents') {
      const docs = await db.from('documents').select('id,name').eq('business_id', bid).eq('name', String(draft.values['documentName'])).eq('mime_type', 'application/pdf');
      if (docs.error) throw new Error('document read failed');
      const matches = (docs.data ?? []) as { id: string; name: string }[];
      if (matches.length !== 1) return { reply: matches.length ? 'Plusieurs PDF portent ce nom : choisis le bon dans ton compte.' : 'Aucun PDF de ce nom dans ton entreprise. Écris ANNULER puis recommence.', clear: false };
      const doc = matches[0]!;
      await engine.handle('POST', `/v2/wa-drafts/${draft.id}/confirm`, { confirmed: true, sensitiveConfirmed: true, documentId: doc.id });
      const req = await engine.handle('POST', `/v2/businesses/${bid}/documents/${doc.id}/sign-requests`, { signers: [{ name, email: u.user.email }] }) as { links: { token: string }[]; expiresAt: string };
      const token = req.links[0]?.token;
      if (!token) return { reply: 'Le lien de signature n’a pas pu être créé.', clear: false };
      return { reply: `Ton lien personnel de signature pour « ${doc.name} » :\n${base}/signer/${token}\nIl est à usage unique et expire le ${new Date(req.expiresAt).toLocaleDateString('fr-FR')}. Ne le transfère à personne. L’original reste intact ; la version signée sera ajoutée à tes documents.`, clear: true };
    }
    const invoices = await db.from('records').select('id,revision').eq('business_id', bid).eq('kind', 'invoices').eq('title', String(draft.values['invoiceTitle']));
    if (invoices.error) throw new Error('invoice read failed');
    if ((invoices.data ?? []).length !== 1) return { reply: 'Je dois trouver exactement une facture de ce nom. Confirme dans ton compte.', clear: false };
    const res = await engine.handle('POST', `/v2/wa-drafts/${draft.id}/confirm`, { confirmed: true, sensitiveConfirmed: true, invoiceId: invoices.data![0]!.id }) as { status: string; reference?: string | null; warning?: string | null };
    return { reply: res.status === 'SIGNED' ? `Facture transmise à la FNE de la DGI. Référence : ${res.reference ?? '—'}.${res.warning ? `\nAvertissement : ${res.warning}` : ''}` : `Statut FNE : ${res.status}.`, clear: true };
  } catch (e) {
    return { reply: `${message(e)}\nRien d’autre n’a été fait. Écris MENU.`, clear: false };
  }
}
