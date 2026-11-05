import { AdminDashboard } from './AdminDashboard';
import './adminDashboard.css';
import { L, appLocale } from './appI18n';
// @ts-nocheck -- ported from the original codebase, which used a looser TypeScript config
import { useCallback, useEffect, useState } from 'react';
import { ArrowRight, Building2, Check, ChevronDown, FileCheck2, FileText, LoaderCircle, RotateCcw, ShieldCheck, Users } from 'lucide-react';
import { request } from './api';
import { KIND_LABELS, STATUS_LABELS, type AdminOverview, type AdminReviewItem } from './types';
import './records.css';
import { StaffFormalization } from './StaffFormalization';

const date = (value: string) => new Date(value).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });

export function AdminView() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [queue, setQueue] = useState<AdminReviewItem[]>([]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError('');
    try {
      const [o, r] = await Promise.all([
        request<AdminOverview>('/v2/admin/overview'),
        request<AdminReviewItem[]>('/v2/admin/review'),
      ]);
      setOverview(o); setQueue(r);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const decide = async (item: AdminReviewItem, action: 'APPROVED' | 'DRAFT') => {
    setPending(item.id); setError(''); setNotice('');
    try {
      await request('/v2/admin/review', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, kind: item.kind, id: item.id, action, note: reviewNotes[item.id] ?? '' }) });
      setNotice(action === 'APPROVED' ? `« ${item.title} » validé. Le client a été notifié.` : `« ${item.title} » renvoyé en brouillon. Le client a été notifié.`);
      await load();
    } catch (e) { setError((e as Error).message); }
    finally { setPending(null); }
  };

  return <section className="one-r-section" aria-label="Administration Legalis Africa">
    <div className="one-r-section-head"><div><h2>Supervision des opérations</h2><p>Vue temps réel de la plateforme et file de revue des dossiers clients.</p></div><span className="one-status"><ShieldCheck size={13} /> Équipe Legalis Africa</span></div>
    {error && <div className="one-r-error" role="alert">{error}</div>}
    {notice && <div className="one-r-success" role="status"><Check size={16} />{notice}</div>}
    <AdminDashboard />
    {overview && <div className="one-metrics" style={{ marginBottom: 24 }}>
      <div className="one-metric"><span className="one-metric-label"><Building2 size={16} />Entreprises</span><strong>{overview.businesses}</strong><small>Enregistrées sur la plateforme</small></div>
      <div className="one-metric"><span className="one-metric-label"><Users size={16} />Comptes clients</span><strong>{overview.users}</strong><small>Profils créés</small></div>
      <div className="one-metric"><span className="one-metric-label"><FileText size={16} />Dossiers en revue</span><strong>{overview.inReview}</strong><small>En attente d’une décision</small></div>
      <div className="one-metric"><span className="one-metric-label"><FileCheck2 size={16} />Dossiers générés</span><strong>{overview.generated}</strong><small>PDF de formalisation produits</small></div>
    </div>}
    <div className="one-r-section-head"><div><h2>File de revue</h2><p>Dossiers soumis par les clients, à valider ou à renvoyer.</p></div><span className="one-r-count">{queue.length} dossier{queue.length !== 1 ? 's' : ''}</span></div>
    {!queue.length ? <div className="one-r-empty"><div><FileCheck2 size={30} /></div><h3>Aucun dossier en attente</h3><p>Les dossiers soumis par les clients apparaîtront ici dès leur demande de revue.</p></div> : <div className="one-r-records">
      <div className="one-r-table-head"><span>Dossier</span><span>Entreprise</span><span>Soumis le</span><span>Décision</span></div>
      {queue.map(item => {
        const open = expanded === item.id;
        return <article className={`one-r-record ${open ? 'one-r-record-open' : ''}`} key={item.id}>
          <div className="one-r-record-row">
            <button className="one-r-record-name" aria-expanded={open} onClick={() => setExpanded(open ? null : item.id)}><div className="one-r-record-icon"><FileText size={18} /></div><span><strong>{item.title}</strong><small>{KIND_LABELS[item.kind]}</small></span><ChevronDown size={16} className={open ? 'one-r-rotated' : ''} /></button>
            <span className="one-r-record-date">{item.businessName}</span>
            <span className="one-r-record-date">{date(item.updatedAt)}</span>
            <div className="one-r-record-actions">{item.kind === 'formalizations' && <button className="one-r-btn one-r-small" onClick={() => setExpanded(open ? null : item.id)}>{open ? 'Fermer' : 'Traiter le dossier'}</button>}{item.kind !== 'formalizations' && <>
              <button className="one-r-btn one-r-small" disabled={pending === item.id} onClick={() => decide(item, 'APPROVED')}>{pending === item.id ? <LoaderCircle size={15} className="one-r-spin" /> : <Check size={15} />}Valider</button>
              <button className="one-r-btn one-r-small" disabled={pending === item.id} onClick={() => decide(item, 'DRAFT')}><RotateCcw size={15} />Renvoyer</button>
            </>} </div>
          </div>
          {open && <div className="one-r-detail">{item.kind === 'formalizations' ? <StaffFormalization item={item} onRefresh={() => void load()} /> : <><label className="one-r-field">Motif de la décision<textarea value={reviewNotes[item.id] ?? ''} onChange={e => setReviewNotes(previous => ({ ...previous, [item.id]: e.target.value }))} /></label><div className="one-r-detail-grid">{Object.entries(item.data).filter(([, v]) => v !== '' && v !== undefined).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{typeof v === 'boolean' ? (v ? 'Oui' : 'Non') : String(v)}</dd></div>)}<div><dt>Statut</dt><dd>{STATUS_LABELS[item.status] ?? item.status}</dd></div><div><dt>Référence</dt><dd className="one-r-reference">{item.id}</dd></div></div>
            <div className="one-r-detail-foot"><span><ShieldCheck size={14} /> Chaque décision est journalisée et notifiée au client.</span><div><button className="one-r-btn one-r-small" onClick={() => decide(item, 'APPROVED')} disabled={pending === item.id}>Valider le dossier <ArrowRight size={14} /></button></div></div>
          </>}</div>}
        </article>;
      })}
    </div>}
  </section>;
}
