// Le dirigeant partage son passeport entreprise : pour qui, quelles parties, combien de temps ; il peut l'arrêter à tout moment.
import { useEffect, useState } from 'react';
import { Copy, Share2, X } from 'lucide-react';
import { request } from './api';
import './lot4Terms';
import { L, appLocale } from './appI18n';
import { FINANCE_RECIPIENT_KINDS, FINANCE_RECIPIENT_LABEL, PASSPORT_DAYS, PASSPORT_REASONS, PASSPORT_SECTIONS, PASSPORT_SECTION_LABEL, REASON_LABEL, passportError, passportState, type FinanceRecipientKind, type PassportReason, type PassportSection } from './businessPassport';
import { FINANCING_REQUESTS_NOTICE, financingRequestStats } from './financingRequests';
import './v5/plainTerms';

type Link = { id: string; recipient: string; sections: string[]; expiresAt: string; revokedAt: string | null; viewCount: number; createdAt: string; purpose?: 'GENERAL' | 'FINANCING'; recipientKind?: FinanceRecipientKind | null; reason?: PassportReason | null; downloads?: number; events?: { event: 'VIEW' | 'DOWNLOAD'; at: string }[] };

/** purpose FINANCING: the share is a financing request (recipient kind required) and only those links are listed and counted. */
export function PassportShare({ businessId, purpose = 'GENERAL' }: { businessId: string; purpose?: 'GENERAL' | 'FINANCING' }) {
  const financing = purpose === 'FINANCING';
  const [open, setOpen] = useState(false);
  const [allLinks, setLinks] = useState<Link[]>([]);
  const links = allLinks.filter(l => (l.purpose ?? 'GENERAL') === purpose);
  const [kind, setKind] = useState<FinanceRecipientKind | ''>('');
  const [reason, setReason] = useState<PassportReason | ''>('');
  const [recipient, setRecipient] = useState('');
  const [days, setDays] = useState<number>(30);
  const [sections, setSections] = useState<PassportSection[]>(['company', 'identity', 'official']);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const base = `/v2/businesses/${businessId}/passports`;
  const [loadFailed, setLoadFailed] = useState(false);
  const load = () => request<Link[]>(base, { fresh: true }).then(l => { setLoadFailed(false); setLinks(l); }).catch(() => setLoadFailed(true));
  useEffect(() => { if (open || financing) void load(); }, [open, businessId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function create() {
    const input = financing ? { recipient, days, sections, purpose, recipientKind: kind || undefined } : { recipient, days, sections, reason: reason || undefined };
    const err = passportError(input); if (err) { setError(L(err)); return; }
    setBusy(true); setError(''); setUrl(''); setCopied(false);
    try {
      const r = await request<{ token: string }>(base, { method: 'POST', body: JSON.stringify(input) });
      setUrl(`${window.location.origin}/passeport/${r.token}`); setRecipient(''); setKind(''); setReason(''); await load();
    } catch (e) { setError(e instanceof Error ? e.message : L('Ça n’a pas marché. Réessaie.')); } finally { setBusy(false); }
  }
  async function revoke(id: string) {
    setBusy(true); setError('');
    try { await request(`${base}/${id}/revoke`, { method: 'POST', body: '{}' }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : L('Ça n’a pas marché. Réessaie.')); } finally { setBusy(false); }
  }
  const toggle = (s: PassportSection) => setSections(v => v.includes(s) ? v.filter(x => x !== s) : [...v, s]);
  const date = (iso: string) => new Intl.DateTimeFormat(appLocale(), { dateStyle: 'medium' }).format(new Date(iso));
  const stamp = (iso: string) => new Intl.DateTimeFormat(appLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

  const stats = financing ? financingRequestStats(links) : null;
  const counts = stats && <div className="c5-fin-counts" role="status" aria-label={L('Mes demandes de financement')}>
    <span><b>{stats.shared}</b> {L('partagée(s)')}</span><span><b>{stats.opened}</b> {L('ouverte(s) par le financeur')}</span><span><b>{stats.stopped}</b> {L('arrêtée(s)')}</span><span><b>{stats.expired}</b> {L('expirée(s)')}</span>
    <small>{L(FINANCING_REQUESTS_NOTICE)}</small>
  </div>;
  if (!open) return <>{counts}<div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={() => setOpen(true)}><Share2 size={15} />{L(financing ? 'Envoyer ma demande de financement' : 'Partager mon passeport')}</button></div></>;
  return <div className="c5-passport-share">
    <div className="c5-passport-head"><strong>{L(financing ? 'Envoyer ma demande de financement' : 'Partager mon passeport')}</strong><button type="button" className="c5-icon-btn" aria-label={L('Fermer')} onClick={() => setOpen(false)}><X size={16} /></button></div>
    {counts}
    {financing && <label className="c5-field">{L('À qui ?')}<select value={kind} onChange={e => setKind(e.target.value as FinanceRecipientKind | '')} disabled={busy}><option value="">{L('Choisir')}</option>{FINANCE_RECIPIENT_KINDS.map(k => <option key={k} value={k}>{L(FINANCE_RECIPIENT_LABEL[k])}</option>)}</select></label>}
    <label className="c5-field">{L(financing ? 'Nom du financeur' : 'Pour qui ?')}<input value={recipient} maxLength={80} placeholder={L(financing ? 'Ex. le nom de ta banque' : 'Ex. ma banque, un client, un partenaire')} onChange={e => setRecipient(e.target.value)} disabled={busy} /></label>
    {!financing && <label className="c5-field">{L('Pourquoi ?')}<select value={reason} onChange={e => setReason(e.target.value as PassportReason | '')} disabled={busy}><option value="">{L('Choisir')}</option>{PASSPORT_REASONS.map(r => <option key={r} value={r}>{L(REASON_LABEL[r])}</option>)}</select></label>}
    <fieldset className="c5-passport-parts"><legend>{L('Ce que la personne voit')}</legend>
      {PASSPORT_SECTIONS.map(s => <label key={s} className="c5-check"><input type="checkbox" checked={sections.includes(s)} onChange={() => toggle(s)} disabled={busy} /><span>{L(PASSPORT_SECTION_LABEL[s])}</span></label>)}
    </fieldset>
    <label className="c5-field">{L('Pendant combien de temps ?')}<select value={days} onChange={e => setDays(Number(e.target.value))} disabled={busy}>{PASSPORT_DAYS.map(d => <option key={d} value={d}>{d} {L('jours')}</option>)}</select></label>
    <div className="c5-actions"><button type="button" className="c5-btn" onClick={() => void create()} disabled={busy}>{L('Créer le lien')}</button></div>
    {url && <div className="c5-passport-link" role="status">
      <input readOnly value={url} aria-label={L('Lien du passeport')} onFocus={e => e.target.select()} />
      <button type="button" className="c5-btn secondary small" onClick={() => void navigator.clipboard?.writeText(url).then(() => setCopied(true))}><Copy size={14} />{copied ? L('Copié') : L('Copier')}</button>
      <a className="c5-btn secondary small" href={`https://wa.me/?text=${encodeURIComponent(`${L('Voici le passeport de mon entreprise sur SANKOFA ONE')} : ${url}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
    </div>}
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {loadFailed && <p className="one-r-error" role="alert">{L('Tes liens de partage n’ont pas pu être chargés.')} <button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></p>}
    {links.length > 0 && <ul className="c5-passport-list">{links.map(l => { const st = passportState(l); return <li key={l.id}>
      <span><strong>{l.recipient}{l.recipientKind ? ` · ${L(FINANCE_RECIPIENT_LABEL[l.recipientKind])}` : ''}</strong><small>{st === 'ACTIVE' ? `${L('Jusqu’au')} ${date(l.expiresAt)}` : L(st === 'REVOKED' ? 'Arrêté' : 'Expiré')} {l.reason && l.reason !== 'FINANCING' ? ` · ${L(REASON_LABEL[l.reason])}` : ''} · {l.viewCount} {L('vue(s)')}{l.downloads ? ` · ${l.downloads} ${L('téléchargement(s)')}` : ''}</small>
        {l.events && l.events.length > 0 && <details className="c5-passport-log"><summary>{L('Quand a-t-il été ouvert ?')}</summary><ul>{l.events.map((e, i) => <li key={i}>{L(e.event === 'DOWNLOAD' ? 'Téléchargé' : 'Ouvert')} · {stamp(e.at)}</li>)}</ul></details>}</span>
      {st === 'ACTIVE' && <button type="button" className="c5-btn secondary small" onClick={() => void revoke(l.id)} disabled={busy}>{L('Arrêter')}</button>}
    </li>; })}</ul>}
  </div>;
}
