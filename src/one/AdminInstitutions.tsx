// Back-office › Au quotidien › Administrations (Côte d'Ivoire). Team-only list of the institutional accesses:
// a verified portal opens in a new tab, anything else stays an internal procedure. Read-only: no filing from here.
import { useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import { L } from './appI18n';
import { INSTITUTIONS, MODULES, MODULE_LABEL, connectionLevel, filterInstitutions, type InstitutionFilter, type InternalTool } from './institutions';

type OpenTab = Extract<InternalTool, { tab: string }>['tab'] | 'ops' | 'conversations';
const SHORTCUTS: [string, OpenTab][] = [['Préparer et suivre un dossier', 'queue'], ['Documents reçus et produits', 'docs'], ['Relances à faire', 'ops'], ['Informer le client', 'conversations']];

export function AdminInstitutions({ onOpenTab }: { onOpenTab: (tab: OpenTab) => void }) {
  const [filter, setFilter] = useState<InstitutionFilter>('LAUNCH');
  const [search, setSearch] = useState('');
  const list = filterInstitutions(filter, search);
  const chips: [InstitutionFilter, string, number][] = [['LAUNCH', 'Les 12 du lancement', filterInstitutions('LAUNCH').length], ['ALL', 'Toutes', INSTITUTIONS.length], ...MODULES.map(m => [m, MODULE_LABEL[m], filterInstitutions(m).length] as [InstitutionFilter, string, number])];
  return <section className="c5-panel" data-testid="admin-institutions">
    <div className="c5-panel-head"><div><h2 className="c5-panel-title">{L('Administrations de Côte d’Ivoire')}</h2>
      <p className="c5-note">{L('Accès réservés à l’équipe. Un portail vérifié s’ouvre dans un nouvel onglet ; les autres démarches se traitent dans SANKOFA ONE. Aucune liaison automatique sans convention signée.')}</p></div></div>
    <div className="inst-shortcuts" role="group" aria-label={L('Suivi interne')}>{SHORTCUTS.map(([label, tab]) => <button key={tab} type="button" className="c5-btn secondary small" onClick={() => onOpenTab(tab)}>{L(label)}</button>)}</div>
    <label className="bo-search"><Search size={16} aria-hidden /><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={L('Chercher une administration')} aria-label={L('Chercher une administration')} /></label>
    <div className="inst-chips" role="group" aria-label={L('Filtrer')}>{chips.map(([id, label, n]) => <button key={id} type="button" aria-pressed={filter === id} className="inst-chip" onClick={() => setFilter(id)}>{L(label)} <span>{n}</span></button>)}</div>
    {list.length === 0 ? <p className="c5-note">{L('Aucune administration ne correspond.')}</p> : <ul className="inst-grid">{list.map(x => <li key={x.id} className="inst-card">
      <p className="inst-meta"><span>{L(MODULE_LABEL[x.module])}</span>{x.priority === 'HIGH' && <span className="inst-prio">{L('Prioritaire')}</span>}{x.launch !== undefined && <span>{L('Lancement')} {String(x.launch).padStart(2, '0')}</span>}</p>
      <h3>{x.button}</h3>
      <p className="inst-org">{x.institution}</p>
      <p className="inst-use">{L(x.use)}</p>
      <div className="inst-actions">
        {x.url ? <a className="c5-btn small" href={x.url} target="_blank" rel="noopener noreferrer">{L('Ouvrir le portail')} <ExternalLink size={14} aria-hidden /></a>
          : <span className="c5-badge warm">{L('Procédure interne · portail à confirmer')}</span>}
        {x.tool && ('tab' in x.tool
          ? <button type="button" className="c5-btn secondary small" onClick={() => onOpenTab((x.tool as { tab: OpenTab }).tab)}>{L(x.toolLabel ?? 'Ouvrir')}</button>
          : <a className="c5-btn secondary small" href={x.tool.href} target="_blank" rel="noopener noreferrer">{L(x.toolLabel ?? 'Ouvrir')}</a>)}
      </div>
      <p className="inst-level">{L(connectionLevel(x) === 'REDIRECT' ? 'Niveau 1 : redirection vers le portail officiel' : 'Niveau 2 : traité dans SANKOFA ONE')}</p>
    </li>)}</ul>}
  </section>;
}
