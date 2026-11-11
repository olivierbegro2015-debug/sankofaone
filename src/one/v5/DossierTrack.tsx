// P06–P09 step strip and P10 « Suivre mon dossier », rendered from persisted record data only.
import { FolderOpen, MessageCircle } from 'lucide-react';
import { L } from '../appI18n';
import type { DocumentItem, RecordItem } from '../types';
import { expressResumeStep } from './express';
import { TRACK_BADGE, dossierReference, trackStates } from './track';
import { ENTREPRENANT_ORIGIN, entreprenantStatus } from '../entrepreneurStatus';

const EXPRESS = ['1. Ton projet', '2. Informations', '3. Documents', '4. Validation'];

/** The four « Dossier express » steps; `current` is 0-based, earlier steps are shown as done. */
export function DossierSteps({ current }: { current: number }) {
  return <ol className="c5-steps" aria-label={L('Dossier express')}>{EXPRESS.map((s, i) => <li key={s} className={i < current ? 'done' : i === current ? 'now' : ''} aria-current={i === current ? 'step' : undefined}>{L(s)}</li>)}</ol>;
}

/** Express step reached by a formalization record, from its persisted fields and status. */
export function expressStep(record: RecordItem | undefined, documents: DocumentItem[] = []): number {
  return expressResumeStep(record, documents);
}

export function DossierTrack({ record, onDocuments, onAdvisor }: { record?: RecordItem; onDocuments: () => void; onAdvisor: () => void }) {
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
  return <section className="c5-panel" aria-label={L('Mon suivi')}>
    <div className="c5-panel-head"><div><p className="c5-eyebrow">{L('Mon suivi')}</p><h2 className="c5-panel-title">{L('Ton dossier avance')}</h2></div><span className="c5-badge">{dossierReference(record.id)} · {L(es ? es.sankofa : TRACK_BADGE[record.status] ?? record.status)}</span></div>
    <ol className="c5-timeline">{steps.map((st, i) => <li key={st.id} className={s[st.id]}><b>{s[st.id] === 'done' ? '✓' : i + 1}</b><div><strong>{st.title}</strong><small>{st.sub}</small></div></li>)}</ol>
    <div className="c5-actions"><button className="c5-btn" onClick={onDocuments}><FolderOpen size={16} />{L('Voir mes documents')}</button><button className="c5-btn secondary" onClick={onAdvisor}><MessageCircle size={16} />{L('Parler à un conseiller')}</button></div>
  </section>;
}
