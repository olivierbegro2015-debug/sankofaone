// Affichage du choix de l'autorité (règles dans authorityRouting.ts) : information seulement, aucun statut ni dépôt créé.
import { useEffect, useState } from 'react';
import { chooseAuthority, routesFor, type Decision, type Procedure, type RouteStatus } from './authorityRouting';
import { mergeRoutes, type PublishedCircuit } from './authorityRegistry';
import { request } from './api';
import { L } from './appI18n';
import './authorityRoutingTerms';

const BADGE: Record<RouteStatus, string> = { AVAILABLE_VALIDATED: 'Voie validée', NEEDS_CONFIRMATION: 'À vérifier', UNAVAILABLE: 'Indisponible', LEGALLY_INAPPLICABLE: 'Non applicable' };
const HEAD: Record<Exclude<Decision, 'ENTREPRENANT_PORTAL' | 'OTHER_AUTHORITY'>, string> = {
  PROPOSE: 'Ton dossier sera déposé ici',
  CHOOSE: 'Plusieurs voies sont possibles : l’équipe en parle avec toi avant le dépôt',
  VERIFY: 'L’équipe vérifie où déposer ton dossier avant le dépôt',
  NEED_CITY: 'Indique la ville du siège pour savoir où déposer ton dossier',
};

type Props = { country: string; city?: string | undefined; legalForm: string; procedure?: Procedure; entreprenant?: boolean; staff?: boolean };

const cache = new Map<string, Promise<PublishedCircuit[]>>();
/** Voies visées au back-office ; en cas d'échec de lecture, seules les règles de départ s'appliquent. */
function usePublished(country: string): PublishedCircuit[] {
  const [items, setItems] = useState<PublishedCircuit[]>([]);
  useEffect(() => {
    let live = true;
    let pending = cache.get(country);
    if (!pending) {
      pending = request<PublishedCircuit[]>(`/v2/authority-circuits/${country}`).catch(() => { cache.delete(country); return []; });
      cache.set(country, pending);
    }
    void pending.then(v => { if (live) setItems(v); });
    return () => { live = false; };
  }, [country]);
  return items;
}

export function AuthorityRoutes({ country, city, legalForm, procedure = 'CREATION', entreprenant = false, staff = false }: Props) {
  const published = usePublished(country);
  const r = chooseAuthority({ country, city, legalForm, procedure, entreprenant, today: new Date().toISOString().slice(0, 10) }, mergeRoutes(routesFor(country), published, country, city));
  if (r.decision === 'ENTREPRENANT_PORTAL' || r.decision === 'OTHER_AUTHORITY') return null;
  const lead = <div className="c5-row"><span>{L('Où ton dossier sera déposé')}<small>{L(HEAD[r.decision])}{city?.trim() ? ` · ${city.trim()}` : ''}</small></span><span className={`c5-badge ${r.decision === 'PROPOSE' ? '' : 'warm'}`}>{L(r.decision === 'PROPOSE' ? 'Voie validée' : 'À vérifier')}</span></div>;
  const rows = r.options.map(o => <div key={o.id} className="c5-row">
    <span>{L(o.authority)}{o.office ? ` · ${o.office}` : ''}<small>{L(o.note)}{staff && o.sourceUrl ? <> · <a href={o.sourceUrl} target="_blank" rel="noopener noreferrer">{L('Source')}</a>{o.checkedOn ? ` (${o.checkedOn})` : ''}</> : null}</small></span>
    <span className={`c5-badge ${o.status === 'AVAILABLE_VALIDATED' ? '' : 'warm'}`}>{L(BADGE[o.status])}</span>
  </div>);
  if (!staff) return <>{lead}{rows}</>;
  return <div className="c5-rows" aria-label={L('Où déposer le dossier')}>{lead}{rows}<div className="c5-row"><span>{L('Règles')}</span><span className="c5-badge">{r.version}</span></div></div>;
}
