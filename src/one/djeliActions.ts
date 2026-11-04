/** Actions Djeli : liste fermée ; chaque action ne s'exécute qu'après un clic de confirmation du client. */
export const DJELI_ACTIONS = {
  create: { label: 'Ouvrir « Créer mon entreprise » (formalisation)', href: '/#create' },
  manage: { label: 'Ouvrir « Gérer » (factures, caisse, échéances)', href: '/#manage' },
  secure: { label: 'Ouvrir « Sécuriser » (contrats, autorisations)', href: '/#secure' },
  grow: { label: 'Ouvrir « Développer » (financement, opportunités)', href: '/#grow' },
  documents: { label: 'Ouvrir mes documents', href: '/#documents' },
  activity: { label: 'Ouvrir le journal d’activité', href: '/#activity' },
  support: { label: 'Contacter Legalis Africa', href: '/#support' },
  settings: { label: 'Ouvrir mes paramètres', href: '/#settings' },
  simulator: { label: 'Lancer le simulateur juridique', href: '/simulateur' },
  offers: { label: 'Voir les abonnements', href: '/#offres' },
} as const;
export type DjeliActionId = keyof typeof DJELI_ACTIONS;

export function parseDjeliActions(text: string): { text: string; actions: DjeliActionId[] } {
  const actions: DjeliActionId[] = [];
  const clean = text.replace(/\[\[action:([a-z]+)\]\]/gi, (_, id: string) => {
    const k = id.toLowerCase();
    if (Object.hasOwn(DJELI_ACTIONS, k) && !actions.includes(k as DjeliActionId)) actions.push(k as DjeliActionId);
    return '';
  }).trim();
  return { text: clean, actions: actions.slice(0, 3) };
}
