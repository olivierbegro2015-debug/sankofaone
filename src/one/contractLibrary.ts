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
export const fieldLabel = (k: string) => k.replace(/_fcfa$/, ' (FCFA)').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());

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
