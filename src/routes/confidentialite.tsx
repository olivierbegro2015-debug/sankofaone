import '@/one/lot12Terms';
import { createFileRoute, Link } from '@tanstack/react-router';
import { LegalPage } from '@/one/LegalPage';
import { COMPANY } from '@/one/legal';
import { DATA_REGISTER, PROCESSORS, PRIVACY_UPDATED, REGISTER_TERRITORIES, registerRecipients } from '@/one/privacy';
import '@/one/legalPagesTerms';
import { usePublicCountry } from '@/one/v5/PublicShell';
import { OHADA_STATES } from '@/one/legalStructures';

export const Route = createFileRoute('/confidentialite')({
  head: () => ({ meta: [
    { title: 'Politique de confidentialité · SANKOFA ONE' },
    { name: 'description', content: 'Quelles données SANKOFA ONE garde, pourquoi, combien de temps, avec qui, et comment exercer tes droits.' },
    { property: 'og:title', content: 'Politique de confidentialité · SANKOFA ONE' },
    { property: 'og:description', content: 'Données personnelles, durées de conservation, prestataires et droits des utilisateurs de SANKOFA ONE.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Privacy,
});

function Privacy() {
  const ohada = OHADA_STATES.includes(usePublicCountry());
  return <LegalPage title="Politique de confidentialité" updated={PRIVACY_UPDATED}>
    <h2>1. Qui est responsable</h2>
    <p>{COMPANY.name}, {COMPANY.form} au capital de {COMPANY.capital}, RCCM {COMPANY.rccm}, siège : {COMPANY.seat}. Contact données personnelles : <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> · {COMPANY.phone}.</p>

    <h2>2. Lois applicables</h2>
    <p>Les données sont traitées selon la loi ivoirienne n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel, sous le contrôle de l’ARTCI. Lorsque tu utilises SANKOFA ONE depuis un autre pays, la loi de protection des données de ce pays s’applique aussi lorsqu’elle existe.</p>

    <h2>3. Données gardées, pourquoi et combien de temps</h2>
    <div className="pg-table-wrap"><table className="c5-usage"><thead><tr><th>Données</th><th>Pourquoi</th><th>Base</th><th>Durée</th><th>Qui la reçoit</th><th>Où</th></tr></thead><tbody>
      {DATA_REGISTER.map(r0 => { const r = ohada ? r0 : { ...r0, retention: r0.retention.replace(/ \(OHADA, AUDCIF art\. 24\)/, '') }; return <tr key={r.data}><td>{r.data}</td><td>{r.purpose}</td><td>{r.basis}</td><td>{r.retention}</td><td>{registerRecipients(r)}</td><td>{REGISTER_TERRITORIES[r.territory]}</td></tr>; })}
    </tbody></table></div>
    <p>SANKOFA ONE ne vend pas tes données et ne s’en sert pas pour de la publicité ciblée.</p>

    <h2>4. Pièces d’identité et lecture automatique</h2>
    <p>Quand tu scannes une pièce d’identité, une facture ou un reçu, l’IA propose des valeurs que tu vérifies avant enregistrement. Cette lecture n’est pas une vérification officielle d’identité.</p>

    <h2>5. Assistant IA</h2>
    <p>Tes questions sont transmises au fournisseur d’IA pour produire la réponse. Évite d’y écrire des mots de passe, codes ou numéros de carte. Les réponses sont indicatives et ne remplacent pas un professionnel.</p>
    <p>Si tu relies ton numéro WhatsApp à ton compte, tu peux poser tes questions à Djeli en vocal. Ton message est transcrit en texte par un service d’intelligence artificielle, puis traité comme une question écrite, avec les mêmes limites d’usage. Le son n’est pas conservé. Nous t’envoyons le texte compris avant la réponse : s’il est faux, renvoie ta question par écrit.</p>
    <p>Nous ne transcrivons pas les vocaux d’un numéro qui n’est pas relié à un compte, ni après un STOP, ni pendant un échange avec un conseiller. Les vocaux de plus de 2 Mo (environ 2 minutes) sont refusés, avec au plus 20 vocaux par jour et par compte. La transcription fonctionne dans la langue officielle du pays (français, anglais, portugais, espagnol ou arabe) ; les langues traditionnelles ne sont pas encore prises en charge.</p>
    <p>Djeli n’est pas un avocat : ses réponses ne sont pas un conseil juridique et ne lisent pas tes dossiers privés.</p>

    <h2>6. Prestataires</h2>
    <ul>{PROCESSORS.map(p => <li key={p.name}><b>{p.name}</b> : {p.role}.</li>)}</ul>
    <p>La base de données et les fichiers sont hébergés dans l’Union européenne (Irlande). Certains serveurs des prestataires peuvent se trouver hors d’Afrique. Ces prestataires ne reçoivent que ce qui est nécessaire à leur tâche.</p>

    <h2>7. Sécurité</h2>
    <p>Accès contrôlés côté serveur selon l’entreprise et le rôle, codes de connexion par WhatsApp ou e-mail, documents et journaux d’actions non modifiables, codes stockés uniquement sous forme d’empreinte.</p>

    <h2>8. Tes droits</h2>
    <p>Tu peux à tout moment accéder à tes données, les corriger, les télécharger, retirer un consentement, t’opposer à un usage facultatif ou supprimer ton compte. Depuis ton espace : <b>Paramètres → Mes données</b>. Tu peux aussi écrire à <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a> et préciser ta demande. En cas de désaccord, tu peux saisir l’ARTCI ou l’autorité de protection des données de ton pays.</p>

    <h2>9. Suppression du compte</h2>
    <p>{ohada ? 'Ton compte, tes accès, tes numéros de sécurité et tes choix sont effacés. Les dossiers d’entreprise, documents signés, journaux d’actions et paiements restent archivés le temps imposé par la loi, notamment 10 ans pour les pièces comptables (Acte uniforme OHADA relatif au droit comptable, art. 24), sans accès possible depuis ton compte.' : 'Ton compte, tes accès, tes numéros de sécurité et tes choix sont effacés. Les dossiers d’entreprise, documents signés, journaux d’actions et paiements restent archivés le temps imposé par la loi, notamment 10 ans pour les pièces comptables, sans accès possible depuis ton compte.'}</p>

    <h2>10. Modifications</h2>
    <p>Toute modification importante de cette politique est annoncée dans l’application. Voir aussi les <Link to="/mentions-legales">mentions légales</Link> et les <Link to="/cgu">conditions générales d’utilisation</Link>.</p>
  </LegalPage>;
}
