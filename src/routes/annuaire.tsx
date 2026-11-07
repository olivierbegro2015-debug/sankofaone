import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { BadgeCheck, Search } from 'lucide-react';
import { listDirectory, type PublicBusiness } from '@/one/directory.functions';
import { COUNTRIES, countryName } from '@/one/countries';
import { SiteFooter } from '@/one/SiteFooter';
import logo from '@/assets/sankofa-one-logo-bright.png';
import '@/one/directory.css';
import '@/one/noir.css';
import '@/one/v5.css';

export const Route = createFileRoute('/annuaire')({
  head: () => ({ meta: [
    { title: 'Annuaire des entreprises · Sankofa One' },
    { name: 'description', content: 'Trouve les entreprises africaines présentes sur Sankofa One, avec le badge des entreprises vérifiées.' },
    { property: 'og:title', content: 'Annuaire des entreprises · Sankofa One' },
    { property: 'og:description', content: 'Les entreprises du guichet numérique Sankofa One, avec badge de vérification.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Directory,
});

function Directory() {
  const [q, setQ] = useState(''); const [country, setCountry] = useState('');
  const [list, setList] = useState<PublicBusiness[] | null>(null);
  useEffect(() => { const t = setTimeout(() => { listDirectory({ data: { q: q || undefined, country: country || undefined } }).then(setList).catch(() => setList([])); }, 250); return () => clearTimeout(t); }, [q, country]);
  return <div className="dir-page">
    <header className="dir-top"><Link to="/"><img src={logo} alt="Sankofa One" height={44} /></Link></header>
    <main className="dir-main">
      <h1>Annuaire des entreprises</h1>
      <p className="dir-lead">Les entreprises qui ont choisi d’être visibles sur Sankofa One. Le badge doré signale une entreprise dont la preuve officielle a été contrôlée par Legalis Africa.</p>
      <div className="dir-filters">
        <label><Search size={16} /><input placeholder="Nom, activité, ville…" value={q} onChange={e => setQ(e.target.value)} /></label>
        <select value={country} onChange={e => setCountry(e.target.value)}><option value="">Tous les pays</option>{[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
      </div>
      {list === null ? <p>Chargement…</p> : list.length === 0 ? <p className="dir-empty">Aucune entreprise publiée pour le moment.</p> :
        <div className="dir-grid">{list.map(b => <Link key={b.id} to="/entreprise/$id" params={{ id: b.id }} className="dir-card">
          <strong>{b.name} {b.verified && <BadgeCheck size={18} className="dir-badge" aria-label="Vérifiée" />}</strong>
          <span>{b.legalForm} · {b.city}, {countryName(b.country)}</span><p>{b.activity}</p>
        </Link>)}</div>}
    </main>
    <SiteFooter />
  </div>;
}
