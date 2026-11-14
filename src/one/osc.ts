// Moteur déterministe de création des OSC en Côte d’Ivoire (Ordonnance n° 2024-368 du 12 juin 2024).
// Prépare et contrôle ; ne délivre jamais récépissé, autorisation, légalisation ni décret.
import { OSC_DATA } from './osc.data';

export const OSC_CATEGORIES = {
  association: 'Association nationale', ong_nationale: 'ONG nationale', representation_etrangere: 'Représentation d’OSC / ONG étrangère',
  culte_exclusif: 'Organisation cultuelle exclusive', culte_mixte: 'Organisation cultuelle mixte', congregation: 'Congrégation',
  reseau: 'Réseau d’OSC', federation: 'Fédération d’OSC', plateforme: 'Plateforme', confederation: 'Confédération',
  fondation_rup: 'Fondation reconnue d’utilité publique', fondation_entreprise: 'Fondation d’entreprise',
} as const;
export type OscCategory = keyof typeof OSC_CATEGORIES;
/** Formalization legal form → OSC kit category (Côte d'Ivoire dossiers). */
export const OSC_CATEGORY_BY_FORM: Record<string, OscCategory> = { ASSOCIATION: 'association', ONG: 'ong_nationale', FONDATION: 'fondation_entreprise' };
export type OscPerson = { nom: string; fonction?: string | undefined };
export type OscInput = {
  categorie_osc: OscCategory; denomination?: string | undefined; objet?: string | undefined; adresse_siege?: string | undefined; adresse_postale?: string | undefined; telephone?: string | undefined; email?: string | undefined; date_agc?: string | undefined;
  fondateurs?: OscPerson[] | undefined; dirigeants?: OscPerson[] | undefined; commissaires?: OscPerson[] | undefined; pays_intervention?: string[] | undefined; organisations_membres?: string[] | undefined;
  autorite_spirituelle?: string | undefined; dotation_initiale?: number | undefined; modele_officiel_statuts_valide?: boolean | undefined;
  /** Pays de l’OSC (OHADA) ; Côte d’Ivoire par défaut. */
  pays?: string | undefined;
};
export const OSC_STATUSES = ['BROUILLON', 'QUESTIONNAIRE_COMPLET', 'DOCUMENTS_GENERES', 'CONTROLE_JURIDIQUE', 'SIGNATURES_EN_COURS', 'DOSSIER_PRET', 'DEPOSE', 'RECEPISSE_DEPOT_RECU', 'INSTRUCTION', 'REGULARISATION', 'RECEPISSE_DECLARATION_RECU', 'PUBLICATION_JO', 'FORMALISE'] as const;

export const COLLECT_LABEL: Record<string, string> = {
  preuve_paiement: 'Preuve de paiement du droit de dépôt', presence_signee_legalisee: 'Liste de présence signée et légalisée',
  acte_mere: 'Acte constitutif de l’organisation mère', publication_mere: 'Preuve de publication de l’organisation mère', mandat_mere: 'Mandat du représentant', traductions_fr: 'Traductions certifiées en français',
  statuts_type_ministere: 'Modèle de statuts approuvé par le ministère', attestation_bancaire: 'Attestation bancaire de dotation', evaluation_apports_si_nature: 'Évaluation des apports en nature (le cas échéant)',
  caution_bancaire: 'Caution bancaire', programme_pluriannuel: 'Programme d’action pluriannuel',
};
const GROUPS: OscCategory[] = ['reseau', 'federation', 'plateforme', 'confederation'];
const CULTS: OscCategory[] = ['culte_exclusif', 'culte_mixte', 'congregation'];
const isFoundation = (c: OscCategory) => c.startsWith('fondation_');
const blank = (v: unknown) => v === undefined || v === null || String(v).trim() === '';
const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase();

/** Documents à générer (codes OSC-xxx) et pièces à collecter selon la catégorie. */
export function oscDocuments(c: OscCategory) {
  const req = OSC_DATA.requirements as Record<string, { generate?: readonly string[]; collect?: readonly string[] }>;
  let gen: string[] = isFoundation(c) ? [] : [...req['base']!.generate!];
  if (c !== 'association' && c !== 'representation_etrangere' && !isFoundation(c)) gen = gen.filter(x => x !== 'OSC-003');
  gen = [...new Set([...gen, ...(req[c]?.generate ?? [])])];
  const collect = [...new Set([...(isFoundation(c) ? [] : req['base']!.collect!), ...(req[c]?.collect ?? [])])];
  const cat = OSC_DATA.catalog as Record<string, { title: string; status: string }>;
  return { generate: gen.map(code => ({ code, title: cat[code]?.title ?? code })), collect: collect.map(k => ({ key: k, title: COLLECT_LABEL[k] ?? k })) };
}

/** Catégories proposées : les fondations suivent un modèle ministériel ivoirien, elles restent réservées à la Côte d’Ivoire. */
export const oscCategoryOffered = (c: OscCategory, pays?: string) => (pays ?? 'CI').toUpperCase() === 'CI' || !c.startsWith('fondation_');

/** Contrôles bloquants. Renvoie la liste des erreurs (vide = questionnaire complet). */
export function oscErrors(d: OscInput): string[] {
  const e: string[] = []; const c = d.categorie_osc; const ci = (d.pays ?? 'CI').toUpperCase() === 'CI';
  if (!(c in OSC_CATEGORIES) || (!ci && !oscCategoryOffered(c, d.pays))) return ['Choisis la nature juridique de l’OSC.'];
  for (const [k, l] of [['denomination', 'Dénomination'], ['objet', 'Objet non lucratif'], ['adresse_siege', 'Adresse du siège'], ['adresse_postale', 'Adresse postale'], ['telephone', 'Téléphone'], ['email', 'E-mail'], ['date_agc', 'Date de l’AG constitutive']] as const)
    if (blank(d[k])) e.push(`${l} obligatoire.`);
  if (!blank(d.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email!)) e.push('E-mail invalide.');
  if (!blank(d.date_agc) && (!/^\d{4}-\d{2}-\d{2}$/.test(d.date_agc!) || Number.isNaN(Date.parse(d.date_agc!)))) e.push('Date de l’AG constitutive invalide.');
  const dir = (d.dirigeants ?? []).filter(p => !blank(p.nom)), ctl = (d.commissaires ?? []).filter(p => !blank(p.nom));
  if (!(d.fondateurs ?? []).some(p => !blank(p.nom))) e.push('Indique au moins un fondateur.');
  // Hors Côte d’Ivoire, seules les règles de forme s’appliquent : les seuils chiffrés ci-dessous viennent de l’ordonnance ivoirienne n° 2024-368.
  if (!ci) { if (!(d.dirigeants ?? []).some(p => !blank(p.nom))) e.push('Indique au moins un membre du bureau.'); return e; }
  if (!ctl.length) e.push('Indique au moins un membre de l’organe de contrôle.');
  if (!isFoundation(c) && dir.length < 2) e.push('L’organe exécutif compte au moins deux membres (art. 29).');
  const dn = new Set(dir.map(p => norm(p.nom)));
  if (ctl.some(p => dn.has(norm(p.nom)))) e.push('Une même personne ne peut siéger à la fois à l’exécutif et au contrôle.');
  if ((c === 'ong_nationale' || c === 'representation_etrangere') && new Set((d.pays_intervention ?? []).map(norm).filter(Boolean)).size < 2) e.push('Une ONG intervient sur le territoire d’au moins deux États (art. 89).');
  if (GROUPS.includes(c) && (d.organisations_membres ?? []).filter(x => !blank(x)).length < 5) e.push(c === 'plateforme' || c === 'confederation' ? 'Au moins cinq réseaux ou fédérations membres (art. 39).' : 'Au moins cinq OSC membres (art. 39).');
  if (CULTS.includes(c) && blank(d.autorite_spirituelle)) e.push('Indique l’autorité spirituelle de rattachement.');
  if (isFoundation(c)) {
    if (d.dotation_initiale === undefined || !Number.isInteger(d.dotation_initiale) || d.dotation_initiale < 0) e.push('Dotation initiale en FCFA (nombre entier) obligatoire.');
    if (d.modele_officiel_statuts_valide !== true) e.push('Les statuts d’une fondation suivent le modèle ministériel approuvé (art. 101 et 115) : obtiens-le avant de continuer.');
  }
  return e;
}

/** Autorité et issue de la procédure, sans montant inventé. */
export function oscProcedure(c: OscCategory, pays = 'CI') {
  if (pays.toUpperCase() !== 'CI' && !isFoundation(c)) return { regime: 'Déclaration auprès de l’autorité nationale compétente, sur son formulaire', outcome: 'Récépissé de déclaration délivré par l’administration' };
  if (isFoundation(c)) return { regime: c === 'fondation_rup' ? 'Reconnaissance d’utilité publique par décret' : 'Autorisation administrative spécifique', outcome: c === 'fondation_rup' ? 'Décret de reconnaissance' : 'Acte d’autorisation' };
  return { regime: 'Déclaration préalable (DGAT, préfecture ou sous-préfecture), 3 exemplaires (art. 10)', outcome: 'Récépissé de déclaration (art. 14) puis publication au Journal officiel' };
}
