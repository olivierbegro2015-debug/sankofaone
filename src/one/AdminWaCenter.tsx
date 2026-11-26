// Back-office → Communications → Conversations WhatsApp: inbox, history, manual reply, Djeli on/off.
import { useCallback, useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Bot, CircleCheck, FileText, LoaderCircle, Mic, Paperclip, RefreshCw, Send, Square, TriangleAlert, UserRound } from 'lucide-react';
import { L } from './appI18n';
import { listConversations, getConversation, actOnConversation, sendAdvisorMessage, openConversationMedia, sendAdvisorFile } from './whatsappCenter.functions';
import { AV_WARNING, checkOutbound } from './whatsappMedia';
import { conversationMode, formatWindow, windowLeftMs, type ConvMode } from './whatsappCenter';
import './adminWaCenter.css';

type List = Awaited<ReturnType<typeof listConversations>>['rows'];
type Conv = Awaited<ReturnType<typeof getConversation>>;
const MODE: Record<ConvMode, string> = { djeli: 'Djeli répond', advisor: 'Conseiller', waiting: 'Demande de conseiller', closed: 'Clôturée' };
const AUTHOR: Record<string, string> = { client: 'Client', djeli: 'Djeli', advisor: 'Conseiller', system: 'Note' };
const time = (d: string) => new Date(d).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const toB64 = (buf: ArrayBuffer) => { const b = new Uint8Array(buf); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
// WhatsApp refuses WebM: record only where the browser can produce OGG or MP4 audio.
const recMime = () => typeof MediaRecorder === 'undefined' ? null : ['audio/ogg;codecs=opus', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) ?? null;
const shown = (wa: string, name: string | null) => name ? `${name} · +${wa}` : `+${wa}`;

export function AdminWaCenter() {
  const list = useServerFn(listConversations), get = useServerFn(getConversation), act = useServerFn(actOnConversation), send = useServerFn(sendAdvisorMessage);
  const [filter, setFilter] = useState<'all' | 'advisor' | 'open' | 'closed'>('open');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<List | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [conv, setConv] = useState<Conv | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const openMedia = useServerFn(openConversationMedia), sendFile = useServerFn(sendAdvisorFile);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [canRec, setCanRec] = useState(false);
  useEffect(() => { setCanRec(Boolean(recMime()) && Boolean(navigator.mediaDevices?.getUserMedia)); }, []);

  const load = useCallback(async () => {
    setErr(null);
    try { setRows((await list({ data: { filter, search } })).rows); } catch (e) { setErr(e instanceof Error ? e.message : L('Lecture impossible. Réessaie.')); }
  }, [list, filter, search]);
  const open = useCallback(async (wa: string) => {
    setSel(wa); setErr(null);
    try { setConv(await get({ data: { wa } })); } catch (e) { setConv(null); setErr(e instanceof Error ? e.message : L('Lecture impossible. Réessaie.')); }
  }, [get]);
  useEffect(() => { void load(); }, [load]);
  // Light refresh while the page is open (no realtime subscription on a service-only table).
  useEffect(() => { const t = setInterval(() => { void load(); if (sel) void open(sel); }, 20_000); return () => clearInterval(t); }, [load, open, sel]);

  const run = async (fn: () => Promise<unknown>, done: string) => {
    if (!sel) return; setBusy(true); setErr(null); setOk(null);
    try { await fn(); setOk(L(done)); await Promise.all([open(sel), load()]); } catch (e) { setErr(e instanceof Error ? e.message : L('Action impossible. Réessaie.')); } finally { setBusy(false); }
  };

  const shipFile = (wa: string, file: Blob, name: string) => {
    const chk = checkOutbound(file.type, file.size);
    if (!chk.ok) { setErr(L(chk.reason)); return; }
    const caption = text.trim() || undefined;
    void run(async () => { await sendFile({ data: { wa, name, mime: file.type, base64: toB64(await file.arrayBuffer()), ...(caption && chk.kind !== 'audio' ? { caption } : {}) } }); if (caption && chk.kind !== 'audio') setText(''); }, 'Fichier envoyé à Meta.');
  };
  const [avAsk, setAvAsk] = useState<{ id: string; av: keyof typeof AV_WARNING } | null>(null);
  const viewMedia = async (id: string, accept = false) => {
    setErr(null); setAvAsk(null); setBusy(true);
    try {
      const r = await openMedia({ data: { id, accept } });
      if (r.url) { window.open(r.url, '_blank', 'noopener'); return; }
      if (r.av === 'malicious') setErr(L(AV_WARNING.malicious)); else if (r.av !== 'clean') setAvAsk({ id, av: r.av });
    } catch (e) { setErr(e instanceof Error ? e.message : L('Ouverture impossible. Réessaie.')); } finally { setBusy(false); }
  };
  const toggleRec = async (wa: string) => {
    if (recRef.current) { recRef.current.stop(); return; }
    const type = recMime(); if (!type) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream, { mimeType: type }); const parts: Blob[] = [];
      r.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      r.onstop = () => { stream.getTracks().forEach(t => t.stop()); recRef.current = null; setRecording(false); const base = type.split(';')[0]!; shipFile(wa, new Blob(parts, { type: base }), base === 'audio/ogg' ? 'vocal.ogg' : 'vocal.m4a'); };
      recRef.current = r; r.start(); setRecording(true);
    } catch { setErr(L('Micro inaccessible : autorise le micro dans le navigateur.')); }
  };

  const c = conv?.contact; const mode = c ? conversationMode(c) : null; const left = c ? windowLeftMs(c.last_inbound_at) : 0;
  return <section className="wac" aria-label={L('Conversations WhatsApp')}>
    <div className="wac-list">
      <div className="wac-tools">
        <input className="c5-input" type="search" placeholder={L('Nom ou numéro')} aria-label={L('Rechercher')} value={search} maxLength={40} onChange={e => setSearch(e.target.value)} />
        <select className="c5-input" aria-label={L('Filtrer')} value={filter} onChange={e => setFilter(e.target.value as typeof filter)}>
          <option value="open">{L('En cours')}</option><option value="advisor">{L('Avec conseiller')}</option><option value="closed">{L('Clôturées')}</option><option value="all">{L('Toutes')}</option>
        </select>
        <button type="button" className="c5-btn small secondary" aria-label={L('Actualiser')} onClick={() => void load()}><RefreshCw size={14} /></button>
      </div>
      {rows === null && !err && <p role="status"><LoaderCircle size={16} className="spin" /> {L('Chargement…')}</p>}
      {rows && rows.length === 0 && <p>{L('Aucune conversation.')}</p>}
      <ul>{rows?.map(r => { const m = conversationMode(r); return <li key={r.wa_id}>
        <button type="button" className={`wac-item${sel === r.wa_id ? ' on' : ''}`} onClick={() => void open(r.wa_id)}>
          <strong>{shown(r.wa_id, r.name)}</strong>
          <span className={`wac-badge ${m}`}>{L(MODE[m])}</span>
          {r.last && <small>{r.last.direction === 'in' ? '' : `${L(AUTHOR[r.last.author] ?? '')} : `}{r.last.body.slice(0, 80)}</small>}
          {r.last_inbound_at && <small className="wac-time">{time(r.last_inbound_at)}</small>}
        </button></li>; })}</ul>
    </div>
    <div className="wac-thread">
      {err && <p className="c5-error" role="alert"><TriangleAlert size={16} /> {err}</p>}
      {avAsk && <div className="c5-error" role="alertdialog" aria-label={L('Avertissement antivirus')}><p><TriangleAlert size={16} /> {L(AV_WARNING[avAsk.av])}</p>
        <button type="button" className="c5-btn small secondary" onClick={() => setAvAsk(null)}>{L('Ne pas ouvrir')}</button> <button type="button" className="c5-btn small" onClick={() => void viewMedia(avAsk.id, true)}>{L('Ouvrir quand même')}</button></div>}
      {ok && <p className="c5-ok" role="status"><CircleCheck size={16} /> {ok}</p>}
      {!c && !err && <p>{L('Choisis une conversation.')}</p>}
      {c && mode && <>
        <header className="wac-head">
          <div><strong>+{c.wa_id}</strong> <span className={`wac-badge ${mode}`}>{L(MODE[mode])}</span><br />
            <small>{c.user_id ? L('Numéro lié à un compte') : L('Numéro non lié')}{c.country ? ` · ${c.country}` : ''} · {L(formatWindow(left))}{c.opted_out_at ? ` · ${L('A écrit STOP')}` : ''}</small></div>
          <div className="wac-actions">
            {mode !== 'advisor' && <button type="button" className="c5-btn small" disabled={busy} onClick={() => void run(() => act({ data: { wa: c.wa_id, action: 'take_over' } }), 'Tu as repris la main : Djeli ne répond plus.')}><UserRound size={14} /> {L('Reprendre la main')}</button>}
            {mode !== 'djeli' && <button type="button" className="c5-btn small secondary" disabled={busy} onClick={() => void run(() => act({ data: { wa: c.wa_id, action: 'reactivate_djeli' } }), 'Djeli répond de nouveau.')}><Bot size={14} /> {L('Réactiver Djeli')}</button>}
            {mode !== 'closed' && <button type="button" className="c5-btn small secondary" disabled={busy} onClick={() => void run(() => act({ data: { wa: c.wa_id, action: 'close' } }), 'Conversation clôturée.')}>{L('Clôturer')}</button>}
          </div>
        </header>
        <ol className="wac-msgs">{conv.messages.map(m => <li key={m.id} className={`wac-msg ${m.author}`}>
          <small>{L(AUTHOR[m.author] ?? m.author)} · {time(m.created_at)}{m.status.startsWith('failed') ? ` · ${L('échec')}` : ''}</small>
          <p>{m.body}</p>
          {(m.media_id || m.storage_path) && <button type="button" className="c5-btn small secondary" onClick={() => void viewMedia(m.id)}><FileText size={14} /> {L(m.mime?.startsWith('image/') ? 'Voir la photo' : m.mime?.startsWith('audio/') ? 'Écouter le vocal' : 'Ouvrir le fichier')}{m.filename ? ` · ${m.filename}` : ''}</button>}
          </li>)}</ol>
        {conv.messages.length === 0 && <p>{L('L’historique commence avec les messages reçus depuis la mise en service du centre.')}</p>}
        <form className="wac-send" onSubmit={e => { e.preventDefault(); const body = text.trim(); if (body) void run(async () => { await send({ data: { wa: c.wa_id, body } }); setText(''); }, 'Message envoyé à Meta.'); }}>
          <textarea className="c5-input" rows={3} maxLength={4000} aria-label={L('Ton message')} placeholder={left > 0 && !c.opted_out_at ? L('Écris ta réponse… (Djeli se met en pause)') : L('Envoi impossible : fenêtre de 24 heures fermée ou contact désinscrit.')} disabled={left <= 0 || Boolean(c.opted_out_at) || busy} value={text} onChange={e => setText(e.target.value)} />
          <div className="wac-send-btns">
            <input ref={fileRef} type="file" hidden accept="image/jpeg,image/png,application/pdf,.doc,.docx,.xls,.xlsx,.txt,audio/ogg,audio/mpeg,audio/mp4,audio/aac,audio/amr,.m4a,.mp3,.ogg" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) shipFile(c.wa_id, f, f.name); }} />
            <button type="button" className="c5-btn secondary" aria-label={L('Joindre une photo, un document ou un audio')} title={L('Joindre une photo, un document ou un audio (le texte écrit sert de légende)')} disabled={left <= 0 || Boolean(c.opted_out_at) || busy || recording} onClick={() => fileRef.current?.click()}><Paperclip size={14} /></button>
            {canRec && <button type="button" className="c5-btn secondary" aria-label={L(recording ? 'Arrêter et envoyer le vocal' : 'Enregistrer un vocal')} disabled={left <= 0 || Boolean(c.opted_out_at) || (busy && !recording)} onClick={() => void toggleRec(c.wa_id)}>{recording ? <Square size={14} /> : <Mic size={14} />}{recording ? ` ${L('Arrêter et envoyer')}` : ''}</button>}
            <button type="submit" className="c5-btn" disabled={left <= 0 || Boolean(c.opted_out_at) || busy || recording || !text.trim()}><Send size={14} /> {L('Envoyer')}</button>
          </div>
        </form>
      </>}
    </div>
  </section>;
}
