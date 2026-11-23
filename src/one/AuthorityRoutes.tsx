// Affichage du choix de l'autorité (règles dans authorityRouting.ts) : information seulement, aucun statut ni dépôt créé.
import { chooseAuthority, type Procedure, type RouteStatus } from './authorityRouting';
import { L } from './appI18n';
import './authorityRoutingTerms';

const BADGE: Record<RouteStatus, string> = { AVAILABLE_VALIDATED: 'Voie validée', NEEDS_CONFIRMATION: 'À vérifier', UNAVAILABLE: 'Indisponible', LEGALLY_INAPPLICABLE: 'Non applicable' };
const HEAD: Record<string, string> = {
  PROPOSE: 'Ton dossier sera déposé ici',
  CHOOSE: 'Plusieurs voies sont possibles : l’équipe en parle avec toi avant le dépôt',
  VERIFY: 'L’équipe vérifie où déposer ton dossier avant le dépôt',
  NEED_CITY: 'Indique la ville du siège pour savoir où déposer ton dossier',
};

type Props = { country: string; city?: string | undefined; legalForm: string; procedure?: Procedure; entreprenant?: boolean; staff?: boolean };

export function AuthorityRoutes({ country, city, legalForm, procedure = 'CREATION', entreprenant = false, staff = false }: Props) {
  const r = chooseAuthority({ country, city, legalForm, procedure, entreprenant, today: new Date().toISOString().slice(0, 10) });
  if (r.decision === 'ENTREPRENANT_PORTAL' || r.decision === 'OTHER_AUTHORITY') return null;
  const lead = <div className="c5-row"><span>{L('Où ton dossier sera déposé')}<small>{L(HEAD[r.decision]!)}{city?.trim() ? ` · ${city.trim()}` : ''}</small></span><span className={`c5-badge ${r.decision === 'PROPOSE' ? '' : 'warm'}`}>{L(r.decision === 'PROPOSE' ? 'Voie validée' : 'À vérifier')}</span></div>;
  const rows = r.options.map(o => <div key={o.id} className="c5-row">
    <span>{L(o.authority)}{o.office ? ` · ${o.office}` : ''}<small>{L(o.note)}{staff && o.sourceUrl ? <> · <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer">{L('Source')}</a>{o.checkedOn ? ` (${o.checkedOn})` : ''}</> : null}</small></span>
    <span className={`c5-badge ${o.status === 'AVAILABLE_VALIDATED' ? '' : 'warm'}`}>{L(BADGE[o.status])}</span>
  </div>);
  if (!staff) return <>{lead}{rows}</>;
  return <div className="c5-rows" aria-label={L('Où déposer le dossier')}>{lead}{rows}<div className="c5-row"><span>{L('Règles')}</span><span className="c5-badge">{r.version}</span></div></div>;
}
