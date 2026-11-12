// UX-010 — preview of « Gérer » with fictitious data only, for companies whose registration is not yet verified.
// Nothing here reads the workspace: no real invoice, cash or tax data can appear.
import { useState } from 'react';
import { Eye } from 'lucide-react';
import { L } from '../../appI18n';
import { FEATURES } from '../../featureFlags';
import { trackUx } from '../../funnelTrack';
import '../v53Terms';

const INVOICES: [string, string, string][] = [['F-0001', 'Boutique Exemple', 'Payée'], ['F-0002', 'Client Exemple', 'En attente'], ['F-0003', 'Atelier Exemple', 'En retard']];

export function GererDemo({ country }: { country: string }) {
  const [opened, setOpened] = useState(false);
  if (!FEATURES.v53_existing_demo) return null;
  return <section className="c5-panel c5-demo" aria-label={L('Aperçu de Gérer')}>
    <details onToggle={e => { if ((e.target as HTMLDetailsElement).open && !opened) { setOpened(true); trackUx('ux_existing_demo_viewed', { country }); } }}>
      <summary><Eye size={15} /> {L('Découvre ton espace avant de compléter tes justificatifs')}</summary>
      <p className="c5-note" role="note"><strong>{L('Exemple fictif : aucune donnée réelle n’est affichée.')}</strong></p>
      <div className="c5-rows">
        <div className="c5-row"><span><strong>{L('Factures')}</strong><small>{L('Crée une facture en une minute et suis qui a payé.')}</small></span></div>
        {INVOICES.map(([n, c, s]) => <div className="c5-row" key={n}><span>{n} · {L(c)}<small>{L(s)}</small></span></div>)}
        <div className="c5-row"><span><strong>{L('Caisse')}</strong><small>{L('Entrées et sorties du jour, au même endroit.')}</small></span></div>
        <div className="c5-row"><span><strong>{L('Obligations')}</strong><small>{L('Échéances indicatives — profil fiscal à confirmer.')}</small></span></div>
      </div>
      <p className="c5-note">{L('Ces outils s’ouvrent une fois ton certificat vérifié par l’équipe et avec un abonnement TPE ou PME. L’identifiant fiscal n’est demandé que pour les fonctions fiscales.')}</p>
    </details>
  </section>;
}
