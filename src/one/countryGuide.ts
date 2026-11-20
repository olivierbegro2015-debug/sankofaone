// Lot 3 (20 nov. 2026) — same guided answers as in Côte d'Ivoire for every country, built only from that country's own
// verified data: service level, creation body, pieces, official fees, contracts and company changes. Browser-safe and
// deterministic; shared by Djeli's prompt and the simulator. Nothing here is invented: missing data stays « à confirmer ».
import { countryPack, NATIONAL_FORMALIZATION } from './countries';
import { serviceLevel } from './serviceLevel';
import { NATIONAL_FEES, NATIONAL_FEES_CHECKED_ON, feeAmount, feeTargetLabel, verifiedFees, type NationalFee } from './nationalFees';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';
import { koraCountry } from './koraNational';
import { koraGlobalIds, koraGlobalLabel } from './koraGlobal';
import { KORA_TEMPLATES } from './kora';
import { CHANGE_LABEL, openTypesFor } from './corporateChange';
import { SANKOFA_FORMALIZATION_FEE } from './simulator';

export const COUNTRY_GUIDE_VERSION = 'COUNTRY-GUIDE-2026-11-20';

/** Official pieces of the country (authority list first), with the page they come from. */
export function countryPieces(code: string): { documents: string[]; url: string | null } {
  const k = code.toUpperCase(); const fees = NATIONAL_FEES[k]; const entry = NATIONAL_DOCUMENTS[k];
  if (fees?.documents.length) return { documents: fees.documents, url: fees.documentsUrl ?? fees.url };
  return { documents: entry?.documents ?? [], url: entry?.url ?? null };
}

/** Verified official fees that apply to a sole trader (EI) or to a company, with the source; empty when none. */
export function feesFor(code: string, target: 'EI' | 'SOCIETE'): NationalFee[] {
  return verifiedFees(code.toUpperCase()).filter(f => f.appliesTo === target || f.appliesTo === 'TOUS');
}

export type FeeLine = { label: string; amount: string; note: string | null };
/** Simulator lines for the recommended form: each published fee on its own line (alternatives are never summed). */
export function nationalQuote(code: string, form: string): { lines: FeeLine[]; url: string | null; checkedOn: string; sankofaFcfa: number } | null {
  const k = code.toUpperCase();
  if (k === 'CI') return null; // Côte d'Ivoire keeps its CEPICI quote.
  const target = form === 'EI' ? 'EI' : 'SOCIETE';
  const lines = feesFor(k, target).map(f => ({ label: f.label, amount: feeAmount(f) ?? f.note ?? '—', note: feeAmount(f) ? f.note ?? null : null }));
  if (!lines.length) return null;
  return { lines, url: NATIONAL_FEES[k]?.url ?? null, checkedOn: NATIONAL_FEES_CHECKED_ON, sankofaFcfa: SANKOFA_FORMALIZATION_FEE };
}

/** Contracts and company changes Sankofa One prepares in this country (lot 2), in French labels. */
export function countryTools(code: string): { contracts: string[]; changes: string[] } {
  const k = code.toUpperCase();
  const contracts = koraCountry(k) ? KORA_TEMPLATES.map(t => t.label) : koraGlobalIds(k).map(id => koraGlobalLabel(id, 'fr'));
  return { contracts, changes: openTypesFor(k).map(t => CHANGE_LABEL[t]) };
}

/** Plain block for Djeli: the same guided structure everywhere, filled with the country's own data. */
export function countryGuideForPrompt(code: string): string {
  const k = code.toUpperCase(); const pack = countryPack(k);
  if (!pack) return '';
  const level = serviceLevel(k);
  const n = NATIONAL_FORMALIZATION[k];
  const pieces = countryPieces(k);
  const tools = countryTools(k);
  const exec = level.tier === 'EXECUTION';
  const fees = verifiedFees(k);
  const parts = [
    `GUIDE DU PAYS (${COUNTRY_GUIDE_VERSION}) — même parcours qu’en Côte d’Ivoire, avec les données de ${pack.name} seulement.`,
    `Niveau de service : ${level.label}. ${level.summary}${level.does.length ? ` Sankofa One fait : ${level.does.join(' ; ')}.` : ''}${level.doesNot.length ? ` Ne fait pas : ${level.doesNot.join(' ; ')}.` : ''}`,
    `Organisme de création : ${n?.authority ?? 'à confirmer'}${n?.source ? ` (${n.source})` : ''}${n && !n.confirmed ? ' — encore à confirmer' : ''}.`,
    exec ? 'Pour commencer, seule la carte d’identité ou le passeport est obligatoire ; les autres pièces peuvent suivre. Dossier prêt en 1 heure si toutes les pièces sont là, 12 heures si les pièces personnelles sont là mais pas les papiers administratifs, 24 à 72 heures sinon ; délai indicatif quand une autre administration ou le bailleur doit délivrer une pièce. Ensuite : contrôle des pièces par l’équipe, validation du dossier, dépôt par Sankofa One, puis preuve officielle vérifiée.'
      : 'Dans ce pays, Sankofa One informe et guide pas à pas ; ne promets ni préparation de dossier ni dépôt.',
    pieces.documents.length ? `Pièces de la liste officielle (source ${pieces.url ?? 'organisme'}) : ${pieces.documents.join(' ; ')}.` : 'Liste officielle des pièces : pas encore publiée, dis qu’elle est à confirmer auprès de l’organisme.',
    fees.length ? `Frais officiels publiés (indicatifs, contrôlés le ${NATIONAL_FEES_CHECKED_ON}, source ${NATIONAL_FEES[k]!.url}) : ${fees.map(f => `${f.label} (${feeTargetLabel[f.appliesTo]}) : ${feeAmount(f) ?? f.note ?? 'variable'}`).join(' ; ')}. Ne les additionne pas quand ce sont des cas différents.` : 'Frais officiels : aucun barème officiel fiable publié, dis qu’ils sont à confirmer.',
    tools.contracts.length ? `Contrats préparés automatiquement selon la loi du pays (projets à relire avant signature) : ${tools.contracts.join(' ; ')}.` : 'Contrats rapides : pas encore préparés selon la loi de ce pays ; oriente vers la bibliothèque de contrats ou un expert.',
    tools.changes.length ? `Modifications d’entreprise préparées : ${tools.changes.join(' ; ')} (modèle validé par un juriste Legalis Africa avant tout vrai dossier). Les autres modifications passent par un expert.` : 'Modifications d’entreprise : avec un expert du pays pour l’instant.',
  ];
  return `\n${parts.join('\n')}`;
}
