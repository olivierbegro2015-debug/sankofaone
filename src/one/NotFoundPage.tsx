// Branded 404 page (root notFoundComponent): same logo, colours and plain wording as the public pages.
import { Link } from '@tanstack/react-router';
import { Compass, Home, Calculator } from 'lucide-react';
import logo from '@/assets/sankofa-one-logo-bright.webp';
import { L } from './appI18n';
import { lastCountryHome } from './countryChoice';
import './siteToolsTerms';
import './siteTools.css';

export function NotFoundPage() {
  return <main className="sk-404">
    <div className="sk-404-card">
      <img src={logo} alt="Sankofa One, par Legalis Africa" width={1146} height={226} className="sk-404-logo" />
      <p className="sk-404-code" aria-hidden="true">404</p>
      <h1>{L('Page introuvable')}</h1>
      <p>{L('Cette page n’existe pas ou a changé d’adresse. Choisis où continuer :')}</p>
      <nav className="sk-404-links">
        <Link to="/" className="sk-404-main" onClick={e => { const h = lastCountryHome(); if (h !== '/') { e.preventDefault(); window.location.href = h; } }}><Home size={18} />{L('Retour à l’accueil')}</Link>
        <Link to="/pays"><Compass size={18} />{L('Choisir mon pays')}</Link>
        <Link to="/simulateur"><Calculator size={18} />{L('Simule gratuitement ton entreprise')}</Link>
      </nav>
    </div>
  </main>;
}
