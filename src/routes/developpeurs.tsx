import '@/one/v5/homeSectionsTerms';
import { useLangRefresh } from '@/one/useUiLang';
import '@/one/apiTerms';
import { createFileRoute } from '@tanstack/react-router';
import { L } from '@/one/appI18n';
import { API_BASE_PATH, API_SCOPES, API_VERSION, WEBHOOK_EVENTS } from '@/one/apiAccess';
import { ENDPOINTS } from '@/one/apiSpec';
import { PublicShell } from '@/one/v5/PublicShell';
import { C5Head } from '@/one/v5/Shell';

export const Route = createFileRoute('/developpeurs')({
  head: () => ({ meta: [
    { title: 'API SANKOFA ONE pour les applications partenaires' },
    { name: 'description', content: 'Branche ton application (banque, comptabilité, assurance, place de marché, cabinet) sur SANKOFA ONE : pays, tarifs, simulateur et suivi des démarches avec l’accord du client.' },
    { property: 'og:title', content: 'API SANKOFA ONE · documentation partenaires' },
    { property: 'og:description', content: 'Clés d’accès, accord du dirigeant, alertes signées : relie ton application aux entrepreneurs de 54 pays africains.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: DevelopersPage,
});

const SAMPLE = `curl -H "Authorization: Bearer sk1_…" \\
  https://<adresse-publique>${API_BASE_PATH}/countries/CI`;
const VERIFY = `// Vérifier une alerte reçue (Node.js)
const expected = 'v1=' + crypto.createHmac('sha256', secret)
  .update(req.headers['x-sankofa-timestamp'] + '.' + rawBody).digest('hex');
// comparer en temps constant avec req.headers['x-sankofa-signature'],
// et refuser un horodatage de plus de 5 minutes.`;

function DevelopersPage() {
  useLangRefresh();
  return <PublicShell active="partners">
    <C5Head eyebrow={L('Développeurs')} title={L('Relie ton application à SANKOFA ONE')} sub={<>{L('Version')} {API_VERSION} · {L('une seule API pour le web, le mobile, WhatsApp et les partenaires.')}</>} />
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Comment ça marche')}</h2>
      <ol className="ent-list">
        <li>{L('L’équipe SANKOFA ONE vérifie ton organisation, signe une convention et te remet une clé d’accès secrète et un identifiant d’application (app_…).')}</li>
        <li>{L('Les informations publiques (pays, tarifs, simulateur) sont lisibles dès que ta clé est active.')}</li>
        <li>{L('Pour lire les démarches d’une entreprise, son dirigeant saisit ton identifiant d’application dans « Mon compte › Entreprises » et choisit ce qu’il partage. Il peut retirer l’accès à tout moment.')}</li>
        <li>{L('Tu reçois des alertes signées quand une démarche change, puis tu relis le détail par l’API.')}</li>
        <li>{L('Pour envoyer un prospect ou un dossier, tu recueilles d’abord le consentement de la personne, puis tu transmets la preuve (version du texte, date, moyen, référence). SANKOFA ONE te renvoie un lien personnel à lui donner : rien n’entre dans SANKOFA ONE avant qu’elle accepte elle-même, en confirmant son numéro ou son e-mail.')}</li>
      </ol>
      <p className="c5-note">{L('Données refusées par l’API : pièces d’identité, numéros de pièce, fichiers, signatures, paiements et toute décision de dépôt. Un envoi non accepté est effacé au bout de 30 jours ; 200 envois maximum par 24 heures et par application.')}</p>
      <p className="c5-note">{L('L’API ne permet ni de déposer un dossier, ni de signer, ni de payer à la place du client. Le statut SANKOFA ONE n’est pas un acte officiel : seule une preuve vérifiée par l’équipe atteste un enregistrement.')}</p>
    </section>
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Points d’accès')}</h2>
      <p className="c5-note">{L('Base')} : <code>{API_BASE_PATH}</code> · <a href={`${API_BASE_PATH}/openapi.json`} target="_blank" rel="noreferrer">OpenAPI 3.1</a></p>
      <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Méthode')}</th><th>{L('Chemin')}</th><th>{L('Autorisation')}</th><th>{L('Description')}</th></tr></thead>
        <tbody>{ENDPOINTS.map(e => <tr key={e.method + e.path}><td><code>{e.method}</code></td><td><code>{e.path}</code>{e.body && <><br /><small><code>{e.body}</code></small></>}</td><td><small>{e.scope ?? L('aucune')}{e.grant ? <> · {L('accord du dirigeant')}</> : null}</small></td><td>{L(e.summary)}</td></tr>)}</tbody>
      </table></div>
      <pre className="c5-code" style={{ overflowX: 'auto' }}><code>{SAMPLE}</code></pre>
    </section>
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Autorisations')}</h2>
      <ul className="ent-list">{API_SCOPES.map(s => <li key={s.id}><code>{s.id}</code> — {L(s.label)}{s.needsGrant ? <> ({L('avec accord du dirigeant')})</> : null}</li>)}</ul>
    </section>
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Alertes signées')}</h2>
      <ul className="ent-list">{WEBHOOK_EVENTS.map(e => <li key={e.id}><code>{e.id}</code> — {L(e.label)}</li>)}</ul>
      <p className="c5-note">{L('Chaque alerte contient seulement l’identifiant de l’entreprise, l’élément concerné et la date. En-têtes : X-Sankofa-Event, X-Sankofa-Delivery, X-Sankofa-Timestamp, X-Sankofa-Signature. Cinq tentatives maximum en cas d’échec.')}</p>
      <pre className="c5-code" style={{ overflowX: 'auto' }}><code>{VERIFY}</code></pre>
    </section>
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Obtenir un accès')}</h2>
      <p className="c5-note">{L('Les cabinets (notaires, avocats, comptables, courtiers) commencent par la page partenaires. Banques, assurances, opérateurs de paiement et administrations : écris à l’équipe Legalis Africa pour préparer la convention.')} <a href="/partenaires">{L('Partenaires')}</a></p>
    </section>
  </PublicShell>;
}
