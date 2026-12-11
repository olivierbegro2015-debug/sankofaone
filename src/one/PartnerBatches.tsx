// V5.1 B2B2C — an approved partner (cooperative, microfinance, firm…) registers entrepreneurs by batch.
// Each person receives a personal link, creates their own account and keeps their own vault; the partner sees progress only.
import { useEffect, useState } from 'react';
import { Copy, Link2, MessageCircle, RefreshCw, Users, XCircle } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { BATCH_MAX_ITEMS, INVITE_DAYS, batchError, parseBatchLines, type Billing } from './partnerBatch';
import { PAYABLE } from './payments';

type Item = { id: string; firstName: string; activity: string; city: string; stage: string; stageLabel: string };
type Batch = { id: string; label: string; country: string; billing: Billing; conventionReference: string | null; createdAt: string; items: Item[]; billable: number };
type Link = { firstName: string; token: string };

const inviteUrl = (token: string) => `${window.location.origin}/lot/${token}`;
const waShare = (l: Link) => `https://wa.me/?text=${encodeURIComponent(`${l.firstName}, voici ton lien personnel SANKOFA ONE pour formaliser ton activité : ${inviteUrl(l.token)}`)}`;

export function PartnerBatches() {
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const [label, setLabel] = useState('');
  const [billing, setBilling] = useState<Billing>('ENTREPRENEUR');
  const [convention, setConvention] = useState('');
  const [lines, setLines] = useState('');
  const [mandate, setMandate] = useState(false);
  const [links, setLinks] = useState<Link[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = () => { setError(''); return request<Batch[]>('/v2/partner/batches', { fresh: true }).then(setBatches).catch(e => setError(e instanceof Error ? e.message : L('Chargement impossible.'))); };
  useEffect(() => { void load(); }, []);
  const items = parseBatchLines(lines, mandate);
  const input = { label, billing, conventionReference: convention, items };
  const check = lines.trim() ? batchError(input) : null;

  async function create(e: React.FormEvent) {
    e.preventDefault(); setError('');
    const err = batchError(input); if (err) { setError(err); return; }
    setBusy(true);
    try {
      const r = await request<{ links: Link[] }>('/v2/partner/batches', { method: 'POST', body: JSON.stringify(input) });
      setLinks(r.links); setLabel(''); setLines(''); setMandate(false); setConvention(''); await load();
    } catch (err2) { setError(err2 instanceof Error ? err2.message : 'Envoi impossible.'); }
    finally { setBusy(false); }
  }
  async function act(b: Batch, it: Item, action: 'renew' | 'cancel') {
    setError('');
    try {
      const r = await request<{ firstName?: string; token?: string }>(`/v2/partner/batches/${b.id}/items/${it.id}/${action}`, { method: 'POST', body: '{}' });
      if (r.token) setLinks([{ firstName: r.firstName ?? it.firstName, token: r.token }]);
      await load();
    } catch (err2) { setError(err2 instanceof Error ? err2.message : 'Action impossible.'); }
  }

  return <section className="one-panel pv-box" aria-labelledby="pb-title">
    <h3 id="pb-title"><Users size={20} /> {L('Inscrire des entrepreneurs par lot')}</h3>
    <p>{L('Chaque entrepreneur reçoit un lien personnel, crée son propre compte et garde son coffre. Tu suis l’avancement, sans accès à ses documents.')}</p>
    {batches === null && error && <button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button>}
    <form className="pv-form" onSubmit={create}>
      <label>{L('Nom du lot')}<input required minLength={2} maxLength={120} value={label} onChange={e => setLabel(e.target.value)} placeholder={L('Ex. Coopérative des couturières — novembre')} /></label>
      <label>{L('Qui paie les honoraires de formalisation ?')}<select value={billing} onChange={e => setBilling(e.target.value as Billing)}>
        <option value="ENTREPRENEUR">{L('Chaque entrepreneur')}</option><option value="PARTNER">{L('Mon organisation (convention de facturation)')}</option></select></label>
      {billing === 'PARTNER' && <label>{L('Référence de la convention de facturation')}<input required maxLength={120} value={convention} onChange={e => setConvention(e.target.value)} /></label>}
      <label>{L('Une ligne par entrepreneur : prénom ; activité ; ville ; situation (facultatif)')}<textarea rows={5} value={lines} onChange={e => setLines(e.target.value)} placeholder={'Awa ; couture ; Abidjan\nKoffi ; garage ; Bouaké ; déjà enregistrée'} /></label>
      <p className="pv-note">{items.length}/{BATCH_MAX_ITEMS} · {L('Situation : « j’exerce déjà » par défaut, ou « créer », ou « déjà enregistrée ». N’indique ni téléphone, ni e-mail, ni numéro de pièce.')}</p>
      <label className="one-journey-confirm pb-mandate"><input type="checkbox" checked={mandate} onChange={e => setMandate(e.target.checked)} /><span>{L('J’atteste détenir un mandat individuel signé par chaque entrepreneur de ce lot.')}</span></label>
      {billing === 'PARTNER' && <p className="pv-note">{L('Honoraires facturés à ton organisation selon la convention')} : {PAYABLE.FORMALISATION.amount.toLocaleString('fr-FR')} FCFA {L('par dossier envoyé en contrôle. L’entrepreneur ne les paie pas une seconde fois ; les frais officiels restent dus à l’administration.')}</p>}
      {(error || check) && <p role="alert" className="pv-error">{error || check}</p>}
      <button className="c5-btn" type="submit" disabled={busy || !items.length || Boolean(check)}>{busy ? L('Envoi…') : L('Créer le lot et les liens')}</button>
    </form>
    {links.length > 0 && <div className="pb-links" role="status">
      <h4><Link2 size={16} /> {L('Liens personnels')} · {L('valables')} {INVITE_DAYS} {L('jours')}</h4>
      <p className="pv-note">{L('Copie-les maintenant : pour la sécurité, ils ne sont plus affichés ensuite (tu peux en générer un nouveau).')}</p>
      <ul>{links.map(l => <li key={l.token}><span>{l.firstName}</span><code>{inviteUrl(l.token)}</code>
        <button type="button" className="c5-btn secondary small" onClick={() => void navigator.clipboard?.writeText(inviteUrl(l.token))}><Copy size={13} />{L('Copier')}</button>
        <a className="c5-btn secondary small" href={waShare(l)} target="_blank" rel="noreferrer"><MessageCircle size={13} />WhatsApp</a></li>)}</ul>
    </div>}
    {batches && batches.length > 0 && <div className="pb-batches">{batches.map(b => <details key={b.id} className="pb-batch">
      <summary><strong>{b.label}</strong> · {b.items.length} {L('entrepreneurs')} · {L(b.billing === 'PARTNER' ? 'facturé à ton organisation' : 'payé par chaque entrepreneur')}{b.billing === 'PARTNER' ? ` · ${b.billable} ${L('dossier(s) à facturer')}` : ''}</summary>
      <ul>{b.items.map(it => <li key={it.id}><span>{it.firstName}<small> · {it.activity} · {it.city}</small></span><span className={`c5-badge ${it.stage === 'REGISTERED' ? '' : 'warm'}`}>{L(it.stageLabel)}</span>
        {(it.stage === 'INVITED' || it.stage === 'EXPIRED') && <><button type="button" className="c5-btn secondary small" onClick={() => void act(b, it, 'renew')}><RefreshCw size={13} />{L('Nouveau lien')}</button><button type="button" className="c5-btn secondary small" onClick={() => void act(b, it, 'cancel')}><XCircle size={13} />{L('Annuler')}</button></>}</li>)}</ul>
    </details>)}</div>}
  </section>;
}
