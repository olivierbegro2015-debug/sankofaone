// « Apporter des clients »: the partner's personal link, its three ways to bring clients, the hand-over of companies
// it created, each client's journey stage (creation → management → growth) and its commissions.
import { useEffect, useState } from 'react';
import { Building2, Copy, Layers, Link2, MessageCircle, Send, Users, Wallet } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { reportLoadError } from './loadError';
import { REFERRAL_DISCOUNT_RATE } from './referrals';
import { CLIENT_SOURCE_LABEL, CLIENT_STAGES, CLIENT_STAGE_LABEL, HANDOVER_DAYS, bpToPercent, handoverLink, partnerInviteLink, type ClientSource, type ClientStage } from './partnerClientele';
import './partners.css';

type Clientele = {
  country: string; code: string; rateBp: number;
  clients: { id: string; firstName: string; source: ClientSource; since: string; stage: ClientStage; stageLabel: string; businesses: number; commission: number }[];
  commissions: { due: number; paid: number; items: { id: string; firstName: string; product: string; base: number; amount: number; status: 'DUE' | 'PAID' | 'CANCELLED'; createdAt: string; paidAt: string | null }[] };
  owned: { id: string; name: string; country: string; linkExpiresAt: string | null }[];
};
const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`;
const day = (iso: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso));
const wa = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
const PRODUCT: Record<string, string> = { FORMALISATION: 'Création', TPE: 'Abonnement TPE', PME: 'Abonnement PME', TPE_AN: 'Abonnement TPE à l’année', PME_AN: 'Abonnement PME à l’année', UPGRADE: 'Passage à PME' };

export function PartnerClientele({ onCreateClient, onBatches }: { onCreateClient: () => void; onBatches?: () => void }) {
  const [d, setD] = useState<Clientele | null>(null);
  const [handover, setHandover] = useState<{ name: string; token: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true); setError('');
    try { setD(await request<Clientele>('/v2/partner/clientele', { fresh: true })); }
    catch (e) { reportLoadError(e); setError(e instanceof Error ? e.message : L('Chargement impossible.')); }
    finally { setLoading(false); }
  };
  useEffect(() => { void load(); }, []);
  async function makeHandover(b: { id: string; name: string }) {
    setBusy(b.id); setError('');
    try { const r = await request<{ token: string }>('/v2/partner/handover', { method: 'POST', body: JSON.stringify({ businessId: b.id }) }); setHandover({ name: b.name, token: r.token }); void load(); }
    catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); }
    finally { setBusy(null); }
  }
  if (!d) return <section className="one-panel pv-box" aria-busy={loading}>
    {loading ? <p role="status">{L('Chargement…')}</p> : <><p role="alert" className="pv-error">{error}</p><button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></>}
  </section>;
  const link = d.code ? partnerInviteLink(window.location.origin, d.country, d.code) : '';
  const pct = Math.round(REFERRAL_DISCOUNT_RATE * 100);
  return <section className="one-panel pv-box pcl">
    <h3><Users size={18} aria-hidden /> {L('Apporter des clients')}</h3>
    <p className="pv-note">{L('Tu amènes tes clients sur SANKOFA ONE et tu les suis de la création de leur entreprise jusqu’à sa gestion et sa croissance.')}</p>
    <ul className="pcl-sum">
      <li><strong>{d.clients.length}</strong><span>{L('clients apportés')}</span></li>
      <li><strong>{fcfa(d.commissions.due)}</strong><span>{L('commissions à recevoir')}</span></li>
      <li><strong>{fcfa(d.commissions.paid)}</strong><span>{L('commissions reçues')}</span></li>
    </ul>
    <p className="pv-note"><Wallet size={14} aria-hidden /> {d.rateBp > 0
      ? <>{L('Tu reçois')} <strong>{bpToPercent(d.rateBp)} %</strong> {L('de chaque paiement de tes clients à SANKOFA ONE (création, abonnements). Ton client a')} {pct} % {L('de remise sur son premier paiement.')}</>
      : <>{L('Ton client a')} {pct} % {L('de remise sur son premier paiement. Le taux de ta commission sera bientôt fixé par Legalis Africa.')}</>}</p>

    <div className="pcl-ways">
      <article><h4><Link2 size={16} aria-hidden /> {L('1. Ton lien personnel')}</h4>
        <p className="pv-note">{L('Ton client s’inscrit lui-même avec ce lien. Il doit l’utiliser avant son premier paiement.')}</p>
        {link ? <div className="pb-links"><code>{link}</code>
          <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={() => void navigator.clipboard?.writeText(link)}><Copy size={13} />{L('Copier')}</button>
          <a className="c5-btn secondary small" href={wa(`${L('Crée ton entreprise avec SANKOFA ONE, je t’accompagne :')} ${link}`)} target="_blank" rel="noreferrer"><MessageCircle size={13} />WhatsApp</a></div></div>
        : <p className="pv-note">{L('Ton lien sera prêt dans un instant.')}</p>}
      </article>
      <article><h4><Building2 size={16} aria-hidden /> {L('2. Tu inscris ton client')}</h4>
        <p className="pv-note">{L('Tu crées son entreprise toi-même, puis tu lui envoies un lien pour qu’il la récupère dans son propre compte.')}</p>
        <button type="button" className="c5-btn small" onClick={onCreateClient}>{L('Créer une entreprise pour un client')}</button>
      </article>
      {onBatches && <article><h4><Layers size={16} aria-hidden /> {L('3. Plusieurs clients d’un coup')}</h4>
        <p className="pv-note">{L('Chaque client reçoit son lien personnel et garde son compte.')}</p>
        <button type="button" className="c5-btn secondary small" onClick={onBatches}>{L('Inscriptions par lot')}</button>
      </article>}
    </div>

    {d.owned.length > 0 && <>
      <h4 className="pw-sub"><Send size={16} aria-hidden /> {L('Remettre une entreprise à ton client')}</h4>
      <p className="pv-note">{L('Ton client devient le dirigeant. S’il est d’accord, tu gardes un accès pour l’accompagner, sans rien valider à sa place.')} {L('Le lien est valable')} {HANDOVER_DAYS} {L('jours')}.</p>
      <ul className="pcl-list">{d.owned.map(b => <li key={b.id}><span><strong>{b.name}</strong>{b.linkExpiresAt && <small> · {L('lien envoyé, valable jusqu’au')} {day(b.linkExpiresAt)}</small>}</span>
        <button type="button" className="c5-btn secondary small" disabled={busy === b.id} onClick={() => void makeHandover(b)}>{L(b.linkExpiresAt ? 'Nouveau lien' : 'Créer le lien de remise')}</button></li>)}</ul>
      {handover && <div className="pb-links" role="status"><h4><Link2 size={16} aria-hidden /> {handover.name}</h4>
        <p className="pv-note">{L('Copie-le maintenant : pour la sécurité, il n’est plus affiché ensuite.')}</p>
        <code>{handoverLink(window.location.origin, handover.token)}</code>
        <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={() => void navigator.clipboard?.writeText(handoverLink(window.location.origin, handover.token))}><Copy size={13} />{L('Copier')}</button>
        <a className="c5-btn secondary small" href={wa(`${L('Ton entreprise est prête sur SANKOFA ONE. Récupère-la ici :')} ${handoverLink(window.location.origin, handover.token)}`)} target="_blank" rel="noreferrer"><MessageCircle size={13} />WhatsApp</a></div></div>}
    </>}

    <h4 className="pw-sub"><Users size={16} aria-hidden /> {L('Tes clients')}</h4>
    {d.clients.length === 0 ? <p className="pv-note">{L('Aucun client pour le moment. Partage ton lien pour commencer.')}</p>
    : <ul className="pcl-list">{d.clients.map(c => { const at = CLIENT_STAGES.indexOf(c.stage); return <li key={c.id}>
        <span><strong>{c.firstName}</strong><small> · {L(CLIENT_SOURCE_LABEL[c.source])} · {L('depuis le')} {day(c.since)}{c.commission ? ` · ${fcfa(c.commission)}` : ''}</small></span>
        <ol className="pcl-steps" aria-label={L(c.stageLabel)}>{CLIENT_STAGES.slice(1).map((s, i) => <li key={s} className={i + 1 <= at ? 'done' : ''}>{L(CLIENT_STAGE_LABEL[s])}</li>)}</ol>
      </li>; })}</ul>}

    {d.commissions.items.length > 0 && <>
      <h4 className="pw-sub"><Wallet size={16} aria-hidden /> {L('Tes commissions')}</h4>
      <ul className="pcl-list">{d.commissions.items.map(c => <li key={c.id}><span><strong>{fcfa(c.amount)}</strong><small> · {c.firstName} · {L(PRODUCT[c.product] ?? c.product)} ({fcfa(c.base)}) · {day(c.createdAt)}</small></span>
        <span className={`c5-badge ${c.status === 'PAID' ? '' : 'warm'}`}>{L(c.status === 'PAID' ? 'Reçue' : c.status === 'CANCELLED' ? 'Annulée (client remboursé)' : 'À recevoir')}</span></li>)}</ul>
    </>}
    {error && <p role="alert" className="pv-error">{error}</p>}
  </section>;
}
