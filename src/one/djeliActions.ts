/** Actions Djeli : liste fermée ; chaque action ne s'exécute qu'après un clic de confirmation du client. */
export const DJELI_ACTIONS = {
  create: { label: 'Ouvrir « Je crée mon entreprise » (formalisation)', href: '/?espace=1#create' },
  manage: { label: 'Ouvrir « Gérer » (factures, caisse, échéances)', href: '/?espace=1#manage' },
  secure: { label: 'Ouvrir « Sécuriser » (contrats, autorisations)', href: '/?espace=1#secure' },
  grow: { label: 'Ouvrir « Développer » (financement, opportunités)', href: '/?espace=1#grow' },
  documents: { label: 'Ouvrir mes documents', href: '/?espace=1#documents' },
  activity: { label: 'Ouvrir le journal d’activité', href: '/?espace=1#activity' },
  support: { label: 'Contacter Legalis Africa', href: '/?espace=1#support' },
  settings: { label: 'Ouvrir mes paramètres', href: '/?espace=1#settings' },
  simulator: { label: 'Lancer le simulateur juridique', href: '/simulateur' },
  offers: { label: 'Voir les abonnements', href: '/?espace=1#offres' },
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

/** Préremplissage proposé par Djeli : valeurs indicatives, jamais envoyées sans confirmation du client. */
export type DjeliFill = { target: DjeliActionId; values: Record<string, string> };

export function parseDjeliFills(text: string): { text: string; fills: DjeliFill[] } {
  const fills: DjeliFill[] = [];
  const clean = text.replace(/\[\[fill:([a-z]+)\|(\{[\s\S]*?\})\]\]/gi, (_, id: string, json: string) => {
    const k = id.toLowerCase();
    if (!Object.hasOwn(DJELI_ACTIONS, k) || fills.length >= 2) return '';
    try {
      const raw = JSON.parse(json) as unknown;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return '';
      const values: Record<string, string> = {};
      for (const [key, v] of Object.entries(raw).slice(0, 20)) {
        if ((typeof v === 'string' || typeof v === 'number') && key.length <= 80) values[key.slice(0, 80)] = String(v).slice(0, 1000);
      }
      if (Object.keys(values).length) fills.push({ target: k as DjeliActionId, values });
    } catch { /* balise invalide ignorée */ }
    return '';
  }).trim();
  return { text: clean, fills };
}
