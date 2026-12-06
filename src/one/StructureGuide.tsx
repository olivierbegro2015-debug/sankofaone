// Sourced summary of a SCI, GIE, succursale or bureau de représentation for one country (presentation only).
import '@/one/lot12Terms';
import { ExternalLink } from 'lucide-react';
import { L } from './appI18n';
import { piecesListFinal, structureView, type StructureCode } from './legalStructures';

export function StructureGuide({ code, country }: { code: StructureCode; country: string }) {
  const v = structureView(code, country);
  if (!v) return <p className="c5-note">{L('Cette structure n’est proposée que dans les pays de l’OHADA pour le moment.')}</p>;
  return <section className="c5-panel" aria-label={L(v.spec.name)}>
    <div className="c5-row"><span><strong>{L(v.spec.name)}</strong><small>{L(v.spec.who)}</small></span><span className={`c5-badge ${v.status === 'CONFIRMED' ? '' : 'warm'}`}>{L(v.status === 'CONFIRMED' ? 'Parcours publié par le guichet' : 'À confirmer avec le guichet')}</span></div>
    <div className="c5-rows">
      <div className="c5-row"><span>{L('Base légale')}<small>{L(v.legalBasis)}</small></span></div>
      <div className="c5-row"><span>{L('Statut juridique')}<small>{L(v.spec.personality)}</small></span></div>
      <div className="c5-row"><span>{L('Guichet')}<small><a href={v.desk.url} target="_blank" rel="noreferrer">{L(v.desk.desk)} <ExternalLink size={12} aria-hidden /></a></small></span></div>
    </div>
    {!piecesListFinal(code) && <p className="c5-note" role="note"><strong>{L('Liste provisoire')}</strong> — {L('en attente de validation par un juriste Legalis Africa. Ne l’utilise pas encore comme dossier définitif : un juriste vérifie ton dossier avant tout dépôt.')}</p>}
    <details className="c5-more"><summary>{L(piecesListFinal(code) ? 'Pièces à préparer' : 'Pièces à préparer (liste provisoire)')}</summary><ul className="c5-sl-list">{v.pieces.map((p, i) => <li key={p} className={i === 0 ? 'yes' : ''}>{i === 0 ? '✓' : '·'} {L(p)}{i === 0 && <small> — {L('Seule pièce obligatoire pour commencer')}</small>}</li>)}</ul></details>
    <details className="c5-more"><summary>{L('Frais officiels publiés')}</summary><ul className="c5-sl-list">{v.fees.map(f => <li key={f}>· {L(f)}</li>)}</ul><p className="c5-note">{L('Montants indicatifs tirés des documents officiels cités ; le guichet fait foi. Les honoraires Sankofa sont à part.')}</p></details>
    {v.notes.length > 0 && <ul className="c5-sl-list">{v.notes.map(n => <li key={n}>ⓘ {L(n)}</li>)}</ul>}
    <details className="c5-more"><summary>{L('Sources et points à confirmer')}</summary>
      <ul className="c5-sl-list">{v.sources.map(s => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer">{L(s.label)} ↗</a></li>)}</ul>
      <ul className="c5-sl-list">{v.uncertainties.map(u => <li key={u} className="no">— {L(u)}</li>)}</ul>
    </details>
  </section>;
}
