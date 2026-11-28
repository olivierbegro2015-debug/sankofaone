import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { COUNTRIES } from './countries';
import { persona } from './djeliPersona';
import { FlagImage } from './FlagImage';
import { heroImageFor } from './v5/V31';
import { L } from './appI18n';

const portraits = import.meta.glob('@/assets/persona-*.webp', { eager: true, import: 'default' }) as Record<string, string>;
import mande from '@/assets/djeli-griot.webp';
function portrait(code: string) {
  const key = persona(code).image;
  if (key === 'mande') return mande;
  const name = key === 'fonEwe' ? 'fon-ewe' : key;
  return Object.entries(portraits).find(([path]) => path.endsWith(`/persona-${name}.webp`))?.[1];
}
export function TutorialCountries() {
  const [page, setPage] = useState(0);
  const countries = COUNTRIES.slice(page * 6, page * 6 + 6);
  return <section className="tutorial-section tutorial-atlas" aria-label={L('54 pays, 54 identités')}>
    <div className="tutorial-atlas-title"><div><p className="c5-eyebrow">Sankofa One · 54</p><h2>{L('54 pays, 54 identités')}</h2><p className="tutorial-meta">{L('Déploiement progressif · Services selon le pays')}</p></div>
      <div className="tutorial-atlas-controls"><Button variant="outline" size="icon" disabled={page === 0} onClick={() => setPage(p => p - 1)} aria-label={L('Précédent')}><ArrowLeft /></Button><span>{page + 1} / 9</span><Button variant="outline" size="icon" disabled={page === 8} onClick={() => setPage(p => p + 1)} aria-label={L('Suivant')}><ArrowRight /></Button></div>
    </div>
    <div className="tutorial-country-grid">{countries.map(c => <article className="tutorial-country" key={c.code}>
      <Link to="/pays/$code" params={{ code: c.code.toLowerCase() }} className="tutorial-country-photo"><img src={heroImageFor(c.code, true)} alt={c.name} width={640} height={360} loading="lazy" /></Link>
      <h3><FlagImage code={c.code} />{L(c.name)}</h3>
      <div className="tutorial-country-persona"><img src={portrait(c.code)} alt={`${persona(c.code).name} IA`} width={90} height={90} loading="lazy" /><div><strong>{persona(c.code).name} IA</strong><span>{c.currency} · {L(c.ohada ? 'OHADA' : 'Droit national')}</span></div></div>
    </article>)}</div>
  </section>;
}