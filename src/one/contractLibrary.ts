// Règles partagées (navigateur + serveur) de la bibliothèque de contrats automatisés OHADA / Côte d’Ivoire.
export type ContractMeta = {
  id: string; group: string; title: string; reference: string; review: 'JURISTE' | 'RENFORCEE' | 'FORMALITES';
  risks: string[]; annexes: string[]; variables: string[]; required_for_generation: string[];
  variable_types: Record<string, 'string' | 'integer' | 'date'>; notes: string; features: string[];
};
export type ContractRequest = { values: Record<string, unknown>; features?: Record<string, boolean>; acknowledgeFormalities?: boolean };

export const CONTRACT_GROUPS: Record<string, string> = {
  Commercial: 'Commercial', Numérique_PI: 'Numérique & propriété intellectuelle', Travail_RH: 'Travail & RH',
  Societes_Investissement: 'Sociétés & investissement', Financement_Suretes: 'Financement & sûretés',
  Immobilier_BTP: 'Immobilier & BTP', Logistique: 'Logistique', OSC_Marketing: 'Associations & marketing',
};
export const REVIEW_LABEL: Record<ContractMeta['review'], string> = {
  JURISTE: 'Relecture juriste conseillée', RENFORCEE: 'Revue juridique renforcée', FORMALITES: 'Formalités obligatoires (notaire, enregistrement ou publicité)',
};
export const FEATURE_LABEL: Record<string, string> = { mediation_ohada: 'Médiation préalable (Acte uniforme OHADA relatif à la médiation)' };

const empty = (v: unknown) => v === undefined || v === null || String(v).trim() === '';
// Libellés lisibles des champs de contrat : parties et dates nommées en clair, accents rétablis sur les autres.
const PARTY_FIELD: Record<string, string> = { nom: 'Nom', forme: 'Forme juridique', rc: 'N° RCCM', representant: 'Représentant', siege: 'Siège' };
const ACCENTS: Record<string, string> = { societe: 'société', duree: 'durée', delai: 'délai', preavis: 'préavis', periode: 'période', echeancier: 'échéancier', evenement: 'événement', evenements: 'événements', numero: 'numéro', reference: 'référence', quantite: 'quantité', specifications: 'spécifications', procedure: 'procédure', procedures: 'procédures', frequence: 'fréquence', metier: 'métier', remede: 'remède', categorie: 'catégorie', creances: 'créances', creancier: 'créancier', garanti: 'garanti', debiteur: 'débiteur', decaissement: 'décaissement', decisions: 'décisions', reservees: 'réservées', securite: 'sécurité', reversibilite: 'réversibilité', recette: 'recette', autorisee: 'autorisée', autorise: 'autorisé', cedes: 'cédés', cession: 'cession', identifiees: 'identifiées', identifie: 'identifié', identification: 'identification', precedentes: 'précédentes', envisage: 'envisagé', realisee: 'réalisée', mecanisme: 'mécanisme', mecenat: 'mécénat', redevances: 'redevances', regime: 'régime', regles: 'règles', repartition: 'répartition', reprise: 'reprise', teletravail: 'télétravail', hebdo: 'hebdomadaires', propriete: 'propriété', intellectuelle: 'intellectuelle', financiere: 'financière', reversement: 'reversement', negociation: 'négociation', a: 'à', valorisation: 'valorisation', prestation: 'prestation', presence: 'présence', estimee: 'estimée', livraison: 'livraison', enlevement: 'enlèvement', marchandises: 'marchandises', strategie: 'stratégie', equipements: 'équipements', gages: 'gagés', expiration: 'expiration', ouverture: 'ouverture', confidentialite: 'confidentialité', activite: 'activité', donnees: 'données', strategique: 'stratégique', cdd: 'CDD', oapi: 'OAPI', tva: 'TVA', api: 'API', sla: 'SLA', sav: 'SAV' };
export const fieldLabel = (k: string) => {
  const party = /^partie_([ab])_(\w+)$/.exec(k);
  if (party && PARTY_FIELD[party[2]!]) return `${PARTY_FIELD[party[2]!]} — partie ${party[1]!.toUpperCase()}`;
  if (k === 'date_effet') return 'Date d’effet';
  const parts = k.replace(/_fcfa$/, '').split('_').map(w => ACCENTS[w] ?? w);
  // « date_signature » → « Date de signature » (idem ville, objet, lieu).
  if (parts.length > 1 && ['date', 'ville', 'objet', 'lieu'].includes(parts[0]!)) parts.splice(1, 0, /^[aeiouéèh]/i.test(parts[1]!) ? 'd’' : 'de');
  const words = parts.join(' ').replace('d’ ', 'd’');
  return (words.charAt(0).toUpperCase() + words.slice(1)) + (/_fcfa$/.test(k) ? ' (FCFA)' : '');
};

/** Contrôle avant génération : aucun champ obligatoire inventé, types vérifiés, règles spécifiques. Renvoie '' si OK. */
export function contractRequestError(m: ContractMeta, r: ContractRequest): string {
  const v = r.values ?? {};
  for (const k of Object.keys(v)) if (!m.variables.includes(k)) return `Champ inconnu : ${k}.`;
  for (const [k, val] of Object.entries(v)) if (!empty(val) && String(val).length > 2000) return `${fieldLabel(k)} : 2 000 caractères maximum.`;
  const missing = m.required_for_generation.filter(k => empty(v[k]));
  if (missing.length) return `Champs nécessaires manquants : ${missing.map(fieldLabel).join(', ')}.`;
  for (const [k, t] of Object.entries(m.variable_types)) {
    const val = v[k]; if (empty(val)) continue;
    if (t === 'integer' && !(/^\d+$/.test(String(val).replace(/\s/g, '')) && Number(String(val).replace(/\s/g, '')) <= 1e13)) return `${fieldLabel(k)} : montant ou nombre entier positif attendu.`;
    if (t === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(String(val)) || Number.isNaN(Date.parse(String(val))))) return `${fieldLabel(k)} : date invalide.`;
  }
  if (m.id === 'RH02' && !empty(v['date_effet']) && !empty(v['date_fin_cdd'])) {
    const start = new Date(String(v['date_effet'])), end = new Date(String(v['date_fin_cdd']));
    const limit = new Date(start); limit.setFullYear(limit.getFullYear() + 2);
    if (end <= start || end > limit) return 'CDD à terme précis : dates incohérentes ou durée supérieure à 2 ans, contrôle juridique requis.';
  }
  if (m.review === 'FORMALITES' && !r.acknowledgeFormalities) return 'Ce contrat exige des formalités : confirme que tu génères un projet non signable en l’état.';
  for (const f of Object.keys(r.features ?? {})) if (!m.features.includes(f)) return `Option inconnue : ${f}.`;
  return '';
}

const fmt = (t: string | undefined, v: unknown) => t === 'integer' ? Number(String(v).replace(/\s/g, '')).toLocaleString('fr-FR').replace(/\u202f/g, ' ')
  : t === 'date' ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(String(v))) : String(v).trim();

/** Remplace {{variable}} ; les champs vides restent visiblement « À COMPLÉTER ». */
export function fillClause(text: string, m: ContractMeta, values: Record<string, unknown>, missing: Set<string>) {
  return text.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_x, k: string) => {
    const v = values[k]; if (empty(v)) { missing.add(k); return `[[À COMPLÉTER : ${fieldLabel(k)}]]`; }
    return fmt(m.variable_types[k], v);
  });
}
