// Lot A : interrupteurs serveur. Chaque nouveauté peut être coupée par un administrateur global sans perte de données.
// Catalogue partagé (navigateur + serveur) ; l'état réel est lu côté serveur dans feature_switches (switches.server.ts).
export const SWITCHES = {
  subscription_stacking: {
    label: 'Renouvellement anticipé sans perte de jours',
    off: 'Coupé : chaque nouvelle période de 30 jours commence à la confirmation du paiement.',
    default: true,
  },
  signature_requires_review: {
    label: 'Signature des projets Sankofa seulement après relecture interne',
    off: 'Coupé : un projet Sankofa peut être signé avant sa relecture par l’équipe.',
    default: false,
  },
  regulatory_rules_for_acts: {
    label: 'Actes produits à partir des règles publiées',
    off: 'Coupé : aucun acte ne s’appuie encore sur les règles versionnées (elles peuvent être écrites et relues).',
    default: false,
  },
  corporate_changes: {
    label: 'Modifications d’entreprise en ligne (siège, gérant, capital, vente de parts — Côte d’Ivoire)',
    off: 'Coupé : les dirigeants ne peuvent pas encore envoyer de demande ; seuls les administrateurs voient l’écran.',
    default: false,
  },
  subscription_plan_change: {
    label: 'Changement de formule : TPE → PME au prorata, PME → TPE à la fin de la période PME',
    off: 'Coupé : pas de supplément au prorata ; un TPE payé pendant un PME commence à sa confirmation.',
    default: true,
  },
  subscription_grace: {
    label: 'Grâce de 3 jours après la fin de l’abonnement',
    off: 'Coupé : les modules s’arrêtent dès la fin des jours payés.',
    default: true,
  },
  subscription_pause: {
    label: 'Pause de l’abonnement (30 jours au plus par an, jours gelés)',
    off: 'Coupé : les dirigeants ne peuvent plus demander de pause ; les pauses déjà prises restent comptées.',
    default: true,
  },
  subscription_reminders: {
    label: 'Rappels d’abonnement J-7, J-3, J-1, J0 et J+3 (application et e-mail)',
    off: 'Coupé : aucun rappel d’abonnement n’est envoyé.',
    default: true,
  },
  financial_statements: {
    label: 'États financiers & liasse fiscale (Côte d’Ivoire) : ouverture des dossiers par les dirigeants',
    off: 'Coupé : les dirigeants voient le service et le choix du système, mais ne peuvent pas encore ouvrir de dossier ; seuls les administrateurs essaient.',
    default: false,
  },
  ef_payments: {
    label: 'États financiers : paiement unique du dossier (75 000 FCFA système minimal, 150 000 FCFA système normal)',
    off: 'Coupé : personne ne peut payer un dossier d’états financiers. À allumer seulement après un vrai paiement d’essai réussi.',
    default: false,
  },
  campaign_links: {
    label: 'Liens et QR codes de campagne : gestion par les administrateurs de chaque pays',
    off: 'Coupé : seule l’administration globale crée et coupe les campagnes ; les liens déjà créés continuent de compter.',
    default: false,
  },
  cinetpay_payments: {
    label: 'Paiements Mobile Money par CinetPay (à côté de JoonaPay)',
    off: 'Coupé : seuls les administrateurs paient par CinetPay pour l’essayer ; les clients restent sur JoonaPay. À allumer seulement après un vrai paiement d’essai réussi.',
    default: false,
  },
  wave_payments: {
    label: 'Paiements Wave Business (avant CinetPay et JoonaPay)',
    off: 'Coupé : seuls les administrateurs paient par Wave pour l’essayer. À allumer seulement après un vrai paiement d’essai réussi.',
    default: false,
  },
  youth_card_discounts: {
    label: 'Remises Carte Jeunes CIV : −50 % sur chaque paiement des services Sankofa One (numéro + photo de la carte lue automatiquement, revérifiée par l’équipe)',
    off: 'Coupé : les cartes peuvent être demandées et vérifiées, mais aucun prix ne change.',
    default: false,
  },
  staff_second_code_required: {
    label: 'Second code obligatoire pour le back-office et les guichets',
    off: 'Coupé : le second code reste conseillé ; un compte qui n’en a pas peut encore ouvrir le back-office ou son guichet.',
    default: false,
  },
  regional_deposit_sales: {
    label: 'Dépôt physique en région (Côte d’Ivoire) : devis envoyés aux clients et acceptation',
    off: 'Coupé : l’équipe prépare devis, correspondants et missions, mais aucun devis n’est envoyé ni accepté.',
    default: false,
  },
} as const satisfies Record<string, { label: string; off: string; default: boolean }>;
export type SwitchKey = keyof typeof SWITCHES;
export const isSwitchKey = (k: unknown): k is SwitchKey => typeof k === 'string' && Object.prototype.hasOwnProperty.call(SWITCHES, k);

/** État effectif : la valeur enregistrée, sinon la valeur par défaut du catalogue. */
export function switchState(rows: readonly { key: string; enabled: boolean }[], key: SwitchKey): boolean {
  const row = rows.find(r => r.key === key);
  return row ? row.enabled : SWITCHES[key].default;
}
