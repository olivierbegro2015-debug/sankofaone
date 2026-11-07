import { createFileRoute, Link } from '@tanstack/react-router';
import { Scale, Landmark, Gavel, Calculator, Briefcase, ShieldCheck, Store, FileSignature, CheckCircle2, MessageCircle, Mail } from 'lucide-react';
import { SiteFooter } from '@/one/SiteFooter';
import { COMPANY } from '@/one/legal';
import logo from '@/assets/sankofa-one-logo-bright.png';
import '@/one/noir.css';
import '@/one/v5.css';
import '@/one/partners.css';

export const Route = createFileRoute('/partenaires')({
  head: () => ({ meta: [
    { title: 'Partenaires professionnels · Sankofa One' },
    { name: 'description', content: 'Notaires, avocats, experts-comptables, commissaires de justice, courtiers et marketplaces : crée et accompagne des entreprises avec Sankofa One.' },
    { property: 'og:title', content: 'Deviens partenaire de Sankofa One' },
    { property: 'og:description', content: 'Le guichet numérique de l’entrepreneur africain, ouvert aux professions du droit, du chiffre, de l’assurance et du commerce.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Partners,
});

const PROFILES = [
  { icon: FileSignature, title: 'Notaires', role: 'Actes authentiques', text: 'Statuts notariés, déclarations de souscription et de versement, cessions de parts : reçois des dossiers déjà préparés et complets.' },
  { icon: Scale, title: 'Avocats', role: 'Conseil et contentieux', text: 'Conseil sur la forme juridique, pactes d’associés, contrats OHADA : propose tes services aux entrepreneurs suivis sur la plateforme.' },
  { icon: Briefcase, title: 'Conseillers juridiques agréés', role: 'Formalités et conformité', text: 'Prends en charge des créations et modifications d’entreprises avec les modèles, contrôles et suivis Sankofa One.' },
  { icon: Gavel, title: 'Commissaires de justice', role: 'Constats et significations', text: 'Constats, significations et recouvrement pour les entreprises clientes, à partir de pièces centralisées et horodatées.' },
  { icon: Calculator, title: 'Experts-comptables', role: 'Comptabilité et fiscalité', text: 'Tenue comptable, déclarations fiscales et sociales, états financiers : retrouve factures et échéances de tes clients au même endroit.' },
  { icon: Landmark, title: 'Cabinets de gestion agréés', role: 'Gestion des TPE et PME', text: 'Accompagne les petites entreprises dans leur gestion courante, avec le tableau de bord et le calendrier fiscal de chaque client.' },
  { icon: Store, title: 'Marketplaces', role: 'Points de vente', text: 'Offre aux entreprises créées sur Sankofa One un lieu pour vendre leurs produits et services, en ligne ou en boutique.' },
  { icon: ShieldCheck, title: 'Courtiers en assurance', role: 'Protection de l’activité', text: 'Responsabilité civile, multirisque, santé des salariés : propose des garanties adaptées dès la création de l’entreprise.' },
];

const BENEFITS = [
  'Des dossiers clients préparés et vérifiés avant de t’arriver',
  'Les modèles OHADA et les pièces centralisés dans un espace sécurisé',
  'Un suivi en temps réel de chaque étape, avec traces horodatées',
  'Une visibilité auprès des entrepreneurs de 54 pays africains',
];

const STEPS = [
  ['Candidature', 'Crée ton compte, puis remplis ta demande dans « Espace partenaire » : profession, cabinet, pays et numéro d’agrément.'],
  ['Vérification', 'Legalis Africa contrôle ton inscription à l’ordre ou ton agrément et tes justificatifs.'],
  ['Convention', 'Nous signons une convention qui fixe ton rôle, tes tarifs et la confidentialité.'],
  ['Activation', 'Ton accès partenaire est ouvert et tu reçois tes premiers dossiers.'],
];

function Partners() {
  const mail = `mailto:${COMPANY.email}?subject=${encodeURIComponent('Candidature partenaire Sankofa One')}`;
  return <div className="pt-page">
    <header className="pt-top"><Link to="/"><img src={logo} alt="Sankofa One" height={48} /></Link><Link to="/" className="pt-home">Accueil</Link></header>
    <section className="pt-hero">
      <span className="pt-kicker">Réseau de partenaires</span>
      <h1>Crée et accompagne des entreprises avec Sankofa One</h1>
      <p>Sankofa One prépare les dossiers, centralise les pièces et suit chaque étape. Toi, tu apportes ton expertise de professionnel du droit, du chiffre, de l’assurance ou du commerce.</p>
      <div className="pt-cta"><a href="/?mode=signup#acces" className="pt-btn">Créer mon accès partenaire</a><a href={mail} className="pt-btn pt-ghost"><Mail size={18} />Nous écrire</a><a href={COMPANY.whatsapp} target="_blank" rel="noreferrer" className="pt-btn pt-ghost"><MessageCircle size={18} />WhatsApp</a></div>
    </section>
    <main className="pt-main">
      <h2>Les professionnels que nous accueillons</h2>
      <div className="pt-grid">{PROFILES.map(p => <article key={p.title} className="pt-card">
        <p.icon size={26} className="pt-icon" aria-hidden />
        <h3>{p.title}</h3><span className="pt-role">{p.role}</span><p>{p.text}</p>
      </article>)}</div>

      <section className="pt-split">
        <div><h2>Ce que tu y gagnes</h2><ul className="pt-list">{BENEFITS.map(b => <li key={b}><CheckCircle2 size={18} aria-hidden />{b}</li>)}</ul></div>
        <div><h2>Comment rejoindre le réseau</h2><ol className="pt-steps">{STEPS.map(([t, d], i) => <li key={t}><span>{i + 1}</span><div><strong>{t}</strong><p>{d}</p></div></li>)}</ol></div>
      </section>

      <p className="pt-note">Chaque partenaire reste seul responsable des actes de sa profession. Les professions réglementées doivent justifier de leur inscription à l’ordre ou de leur agrément en cours de validité. Sankofa One ne délivre aucun agrément officiel.</p>
    </main>
    <SiteFooter />
  </div>;
}
