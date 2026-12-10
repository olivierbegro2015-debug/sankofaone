// Djeli · point 94 — termes juridiques expliqués en langage courant. Browser-safe, déterministe : aucune IA.
// Chaque explication reste générale (valable en droit OHADA comme ailleurs) et ne remplace pas un conseil.
export const GLOSSARY: { term: string; re: RegExp; plain: string }[] = [
  { term: 'RCCM', re: /\bRCCM\b/, plain: 'Registre officiel où ton entreprise est inscrite ; ton numéro RCCM prouve qu’elle existe.' },
  { term: 'Statuts', re: /\bstatuts\b/i, plain: 'Document qui fixe les règles de ton entreprise : nom, activité, capital, qui décide.' },
  { term: 'Capital social', re: /\bcapital social\b/i, plain: 'Argent ou biens que les associés apportent à l’entreprise au départ.' },
  { term: 'Gérant', re: /\bgérante?s?\b/i, plain: 'Personne qui dirige l’entreprise au quotidien et signe en son nom.' },
  { term: 'Associé', re: /\bassociée?s?\b/i, plain: 'Personne qui a apporté de l’argent ou des biens et possède une part de l’entreprise.' },
  { term: 'Siège social', re: /\bsiège social\b/i, plain: 'Adresse officielle de l’entreprise.' },
  { term: 'Personne morale', re: /\bpersonne morale\b/i, plain: 'Entreprise qui existe en droit à part entière, séparée de ses propriétaires.' },
  { term: 'Bail', re: /\bbail\b/i, plain: 'Contrat de location du local.' },
  { term: 'Greffe', re: /\bgreffe\b/i, plain: 'Bureau du tribunal qui enregistre les entreprises et leurs changements.' },
  { term: 'Assemblée générale', re: /\bassemblée générale\b/i, plain: 'Réunion des associés pour prendre les grandes décisions.' },
  { term: 'Procès-verbal', re: /\bprocès-verbal\b|\bPV\b/i, plain: 'Compte rendu écrit et signé d’une décision.' },
  { term: 'Mandataire', re: /\bmandataire\b/i, plain: 'Personne autorisée à agir à ta place.' },
  { term: 'Immatriculation', re: /\bimmatricul/i, plain: 'Inscription officielle de l’entreprise au registre.' },
  { term: 'Patente', re: /\bpatente\b/i, plain: 'Impôt local payé chaque année pour exercer une activité.' },
  { term: 'TVA', re: /\bTVA\b/, plain: 'Taxe ajoutée au prix de vente, que l’entreprise reverse à l’État.' },
];

/** Termes du texte qui ont une explication, dans l'ordre du glossaire, au plus `max`. */
export function plainTerms(text: string, max = 4): { term: string; plain: string }[] {
  return GLOSSARY.filter(g => g.re.test(text)).slice(0, max).map(({ term, plain }) => ({ term, plain }));
}
