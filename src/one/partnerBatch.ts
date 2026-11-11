// V5.1 § 7 B2B2C — dossier batches submitted by an approved partner. Browser-safe rules shared by the form and the engine.
// Each entrepreneur keeps an individual mandate and their own account; the partner only sees progress, never documents.
import type { Intent } from './intake';

export const BATCH_VERSION = 'V51-BATCH-2026-11';
export const BATCH_MAX_ITEMS = 50;
export const INVITE_DAYS = 30;
export type Billing = 'PARTNER' | 'ENTREPRENEUR';
export type BatchItemInput = { firstName: string; activity: string; city: string; intent: Intent; mandateConfirmed: boolean };
export type BatchInput = { label: string; billing: Billing; conventionReference?: string; items: BatchItemInput[] };
const INTENTS: Intent[] = ['ALREADY_OPERATING', 'NEW_ACTIVITY', 'ALREADY_REGISTERED'];
/** Phone numbers, e-mails or ID numbers must not be collected in a batch. */
const looksPersonal = (s: string) => /@|\d{6,}|\+\d/.test(s.replace(/[\s.-]/g, ''));

export function batchError(b: BatchInput): string | null {
  const label = b.label?.trim() ?? '';
  if (label.length < 2 || label.length > 120) return 'Donne un nom au lot (2 à 120 caractères).';
  if (b.billing !== 'PARTNER' && b.billing !== 'ENTREPRENEUR') return 'Choisis qui paie les honoraires.';
  if (b.billing === 'PARTNER' && (b.conventionReference?.trim().length ?? 0) < 2) return 'Indique la référence de ta convention de facturation.';
  if (!Array.isArray(b.items) || !b.items.length) return 'Ajoute au moins un entrepreneur.';
  if (b.items.length > BATCH_MAX_ITEMS) return `Un lot contient au plus ${BATCH_MAX_ITEMS} entrepreneurs.`;
  for (const [i, it] of b.items.entries()) {
    const n = `Ligne ${i + 1}`;
    if (!it.firstName?.trim() || it.firstName.trim().length > 80) return `${n} : prénom requis (80 caractères au plus).`;
    if ((it.activity?.trim().length ?? 0) < 2 || it.activity.trim().length > 120) return `${n} : activité requise.`;
    if ((it.city?.trim().length ?? 0) < 2 || it.city.trim().length > 80) return `${n} : ville requise.`;
    if ([it.firstName, it.activity, it.city].some(looksPersonal)) return `${n} : n’indique ni téléphone, ni e-mail, ni numéro de pièce.`;
    if (!INTENTS.includes(it.intent)) return `${n} : situation inconnue.`;
    if (it.mandateConfirmed !== true) return `${n} : chaque entrepreneur doit avoir signé son mandat individuel.`;
  }
  return null;
}

const INTENT_WORDS: [RegExp, Intent][] = [[/enregistr|immatricul/i, 'ALREADY_REGISTERED'], [/cr[ée]|projet|nouv/i, 'NEW_ACTIVITY']];
/** « Prénom ; activité ; ville ; situation » per line (comma, semicolon or tab). Situation defaults to « j'exerce déjà ». */
export function parseBatchLines(text: string, mandateConfirmed = false): BatchItemInput[] {
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
    const [firstName = '', activity = '', city = '', situation = ''] = line.split(/[;\t,]/).map(x => x.trim());
    const intent = INTENT_WORDS.find(([re]) => re.test(situation))?.[1] ?? 'ALREADY_OPERATING';
    return { firstName, activity, city, intent, mandateConfirmed };
  });
}

export type ItemStage = 'INVITED' | 'EXPIRED' | 'ACCOUNT' | 'DOSSIER' | 'IN_REVIEW' | 'DEPOSITED' | 'REGISTERED' | 'CANCELLED';
export const ITEM_STAGE_LABEL: Record<ItemStage, string> = {
  INVITED: 'Invitation envoyée', EXPIRED: 'Invitation expirée', ACCOUNT: 'Compte créé', DOSSIER: 'Dossier en préparation',
  IN_REVIEW: 'Dossier en contrôle', DEPOSITED: 'Dépôt effectué', REGISTERED: 'Immatriculation prouvée', CANCELLED: 'Annulé',
};
/** Progress visible to the partner: derived from statuses only, no personal data or documents. */
export function itemStage(item: { status: string; expiresAt: string; linked: boolean }, formStatus: string | null, now = Date.now()): ItemStage {
  if (item.status === 'CANCELLED') return 'CANCELLED';
  if (item.status === 'INVITED') return Date.parse(item.expiresAt) < now ? 'EXPIRED' : 'INVITED';
  if (!item.linked || !formStatus) return 'ACCOUNT';
  if (formStatus === 'OFFICIAL_PROOF_RECORDED') return 'REGISTERED';
  if (formStatus === 'DEPOSIT_REPORTED') return 'DEPOSITED';
  if (formStatus === 'IN_REVIEW' || formStatus === 'APPROVED') return 'IN_REVIEW';
  return 'DOSSIER';
}

/** The same formalisation fee is never charged twice: a partner-billed batch blocks the entrepreneur's own payment. */
export const entrepreneurMayPay = (product: string, partnerBilled: boolean) => !(partnerBilled && product === 'FORMALISATION');
