// E11 — progressive tax profile. Missing proof never blocks invoices, expenses or cash; it only keeps every
// deadline marked « indicative » until the team verifies the tax identifier with the administration.
import '@/one/v52/v52Terms';
import { useEffect, useState } from 'react';
import { Landmark } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { FEATURES } from '../featureFlags';
import { fiscalId } from '../fiscalId';
import { EMPTY_TAX_PROFILE, TAX_STATUS_LABEL, deadlinesConfidence, taxEvidenceName, taxProfileError, type TaxProfile } from './taxProfile';
import type { Business, DocumentItem } from '../types';

export function TaxProfileCard({ business, documents }: { business: Business; documents: DocumentItem[] }) {
  const [profile, setProfile] = useState<TaxProfile | null>(null);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ taxpayerId: '', regime: '', center: '', effectiveOn: '', evidenceDocumentId: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = `/v2/businesses/${business.id}/tax-profile`;
  useEffect(() => { void request<TaxProfile>(base).then(setProfile).catch(() => setProfile(EMPTY_TAX_PROFILE)); }, [base]);
  if (!FEATURES.v52_tax_profile || !profile) return null;
  const id = fiscalId(business.country);
  const originals = documents.filter(d => d.category !== 'Formalisation');
  const verified = deadlinesConfidence(profile.status) === 'VERIFIED';
  const canEdit = business.role === 'OWNER' && profile.status !== 'IN_PROGRESS';
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const err = taxProfileError(form); if (err) { setError(L(err)); return; }
    setBusy(true); setError('');
    try { setProfile(await request<TaxProfile>(base, { method: 'POST', body: JSON.stringify(form) })); setOpen(false); }
    catch (e2) { setError(e2 instanceof Error ? e2.message : L('Envoi impossible.')); } finally { setBusy(false); }
  }
  return <section className="c5-panel" aria-label={L('Profil fiscal')}>
    <div className="c5-row"><span><Landmark size={16} /> <strong>{L('Profil fiscal')}</strong><small>{profile.taxpayerId ? `${id.short} ${profile.taxpayerId}` : L(id.name)}{profile.regime ? ` · ${profile.regime}` : ''}</small></span><span className={`c5-badge ${verified ? '' : 'warm'}`}>{L(TAX_STATUS_LABEL[profile.status])}</span></div>
    <p className="c5-note">{verified ? L('Identifiant fiscal vérifié par l’équipe : les échéances affichées tiennent compte de ton profil. Elles restent à confirmer en cas de changement de régime.') : L('Échéances indicatives : tant que ton profil fiscal n’est pas vérifié, aucune échéance n’est présentée comme une obligation certaine. Tes factures, dépenses et ta caisse restent utilisables.')}</p>
    {profile.status === 'TO_REVIEW' && profile.reviewNote && <p className="c5-note" role="status"><strong>{L('À corriger')} :</strong> {profile.reviewNote}</p>}
    {canEdit && !open && <div className="c5-actions"><button className="c5-btn secondary small" onClick={() => { setForm({ taxpayerId: profile.taxpayerId ?? '', regime: profile.regime ?? '', center: profile.center ?? '', effectiveOn: profile.effectiveOn ?? '', evidenceDocumentId: profile.evidenceDocumentId ?? '' }); setOpen(true); }}>{L(profile.status === 'NOT_SET' ? 'Ajouter mon profil fiscal' : 'Mettre à jour mon profil fiscal')}</button></div>}
    {open && <form className="c5-claim-form" onSubmit={submit}>
      <label className="c5-field">{L(id.name)} ({id.short})<input required minLength={3} maxLength={60} value={form.taxpayerId} onChange={e => setForm({ ...form, taxpayerId: e.target.value })} /></label>
      <label className="c5-field">{L('Régime fiscal (tel qu’indiqué sur ton justificatif)')}<input maxLength={120} value={form.regime} onChange={e => setForm({ ...form, regime: e.target.value })} /></label>
      <label className="c5-field">{L('Centre des impôts')}<input maxLength={160} value={form.center} onChange={e => setForm({ ...form, center: e.target.value })} /></label>
      <label className="c5-field">{L('Date d’effet')}<input type="date" value={form.effectiveOn} onChange={e => setForm({ ...form, effectiveOn: e.target.value })} /></label>
      <label className="c5-field">{L(taxEvidenceName(business.country))}<select required value={form.evidenceDocumentId} onChange={e => setForm({ ...form, evidenceDocumentId: e.target.value })}><option value="">{L('Choisir un document')}</option>{originals.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      {error && <p role="alert" className="one-r-error">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? L('Envoi…') : L('Envoyer pour vérification')}</button><button type="button" className="c5-btn secondary small" onClick={() => setOpen(false)}>{L('Annuler')}</button></div>
    </form>}
  </section>;
}

/** Back-office: tax profiles waiting for verification. */
export function AdminTaxProfiles() {
  const [rows, setRows] = useState<(TaxProfile & { businessId: string; businessName: string; country: string })[] | null>(null);
  const [error, setError] = useState('');
  const load = () => { void request<typeof rows>('/v2/admin/tax-profiles').then(setRows).catch(e => setError(e instanceof Error ? e.message : L('Chargement impossible.'))); };
  useEffect(load, []);
  if (!FEATURES.v52_tax_profile) return null;
  const decide = async (businessId: string, decision: 'VALIDATED' | 'TO_REVIEW') => {
    setError('');
    const body = decision === 'VALIDATED'
      ? { decision, source: prompt(L('Source du contrôle (service des impôts, portail officiel…)')) ?? '', authenticityConfirmed: confirm(L('Confirmes-tu avoir vérifié ce justificatif auprès de l’administration fiscale ?')), note: '' }
      : { decision, note: prompt(L('Ce que le client doit corriger')) ?? '' };
    try { await request(`/v2/admin/tax-profiles/${businessId}`, { method: 'POST', body: JSON.stringify(body) }); load(); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); }
  };
  return <section className="c5-panel">
    <h2 className="c5-panel-title">{L('Profils fiscaux à vérifier')}</h2>
    {error && <p role="alert" className="c5-error">{error}</p>}
    {!rows ? <p>{L('Chargement…')}</p> : !rows.length ? <p className="c5-note">{L('Aucun profil en attente.')}</p> : <div className="c5-table-wrap"><table className="c5-table"><tbody>{rows.map(r => <tr key={r.businessId}>
      <td><b>{r.businessName}</b><br /><small>{r.country} · {fiscalId(r.country).short} {r.taxpayerId} · {r.regime ?? '—'} · {r.center ?? '—'} · {r.effectiveOn ?? '—'}</small></td>
      <td><button className="c5-btn small" onClick={() => void decide(r.businessId, 'VALIDATED')}>{L('Vérifié')}</button> <button className="c5-btn secondary small" onClick={() => void decide(r.businessId, 'TO_REVIEW')}>{L('À revoir')}</button></td>
    </tr>)}</tbody></table></div>}
  </section>;
}
