// Legal references and open points of a national entreprenant configuration, shown to clients and staff alike.
import '@/one/apiTerms';
import { AlertTriangle, BadgeCheck, ExternalLink } from 'lucide-react';
import { L, appLocale } from './appI18n';
import './entreprenantTerms';
import { NATIONAL_CONFIGS } from './entrepreneurStatus';

const SOURCE_LABEL = { PRIMARY: 'Texte officiel', OFFICIAL_SITE: 'Site officiel', SECONDARY: 'Source secondaire' } as const;

export function EntreprenantSources({ country, open = false }: { country: string; open?: boolean }) {
  const cfg = NATIONAL_CONFIGS[country];
  if (!cfg) return null;
  return <div className="ent-sources">
    <details className="c5-more" open={open}>
      <summary>{L('Textes applicables')} · {L('vérifiés le')} {new Date(cfg.verifiedAt).toLocaleDateString(appLocale())}</summary>
      <ul className="ent-list">{cfg.legalBasis.map(r => <li key={r.ref + r.summary}>
        <b>{r.status === 'VERIFIED' ? <BadgeCheck size={14} aria-hidden /> : <AlertTriangle size={14} aria-hidden />} {r.ref}</b>
        <span>{L(r.summary)}</span>
        <small><a href={r.url} target="_blank" rel="noopener noreferrer">{L(SOURCE_LABEL[r.source])} <ExternalLink size={11} aria-hidden /></a>{r.status === 'TO_CONFIRM' && <> · <span className="c5-badge warm">{L('À confirmer')}</span></>}</small>
      </li>)}</ul>
    </details>
    <details className="c5-more" open={open}>
      <summary>{L('Points à confirmer')} · {cfg.uncertainties.length}</summary>
      <ul className="ent-list ent-reserves">{cfg.uncertainties.map(u => <li key={u}><AlertTriangle size={14} aria-hidden /> {L(u)}</li>)}</ul>
    </details>
  </div>;
}
