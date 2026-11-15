// Le dirigeant partage son passeport entreprise : pour qui, quelles parties, combien de temps ; il peut l'arrêter à tout moment.
import { useEffect, useState } from 'react';
import { Copy, Share2, X } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { PASSPORT_DAYS, PASSPORT_SECTIONS, PASSPORT_SECTION_LABEL, passportError, passportState, type PassportSection } from './businessPassport';
import './v5/plainTerms';

type Link = { id: string; recipient: string; sections: string[]; expiresAt: string; revokedAt: string | null; viewCount: number; createdAt: string };

export function PassportShare({ businessId }: { businessId: string }) {
  const [open, setOpen] = useState(false);
  const [links, setLinks] = useState<Link[]>([]);
  const [recipient, setRecipient] = useState('');
  const [days, setDays] = useState<number>(30);
  const [sections, setSections] = useState<PassportSection[]>(['company', 'identity', 'official']);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const base = `/v2/businesses/${businessId}/passports`;
  const [loadFailed, setLoadFailed] = useState(false);
  const load = () => request<Link[]>(base).then(l => { setLoadFailed(false); setLinks(l); }).catch(() => setLoadFailed(true));
  useEffect(() => { if (open) void load(); }, [open, businessId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function create() {
    const input = { recipient, days, sections };
    const err = passportError(input); if (err) { setError(L(err)); return; }
    setBusy(true); setError(''); setUrl(''); setCopied(false);
    try {
      const r = await request<{ token: string }>(base, { method: 'POST', body: JSON.stringify(input) });
      setUrl(`${window.location.origin}/passeport/${r.token}`); setRecipient(''); await load();
    } catch (e) { setError(e instanceof Error ? e.message : L('Ça n’a pas marché. Réessaie.')); } finally { setBusy(false); }
  }
  async function revoke(id: string) {
    setBusy(true); setError('');
    try { await request(`${base}/${id}/revoke`, { method: 'POST', body: '{}' }); await load(); }
    catch (e) { setError(e instanceof Error ? e.message : L('Ça n’a pas marché. Réessaie.')); } finally { setBusy(false); }
  }
  const toggle = (s: PassportSection) => setSections(v => v.includes(s) ? v.filter(x => x !== s) : [...v, s]);
  const date = (iso: string) => new Intl.DateTimeFormat(appLocale(), { dateStyle: 'medium' }).format(new Date(iso));

  if (!open) return <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={() => setOpen(true)}><Share2 size={15} />{L('Partager mon passeport')}</button></div>;
  return <div className="c5-passport-share">
    <div className="c5-passport-head"><strong>{L('Partager mon passeport')}</strong><button type="button" className="c5-icon-btn" aria-label={L('Fermer')} onClick={() => setOpen(false)}><X size={16} /></button></div>
    <label className="c5-field">{L('Pour qui ?')}<input value={recipient} maxLength={80} placeholder={L('Ex. ma banque, un client, un partenaire')} onChange={e => setRecipient(e.target.value)} disabled={busy} /></label>
    <fieldset className="c5-passport-parts"><legend>{L('Ce que la personne voit')}</legend>
      {PASSPORT_SECTIONS.map(s => <label key={s} className="c5-check"><input type="checkbox" checked={sections.includes(s)} onChange={() => toggle(s)} disabled={busy} /><span>{L(PASSPORT_SECTION_LABEL[s])}</span></label>)}
    </fieldset>
    <label className="c5-field">{L('Pendant combien de temps ?')}<select value={days} onChange={e => setDays(Number(e.target.value))} disabled={busy}>{PASSPORT_DAYS.map(d => <option key={d} value={d}>{d} {L('jours')}</option>)}</select></label>
    <div className="c5-actions"><button type="button" className="c5-btn" onClick={() => void create()} disabled={busy}>{L('Créer le lien')}</button></div>
    {url && <div className="c5-passport-link" role="status">
      <input readOnly value={url} aria-label={L('Lien du passeport')} onFocus={e => e.target.select()} />
      <button type="button" className="c5-btn secondary small" onClick={() => void navigator.clipboard?.writeText(url).then(() => setCopied(true))}><Copy size={14} />{copied ? L('Copié') : L('Copier')}</button>
      <a className="c5-btn secondary small" href={`https://wa.me/?text=${encodeURIComponent(`${L('Voici le passeport de mon entreprise sur Sankofa One')} : ${url}`)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
    </div>}
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {loadFailed && <p className="one-r-error" role="alert">{L('Tes liens de partage n’ont pas pu être chargés.')} <button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></p>}
    {links.length > 0 && <ul className="c5-passport-list">{links.map(l => { const st = passportState(l); return <li key={l.id}>
      <span><strong>{l.recipient}</strong><small>{st === 'ACTIVE' ? `${L('Jusqu’au')} ${date(l.expiresAt)}` : L(st === 'REVOKED' ? 'Arrêté' : 'Expiré')} · {l.viewCount} {L('vue(s)')}</small></span>
      {st === 'ACTIVE' && <button type="button" className="c5-btn secondary small" onClick={() => void revoke(l.id)} disabled={busy}>{L('Arrêter')}</button>}
    </li>; })}</ul>}
  </div>;
}
