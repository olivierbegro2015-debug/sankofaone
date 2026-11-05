import { Download, ExternalLink } from 'lucide-react';
import { CEPICI_ARCHIVED, CEPICI_OFFICIAL, LIBRARY_ROUTES } from './cepiciLibrary';
import { L } from './appI18n';

/** Formulaires officiels CEPICI d’un parcours : original archivé à l’identique quand disponible, sinon lien vers le site du CEPICI. */
export function CepiciOfficialList({ routeId }: { routeId: string | null }) {
  const route = routeId ? LIBRARY_ROUTES[routeId] : undefined;
  if (!route) return null;
  return <ul className="one-cepici-list">{route.official.map(id => {
    const o = CEPICI_OFFICIAL[id]; if (!o) return null;
    const a = CEPICI_ARCHIVED[id];
    return <li key={id}>
      <span>{o.label} <small>({id} · {o.format})</small></span>
      {a ? <a href={a.url} download title={`SHA-256 ${a.sha256}`}><Download size={13} />{L("Original archivé")}</a> : null}
      <a href={o.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />{L("Site CEPICI")}</a>
    </li>;
  })}</ul>;
}
