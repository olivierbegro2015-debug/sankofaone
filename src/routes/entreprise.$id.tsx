import { useLangRefresh } from '@/one/useUiLang';
import { createFileRoute, notFound } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { BadgeCheck, Phone } from 'lucide-react';
import { getPublicBusiness } from '@/one/directory.functions';
import { countryName } from '@/one/countries';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';

export const Route = createFileRoute('/entreprise/$id')({
  loader: async ({ params }) => {
    if (!/^[0-9a-f-]{36}$/i.test(params.id)) throw notFound();
    const b = await getPublicBusiness({ data: { id: params.id } });
    if (!b) throw notFound();
    return b;
  },
  head: ({ loaderData }) => {
    const t = loaderData ? `${loaderData.name} · Sankofa One` : 'Entreprise · Sankofa One';
    const d = loaderData ? `${loaderData.legalForm} à ${loaderData.city} : ${loaderData.activity}`.slice(0, 160) : 'Profil d’entreprise Sankofa One';
    return { meta: [{ title: t }, { name: 'description', content: d }, { property: 'og:title', content: t }, { property: 'og:description', content: d }, { property: 'og:type', content: 'profile' }, { name: 'twitter:card', content: 'summary' }] };
  },
  notFoundComponent: () => <PublicShell><C5Head eyebrow="Sankofa One" title="Profil introuvable" sub="Cette entreprise n’existe pas ou n’est pas publiée." /><a className="c5-btn secondary" href="/annuaire">Voir l’annuaire →</a></PublicShell>,
  component: Profile,
});

function Profile() {
  useLangRefresh();
  const b = Route.useLoaderData();
  const [qr, setQr] = useState('');
  // QR library loaded after the page is shown, only in the browser.
  useEffect(() => { void import('qrcode').then(m => m.default.toDataURL(window.location.href, { margin: 1, width: 220 })).then(setQr).catch(() => {}); }, []);
  return <PublicShell>
    <section className="pg-hero">
      <p className="c5-eyebrow">{b.legalForm} · {b.city}, {countryName(b.country)}</p>
      <h1>{b.name}</h1>
      {b.stage && <p className="c5-badge warm" role="status">{b.stage === 'CLOSED' ? 'Entreprise fermée : radiée du registre du commerce' : 'Entreprise en fermeture (liquidation ou transmission en cours)'}</p>}
      <p>{b.verified ? <><BadgeCheck size={18} style={{ display: 'inline', verticalAlign: '-3px' }} /> Entreprise vérifiée : preuve officielle contrôlée par Legalis Africa</> : 'Profil déclaré par l’entreprise, non encore vérifié.'}</p>
    </section>
    <div className="pg-two">
      <section className="c5-panel pg-legal">
        <h2>Activité</h2><p>{b.activity}</p>
        {b.description && <><h2>Présentation</h2><p>{b.description}</p></>}
        {b.products && b.products.length > 0 && <><h2>Boutique</h2><ul className="pg-list">{b.products.map((p, i) => <li key={i}><span><strong>{p.name}</strong>{p.price !== null && ` · ${p.price.toLocaleString('fr-FR')} FCFA`}{p.description && <><br /><small>{p.description}</small></>}</span></li>)}</ul></>}
        {b.phone && <p><a href={`tel:${b.phone.replace(/\s/g, '')}`} className="c5-btn secondary small"><Phone size={16} /> {b.phone}</a></p>}
        <p className="c5-note">Sur Sankofa One depuis {new Date(b.since).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p>
      </section>
      <aside className="c5-panel pg-qr">{qr && <img src={qr} alt={`QR code du profil ${b.name}`} width={220} height={220} />}<span>Scanne pour ouvrir ce profil</span>{qr && <a href={qr} download={`qr-${b.name}.png`}>Télécharger le QR code</a>}</aside>
    </div>
  </PublicShell>;
}
