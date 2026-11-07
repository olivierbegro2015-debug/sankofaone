// P02 — Choix du pays: the 54 countries with OHADA / national law and currency, no country removed.
import { useMemo, useState } from 'react';
import { L } from '../appI18n';
import { ALL_CAPABILITIES, capabilityTag, countryCapability } from '../countryCapability';
import { C5Head, CountryFlag } from './Shell';

export function CountryPicker({ initial = 'CI', onContinue }: { initial?: string; onContinue: (code: string) => void }) {
  const [selected, setSelected] = useState(initial);
  const [query, setQuery] = useState('');
  const list = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '');
    const ordered = [...ALL_CAPABILITIES].sort((a, b) => (a.legalBase === b.legalBase ? 0 : a.legalBase === 'OHADA' ? -1 : 1));
    return q ? ordered.filter(c => c.name.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{M}/gu, '').includes(q) || c.code.toLowerCase() === q) : ordered;
  }, [query]);
  const cap = countryCapability(selected);
  return <>
    <C5Head eyebrow={L('54 pays africains')} title={L('Dans quel pays souhaites-tu créer ton entreprise ?')} sub={L('Le même parcours simple, avec des règles, documents et autorités propres à chaque pays.')} />
    <input className="c5-search" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={L('Rechercher un pays…')} aria-label={L('Rechercher un pays…')} />
    {list.length ? <div className="c5-countries" role="radiogroup" aria-label={L('Choisir pays')}>
      {list.map(c => <button key={c.code} type="button" role="radio" aria-checked={selected === c.code} className={`c5-country ${selected === c.code ? 'active' : ''}`} onClick={() => setSelected(c.code)}>
        <CountryFlag code={c.code} />
        <span>{c.name}</span>
        <small>{capabilityTag(c, L('Droit national'))}</small>
      </button>)}
    </div> : <p className="c5-note">{L('Aucun pays ne correspond.')}</p>}
    <p className="c5-note">{cap?.level === 'PILOT' ? L('Pays pilote : préparation de dossiers disponible, dépôt officiel soumis à validation et preuves.') : L('Accompagnement assisté : découverte et orientation disponibles ; les démarches locales sont préparées avec un expert après validation du Country Pack.')}</p>
    <div className="c5-actions c5-sticky-cta"><button className="c5-btn" onClick={() => onContinue(selected)}>{L('Continuer avec ce pays')} →</button></div>
  </>;
}
