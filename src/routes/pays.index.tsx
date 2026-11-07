import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { C5Shell, publicNav } from '@/one/v5/Shell';
import { CountryPicker } from '@/one/v5/CountryPicker';
import { useUiLang } from '@/one/useUiLang';
import { SiteFooter } from '@/one/SiteFooter';
import { COUNTRIES } from '@/one/countries';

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
  const { lang, setLang } = useUiLang();
  const [country, setCountry] = useState('CI');
  useEffect(() => { try { const s = sessionStorage.getItem('sankofa.country'); if (s && COUNTRIES.some(c => c.code === s)) setCountry(s); } catch { /* ignore */ } }, []);
  return <C5Shell active="countries" country={country} onNav={id => publicNav(id, country)} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    <CountryPicker key={country} initial={country} onContinue={code => { try { sessionStorage.setItem('sankofa.country', code); } catch { /* ignore */ } window.location.href = `/pays/${code}`; }} />
  </C5Shell>;
}
