import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { BadgeCheck, Phone } from 'lucide-react';
import { getPublicBusiness } from '@/one/directory.functions';
import { countryName } from '@/one/countries';
import { SiteFooter } from '@/one/SiteFooter';
import logo from '@/assets/sankofa-one-logo-bright.png';
import '@/one/directory.css';
import '@/one/noir.css';
import '@/one/v5.css';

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
  notFoundComponent: () => <div className="dir-page"><main className="dir-main"><h1>Profil introuvable</h1><p>Cette entreprise n’existe pas ou n’est pas publiée.</p><Link to="/annuaire">Voir l’annuaire</Link></main></div>,
  component: Profile,
});

function Profile() {
  const b = Route.useLoaderData();
  const [qr, setQr] = useState('');
  useEffect(() => { QRCode.toDataURL(window.location.href, { margin: 1, width: 220, color: { dark: '#0b1d4a', light: '#ffffff' } }).then(setQr); }, []);
  return <div className="dir-page">
    <header className="dir-top"><Link to="/"><img src={logo} alt="Sankofa One" height={44} /></Link><Link to="/annuaire">Annuaire</Link></header>
    <main className="dir-main dir-profile">
      <section>
        <p className="dir-eyebrow">{b.legalForm} · {b.city}, {countryName(b.country)}</p>
        <h1>{b.name}</h1>
        {b.verified ? <p className="dir-verified"><BadgeCheck size={18} /> Entreprise vérifiée : preuve officielle contrôlée par Legalis Africa</p> : <p className="dir-unverified">Profil déclaré par l’entreprise, non encore vérifié.</p>}
        <h2>Activité</h2><p>{b.activity}</p>
        {b.description && <><h2>Présentation</h2><p>{b.description}</p></>}
        {b.products && b.products.length > 0 && <><h2>Boutique</h2><ul className="dir-products">{b.products.map((p, i) => <li key={i}><strong>{p.name}</strong>{p.price !== null && ` · ${p.price.toLocaleString('fr-FR')} FCFA`}{p.description && <><br /><small>{p.description}</small></>}</li>)}</ul></>}
        {b.phone && <p><a href={`tel:${b.phone.replace(/\s/g, '')}`} className="dir-phone"><Phone size={16} /> {b.phone}</a></p>}
        <p className="dir-since">Sur Sankofa One depuis {new Date(b.since).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p>
      </section>
      <aside className="dir-qr">{qr && <img src={qr} alt={`QR code du profil ${b.name}`} width={220} height={220} />}<span>Scanne pour ouvrir ce profil</span>{qr && <a href={qr} download={`qr-${b.name}.png`}>Télécharger le QR code</a>}</aside>
    </main>
    <SiteFooter />
  </div>;
}
