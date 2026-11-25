import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { sha256Hex as sha } from './hash';

// Lien de partage sécurisé : jeton aléatoire (seul son hash SHA-256 est stocké), durée et nombre de téléchargements limités.
const tokenSchema = z.object({ token: z.string().regex(/^[0-9a-f]{64}$/) });

async function load(token: string) {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const db = supabaseAdmin;
  const { data: share, error: shareErr } = await db.from('document_shares').select('*').eq('token_hash', await sha(token)).maybeSingle();
  // A read failure is not an invalid link.
  if (shareErr) throw new Error('Vérification impossible pour le moment. Réessaie.');
  if (!share) return null;
  const { data: doc, error: docErr } = await db.from('documents').select('name, mime_type, size, checksum, storage_path, version').eq('id', share.document_id).maybeSingle();
  const { data: biz, error: bizErr } = await db.from('businesses').select('name').eq('id', share.business_id).maybeSingle();
  if (docErr || bizErr) throw new Error('Vérification impossible pour le moment. Réessaie.');
  if (!doc) return null;
  const { shareState } = await import('./vault');
  const state = shareState({ expiresAt: share.expires_at, revokedAt: share.revoked_at, downloadCount: share.download_count, maxDownloads: share.max_downloads });
  return { db, share, doc, biz, state };
}

export const getSharedDocument = createServerFn({ method: 'GET' })
  .validator((d: unknown) => tokenSchema.parse(d))
  .handler(async ({ data }) => {
    const s = await load(data.token);
    if (!s) return { ok: false as const };
    // Lien révoqué, expiré ou épuisé : seul l'état est renvoyé, aucune information sur le document.
    if (s.state !== 'ACTIVE') return { ok: true as const, state: s.state, name: '', size: 0, version: 0, checksum: '', business: '', recipient: '', expiresAt: '', remaining: 0 };
    return { ok: true as const, state: s.state, name: s.doc.name as string, size: s.doc.size as number, version: s.doc.version as number, checksum: s.doc.checksum as string, business: (s.biz?.name ?? '') as string, recipient: s.share.recipient as string, expiresAt: s.share.expires_at as string, remaining: Math.max(0, s.share.max_downloads - s.share.download_count) as number };
  });

export const downloadSharedDocument = createServerFn({ method: 'POST' })
  .validator((d: unknown) => tokenSchema.parse(d))
  .handler(async ({ data }) => {
    const s = await load(data.token);
    if (!s || s.state !== 'ACTIVE') throw new Error('Ce lien de partage n’est plus valide.');
    // Incrément conditionnel : deux téléchargements simultanés ne dépassent pas la limite.
    const { data: upd, error: updErr } = await s.db.from('document_shares').update({ download_count: s.share.download_count + 1, last_access_at: new Date().toISOString() }).eq('id', s.share.id).eq('download_count', s.share.download_count).is('revoked_at', null).select('id');
    if (updErr || !upd?.length) throw new Error('Réessaie dans un instant.');
    const dl = await s.db.storage.from('documents').download(s.doc.storage_path);
    if (dl.error || !dl.data) throw new Error('Document indisponible.');
    const bytes = new Uint8Array(await dl.data.arrayBuffer());
    if ((await sha(bytes)) !== s.doc.checksum) throw new Error('Le contrôle d’intégrité du document a échoué.');
    const { data: prev, error: prevErr } = await s.db.from('audit').select('hash').eq('business_id', s.share.business_id).order('seq', { ascending: false }).limit(1).maybeSingle();
    // Unreadable journal: never restart the evidence chain from GENESIS.
    if (prevErr) throw new Error('Réessaie dans un instant.');
    const event = { id: crypto.randomUUID(), businessId: s.share.business_id, actor: `${s.share.recipient} (lien de partage)`, action: 'SHARED_DOCUMENT_DOWNLOADED', targetId: s.share.document_id, createdAt: new Date().toISOString() };
    const previousHash = String(prev?.hash ?? 'GENESIS');
    await s.db.from('audit').insert({ id: event.id, business_id: event.businessId, actor: event.actor, action: event.action, target_id: event.targetId, created_at: event.createdAt, previous_hash: previousHash, hash: await sha(JSON.stringify({ ...event, previousHash })) });
    let bin = ''; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return { name: s.doc.name as string, mimeType: s.doc.mime_type as string, base64: btoa(bin) };
  });
