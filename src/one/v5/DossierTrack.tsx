// P06–P09 step strip and P10 « Suivre mon dossier », rendered from persisted record data only.
import '@/one/v5/plainTerms';
import { useState } from 'react';
import { FolderOpen, LoaderCircle, MessageCircle, Upload } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import type { DocumentItem, RecordItem } from '../types';
import { RegionalQuoteCard } from '../RegionalQuoteCard';
import { PostCreationSteps } from '../PostCreationSteps';


/** After the deposit: the client adds the certificate received from the authority; it is read and checked automatically. */
function CertificateUpload({ record, businessId, onRefresh }: { record: RecordItem; businessId: string; onRefresh?: () => unknown }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const scan = record.data['proofScan'] as { ok?: boolean; documentId?: string } | undefined;
  const waiting = Boolean(record.data['certificateDocumentId']) && !scan?.ok;
  async function upload(file?: File) {
    if (!file) return;
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) { setError(L('Choisis une photo (JPEG, PNG) ou un PDF.')); return; }
    if (file.size > 5 * 1024 * 1024) { setError(L('Fichier trop lourd (5 Mo maximum).')); return; }
    setBusy(true); setError('');
    try {
      const doc = await request<DocumentItem>(`/v2/businesses/${businessId}/documents`, { method: 'POST', body: JSON.stringify({ name: file.name.slice(0, 170), category: 'Juridique', mimeType: file.type, contentBase64: await toB64(file) }) });
      await request(`/v2/businesses/${businessId}/formalizations/${record.id}/certificate`, { method: 'POST', body: JSON.stringify({ documentId: doc.id }) });
      await onRefresh?.();
    } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible. Réessaie.')); }
    finally { setBusy(false); }
  }
  return <div className="c5-cert">
    <p className="c5-cert-text">{waiting ? L('Ton certificat est lu. L’équipe vérifie un point et te prévient.') : L('Tu as reçu ton RCCM ? Ajoute-le ici : il est vérifié en quelques secondes.')}</p>
    <label className="c5-btn c5-file">{busy ? <LoaderCircle size={16} className="one-r-spin" /> : <Upload size={16} />}{busy ? L('Lecture en cours…') : L(waiting ? 'Envoyer une photo plus nette' : 'Ajouter mon certificat')}<input type="file" accept="image/jpeg,image/png,application/pdf" disabled={busy} onChange={e => { void upload(e.target.files?.[0]); e.target.value = ''; }} /></label>
    {error && <p className="one-r-error" role="alert">{error}</p>}
  </div>;
}
import { expressResumeStep } from './express';
import { TRACK_BADGE, dossierReference, trackStates } from './track';
import { ENTREPRENANT_ORIGIN, entreprenantStatus } from '../entrepreneurStatus';
import { readFileBase64 as toB64 } from '../fileBase64';

const EXPRESS = ['1. Ton projet', '2. Informations', '3. Documents', '4. Validation'];

/** The four « Dossier express » steps; `current` is 0-based, earlier steps are shown as done. */
export function DossierSteps({ current }: { current: number }) {
  return <ol className="c5-steps" aria-label={L('Dossier express')}>{EXPRESS.map((s, i) => <li key={s} className={i < current ? 'done' : i === current ? 'now' : ''} aria-current={i === current ? 'step' : undefined}>{L(s)}</li>)}</ol>;
}

/** Express step reached by a formalization record, from its persisted fields and status. */
export function expressStep(record: RecordItem | undefined, documents: DocumentItem[] = []): number {
  return expressResumeStep(record, documents);
}

export function DossierTrack({ record, onDocuments, onAdvisor, businessId, onRefresh, layout }: { record?: RecordItem | undefined; onDocuments?: () => void; onAdvisor?: () => void; businessId?: string; onRefresh?: () => unknown; layout?: 'row' }) {
  if (!record) return <section className="c5-panel"><p className="c5-eyebrow">{L('Mon suivi')}</p><h2 className="c5-panel-title">{L('Aucun dossier en cours')}</h2></section>;
  const s = trackStates(record.status);
  const date = (iso?: string) => iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '';
  const ent = record.data['origin'] === ENTREPRENANT_ORIGIN;
  const es = ent ? entreprenantStatus(record.status, record.data) : null;
  const steps = es ? [
    { id: 'saved', title: L('Dossier enregistré'), sub: record.status === 'DRAFT' ? L(es.sankofa) : date(record.createdAt) },
    { id: 'review', title: L('Vérification LEGALIS AFRICA'), sub: s.review === 'now' ? L('En cours de vérification') : s.review === 'done' ? L('Prêt pour dépôt') : L('Après validation de ton dossier') },
    { id: 'filing', title: L('Dépôt sur le site officiel'), sub: record.data['redirectedAt'] ? L('Redirigé : dépôt non confirmé') : L('Déclaration sans frais, faite par toi') },
    { id: 'proof', title: L('Justificatif officiel'), sub: L(es.officialLabel) },
  ] as const : [
    { id: 'saved', title: L('Dossier enregistré'), sub: record.status === 'DRAFT' ? L('Brouillon sauvegardé') : date(record.createdAt) },
    { id: 'review', title: L('Contrôle LEGALIS AFRICA'), sub: s.review === 'now' ? L('En cours de vérification') : s.review === 'done' ? L('Contrôle terminé') : L('Après envoi de ton dossier') },
    { id: 'filing', title: L('Dépôt auprès de l’autorité'), sub: s.filing === 'done' ? L('Dépôt signalé') : L('Après validation du dossier') },
    { id: 'proof', title: L('Preuve officielle'), sub: s.proof === 'done' ? L('Preuve officielle enregistrée') : L('Ton entreprise est créée seulement à cette étape') },
  ] as const;
  return <section className={`c5-panel ${layout === 'row' ? 'c5-track-row' : ''}`} aria-label={L('Mon suivi')}>
    <div className="c5-panel-head"><div><p className="c5-eyebrow">{L('Mon suivi')}</p><h2 className="c5-panel-title">{L('Ton dossier avance')}</h2></div><span className="c5-badge">{dossierReference(record.id)} · {L(es ? es.sankofa : TRACK_BADGE[record.status] ?? record.status)}</span></div>
    <ol className="c5-timeline">{steps.map((st, i) => <li key={st.id} className={s[st.id]}><b>{s[st.id] === 'done' ? '✓' : i + 1}</b><div><strong>{st.title}</strong><small>{st.sub}</small></div></li>)}</ol>
    {record.status === 'DEPOSIT_REPORTED' && !record.data['origin'] && businessId && <CertificateUpload record={record} businessId={businessId} {...(onRefresh ? { onRefresh } : {})} />}
    {businessId && !record.data['origin'] && <RegionalQuoteCard businessId={businessId} recordId={record.id} />}
    {businessId && record.status === 'OFFICIAL_PROOF_RECORDED' && <PostCreationSteps record={record} businessId={businessId} />}
    <div className="c5-actions">{onDocuments && <button className="c5-btn" onClick={onDocuments}><FolderOpen size={16} />{L('Voir mes documents')}</button>}{onAdvisor && <button className="c5-btn secondary" onClick={onAdvisor}><MessageCircle size={16} />{L('Parler à un conseiller')}</button>}</div>
  </section>;
}
