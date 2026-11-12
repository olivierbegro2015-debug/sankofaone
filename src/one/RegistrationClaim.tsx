// V5.1 choice C — « Mon entreprise est déjà enregistrée ». The client submits its certificate; the team checks it
// with the issuing authority before the company is shown as registered and the modules open.
import { useState } from 'react';
import { BadgeCheck, Clock3, FileUp } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { receiveDocs } from './countryJourney';
import { isRegistrationClaim } from './existingRegistration';
import { CLAIM_RELATIONS, type ClaimRelation } from './v52/existingCompany';
import '@/one/v52/v52Terms';
import type { Business, DocumentItem, RecordItem } from './types';

export function RegistrationClaim({ business, records, documents, onRefresh, onDocuments }: { business: Business; records: RecordItem[]; documents: DocumentItem[]; onRefresh: () => void; onDocuments: () => void }) {
  const claim = [...records].filter(isRegistrationClaim).sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0];
  const originals = documents.filter(d => d.category !== 'Formalisation');
  const [documentId, setDocumentId] = useState('');
  const [reference, setReference] = useState('');
  const [relation, setRelation] = useState<ClaimRelation>('DIRIGEANT');
  const [mandateDocumentId, setMandateDocumentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const certificate = L(receiveDocs(business.country)[0]?.label ?? 'Mon certificat d’immatriculation');
  if (claim?.status === 'OFFICIAL_PROOF_RECORDED') return null;
  if (claim?.status === 'IN_REVIEW') return <section className="c5-panel c5-claim" aria-live="polite">
    <h2 className="c5-panel-title"><Clock3 size={18} /> {L('Vérification de ton immatriculation en cours')}</h2>
    <p className="c5-note">{L('L’équipe vérifie ton certificat auprès de l’autorité qui l’a délivré. Tu seras notifié ; tes modules s’ouvrent ensuite avec un abonnement.')}</p>
    <p className="c5-note">{L('Numéro déclaré')} : <strong>{String(claim.data['claimedReference'] ?? '')}</strong></p>
    {claim.data['conflict'] === true && <p className="c5-note" role="status">{L('Ce numéro est déjà revendiqué par un autre compte. L’équipe peut te demander une preuve supplémentaire avant de confirmer ; aucune délégation n’est ouverte pendant ce temps.')}</p>}
  </section>;
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { await request(`/v2/businesses/${business.id}/registration-claim`, { method: 'POST', body: JSON.stringify({ documentId, reference, relation, ...(relation !== 'DIRIGEANT' ? { mandateDocumentId } : {}) }) }); onRefresh(); }
    catch (err) { setError(err instanceof Error ? err.message : L('Envoi impossible.')); }
    finally { setBusy(false); }
  }
  return <section className="c5-panel c5-claim">
    <h2 className="c5-panel-title"><BadgeCheck size={18} /> {L('Fais vérifier ton entreprise')}</h2>
    <p className="c5-note">{L('Ton entreprise est déjà enregistrée : envoie ton certificat. L’équipe le vérifie avant de confirmer ton entreprise ; aucune nouvelle création n’est faite.')}</p>
    {claim?.status === 'DRAFT' && claim.data['reviewNote'] ? <p className="c5-note" role="status"><strong>{L('Compléments demandés')} :</strong> {String(claim.data['reviewNote'])}</p> : null}
    {!originals.length ? <button type="button" className="c5-btn" onClick={onDocuments}><FileUp size={16} />{L('Déposer mon certificat dans mes documents')}</button>
    : <form className="c5-claim-form" onSubmit={submit}>
      <label className="c5-field">{certificate}<select required value={documentId} onChange={e => setDocumentId(e.target.value)}><option value="">{L('Choisir un document')}</option>{originals.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label className="c5-field">{L('Ta qualité')}<select value={relation} onChange={e => setRelation(e.target.value as ClaimRelation)}>{CLAIM_RELATIONS.map(([r, l]) => <option key={r} value={r}>{L(l)}</option>)}</select></label>
      {relation !== 'DIRIGEANT' && <label className="c5-field">{L('Mandat ou délégation signé par le dirigeant')}<select required value={mandateDocumentId} onChange={e => setMandateDocumentId(e.target.value)}><option value="">{L('Choisir un document')}</option>{originals.filter(d => d.id !== documentId).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
      <label className="c5-field">{L('Numéro d’immatriculation (RCCM ou équivalent)')}<input required minLength={3} maxLength={80} value={reference} onChange={e => setReference(e.target.value)} /></label>
      {error && <p role="alert" className="one-r-error">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{busy ? L('Envoi…') : L('Envoyer pour vérification')}</button><button type="button" className="c5-btn secondary small" onClick={onDocuments}>{L('Ajouter un autre document')}</button></div>
    </form>}
  </section>;
}
