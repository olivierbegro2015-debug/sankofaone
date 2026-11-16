import { useLangRefresh } from '@/one/useUiLang';
import { createFileRoute } from '@tanstack/react-router';
import { Check, Download, Linkedin, Mail, MessageCircle, Phone, MapPin, Building2 } from 'lucide-react';
import { L } from '@/one/appI18n';
import { PublicShell } from '@/one/v5/PublicShell';
import portrait from '@/assets/olivier-begro-portrait.webp';
import cvFr from '@/assets/cv-olivier-begro-fr.pdf.asset.json';
import cvEn from '@/assets/cv-olivier-begro-en.pdf.asset.json';

export const Route = createFileRoute('/olivier-begro')({
  head: () => ({ meta: [
    { title: 'Olivier BEGRO · Fondateur de Legalis Africa, concepteur de Sankofa One' },
    { name: 'description', content: 'Juriste d’affaires, directeur juridique, fiscal et conformité. Plus de 20 ans d’expérience en droit OHADA, fiscalité, gouvernance et LegalTech en Côte d’Ivoire.' },
    { property: 'og:title', content: 'Olivier BEGRO · Fondateur de Legalis Africa et concepteur de Sankofa One' },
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
] as const;

const SKILLS = ['Droit des affaires et OHADA', 'Droit public des affaires', 'Fiscalité des entreprises', 'Gouvernance et secrétariat juridique', 'Conformité et gestion des risques', 'Négociation contractuelle', 'Appels d’offres et grands projets', 'LegalTech, TaxTech, RegTech, GovTech'];

const EDUCATION = [
  ['2025', 'Certificat en gestion des secrétariats de conseils d’administration'],
  ['2015', 'Certification en droit du travail, Code du travail 2015'],
  ['2009', 'Certificat IHE Afrique, techniques commerciales'],
  ['2007', 'DEA en fiscalité d’entreprise'],
  ['2004', 'Maîtrise en droit public'],
] as const;

function Profile() {
  useLangRefresh();
  return <PublicShell active="founder">
    <section className="pg-hero pg-founder">
      <img src={portrait} alt="Portrait d’Olivier BEGRO" width={768} height={1008} />
      <div>
        <p className="c5-eyebrow">{L('Fondateur du cabinet juridique numérique LEGALIS AFRICA · Concepteur de Sankofa et Sankofa One')}</p>
        <h1>Olivier <em>BEGRO</em></h1>
        <p><strong>{L('Juriste d’affaires · Directeur juridique, fiscal et conformité')}</strong><br />LegalTech · TaxTech · GovTech · {L('Gouvernance')} · {L('Conformité')} · {L('Transformation')}</p>
        <ul className="pg-facts">
          <li><strong>20+</strong><span>{L('ans d’expérience')}</span></li>
          <li><strong>3 à 5</strong><span>{L('juristes dirigés')}</span></li>
          <li><strong>4</strong><span>{L('grands groupes')}</span></li>
        </ul>
        <div className="v31-hero-actions">
          <a href={cvFr.url} download className="v31-cta"><Download size={18} />{L('CV en français')}</a>
          <a href={cvEn.url} download className="v31-cta secondary"><Download size={18} />CV in English</a>
        </div>
      </div>
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Profil')}</h2>
      <p className="c5-note" style={{ fontSize: 15, lineHeight: 1.7, color: 'var(--c5-ink)' }}>{L('Juriste d’affaires expérimenté, Olivier BEGRO a dirigé des équipes de 3 à 5 juristes. Il apporte une expertise confirmée en droit des affaires, fiscalité, conformité, gouvernance, structuration OHADA, négociation contractuelle et pilotage de projets complexes. Son parcours associe des fonctions de direction au sein des groupes AZALAÏ Hotels, MAYELIA et SNEDAI, des missions de conseil stratégique et un leadership entrepreneurial avec LEGALIS AFRICA et MECATRONIX. Il transforme les enjeux juridiques en leviers de sécurité, de croissance et de performance.')}</p>
      <div className="pg-chips">{SKILLS.map(x => <span key={x}>{L(x)}</span>)}</div>
    </section>

    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Parcours')}</h2>
      <ol className="pg-timeline">{CAREER.map(([d, org, role, text]) => <li key={org + d}>
        <span className="pg-date">{d}</span>
        <div><strong>{org}</strong><em>{L(role)}</em><p>{L(text)}</p></div>
      </li>)}</ol>
    </section>

    <h2 className="c5-section-title">{L('Réalisations marquantes')}</h2>
    <div className="pg-grid">{ACHIEVEMENTS.map(([org, items]) => <article key={org} className="c5-card">
      <span className="c5-glyph"><Building2 size={22} /></span><h3>{org}</h3>
      <ul className="pg-list">{items.map(i => <li key={i}><Check size={15} />{L(i)}</li>)}</ul>
    </article>)}</div>

    <h2 className="c5-section-title">{L('Projets numériques')}</h2>
    <div className="pg-grid">{PROJECTS.map(([n, t]) => <article key={n} className="c5-card"><h3>{L(n)}</h3><p>{L(t)}</p></article>)}</div>

    <div className="pg-two">
      <section className="c5-panel"><h2 className="c5-panel-title">{L('Formation')}</h2>
        <ol className="pg-timeline">{EDUCATION.map(([y, t]) => <li key={y}><span className="pg-date">{y}</span><div><strong>{L(t)}</strong></div></li>)}</ol>
        <p className="c5-note">{L('Français : excellent · Anglais : professionnel')}</p></section>
      <section className="c5-panel"><h2 className="c5-panel-title">{L('Contact')}</h2><ul className="pg-list">
        <li><MapPin size={18} />{L('Grand-Bassam, Côte d’Ivoire')}</li>
        <li><Phone size={18} /><a href="tel:+2250777346136">+225 07 77 34 61 36</a></li>
        <li><MessageCircle size={18} /><a href="https://wa.me/2250701969965" target="_blank" rel="noreferrer">WhatsApp +225 07 01 96 99 65</a></li>
        <li><Mail size={18} /><a href="mailto:olivier.begro@legalisafrica1.com">olivier.begro@legalisafrica1.com</a></li>
        <li><Mail size={18} /><a href="mailto:olivierbegro2015@gmail.com">olivierbegro2015@gmail.com</a></li>
        <li><Linkedin size={18} /><span><a href="https://ci.linkedin.com/in/olivier-begro-0b3658383" target="_blank" rel="noreferrer">LinkedIn</a> · <a href="https://www.linkedin.com/in/olivier-begro-522b64378/" target="_blank" rel="noreferrer">{L('second profil')}</a></span></li>
        <li><Building2 size={18} /><a href="https://www.linkedin.com/company/legalis-africa/" target="_blank" rel="noreferrer">{L('Legalis Africa sur LinkedIn')}</a></li>
      </ul></section>
    </div>
  </PublicShell>;
}
