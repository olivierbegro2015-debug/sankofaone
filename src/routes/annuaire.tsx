import { useLangRefresh } from '@/one/useUiLang';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Building2, Search } from 'lucide-react';
import { listDirectory, type PublicBusiness } from '@/one/directory.functions';
import { countryName } from '@/one/countries';
import { CountrySearchSelect } from '@/one/CountrySearchSelect';
import { L } from '@/one/appI18n';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';

export const Route = createFileRoute('/annuaire')({
  head: () => ({ meta: [
    { title: 'Annuaire des entreprises · SANKOFA ONE' },
    { name: 'description', content: 'Trouve les entreprises africaines présentes sur SANKOFA ONE, avec le badge des entreprises vérifiées.' },
    { property: 'og:title', content: 'Annuaire des entreprises · SANKOFA ONE' },
    { property: 'og:description', content: 'Les entreprises du guichet numérique SANKOFA ONE, avec badge de vérification.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  // First page rendered by the server: visitors see the list at once, without a second round trip.
  loader: async () => { try { return await listDirectory({ data: {} }); } catch { return null; } },
  component: Directory,
});

function Directory() {
  useLangRefresh();
  const [q, setQ] = useState(''); const [country, setCountry] = useState('');
  const initial = Route.useLoaderData();
  const [list, setList] = useState<PublicBusiness[] | null>(initial);
  const [failed, setFailed] = useState(false);
  const first = useRef(initial !== null);
  useEffect(() => { if (first.current) { first.current = false; return; } const t = setTimeout(() => { listDirectory({ data: { q: q || undefined, country: country || undefined } }).then(l => { setFailed(false); setList(l); }).catch(() => { setFailed(true); setList([]); }); }, 250); return () => clearTimeout(t); }, [q, country]);
  return <PublicShell>
    <C5Head eyebrow="SANKOFA ONE" title={L('Annuaire des entreprises')} sub={L('Les entreprises qui ont choisi d’être visibles sur SANKOFA ONE. Le badge signale une entreprise dont la preuve officielle a été contrôlée par Legalis Africa.')} />
    <section className="c5-panel"><div className="c5-form">
      <label className="c5-field"><span style={{ display: 'flex', gap: 6, alignItems: 'center' }}><Search size={14} />{L('Rechercher')}</span><input placeholder={L('Nom, activité, ville…')} value={q} onChange={e => setQ(e.target.value)} /></label>
      <label className="c5-field">{L('Pays')}<CountrySearchSelect kind="filter" label={L('Pays')} allLabel={L('Tous les pays')} value={country} onChange={setCountry} /></label>
    </div></section>
    {list === null ? <p className="c5-note">{L('Chargement…')}</p> : failed ? <p className="c5-note" role="alert">{L('L’annuaire est momentanément indisponible. Réessaie dans un instant.')}</p> : list.length === 0 ? <p className="c5-note">{L(q || country ? 'Aucune entreprise ne correspond à ta recherche.' : 'Aucune entreprise publiée pour le moment.')}</p> :
      <div className="pg-grid">{list.map(b => <Link key={b.id} to="/entreprise/$id" params={{ id: b.id }} className="c5-card pg-dir-card">
        <span className="c5-glyph"><Building2 size={22} /></span>
        <strong>{b.name} {b.verified && <BadgeCheck size={18} className="pg-badge" aria-label={L('Vérifiée')} />}</strong>
        <span className="pg-role">{b.legalForm} · {b.city}, {countryName(b.country)}</span>{b.stage && <span className="c5-badge warm">{L(b.stage === 'CLOSED' ? 'Entreprise fermée' : 'Entreprise en fermeture')}</span>}<p>{b.activity}</p>
      </Link>)}</div>}
  </PublicShell>;
}
