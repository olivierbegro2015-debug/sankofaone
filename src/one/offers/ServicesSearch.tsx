// Services à la carte : recherche sans accents avec synonymes ; un service non ouvert n'a pas de bouton d'achat.
import { useState } from 'react';
import { L } from '../appI18n';
import { SERVICE_STATUS_LABEL, searchServices, type CatalogService } from './servicesCatalog';

export function ServicesSearch({ country, money }: { country: string; money: (n: number) => string }) {
  const [query, setQuery] = useState('');
  const found = searchServices(query, country, L);
  const price = (s: CatalogService) => !s.price ? (s.status === 'INCLUDED' ? L('Inclus') : L('Sur demande'))
    : 'percent' in s.price ? `${s.price.percent} % ${L('des honoraires')}`
    : `${s.price.from ? `${L('À partir de')} ` : ''}${s.price.plus ? '+ ' : ''}${money(s.price.amount)}`;
  return <div className="offers-search">
    <label className="c5-field">{L('Chercher un service')}<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={L('Bilan, adresse, expert…')} /></label>
    {query && <button type="button" className="c5-link" onClick={() => setQuery('')}>{L('Effacer la recherche')}</button>}
    <p className="offers-sr-status" role="status">{found.length} {L('services trouvés')}</p>
    <ul className="offers-services-list">{found.map(s => <li key={s.id}>
      <span>{L(s.label)}<small>{L(SERVICE_STATUS_LABEL[s.status])}</small></span>
      <strong>{price(s)}</strong>
    </li>)}</ul>
  </div>;
}
