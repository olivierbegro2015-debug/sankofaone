// Fermeture (dissolution anticipée), fin de la fermeture (clôture et radiation) et étapes de vie des modifications.
// Règles pures partagées (navigateur + serveur), réexportées par corporateChange.ts : rien ne change pour les appelants.
import { isDate } from './amendments';
import { clean, int } from './corporateChangeInput';
import type { Diagnostic } from './corporateChange';

// ---------- Fermeture de l'entreprise : dissolution anticipée (SARL / SARLU) ----------
// AUSCGIE révisé : décision des associés aux conditions prévues pour modifier les statuts (art. 200 4°, 358 ; SARL : art. 384) ;
// effet à l'égard des tiers après l'avis au journal d'annonces légales, dépôt au RCCM et inscription modificative (art. 201, 202).
// Société à plusieurs associés ou associé unique personne physique : liquidation de plein droit (art. 201) ; liquidateur nommé à
// la majorité en capital (art. 206), associé ou tiers, personne morale possible (art. 207), rémunération fixée par la décision
// (art. 210), nomination publiée dans le mois (art. 266). Associé unique personne morale : transmission universelle du patrimoine
// sans liquidation, après 30 jours d'opposition des créanciers (art. 201). La clôture (comptes définitifs, quitus, radiation,
// art. 216 à 220) se fait dans les 3 ans : elle n'est pas dans ce modèle.
export const DISSOLUTION_REASONS = { STOPPED: 'L’activité s’arrête', LOSSES: 'Les pertes sont trop fortes', DONE: 'Le projet est terminé' } as const;
export type DissolutionReason = keyof typeof DISSOLUTION_REASONS;
export const SOLE_OWNER_KIND = { PERSON: 'Une personne', COMPANY: 'Une société' } as const;
export type SoleOwnerKind = keyof typeof SOLE_OWNER_KIND;
export type Liquidator = { name: string; address: string; isAssociate: boolean; fee: number | null };
export type DissolutionAnswers = {
  rccm: string; reason: DissolutionReason; soleOwner: SoleOwnerKind | null; ownerName: string | null;
  liquidator: Liquidator | null; correspondence: string | null; hasAuditor: boolean; effectiveDate: string;
};
/** Associé unique personne morale : transmission universelle du patrimoine, sans liquidation (AUSCGIE art. 201). */
export const isTransfer = (a: Pick<DissolutionAnswers, 'soleOwner'>) => a.soleOwner === 'COMPANY';
/** Étape des dernières questions (date, commissaire aux comptes) : une étape de moins sans liquidateur. */
export const dissolutionLastStep = (soleOwner: unknown) => soleOwner === 'COMPANY' ? 2 : 3;
export function dissolutionAnswers(input: Record<string, unknown>, today: string, legalForm: string): { error: string; step: number } | { value: DissolutionAnswers } {
  const reason = String(input['reason'] ?? '');
  if (!(reason in DISSOLUTION_REASONS)) return { error: 'Dis-nous pourquoi tu fermes l’entreprise.', step: 0 };
  // Cessation des paiements : la fermeture amiable est bloquée, orientation vers les procédures collectives OHADA (AUPCAP).
  if (input['canPayDebts'] === false) return { error: 'L’entreprise ne peut plus payer ses dettes : la fermeture simple n’est pas possible. Il faut une procédure collective devant le tribunal de commerce ; parle à un juriste Legalis Africa.', step: 0 };
  if (input['canPayDebts'] !== true) return { error: 'Dis-nous si l’entreprise peut encore payer ses dettes.', step: 0 };
  let soleOwner: SoleOwnerKind | null = null;
  if (legalForm === 'SARLU') {
    const k = String(input['soleOwner'] ?? '');
    if (!(k in SOLE_OWNER_KIND)) return { error: 'Dis-nous si l’associé unique est une personne ou une société.', step: 0 };
    soleOwner = k as SoleOwnerKind;
  }
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345 en Côte d’Ivoire).', step: 1 };
  let ownerName: string | null = null, liquidator: Liquidator | null = null, correspondence: string | null = null;
  const last = soleOwner === 'COMPANY' ? 2 : 3;
  if (soleOwner === 'COMPANY') {
    ownerName = clean(input['ownerName'], 160);
    if (ownerName.length < 2 || ownerName.length > 160) return { error: 'Nom de la société associée unique : écris-le comme sur son extrait RCCM.', step: 1 };
  } else {
    const name = clean(input['liquidatorName'], 160), address = clean(input['liquidatorAddress'], 300);
    if (name.length < 3 || name.length > 160) return { error: 'Liquidateur : écris son prénom et son nom (ou le nom de la société).', step: 2 };
    if (address.length < 5 || address.length > 300) return { error: 'Adresse du liquidateur : écris la ville et le quartier.', step: 2 };
    if (typeof input['liquidatorIsAssociate'] !== 'boolean') return { error: 'Dis-nous si le liquidateur est associé.', step: 2 };
    if (typeof input['liquidatorPaid'] !== 'boolean') return { error: 'Dis-nous si le liquidateur est payé.', step: 2 };
    let fee: number | null = null;
    if (input['liquidatorPaid'] === true) {
      fee = int(input['liquidatorFee']);
      if (!Number.isSafeInteger(fee) || fee < 1 || fee > 1e10) return { error: 'Rémunération du liquidateur : écris le montant en FCFA.', step: 2 };
    }
    liquidator = { name, address, isAssociate: input['liquidatorIsAssociate'] as boolean, fee };
    correspondence = clean(input['correspondence'], 300);
    if (correspondence.length < 5 || correspondence.length > 300) return { error: 'Adresse pour le courrier pendant la fermeture : écris la ville, le quartier, la rue ou le lot.', step: last };
  }
  if (typeof input['hasAuditor'] !== 'boolean') return { error: 'Dis-nous si l’entreprise a un commissaire aux comptes.', step: last };
  const effectiveDate = String(input['effectiveDate'] ?? '');
  if (!isDate(effectiveDate)) return { error: 'Date de la décision : date invalide.', step: last };
  const days = (Date.parse(`${effectiveDate}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  if (days < -365 || days > 365) return { error: 'Date de la décision : choisis une date dans l’année (avant ou après aujourd’hui).', step: last };
  return { value: { rccm, reason: reason as DissolutionReason, soleOwner, ownerName, liquidator, correspondence, hasAuditor: input['hasAuditor'] as boolean, effectiveDate } };
}
export function dissolutionDocuments(a: DissolutionAnswers | null, legalForm: string): string[] {
  const single = legalForm === 'SARLU';
  if (a && isTransfer(a)) return [
    'Décision signée de l’associé unique (dissolution sans liquidation)',
    'Extrait RCCM de la société associée unique et pouvoir de son représentant',
    'Avis de dissolution publié dans un journal d’annonces légales',
    'Preuve qu’aucun créancier ne s’est opposé dans les 30 jours, ou décision du tribunal sur les oppositions',
    'Extrait RCCM actuel',
  ];
  return [
    single ? 'Décision signée de l’associé unique (dissolution et nomination du liquidateur)' : 'Décision signée des associés (procès-verbal) de dissolution et de nomination du liquidateur',
    'Acceptation signée du liquidateur',
    'Pièce d’identité du liquidateur (ou extrait RCCM si c’est une société)',
    'Avis de dissolution et de nomination du liquidateur publié dans un journal d’annonces légales',
    'Extrait RCCM actuel',
  ];
}
export function dissolutionEvents(a: DissolutionAnswers) {
  return [{ field: 'status', before: 'En activité', after: isTransfer(a) ? `Dissoute sans liquidation : patrimoine transmis à ${a.ownerName}` : `En liquidation · liquidateur : ${a.liquidator?.name ?? ""}`, effectiveDate: a.effectiveDate }];
}

// ---------- Fin de la fermeture : clôture de la liquidation et radiation (SARL / SARLU) ----------
// AUSCGIE révisé : en fin de liquidation, les associés statuent sur les comptes définitifs, le quitus et la décharge du
// liquidateur et constatent la clôture (art. 217) ; sinon la juridiction compétente (art. 218, hors modèle) ; comptes déposés
// au RCCM (art. 219) ; radiation demandée dans le mois de la publication de la clôture (art. 220) ; avis de clôture signé par
// le liquidateur (art. 268) ; partage : nominal remboursé puis boni proportionnel aux parts (art. 237 à 240) ; clôture dans
// les 3 ans (art. 216). Associé unique société : radiation après le délai d'opposition et la transmission (art. 201).
// Des dettes impayées ne se clôturent pas ici : renvoi vers un expert. Les faits de la fermeture (date, liquidateur, suite)
// viennent de la fermeture inscrite, jamais du navigateur.
export const CLOSING_OUTCOMES = { BALANCE: 'Il reste de l’argent à partager', NONE: 'Il ne reste rien à partager', DEBTS: 'Des dettes restent impayées' } as const;
export type ClosingOutcome = keyof typeof CLOSING_OUTCOMES;
export const OPPOSITIONS = { NONE: 'Aucun créancier ne s’est opposé', RESOLVED: 'Des oppositions ont été réglées (rejet, paiement ou garantie)' } as const;
export type Oppositions = keyof typeof OPPOSITIONS;
export const DEBTS_REASON = 'Des dettes restent impayées : la fermeture ne peut pas se terminer ainsi. Prends rendez-vous avec un expert (le tribunal peut être nécessaire).';
export type DissolutionFacts = { date: string; transfer: boolean; liquidatorName: string | null; ownerName: string | null; rccm: string };
export type ClosingAnswers = {
  rccm: string; dissolution: DissolutionFacts; outcome: 'BALANCE' | 'NONE' | null; balance: number | null;
  accountsDate: string | null; oppositions: Oppositions | null; closingDate: string;
};
/** Étape des dates : une étape de moins quand il n'y a pas de liquidation. */
export const closingLastStep = (transfer: boolean) => transfer ? 2 : 3;
const addYears = (d: string, n: number) => `${Number(d.slice(0, 4)) + n}${d.slice(4)}`;
const daysBetween = (a: string, b: string) => (Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000;
export function closingAnswers(input: Record<string, unknown>, today: string): { error: string; step: number } | { value: ClosingAnswers } {
  const f = (input['dissolution'] && typeof input['dissolution'] === 'object' ? input['dissolution'] : null) as Record<string, unknown> | null;
  if (!f || !isDate(String(f['date'] ?? '')) || typeof f['transfer'] !== 'boolean') return { error: 'Commence par « Fermer l’entreprise » : la fin de la fermeture vient après.', step: 0 };
  const dissolution: DissolutionFacts = { date: String(f['date']), transfer: f['transfer'] as boolean, liquidatorName: f['liquidatorName'] ? String(f['liquidatorName']) : null, ownerName: f['ownerName'] ? String(f['ownerName']) : null, rccm: String(f['rccm'] ?? '') };
  if (dissolution.transfer ? !dissolution.ownerName : !dissolution.liquidatorName) return { error: 'Commence par « Fermer l’entreprise » : la fin de la fermeture vient après.', step: 0 };
  const rccm = clean(input['rccm'], 40).toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9 ./-]{5,39}$/.test(rccm)) return { error: 'Numéro RCCM : écris-le comme sur ton extrait (exemple CI-ABJ-2024-B-12345 en Côte d’Ivoire).', step: 1 };
  const closingDate = String(input['closingDate'] ?? '');
  if (dissolution.transfer) {
    const oppositions = String(input['oppositions'] ?? '');
    if (!(oppositions in OPPOSITIONS)) return { error: 'Dis-nous si des créanciers se sont opposés.', step: 2 };
    if (!isDate(closingDate) || closingDate > today) return { error: 'Date de la transmission : une date passée.', step: 2 };
    if (daysBetween(dissolution.date, closingDate) < 30) return { error: 'La transmission arrive au plus tôt 30 jours après la fermeture (délai laissé aux créanciers).', step: 2 };
    return { value: { rccm, dissolution, outcome: null, balance: null, accountsDate: null, oppositions: oppositions as Oppositions, closingDate } };
  }
  const outcome = String(input['outcome'] ?? '');
  if (!(outcome in CLOSING_OUTCOMES)) return { error: 'Dis-nous ce qui reste après avoir tout vendu et tout payé.', step: 2 };
  if (outcome === 'DEBTS') return { error: DEBTS_REASON, step: 2 };
  let balance: number | null = null;
  if (outcome === 'BALANCE') {
    balance = int(input['balance']);
    if (!Number.isSafeInteger(balance) || balance < 1 || balance > 1e12) return { error: 'Argent à partager : écris le montant en FCFA.', step: 2 };
  }
  const accountsDate = String(input['accountsDate'] ?? '');
  if (!isDate(accountsDate) || accountsDate > today || accountsDate < dissolution.date) return { error: 'Date des comptes de fin : une date passée, après la fermeture.', step: 3 };
  if (!isDate(closingDate) || closingDate < accountsDate) return { error: 'Date de la décision : le jour des comptes de fin ou après.', step: 3 };
  if (daysBetween(today, closingDate) > 365 || daysBetween(today, closingDate) < -365) return { error: 'Date de la décision : choisis une date dans l’année (avant ou après aujourd’hui).', step: 3 };
  if (closingDate > addYears(dissolution.date, 3)) return { error: 'Plus de 3 ans après la fermeture : la loi passe par le tribunal. Parle à un expert.', step: 3 };
  return { value: { rccm, dissolution, outcome: outcome as 'BALANCE' | 'NONE', balance, accountsDate, oppositions: null, closingDate } };
}
export function closingDocuments(a: ClosingAnswers | null, legalForm: string): string[] {
  if (a?.dissolution.transfer) return [
    'Déclaration signée constatant la transmission du patrimoine',
    'Preuve qu’aucun créancier ne s’est opposé, ou décision du tribunal sur les oppositions',
    'Demande de radiation signée',
    'Extrait RCCM actuel',
  ];
  return [
    legalForm === 'SARLU' ? 'Décision signée de l’associé unique (clôture de la liquidation)' : 'Décision signée des associés (procès-verbal) de clôture de la liquidation',
    'Comptes de fin de liquidation signés par le liquidateur',
    ...(a?.outcome === 'BALANCE' && legalForm !== 'SARLU' ? ['Tableau de partage signé'] : []),
    'Avis de clôture publié dans un journal d’annonces légales',
    'Demande de radiation signée par le liquidateur',
    'Extrait RCCM actuel (société en liquidation)',
  ];
}
export function closingEvents(a: ClosingAnswers) {
  const d = a.dissolution;
  return [{ field: 'status', before: d.transfer ? `Dissoute sans liquidation : patrimoine transmis à ${d.ownerName}` : `En liquidation · liquidateur : ${d.liquidatorName}`, after: d.transfer ? `Radiée du RCCM : patrimoine transmis à ${d.ownerName}` : 'Radiée du RCCM : liquidation clôturée', effectiveDate: a.closingDate }];
}

// ---------- Étapes de vie : après une fermeture inscrite, seule la fin de la fermeture reste possible ----------
export type LifeStage = 'ACTIVE' | 'DISSOLVED' | 'CLOSED';
export type ChangeRow = { type: string; status: string; answers: unknown; appliedAt?: string | null };
export function lifeStage(rows: readonly ChangeRow[]): LifeStage {
  if (rows.some(r => r.type === 'CLOTURE' && r.status === 'APPLIED')) return 'CLOSED';
  if (rows.some(r => r.type === 'DISSOLUTION' && r.status === 'APPLIED')) return 'DISSOLVED';
  return 'ACTIVE';
}
export function stageAllows(stage: LifeStage, type: string): Diagnostic {
  if (stage === 'CLOSED') return { ok: false, reason: 'Ton entreprise est fermée : plus aucune modification n’est possible.' };
  if (stage === 'DISSOLVED' && type !== 'CLOTURE') return { ok: false, reason: 'Ton entreprise est en fermeture : il reste seulement à terminer la fermeture.' };
  if (stage === 'ACTIVE' && type === 'CLOTURE') return { ok: false, reason: 'Commence par « Fermer l’entreprise » : la fin de la fermeture vient après.' };
  return { ok: true };
}
/** Paiements Sankofa selon l'étape de vie : null = autorisé, sinon le motif du refus. */
export function paymentAllowedAt(stage: LifeStage, product: string): string | null {
  if (stage === 'CLOSED') return 'Ton entreprise est fermée et radiée du registre : aucun paiement n’est possible pour elle.';
  if (stage === 'DISSOLVED' && product === 'FORMALISATION') return 'Ton entreprise est en fermeture : les frais de création ne s’appliquent plus.';
  return null;
}
/** Faits de la dernière fermeture inscrite (lus côté serveur dans la demande appliquée). */
export function dissolutionFacts(rows: readonly ChangeRow[]): DissolutionFacts | null {
  const r = rows.filter(x => x.type === 'DISSOLUTION' && x.status === 'APPLIED').sort((a, b) => String(b.appliedAt ?? '').localeCompare(String(a.appliedAt ?? '')))[0];
  if (!r) return null;
  const d = r.answers as DissolutionAnswers;
  return { date: d.effectiveDate, transfer: d.soleOwner === 'COMPANY', liquidatorName: d.liquidator?.name ?? null, ownerName: d.ownerName ?? null, rccm: d.rccm };
}
