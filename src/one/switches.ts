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
} as const satisfies Record<string, { label: string; off: string; default: boolean }>;
export type SwitchKey = keyof typeof SWITCHES;
export const isSwitchKey = (k: unknown): k is SwitchKey => typeof k === 'string' && Object.prototype.hasOwnProperty.call(SWITCHES, k);

/** État effectif : la valeur enregistrée, sinon la valeur par défaut du catalogue. */
export function switchState(rows: readonly { key: string; enabled: boolean }[], key: SwitchKey): boolean {
  const row = rows.find(r => r.key === key);
  return row ? row.enabled : SWITCHES[key].default;
}
