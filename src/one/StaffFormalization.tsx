import { useEffect, useState } from 'react';
import { Check, RotateCcw, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { NATIONAL_FORMALIZATION, countryName } from './countries';
import { dossierChecks, formalizationNextAction } from './compliance';
import type { AdminReviewItem, DocumentItem } from './types';
import { PartnerLinks } from './PartnerLinks';
import { CepiciOfficialList } from './CepiciOfficialList';
import { resolveRoute, LIBRARY_ROUTES, AUTHORITY_LABELS, type Circuit, type Contribution } from './cepiciLibrary';

export function StaffFormalization({ item, onRefresh }: { item: AdminReviewItem; onRefresh: () => void }) {
  const country = item.business?.country ?? 'CI';
  const pack = NATIONAL_FORMALIZATION[country];
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [note, setNote] = useState('');
  const [source, setSource] = useState(pack?.source ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [reference, setReference] = useState('');
  const [authority, setAuthority] = useState(pack?.authority ?? '');
  const [date, setDate] = useState('');
  const [documentId, setDocumentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let live = true;
    void request<DocumentItem[]>(`/v2/admin/dossier-documents/${item.businessId}`).then(rows => { if (live) setDocuments(rows); }).catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [item.businessId]);
  async function send(action: string) {
    setBusy(true); setError(''); setNotice('');
    try {
      if (action === 'APPROVED' || action === 'DRAFT') await request('/v2/admin/review', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, kind: item.kind, id: item.id, action, note, source, nationalValidation: confirmed }) });
      else await request('/v2/admin/dossier', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, id: item.id, action, documentId, reference, date, authority, note, source, mandateConfirmed: confirmed, authenticityConfirmed: confirmed }) });
      setNotice('Étape enregistrée et client notifié.'); onRefresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Enregistrement impossible.'); }
    finally { setBusy(false); }
  }
  async function cepici() {
    if (!confirm('Transmettre ce dossier validé au CEPICI par API ?')) return;
    setBusy(true); setError(''); setNotice('');
    try { await request('/v2/admin/cepici-deposit', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, id: item.id }) }); setNotice('Dossier déposé au CEPICI, client notifié.'); onRefresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Dépôt impossible.'); }
    finally { setBusy(false); }
  }
  const next = formalizationNextAction(item.status);
  return <section className="one-journey" aria-label={`Revue de ${item.title}`}>
    <h3>{countryName(country)} · {pack?.authority ?? 'Autorité à confirmer'}</h3>
    <p className="one-journey-note">OHADA : <a href="https://www.ohada.org/droit-commercial-general/" target="_blank" rel="noreferrer">AUDCG / RCCM</a> · <a href="https://www.ohada.org/droit-des-societes-commerciales-et-du-gie/" target="_blank" rel="noreferrer">AUSCGIE / sociétés</a>. Sources repérées le 03/11/2026 ; listes nationales, frais et délais non validés automatiquement.</p>
    {pack?.source ? <a href={pack.source} target="_blank" rel="noreferrer">Consulter l’organisme national</a> : <p>Guinée-Bissau : organisme et exigences nationales à confirmer avant toute revue positive.</p>}
    {country === 'CI' && <PartnerLinks staff />}
    {country === 'CI' && (() => { const routeId = resolveRoute(String(item.data['legalForm'] ?? item.business?.legalForm ?? ''), (item.data['circuit'] as Circuit) || 'ssp', (item.data['contributionType'] as Contribution) || 'numeraire'); const r = routeId ? LIBRARY_ROUTES[routeId] : undefined; return <div className="one-library-pack"><h4>Pack CEPICI du dossier · {routeId ?? 'parcours à confirmer'}{r ? ` · ${AUTHORITY_LABELS[r.authority] ?? r.authority}` : ''}</h4><CepiciOfficialList routeId={routeId} /><p className="one-journey-note">Les projets Word non officiels du parcours sont générés automatiquement dans les documents du client à l’envoi en revue ; contrôle et compléter les champs vides avant dépôt.</p></div>; })()}
    {country === 'CI' && item.status === 'APPROVED' && <Button type="button" variant="outline" disabled={busy} onClick={() => void cepici()}>Déposer via l’API CEPICI</Button>}
    {item.business && <ul className="one-journey-checks">{dossierChecks(item.business, item, documents).map(check => <li key={check.key}><span>{check.ok ? '✓' : '○'}</span>{check.label}</li>)}</ul>}
    {item.status === 'OFFICIAL_PROOF_RECORDED' ? <><p>Référence externe : {item.data['officialReference']}</p><p>Vérification : {item.data['officialVerificationNote']} · {item.data['officialRecordedBy']}</p></> : <form onSubmit={e => { e.preventDefault(); void send(item.status === 'IN_REVIEW' ? 'APPROVED' : next ?? ''); }}>
      <div className="one-journey-fields">
        <label>Compte rendu / compléments demandés<textarea required value={note} onChange={e => setNote(e.target.value)} maxLength={2000} rows={3} /></label>
        <label>Source nationale / source du contrôle<input type="url" required value={source} onChange={e => setSource(e.target.value)} /></label>
        {next && <><label>Référence émise par l’autorité<input required value={reference} onChange={e => setReference(e.target.value)} maxLength={160} /></label><label>Autorité émettrice<input required value={authority} onChange={e => setAuthority(e.target.value)} maxLength={200} /></label><label>Date de la pièce<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label><label>Pièce source du coffre<select required value={documentId} onChange={e => setDocumentId(e.target.value)}><option value="">Sélectionner</option>{documents.filter(document => document.category !== 'Formalisation').map(document => <option key={document.id} value={document.id}>{document.name}</option>)}</select></label></>}
      </div>
      <label className="one-journey-confirm"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>{item.status === 'IN_REVIEW' ? 'J’ai examiné les pièces, les règles nationales actuelles et la situation du déclarant ; validation interne uniquement.' : next === 'DEPOSIT_REPORTED' ? 'J’ai contrôlé le mandat, l’habilitation du déposant et le récépissé d’un dépôt réellement effectué hors plateforme.' : 'J’ai vérifié l’authenticité et la référence auprès de l’autorité émettrice ; cette vérification ne constitue pas une certification automatique.'}</span></label>
      <div className="one-journey-actions"><Button disabled={busy || !next && item.status !== 'IN_REVIEW'} type="submit"><Check />{item.status === 'IN_REVIEW' ? 'Valider la revue interne' : next === 'DEPOSIT_REPORTED' ? 'Enregistrer le dépôt documenté' : 'Conserver le contrôle de preuve'}</Button>{item.status === 'IN_REVIEW' && <Button type="button" variant="outline" disabled={busy || !note.trim()} onClick={() => void send('DRAFT')}><RotateCcw />Demander des compléments</Button>}</div>
    </form>}
    {error && <p role="alert" className="one-r-error">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}