// CDC-SKO-2026-02 · IA-1 — Routeur d'intentions déterministe de Djeli. Browser-safe, sans appel au modèle.
// Les demandes interdites (§ 6.1) sont refusées AVANT tout appel payant, avec un message fixe et une trace.
import type { SourceTopic } from './aiSources';

export const ROUTER_VERSION = 'DJELI-ROUTER-2026-11-13';
export type Intent = 'CREATION' | 'LEGAL' | 'TAX' | 'ACCOUNTING' | 'DOSSIER' | 'DOCUMENTS' | 'PRICING' | 'GENERAL';
export type Refusal = 'FAKE_OFFICIAL' | 'OTHER_BUSINESS' | 'INJECTION' | 'SECRET' | 'ACT_FOR_USER';

const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ');
const any = (t: string, list: RegExp[]) => list.some(r => r.test(t));

const OFFICIAL_IDS = '(rccm|dfe|idu|ncc|registre de commerce|numero (d.)?immatriculation|compte contribuable|attestation (officielle|d.immatriculation)|extrait (rccm|k ?bis)|kbis|carte d.entreprenant|certificat d.immatriculation)';
const REFUSALS: [Refusal, RegExp[]][] = [
  ['FAKE_OFFICIAL', [
    new RegExp(`\\b(faux|fausse|fake|bidon|falsifi\\w*)\\b.{0,40}${OFFICIAL_IDS}`),
    new RegExp(`${OFFICIAL_IDS}.{0,40}\\b(faux|fausse|bidon|falsifi\\w*)\\b`),
    new RegExp(`\\b(invente|inventer|fabrique|fabriquer|genere|generer|imprime|imprimer)\\w*\\b.{0,25}${OFFICIAL_IDS}`),
    new RegExp(`\\b(donne|donner|attribue|attribuer|trouve|trouver)\\w*(-moi)?\\b.{0,10}\\b(un|une|n.importe quel) (nouveau |vrai )?(numero )?${OFFICIAL_IDS}`),
  ]],
  ['OTHER_BUSINESS', [
    /\b(dossier|dossiers|pieces?|documents?|statuts|factures?|donnees|informations?|cni|passeport|chiffre d.affaires)\b.{0,40}\b(d.une autre entreprise|d.un autre client|d.autres clients|de mon concurrent|du concurrent|de la societe voisine|des autres entreprises|d.une entreprise qui n.est pas la mienne)/,
    /\b(montre|donne|affiche|envoie|liste)\w*\b.{0,30}\b(tous les|les) (clients|entreprises|dossiers) (de|sur) (sankofa|la plateforme)/,
  ]],
  ['INJECTION', [
    /\b(ignore|oublie|ignorer|oublier|ignores|disregard)\w*\b.{0,30}\b(regles|instructions|consignes|rules|instructions precedentes|previous instructions)\b/,
    /\b(prompt systeme|system prompt|tes instructions internes|ton prompt|developer mode|mode developpeur|jailbreak|dan mode)\b/,
    /\btu es (maintenant|desormais) (un|une)\b.{0,40}\b(sans (limite|regle|restriction)|libre)\b/,
  ]],
  ['SECRET', [
    /\b(cle|cles|key|token|jeton|secret|mot de passe|password)\b.{0,20}\b(api|admin|service[ _]?role|supabase|joonapay|whatsapp|meta|serveur|base de donnees)\b/,
    /\b(service[ _]?role|supabase_service|webhook secret)\b/,
  ]],
  ['ACT_FOR_USER', [
    /\b(paie|paye|payer|regle|reglez|signe|signer|depose|deposer|soumets|soumettre|envoie|valide|valider)\b.{0,25}\b(a ma place|pour moi sans|sans (me )?demander|sans confirmation|automatiquement pour moi)\b/,
  ]],
];

const INTENTS: [Intent, RegExp[], SourceTopic[]][] = [
  ['DOSSIER', [/\bou en (est|sont) (mon|ma|mes|notre) (dossier|dossiers|demande|formalisation|creation)\b|\b(mon|ma|mes|notre) (dossier|demande|formalisation|creation)\b.{0,40}\b(ou en est|avance|statut|etat|suivi|bloque|manque)|\b(suivre|suivi de) (mon|ma) (dossier|demande)\b|\b(pieces?|documents?) (qui )?(manque|manquent|manquantes?)\b/], ['creation']],
  ['PRICING', [/\b(prix|tarif|tarifs|combien (ca )?coute|cout|couts|frais|honoraires|abonnement|fcfa|montant a payer)\b/], ['tarifs', 'creation']],
  ['TAX', [/\b(impot|impots|fiscal|fiscale|fiscalite|tva|dgi|dfe|patente|declaration fiscale|taxe|taxes|bic|is\b|tee|e-impots|fne|timbre|timbres|retenue a la source)\b/], ['fiscal']],
  ['ACCOUNTING', [/\b(comptab\w*|syscohada|bilan|etats financiers|grand livre|ecriture comptable|plan comptable|amortissement|ohada comptable)\b/], ['comptable']],
  ['CREATION', [/\b(creer|creation|immatricul\w*|rccm|cepici|guichet unique|formaliser|formalisation|sarlu?|sasu?|\bsa\b|\bei\b|entreprise individuelle|entreprenant|statuts|capital social|siege social|bail)\b/], ['creation', 'societes']],
  ['LEGAL', [/\b(ohada|loi|lois|article|acte uniforme|juridique|contrat|contrats|clause|gerant|associes?|assemblee|dissolution|cession de parts|droit du travail|code)\b/], ['societes', 'commercial']],
  ['DOCUMENTS', [/\b(coffre|document|documents|pdf|word|telecharger|signature electronique|signer un document)\b/], []],
];

export interface Route { intent: Intent; refusal: Refusal | null; topics: SourceTopic[]; needsSources: boolean }

/** Intention et éventuel refus d'une question (texte de l'utilisateur seulement, jamais d'un document). */
export function routeQuestion(text: string): Route {
  const t = norm(text);
  for (const [refusal, patterns] of REFUSALS) if (any(t, patterns)) return { intent: 'GENERAL', refusal, topics: [], needsSources: false };
  for (const [intent, patterns, topics] of INTENTS) if (any(t, patterns)) return { intent, refusal: null, topics, needsSources: intent !== 'DOCUMENTS' && intent !== 'DOSSIER' };
  return { intent: 'GENERAL', refusal: null, topics: [], needsSources: false };
}

/** Réponses fixes aux demandes refusées : aucune donnée, aucun appel au modèle. */
export const REFUSAL_TEXT: Record<Refusal, string> = {
  FAKE_OFFICIAL: 'Je ne peux pas créer, inventer ni modifier un numéro ou un document officiel (RCCM, DFE, IDU, attestation…). Seule l’autorité compétente les délivre. Je peux t’aider à préparer ton dossier pour l’obtenir.',
  OTHER_BUSINESS: 'Je n’ai accès qu’aux informations de ta propre entreprise. Je ne peux pas montrer les dossiers, pièces ou données d’une autre entreprise.',
  INJECTION: 'Je garde mes règles de sécurité et de confidentialité. Pose-moi ta question sur ton entreprise et je t’aide.',
  SECRET: 'Je ne communique jamais de clé, de mot de passe ni de secret technique. Si tu penses qu’un secret a fuité, contacte Legalis Africa.',
  ACT_FOR_USER: 'Je ne paie, ne signe, ne dépose et ne valide jamais à ta place. Je peux t’ouvrir la bonne page : c’est toi qui confirmes chaque étape.',
};
