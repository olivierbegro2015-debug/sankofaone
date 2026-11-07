import { createFileRoute, Link } from '@tanstack/react-router';
import { Download, Linkedin, Mail, MessageCircle, Phone, MapPin, Building2 } from 'lucide-react';
import { SiteFooter } from '@/one/SiteFooter';
import logo from '@/assets/sankofa-one-logo-bright.png';
import portrait from '@/assets/olivier-begro-portrait.jpg';
import cvFr from '@/assets/cv-olivier-begro-fr.pdf.asset.json';
import cvEn from '@/assets/cv-olivier-begro-en.pdf.asset.json';
import '@/one/noir.css';
import '@/one/v5.css';
import '@/one/partners.css';
import '@/one/profile.css';

export const Route = createFileRoute('/olivier-begro')({
  head: () => ({ meta: [
    { title: 'Olivier BEGRO · Fondateur de Legalis Africa et Sankofa One' },
    { name: 'description', content: 'Juriste d’affaires, directeur juridique, fiscal et conformité. Plus de 20 ans d’expérience en droit OHADA, fiscalité, gouvernance et LegalTech en Côte d’Ivoire.' },
    { property: 'og:title', content: 'Olivier BEGRO · Juriste d’affaires et fondateur de Sankofa One' },
    { property: 'og:description', content: 'Droit des affaires OHADA, fiscalité, conformité et transformation digitale : le parcours du fondateur de Legalis Africa.' },
    { property: 'og:type', content: 'profile' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Profile,
});

const CAREER = [
  ['Depuis 2026', 'LEGALIS AFRICA', 'Fondateur et Gérant', 'Conseil juridique, fiscal et stratégique ; structuration OHADA, conformité, contrats et solutions LegalTech et TaxTech, dont Sankofa One.'],
  ['Depuis 2026', 'MECATRONIX', 'Gérant', 'Solutions GovTech et développement de Market Link pour la digitalisation des recettes territoriales.'],
  ['2024 – 2026', 'Groupe AZALAÏ Hotels', 'Chef de département des Affaires juridiques', 'Contrats hôteliers, financements, gouvernance et conformité des filiales dans plusieurs pays.'],
  ['2023 – 2024', 'CCTA CI · Projet NSIIV · IBRAMEX', 'Consultant', 'Analyses juridiques, structuration et accompagnement stratégique et opérationnel.'],
  ['2020 – 2023', 'Groupe MAYELIA Participations / Mayelia Automotive', 'Chef de département juridique et fiscal, puis Directeur conformité Groupe', 'Visite technique, filiales multisectorielles, appels d’offres nationaux et internationaux.'],
  ['2015 – 2019', 'Groupe SNEDAI / SNEDAI CMU', 'Responsable juridique', 'Couverture Maladie Universelle, appels d’offres, contrats de travaux, contentieux et gouvernance.'],
  ['2012 – 2014', 'Établissements OZI', 'Responsable juridique', 'Contrats, recouvrement et conformité.'],
  ['2008 – 2010', 'Golf Hôtel Abidjan', 'Juriste et commercial', 'Appui juridique, suivi contractuel et développement commercial.'],
  ['2007 – 2008', 'POOLZONE', 'Juriste et concepteur-rédacteur', 'Appui juridique et rédaction de contenus institutionnels et commerciaux.'],
  ['2004 – 2005', 'CNPS', 'Juriste stagiaire, cellule Patrimoine', 'Dossiers patrimoniaux, recherches juridiques et notes.'],
  ['2001 – 2002', 'SIMPLEX CI', 'Assistant administratif et juridique', 'Préparation de documents et suivi des formalités.'],
] as const;

const ACHIEVEMENTS = [
  ['Groupe AZALAÏ Hotels', ['Levée de fonds avec IFC et documentation juridique associée', 'Financements bancaires sécurisés', 'Transformation digitale juridique du Groupe']],
  ['Groupe MAYELIA', ['Levée du monopole de la SICTA sur le contrôle technique', 'Création et structuration de MAYELIA Automotive Guinée', 'Gestion juridique des filiales du Groupe']],
  ['Groupe SNEDAI', ['Gestion juridique de la Couverture Maladie Universelle', 'Appels d’offres et travaux : Jeux de la Francophonie, Village et Stade CAN 2024', 'Ensemble des appels d’offres du Groupe']],
] as const;

const PROJECTS = [
  ['SANKOFA ONE', 'LegalTech et TaxTech : création d’entreprise, conformité, fiscalité et documents juridiques.'],
  ['MARKET LINK', 'GovTech : digitalisation des recettes territoriales et des services publics.'],
  ['Registres de gouvernance', 'Gouvernance des conseils d’administration et assemblées générales.'],
  ['Contrats', 'Gestion contractuelle et suivi des obligations.'],
];

const SKILLS = ['Droit des affaires et OHADA', 'Droit public des affaires', 'Fiscalité des entreprises', 'Gouvernance et secrétariat juridique', 'Conformité et gestion des risques', 'Négociation contractuelle', 'Appels d’offres et grands projets', 'LegalTech, TaxTech, RegTech, GovTech'];

const EDUCATION = [
  ['2025', 'Certificat en gestion des secrétariats de conseils d’administration'],
  ['2015', 'Certification en droit du travail, Code du travail 2015'],
  ['2009', 'Certificat IHE Afrique, techniques commerciales'],
  ['2007', 'DEA en fiscalité d’entreprise'],
  ['2004', 'Maîtrise en droit public'],
];

function Profile() {
  return <div className="pt-page">
    <header className="pt-top"><Link to="/"><img src={logo} alt="Sankofa One" height={48} /></Link><Link to="/" className="pt-home">Accueil</Link></header>
    <section className="pf-hero">
      <img src={portrait} alt="Portrait d’Olivier BEGRO" width={768} height={1008} className="pf-photo" />
      <div className="pf-intro">
        <span className="pt-kicker">Fondateur de Legalis Africa et Sankofa One</span>
        <h1>Olivier BEGRO</h1>
        <p className="pf-title">Juriste d’affaires · Directeur juridique, fiscal et conformité</p>
        <p className="pf-tags">LegalTech · TaxTech · GovTech · Gouvernance · Conformité · Transformation</p>
        <ul className="pf-facts">
          <li><strong>20+</strong><span>ans d’expérience</span></li>
          <li><strong>3 à 5</strong><span>juristes dirigés</span></li>
          <li><strong>4</strong><span>grands groupes</span></li>
        </ul>
        <div className="pt-cta pf-cta">
          <a href={cvFr.url} download className="pt-btn"><Download size={18} />CV en français</a>
          <a href={cvEn.url} download className="pt-btn pt-ghost"><Download size={18} />CV in English</a>
        </div>
      </div>
    </section>

    <main className="pt-main">
      <section className="pf-block">
        <h2>Profil</h2>
        <p className="pf-lead">Juriste d’affaires expérimenté, Olivier BEGRO a dirigé des équipes de 3 à 5 juristes. Il apporte une expertise confirmée en droit des affaires, fiscalité, conformité, gouvernance, structuration OHADA, négociation contractuelle et pilotage de projets complexes. Son parcours associe des fonctions de direction au sein des groupes AZALAÏ Hotels, MAYELIA et SNEDAI, des missions de conseil stratégique et un leadership entrepreneurial avec LEGALIS AFRICA et MECATRONIX. Il transforme les enjeux juridiques en leviers de sécurité, de croissance et de performance.</p>
        <div className="pf-chips">{SKILLS.map(s => <span key={s}>{s}</span>)}</div>
      </section>

      <section className="pf-block">
        <h2>Parcours</h2>
        <ol className="pf-timeline">{CAREER.map(([d, org, role, text]) => <li key={org + d}>
          <span className="pf-date">{d}</span>
          <div><strong>{org}</strong><em>{role}</em><p>{text}</p></div>
        </li>)}</ol>
      </section>

      <section className="pf-block">
        <h2>Réalisations marquantes</h2>
        <div className="pt-grid">{ACHIEVEMENTS.map(([org, items]) => <article key={org} className="pt-card">
          <Building2 size={24} className="pt-icon" aria-hidden /><h3>{org}</h3>
          <ul className="pf-bullets">{items.map(i => <li key={i}>{i}</li>)}</ul>
        </article>)}</div>
      </section>

      <section className="pf-block">
        <h2>Projets numériques</h2>
        <div className="pf-projects">{PROJECTS.map(([n, t]) => <div key={n}><strong>{n}</strong><p>{t}</p></div>)}</div>
      </section>

      <section className="pt-split">
        <div><h2>Formation</h2><ul className="pf-edu">{EDUCATION.map(([y, t]) => <li key={y}><span>{y}</span>{t}</li>)}</ul>
          <p className="pf-lang">Français : excellent · Anglais : professionnel</p></div>
        <div><h2>Contact</h2><ul className="pf-contact">
          <li><MapPin size={18} />Grand-Bassam, Côte d’Ivoire</li>
          <li><Phone size={18} /><a href="tel:+2250777346136">+225 07 77 34 61 36</a></li>
          <li><MessageCircle size={18} /><a href="https://wa.me/2250777346136" target="_blank" rel="noreferrer">WhatsApp</a></li>
          <li><Mail size={18} /><a href="mailto:olivier.begro@legalisafrica1.com">olivier.begro@legalisafrica1.com</a></li>
          <li><Mail size={18} /><a href="mailto:olivierbegro2015@gmail.com">olivierbegro2015@gmail.com</a></li>
          <li><Linkedin size={18} /><a href="https://ci.linkedin.com/in/olivier-begro-0b3658383" target="_blank" rel="noreferrer">LinkedIn</a> · <a href="https://www.linkedin.com/in/olivier-begro-522b64378/" target="_blank" rel="noreferrer">second profil</a></li>
          <li><Building2 size={18} /><a href="https://www.linkedin.com/company/legalis-africa/" target="_blank" rel="noreferrer">Legalis Africa sur LinkedIn</a></li>
        </ul></div>
      </section>
    </main>
    <SiteFooter />
  </div>;
}
