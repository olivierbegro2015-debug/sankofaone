// Back-office WhatsApp Business Center: global admins read conversations, reply by hand and switch Djeli on/off.
// Every send goes through the existing Cloud API sender; free text only inside the 24-hour window.
import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { z } from 'zod';
import { sessionOf } from './sessionClaims';

async function requireAdmin(context: { supabase: { rpc: (fn: 'has_role', args: { _user_id: string; _role: 'admin' }) => PromiseLike<{ data: unknown; error: unknown }> }; userId: string; claims: unknown }) {
  const { data: isAdmin, error } = await context.supabase.rpc('has_role', { _user_id: context.userId, _role: 'admin' });
  if (error || isAdmin !== true) throw new Error('Accès réservé à l’administration.');
  const { assertGlobalAdmin } = await import('./adminScope');
  await assertGlobalAdmin(context.supabase as never, context.userId);
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { secondStepMissing } = await import('./authOtp.server');
  if (await secondStepMissing(supabaseAdmin, context.userId, sessionOf(context.claims))) throw new Error('Confirme d’abord ton code de connexion.');
  return supabaseAdmin;
}

/** Writing to a client is reserved to admins expressly listed as WhatsApp advisors, on top of the global-admin check. */
async function requireAdvisor(context: never) {
  const db = await requireAdmin(context);
  const userId = (context as { userId: string }).userId;
  const { data, error } = await db.from('whatsapp_advisors').select('user_id').eq('user_id', userId).maybeSingle();
  if (error || !data) throw new Error('Réservé aux conseillers WhatsApp désignés.');
  return db;
}

const WA = z.string().regex(/^[0-9]{6,20}$/);

export const listConversations = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ filter: z.enum(['all', 'advisor', 'open', 'closed']), search: z.string().trim().max(40) }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await requireAdmin(context as never);
    let q = db.from('whatsapp_contacts').select('wa_id,user_id,country,handoff_at,handoff_by,closed_at,opted_out_at,last_inbound_at').not('last_inbound_at', 'is', null).order('last_inbound_at', { ascending: false }).limit(100);
    if (data.filter === 'advisor') q = q.not('handoff_at', 'is', null).is('closed_at', null);
    if (data.filter === 'open') q = q.is('closed_at', null);
    if (data.filter === 'closed') q = q.not('closed_at', 'is', null);
    const digits = data.search.replace(/\D/g, '');
    if (digits.length >= 3) q = q.like('wa_id', `%${digits}%`);
    const { data: rows, error } = await q;
    if (error) throw new Error('Lecture impossible. Réessaie.');
    const users = [...new Set((rows ?? []).map(r => r.user_id).filter(Boolean))] as string[];
    const { data: profiles, error: pErr } = users.length ? await db.from('profiles').select('id,name').in('id', users) : { data: [], error: null };
    if (pErr) throw new Error('Lecture impossible. Réessaie.');
    const names = new Map((profiles ?? []).map(p => [p.id, p.name]));
    let list = (rows ?? []).map(r => ({ ...r, name: r.user_id ? names.get(r.user_id) ?? null : null }));
    const words = data.search.toLowerCase();
    if (words && digits.length < 3) list = list.filter(r => (r.name ?? '').toLowerCase().includes(words));
    const { data: last, error: lErr } = list.length ? await db.from('whatsapp_messages').select('wa_id,body,direction,author,created_at').in('wa_id', list.map(r => r.wa_id)).order('created_at', { ascending: false }).limit(400) : { data: [], error: null };
    if (lErr) throw new Error('Lecture impossible. Réessaie.');
    const preview = new Map<string, { body: string; direction: string; author: string; created_at: string }>();
    for (const m of last ?? []) if (!preview.has(m.wa_id)) preview.set(m.wa_id, m);
    return { rows: list.map(r => ({ ...r, last: preview.get(r.wa_id) ?? null })) };
  });

export const getConversation = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ wa: WA }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await requireAdmin(context as never);
    const [{ data: contact, error }, { data: msgs, error: mErr }] = await Promise.all([
      db.from('whatsapp_contacts').select('wa_id,user_id,country,handoff_at,handoff_by,closed_at,opted_out_at,last_inbound_at').eq('wa_id', data.wa).maybeSingle(),
      db.from('whatsapp_messages').select('id,direction,author,kind,body,status,created_at,media_id,mime,filename,storage_path').eq('wa_id', data.wa).order('created_at', { ascending: false }).limit(200),
    ]);
    if (error || mErr) throw new Error('Lecture impossible. Réessaie.');
    if (!contact) throw new Error('Conversation introuvable.');
    return { contact, messages: (msgs ?? []).reverse() };
  });

async function journal(db: any, actor: string, wa: string, action: string) {
  const { error } = await db.from('whatsapp_messages').insert({ wa_id: wa, direction: 'out', author: 'system', kind: 'note', body: action, author_user_id: actor, status: 'internal' });
  if (error) console.error('whatsapp center journal failed', error.code);
}

export const actOnConversation = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ wa: WA, action: z.enum(['take_over', 'reactivate_djeli', 'close']) }).parse(i))
  .handler(async ({ data, context }) => {
    const db = data.action === 'take_over' ? await requireAdvisor(context as never) : await requireAdmin(context as never);
    const now = new Date().toISOString();
    const patch = data.action === 'take_over' ? { handoff_at: now, handoff_by: context.userId, closed_at: null }
      : data.action === 'reactivate_djeli' ? { handoff_at: null, handoff_by: null, closed_at: null }
      : { handoff_at: null, handoff_by: null, closed_at: now };
    let q = db.from('whatsapp_contacts').update({ ...patch, updated_at: now }).eq('wa_id', data.wa);
    // Atomic take-over: only one advisor can hold a conversation.
    if (data.action === 'take_over') q = q.or(`handoff_by.is.null,handoff_by.eq.${context.userId}`);
    const { data: upd, error } = await q.select('wa_id');
    if (error) throw new Error('Action impossible. Réessaie.');
    if (!upd?.length) throw new Error('Un autre conseiller a déjà repris cette conversation.');
    await journal(db, context.userId, data.wa, data.action === 'take_over' ? 'Conseiller : reprise de la conversation, Djeli en pause.' : data.action === 'reactivate_djeli' ? 'Djeli réactivé.' : 'Conversation clôturée.');
    return { ok: true as const };
  });

export const sendAdvisorMessage = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ wa: WA, body: z.string().trim().min(1).max(4000) }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await requireAdvisor(context as never);
    const { data: c, error } = await db.from('whatsapp_contacts').select('last_inbound_at,opted_out_at,handoff_by').eq('wa_id', data.wa).maybeSingle();
    if (error || !c) throw new Error('Conversation introuvable.');
    if (c.opted_out_at) throw new Error('Ce contact a écrit STOP : aucun message ne peut lui être envoyé.');
    const { windowLeftMs } = await import('./whatsappCenter');
    if (windowLeftMs(c.last_inbound_at) <= 0) throw new Error('La fenêtre de 24 heures est fermée : seul un modèle approuvé par Meta peut être envoyé.');
    if (c.handoff_by && c.handoff_by !== context.userId) throw new Error('Un autre conseiller tient cette conversation.');
    // Sending by hand takes the conversation over first, so Djeli and the advisor never both answer.
    const now = new Date().toISOString();
    const { data: held, error: hErr } = await db.from('whatsapp_contacts').update({ handoff_at: now, handoff_by: context.userId, closed_at: null, updated_at: now }).eq('wa_id', data.wa).or(`handoff_by.is.null,handoff_by.eq.${context.userId}`).select('wa_id');
    if (hErr || !held?.length) throw new Error('Un autre conseiller tient cette conversation.');
    const { sendWhatsAppText } = await import('./whatsapp.server');
    const r = await sendWhatsAppText(data.wa, data.body);
    const { error: lErr } = await db.from('whatsapp_messages').insert({ wa_id: data.wa, direction: 'out', author: 'advisor', author_user_id: context.userId, body: data.body, status: r.sent ? 'accepted' : `failed:${r.code}`.slice(0, 40), meta_message_id: r.sent && r.id ? r.id.slice(0, 200) : null });
    if (lErr) console.error('whatsapp advisor log failed', lErr.code);
    else if (r.sent && r.id) { const { reconcileReplyStatuses } = await import('./whatsappReplies.server'); await reconcileReplyStatuses(db, r.id); }
    if (!r.sent) throw new Error(`Envoi refusé (${r.code}). Le message n’est pas parti.`);
    return { ok: true as const };
  });

const BUCKET = 'whatsapp-media';

/** Opens a file from the history: inbound files are fetched from Meta once, then kept privately for the 90-day history. */
export const openConversationMedia = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), accept: z.boolean().optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await requireAdmin(context as never);
    const { data: m, error } = await db.from('whatsapp_messages').select('id,wa_id,direction,media_id,mime,filename,storage_path,sha256,av_status').eq('id', data.id).maybeSingle();
    if (error || !m) throw new Error('Fichier introuvable.');
    let path = m.storage_path;
    let sha = m.sha256;
    if (!path) {
      if (!m.media_id) throw new Error('Ce message ne contient pas de fichier.');
      const { downloadWhatsAppMedia } = await import('./whatsappVoice.server');
      let file: Awaited<ReturnType<typeof downloadWhatsAppMedia>>;
      try { file = await downloadWhatsAppMedia(m.media_id, 16 * 1024 * 1024); } catch { throw new Error('Meta ne fournit plus ce fichier (les fichiers reçus expirent après quelques semaines).'); }
      if (file === 'too_long') throw new Error('Fichier trop lourd (16 Mo au maximum).');
      if (!file) throw new Error('WhatsApp n’est pas configuré.');
      const { safeFilename, outboundKind } = await import('./whatsappMedia');
      if (!outboundKind(file.mime)) throw new Error('Type de fichier refusé : seuls les photos, PDF, documents bureautiques, textes et audios sont conservés.');
      path = `in/${m.wa_id}/${m.id}/${safeFilename(m.filename ?? 'fichier')}`;
      const { error: upErr } = await db.storage.from(BUCKET).upload(path, file.bytes, { contentType: file.mime, upsert: true });
      if (upErr) throw new Error('Enregistrement du fichier impossible. Réessaie.');
      sha = await (await import('./whatsappAntivirus.server')).sha256Hex(file.bytes);
      const { error: uErr } = await db.from('whatsapp_messages').update({ storage_path: path, size_bytes: file.bytes.byteLength, mime: m.mime ?? file.mime, sha256: sha }).eq('id', m.id);
      if (uErr) console.error('whatsapp media path save failed', uErr.code);
    }
    // Received files are checked before every opening (a sticky "malicious" never reopens); our own sent files are not.
    type Av = import('./whatsappMedia').AvStatus;
    let av: Av = 'clean';
    if (m.direction === 'in') {
      if (m.av_status === 'malicious') av = 'malicious';
      else if (!sha) av = 'unavailable';
      else av = await (await import('./whatsappAntivirus.server')).scanByHash(sha);
      const { error: aErr } = await db.from('whatsapp_messages').update({ av_status: av, av_checked_at: new Date().toISOString() }).eq('id', m.id);
      if (aErr) console.error('whatsapp av status save failed', aErr.code);
      if (av === 'malicious') return { av, url: null };
      if (av !== 'clean' && !data.accept) return { av, url: null };
    }
    const { data: signed, error: sErr } = await db.storage.from(BUCKET).createSignedUrl(path, 60);
    if (sErr || !signed) throw new Error('Ouverture impossible. Réessaie.');
    return { av, url: signed.signedUrl as string | null };
  });

/** Sends a photo, document or audio file by hand, with the same 24-hour, STOP and single-advisor rules as text. */
export const sendAdvisorFile = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ wa: WA, name: z.string().trim().min(1).max(200), mime: z.string().max(120), base64: z.string().max(11_300_000), caption: z.string().trim().max(1000).optional() }).parse(i))
  .handler(async ({ data, context }) => {
    const db = await requireAdvisor(context as never);
    const { checkOutbound, safeFilename, mediaLabel } = await import('./whatsappMedia');
    const bytes = Uint8Array.from(atob(data.base64), ch => ch.charCodeAt(0));
    const mime = data.mime.split(';')[0]!.trim().toLowerCase();
    const chk = checkOutbound(mime, bytes.byteLength);
    if (!chk.ok) throw new Error(chk.reason);
    const { data: c, error } = await db.from('whatsapp_contacts').select('last_inbound_at,opted_out_at,handoff_by').eq('wa_id', data.wa).maybeSingle();
    if (error || !c) throw new Error('Conversation introuvable.');
    if (c.opted_out_at) throw new Error('Ce contact a écrit STOP : aucun message ne peut lui être envoyé.');
    const { windowLeftMs } = await import('./whatsappCenter');
    if (windowLeftMs(c.last_inbound_at) <= 0) throw new Error('La fenêtre de 24 heures est fermée : seul un modèle approuvé par Meta peut être envoyé.');
    if (c.handoff_by && c.handoff_by !== context.userId) throw new Error('Un autre conseiller tient cette conversation.');
    const now = new Date().toISOString();
    const { data: held, error: hErr } = await db.from('whatsapp_contacts').update({ handoff_at: now, handoff_by: context.userId, closed_at: null, updated_at: now }).eq('wa_id', data.wa).or(`handoff_by.is.null,handoff_by.eq.${context.userId}`).select('wa_id');
    if (hErr || !held?.length) throw new Error('Un autre conseiller tient cette conversation.');
    const filename = safeFilename(data.name);
    const path = `out/${data.wa}/${crypto.randomUUID()}/${filename}`;
    const { error: upErr } = await db.storage.from(BUCKET).upload(path, bytes, { contentType: mime });
    if (upErr) throw new Error('Enregistrement du fichier impossible. Réessaie.');
    // Meta fetches the file once from a short-lived private link; nothing is made public.
    const { data: signed, error: sErr } = await db.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (sErr || !signed) throw new Error('Préparation de l’envoi impossible. Réessaie.');
    const caption = data.caption || undefined;
    const media = chk.kind === 'audio' ? { link: signed.signedUrl } : chk.kind === 'image' ? { link: signed.signedUrl, ...(caption ? { caption } : {}) } : { link: signed.signedUrl, filename, ...(caption ? { caption } : {}) };
    const { waPostMessage, waErrorCode } = await import('./whatsappTransport.server');
    let r: { sent: true; id: string | null } | { sent: false; code: string };
    try {
      const res = await waPostMessage({ messaging_product: 'whatsapp', recipient_type: 'individual', to: data.wa, type: chk.kind, [chk.kind]: media }, 15000);
      if (!res) r = { sent: false, code: 'NOT_CONFIGURED' };
      else { const t = await res.text(); if (!res.ok) r = { sent: false, code: waErrorCode(res.status, t) }; else { let id: string | null = null; try { const v = (JSON.parse(t) as { messages?: { id?: unknown }[] }).messages?.[0]?.id; id = typeof v === 'string' ? v.slice(0, 200) : null; } catch { /* no id */ } r = { sent: true, id }; } }
    } catch { r = { sent: false, code: 'NETWORK' }; }
    const { error: lErr } = await db.from('whatsapp_messages').insert({ wa_id: data.wa, direction: 'out', author: 'advisor', kind: chk.kind, author_user_id: context.userId, body: caption ?? (chk.kind === 'document' ? filename : mediaLabel(chk.kind)), status: r.sent ? 'accepted' : `failed:${r.code}`.slice(0, 40), meta_message_id: r.sent && r.id ? r.id : null, mime, filename, storage_path: path, size_bytes: bytes.byteLength });
    if (lErr) console.error('whatsapp advisor file log failed', lErr.code);
    else if (r.sent && r.id) { const { reconcileReplyStatuses } = await import('./whatsappReplies.server'); await reconcileReplyStatuses(db, r.id); }
    if (!r.sent) throw new Error(`Envoi refusé (${r.code}). Le fichier n’est pas parti.`);
    return { ok: true as const };
  });
