import { SiteFooter } from '@/one/SiteFooter';
import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { COUNTRIES, NATIONAL_FORMALIZATION } from '@/one/countries';
import { COUNTRY_LANGUAGES, INTERNATIONAL_LANGS, languageName } from '@/one/simulator';
import { UI_LANGS, isUiLang } from '@/one/i18n';
import { useUiLang } from '@/one/useUiLang';
import { flagBand } from '@/one/flags';
import logoImage from '@/assets/sankofa-one-logo-deep.png';
import '@/one/one.css';
import '@/one/africa.css';
import '@/one/welcome.css';

export const Route = createFileRoute('/pays/$code')({
  loader: ({ params }) => {
    const country = COUNTRIES.find(c => c.code === params.code.toUpperCase());
    if (!country) throw notFound();
    return { code: country.code };
  },
  head: ({ loaderData }) => {
    const c = COUNTRIES.find(x => x.code === loaderData?.code);
    const title = c ? `Sankofa One ${c.name} — Créer son entreprise` : 'Pays introuvable — Sankofa One';
    const description = c ? `Créer, gérer et développer votre entreprise au ${c.name} avec Sankofa One, le guichet numérique de l’entrepreneur africain.` : 'Pays non disponible sur Sankofa One.';
    return { meta: [{ title }, { name: 'description', content: description }, { property: 'og:title', content: title }, { property: 'og:description', content: description }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }] };
  },
  notFoundComponent: () => <div className="cp"><p>Pays introuvable.</p><Link to="/">Accueil</Link></div>,
  component: CountryPage,
});

function CountryPage() {
  const { code } = Route.useLoaderData();
  const { lang, setLang, t } = useUiLang();
  const c = COUNTRIES.find(x => x.code === code)!;
  const pack = NATIONAL_FORMALIZATION[code];
  const langs = [...INTERNATIONAL_LANGS, ...(COUNTRY_LANGUAGES[code] ?? [])].filter((v, i, a) => a.indexOf(v) === i);
  return <div className="one-welcome wl" style={{ ['--one-kente' as string]: flagBand(code) }}>
    <header className="wl-top">
      <Link to="/"><img className="wl-logo" src={logoImage} alt="Sankofa One" width={1146} height={226} /></Link>
      <nav className="wl-nav">
        <select className="wl-lang" aria-label="Langue / Language" value={lang} onChange={e => { if (isUiLang(e.target.value)) setLang(e.target.value); }}>{UI_LANGS.map(([l, n]) => <option key={l} value={l}>{n}</option>)}</select>
        <Link to="/simulateur">{t.sim}</Link>
        <a href="/?mode=signup#acces" className="wl-nav-cta">{t.signup}</a>
      </nav>
    </header>
    <div className="wl-kente" aria-hidden="true" />
    <main className="cp">
      <Link to="/"><ArrowLeft size={16} /> {t.back}</Link>
      <div className="cp-flag" aria-hidden="true">{c.flag}</div>
      <h1>{c.name}</h1>
      <p>{c.ohada ? t.ohada : t.notOhada}</p>
      <dl>
        <dt>{t.authority}</dt><dd>{pack?.confirmed ? pack.authority : `${pack?.authority ?? ''} — ${t.toConfirm}`}</dd>
        {pack?.source && <><dt>{t.source}</dt><dd><a href={pack.source} target="_blank" rel="noreferrer">{new URL(pack.source).hostname}</a></dd></>}
        <dt>{t.currency}</dt><dd>{c.currency}</dd>
        <dt>{t.langs}</dt><dd className="cp-langs">{langs.map(l => <span key={l}>{languageName(l)}</span>)}</dd>
      </dl>
      <div className="wl-ctas">
        <Link to="/simulateur" className="wl-btn wl-btn-gold"><Sparkles size={18} />{t.ctaSim}</Link>
        <a href="/?mode=signup#acces" className="wl-btn wl-btn-ghost">{t.start}<ArrowRight size={18} /></a>
      </div>
      <p className="sim-note">{t.other}</p>
    </main>
  <SiteFooter />
  </div>;
}
