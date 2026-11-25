import type { Business } from './types';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { sha256Hex as sha } from './hash';

// Page publique de signature en série : le lien personnel (jeton aléatoire, seul son hash est stocké) identifie le signataire.
const tokenSchema = z.string().regex(/^[0-9a-f]{64}$/);

/** Lot C0 : refuse un lien retiré ou expiré. */
async function assertLinkUsable(signer: { status: string; expires_at?: string | null; revoked_at?: string | null }) {
  const { linkState } = await import('./signingFlow');
  const st = linkState({ status: signer.status, expiresAt: signer.expires_at ?? null, revokedAt: signer.revoked_at ?? null });
  if (st === 'REVOKED') throw new Error('Ce lien de signature a été retiré. Demande un nouveau lien à l’entreprise.');
  if (st === 'EXPIRED') throw new Error('Ce lien de signature a expiré. Demande un nouveau lien à l’entreprise.');
}

async function load(token: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const db = supabaseAdmin;
  const { data: signer, error: e1 } = await db.from('signature_signers').select('*').eq('token_hash', await sha(token)).maybeSingle();
  if (e1) throw new Error('Lecture impossible pour le moment. Réessaie.');
  if (!signer) return null;
  const { data: req, error: e2 } = await db.from('signature_requests').select('*').eq('id', signer.request_id).maybeSingle();
  if (e2) throw new Error('Lecture impossible pour le moment. Réessaie.');
  if (!req) return null;
  const { data: all, error: e3 } = await db.from('signature_signers').select('position, name, status, signed_at').eq('request_id', req.id).order('position');
  const { data: biz, error: e4 } = await db.from('businesses').select('*').eq('id', req.business_id).maybeSingle();
  // Une lecture ratée ne doit jamais faire croire à un lien invalide ni à des signatures manquantes.
  if (e3 || e4) throw new Error('Lecture impossible pour le moment. Réessaie.');
  if (!biz) return null;
  return { db, signer, req, all: (all ?? []) as { position: number; name: string; status: 'WAITING' | 'SIGNED'; signed_at: string | null }[], biz };
}

export const getSigningSession = createServerFn({ method: 'GET' })
  .validator((d: unknown) => z.object({ token: tokenSchema }).parse(d))
  .handler(async ({ data }) => {
    const s = await load(data.token);
    if (!s) return { ok: false as const };
    // Lot C0 : un lien retiré ou expiré ne montre plus rien du document.
    { const { linkState } = await import('./signingFlow'); const st = linkState({ status: s.signer.status, expiresAt: s.signer.expires_at, revokedAt: s.signer.revoked_at }); if (st === 'EXPIRED' || st === 'REVOKED') return { ok: false as const, reason: st }; }
    // Demande annulée : on ne révèle plus ni titre, ni entreprise, ni signataires.
    if (s.req.status === 'CANCELLED') return { ok: true as const, title: '', business: '', status: 'CANCELLED', me: { name: '', position: 0, signed: false }, myTurn: false, signers: [] };
    const { isTurn } = await import('./signingFlow');
    return {
      ok: true as const, title: s.req.title as string, business: (s.biz?.name ?? '') as string, status: s.req.status as string,
      me: { name: s.signer.name as string, position: s.signer.position as number, signed: s.signer.status === 'SIGNED' },
      myTurn: s.req.status === 'PENDING' && s.signer.status === 'WAITING' && isTurn(s.all, s.signer.position),
      signers: s.all.map(x => ({ position: x.position, name: x.name, signed: x.status === 'SIGNED' })),
    };
  });

export const downloadSigningDocument = createServerFn({ method: 'POST' })
  .validator((d: unknown) => z.object({ token: tokenSchema }).parse(d))
  .handler(async ({ data }) => {
    const s = await load(data.token);
    if (!s || s.req.status === 'CANCELLED') throw new Error('Lien de signature invalide.');
    await assertLinkUsable(s.signer);
    const { data: doc, error: docErr } = await s.db.from('documents').select('name, storage_path').eq('id', s.req.current_document_id).maybeSingle();
    if (docErr) throw new Error('Lecture impossible pour le moment. Réessaie.');
    if (!doc) throw new Error('Document introuvable.');
    const dl = await s.db.storage.from('documents').download(doc.storage_path);
    if (dl.error || !dl.data) throw new Error('Document indisponible.');
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { name: doc.name as string, base64: btoa(bin) };
  });

export const submitSeriesSignature = createServerFn({ method: 'POST' })
  .validator((d: unknown) => z.object({ token: tokenSchema, consent: z.literal(true), signaturePng: z.string().max(700_000).regex(/^[A-Za-z0-9+/]*={0,2}$/) }).parse(d))
  .handler(async ({ data }) => {
    const s = await load(data.token);
    if (!s) throw new Error('Lien de signature invalide.');
    const { isTurn, nextSigner } = await import('./signingFlow');
    if (s.req.status !== 'PENDING') throw new Error('Cette demande de signature n’est plus en cours.');
    if (s.signer.status === 'SIGNED') throw new Error('Tu as déjà signé ce document.');
    if (!isTurn(s.all, s.signer.position)) throw new Error('Ce n’est pas encore ton tour : un signataire précédent doit d’abord signer.');
    await assertLinkUsable(s.signer);
    const png = Uint8Array.from(atob(data.signaturePng), c => c.charCodeAt(0));
    if (png.length < 200 || ![137, 80, 78, 71].every((v, i) => png[i] === v)) throw new Error('Trace ta signature avant de valider.');
    const { data: doc, error: docErr } = await s.db.from('documents').select('*').eq('id', s.req.current_document_id).maybeSingle();
    if (docErr) throw new Error('Lecture impossible pour le moment. Réessaie.');
    if (!doc) throw new Error('Document introuvable.');
    const dl = await s.db.storage.from('documents').download(doc.storage_path);
    if (dl.error || !dl.data) throw new Error('Document indisponible.');
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    if ((await sha(bytes)) !== doc.checksum) throw new Error('Le contrôle d’intégrité du document a échoué.');
    const total = s.all.length, done = s.all.filter(x => x.status === 'SIGNED').length + 1;
    const business = { id: s.biz.id, name: s.biz.name, country: s.biz.country } as Business;
    // Lot C0 : la signature est réservée avant de produire le PDF signé (un double envoi ne crée pas de version en trop).
    const { SIGN_CLAIM_MS } = await import('./signingFlow');
    const { data: claimed, error: claimErr } = await s.db.from('signature_signers').update({ claimed_at: new Date().toISOString() }).eq('id', s.signer.id).eq('status', 'WAITING').or(`claimed_at.is.null,claimed_at.lt.${new Date(Date.now() - SIGN_CLAIM_MS).toISOString()}`).select('id');
    if (claimErr) throw new Error('Signature impossible pour le moment. Réessaie.');
    if (!claimed?.length) throw new Error('Ta signature est déjà en cours d’enregistrement. Patiente quelques instants puis actualise la page.');
    const release = () => s.db.from('signature_signers').update({ claimed_at: null }).eq('id', s.signer.id).eq('status', 'WAITING');
    const { signPdf } = await import('./documents.server');
    let signed: Awaited<ReturnType<typeof signPdf>>;
    try { signed = await signPdf(s.db, business, { original: bytes, originalName: doc.name, originalChecksum: doc.checksum, signaturePng: png, signerName: s.signer.name, signerEmail: s.signer.email, signerId: s.signer.id, ip: '', viaLink: true, outName: `${String(s.req.title).replace(/\.pdf$/i, '')} — signatures ${done}/${total}` }); } catch (e) { await release(); throw e; }
    // Mise à jour conditionnelle : empêche une double signature concurrente.
    const { data: upd, error: updErr } = await s.db.from('signature_signers').update({ status: 'SIGNED', signed_at: signed.signedAt, signed_document_id: signed.id }).eq('id', s.signer.id).eq('status', 'WAITING').select('id');
    if (updErr) { await release(); throw new Error('Signature impossible pour le moment. Réessaie.'); }
    if (!upd?.length) throw new Error('Signature déjà enregistrée.');
    const remaining = nextSigner(s.all.map(x => x.position === s.signer.position ? { ...x, status: 'SIGNED' as const } : x));
    // Only a still-pending request on the expected document version moves forward: a cancellation or another
    // signature in between wins (no revival of a cancelled request).
    const { data: moved, error: moveErr } = await s.db.from('signature_requests').update({ current_document_id: signed.id, status: remaining ? 'PENDING' : 'COMPLETED', updated_at: new Date().toISOString() }).eq('id', s.req.id).eq('status', 'PENDING').eq('current_document_id', s.req.current_document_id).select('id');
    if (moveErr || !moved?.length) {
      await s.db.from('signature_signers').update({ status: 'WAITING', signed_at: null, signed_document_id: null, claimed_at: null }).eq('id', s.signer.id).eq('signed_document_id', signed.id);
      throw new Error('Cette demande de signature a changé (annulée ou déjà signée). Actualise la page.');
    }
    // Preuve chaînée + alerte aux dirigeants.
    // Le déclencheur audit_chain_serial chaîne lui-même l'empreinte (aucune lecture préalable, jamais de faux « GENESIS »).
    const event = { id: crypto.randomUUID(), business_id: s.biz.id, actor: `${s.signer.name} (lien de signature)`, action: remaining ? 'DOCUMENT_SIGNED' : 'SIGNATURE_COMPLETED', target_id: signed.id, created_at: new Date().toISOString(), previous_hash: 'GENESIS', hash: 'PENDING' };
    let auditErr = (await s.db.from('audit').insert(event)).error;
    if (auditErr && auditErr.code !== '23505') auditErr = (await s.db.from('audit').insert(event)).error; // une seconde tentative, même identifiant (pas de doublon)
    // La signature et son PDF certifié sont enregistrés ; une trace manquante est signalée à l'équipe dans les journaux.
    if (auditErr && auditErr.code !== '23505') console.error('SIGNATURE_AUDIT_MISSING', s.req.id, auditErr.code);
    const { notifyUsers, ownersOf } = await import('./notify.server');
    try {
      await notifyUsers(s.db, await ownersOf(s.db, s.biz.id), { businessId: s.biz.id, title: remaining ? `${s.signer.name} a signé` : 'Toutes les signatures sont réunies', body: remaining ? `Prochain signataire : ${remaining.position}/${total}. Envoie-lui son lien.` : `« ${s.req.title} » est signé par les ${total} signataires et rangé dans « Signés ».`,
        alert: { type: 'signature_progress', params: [s.req.title, `${done}/${total}`], key: `${s.req.id}:${done}` } });
    } catch (e) { console.error('signature notify', (e as Error).message); }
    return { ok: true, done, total, completed: !remaining };
  });
