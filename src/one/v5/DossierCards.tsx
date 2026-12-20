// Lot 5 « Mes dossiers » : une carte par dossier de création, avec son étape et ce qu'il faut faire maintenant.
// Rendu seulement : règles dans dossierNext.ts ; le suivi détaillé (et l'ajout du certificat) reste DossierTrack.
import './dossierNextTerms';
import { useState } from 'react';
import { ArrowRight, ChevronDown, ChevronUp, Clock3 } from 'lucide-react';
import { L } from '../appI18n';
import type { DocumentItem, RecordItem } from '../types';
import { DossierTrack } from './DossierTrack';
import { TRACK_BADGE, dossierReference } from './track';
import { dossierActor, dossierNext, dossierStep } from './dossierNext';
import '../documentPhotoTerms';

const day = (iso: string) => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); };

type Props = { records: RecordItem[]; legalForm: string; documents: DocumentItem[]; businessId: string; onRefresh: () => unknown; onCreate: (recordId: string, initialStep?: number) => void; onDocuments: () => void; onAdvisor: () => void };

export function DossierCards({ records, legalForm, documents, businessId, onRefresh, onCreate, onDocuments, onAdvisor }: Props) {
  const [open, setOpen] = useState<string | null>(null);
  if (!records.length) return null;
  return <section className="c5-dossier-cards" aria-label={L('Mes dossiers de création')}>
    {records.map(r => {
      const step = dossierStep(r.status);
      const next = dossierNext(r, legalForm, documents);
      const expanded = open === r.id;
      const act = () => next.target === 'create' ? onCreate(r.id, next.initialStep) : next.target === 'documents' ? onDocuments() : next.target === 'certificate' ? setOpen(r.id) : undefined;
      return <article key={r.id} className="c5-panel c5-dossier-card">
        <div className="c5-panel-head"><div><p className="c5-eyebrow">{dossierReference(r.id)}</p><h2 className="c5-panel-title">{r.title}</h2></div><span className="c5-badge">{L(TRACK_BADGE[r.status] ?? r.status)}</span></div>
        <p className="c5-dossier-step"><strong>{step.finished ? L('Terminé') : `${L('Étape')} ${step.number} ${L('sur')} ${step.of}`}</strong> · {L(step.title)}</p>
        <p className="c5-td-sub">{L('Qui doit agir :')} <strong>{L(dossierActor(next))}</strong>{day(r.updatedAt) && <> · {L('Dernière mise à jour :')} {day(r.updatedAt)}</>}</p>
        <div className="c5-dossier-next">
          <p className="c5-eyebrow">{L('Ce que je dois faire maintenant')}</p>
          <strong>{L(next.title)}</strong>
          <span className="c5-td-sub">{next.id === 'fix' ? `${L('L’équipe demande :')} ${String(r.data['reviewNote'] ?? '').trim().slice(0, 300)}` : L(next.reason)}</span>
          {next.target === 'wait' ? <span className="c5-dossier-wait"><Clock3 size={16} aria-hidden />{L('Tu seras prévenu à chaque étape.')}{day(r.updatedAt) && <> · {L('depuis le')} {day(r.updatedAt)}</>}</span>
            : <button type="button" className="c5-btn" onClick={act}>{L(next.title)}<ArrowRight size={16} /></button>}
        </div>
        <button type="button" className="c5-btn small secondary" aria-expanded={expanded} onClick={() => setOpen(expanded ? null : r.id)}>{expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}{L(expanded ? 'Masquer le suivi' : 'Voir le suivi détaillé')}</button>
        {expanded && <DossierTrack layout="row" record={r} businessId={businessId} onRefresh={onRefresh} onAdvisor={onAdvisor} />}
      </article>;
    })}
  </section>;
}
