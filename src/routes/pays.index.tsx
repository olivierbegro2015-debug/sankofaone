import '@/one/v5/plainTerms';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { C5Head, C5Shell, CountryMenu, publicNav } from '@/one/v5/Shell';
import { L } from '@/one/appI18n';
import { useUiLang } from '@/one/useUiLang';
import { SiteFooter } from '@/one/SiteFooter';
import { COUNTRIES } from '@/one/countries';
import { useUrlCountry } from '@/one/useUrlCountry';
import { useVisitorPrefs } from '@/one/visitorPrefs';

const TITLE = 'Choisis ton pays parmi 54 — Sankofa One';
const DESCRIPTION = 'Les 54 pays africains sur Sankofa One : droit OHADA ou national, devise et niveau de service réel pour formaliser ton activité.';

export const Route = createFileRoute('/pays/')({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: CountriesPage,
});

function CountriesPage() {
  // Pays de l'adresse lu dès le rendu serveur, sinon dernier pays consulté : jamais de passage par la Côte d'Ivoire.
  const urlCountry = useUrlCountry();
  const visitor = useVisitorPrefs();
  const [country, setCountry] = useState(urlCountry ?? visitor.country ?? 'CI');
  const [storedCountry, setStoredCountry] = useState<string | undefined>(visitor.country);
  useEffect(() => { if (urlCountry) return; try { const s = sessionStorage.getItem('sankofa.country'); if (s && COUNTRIES.some(c => c.code === s)) { setCountry(s); setStoredCountry(s); } } catch { /* ignore */ } }, []);
  // Pays connu (adresse ou dernier pays consulté) : sa langue officielle, sauf choix fait pour ce pays.
  const { lang, setLang } = useUiLang(undefined, urlCountry ?? storedCountry);
  return <C5Shell active="countries" country={country} onNav={id => publicNav(id, country)} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    <section className="c5-panel">
      <C5Head eyebrow={L('54 pays africains')} title={L('Dans quel pays veux-tu créer ton entreprise ?')} sub={L('Choisis ton pays : tu arrives directement sur sa page.')} />
      <div className="c5-actions"><CountryMenu country={country} /></div>
    </section>
  </C5Shell>;
}
