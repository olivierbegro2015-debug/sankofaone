import type { ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import logoImage from '@/assets/sankofa-one-logo-bright.png';
import { SiteFooter } from './SiteFooter';
import './one.css';
import './africa.css';
import './welcome.css';
import './footer.css';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return <div className="one-welcome wl">
    <header className="wl-top"><Link to="/"><img className="wl-logo" src={logoImage} alt="Sankofa One, par Legalis Africa" width={1146} height={226} /></Link></header>
    <div className="wl-kente" aria-hidden />
    <main className="legal-page"><h1>{title}</h1><p><em>Dernière mise à jour : {updated}</em></p>{children}</main>
    <SiteFooter />
  </div>;
}
