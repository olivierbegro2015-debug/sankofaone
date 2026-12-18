// Photo jointe à une opération du carnet (cahier du 17 déc. 2026, GER-01 : justificatif facultatif) — browser-safe, pure rules.
// The photo is evidence only: it never changes a figure. What the automatic reading finds is a proposal the owner checks
// before saving; an identity document only gives its type and the holder's name, never its number.
import type { OpKind } from './carnet';

export const PHOTO_TYPES = ['RECEIPT', 'INVOICE', 'MOBILE_MONEY', 'BANK_SLIP', 'DELIVERY', 'ID_CARD', 'PASSPORT', 'OTHER_ID', 'UTILITY_BILL', 'OTHER'] as const;
export type PhotoType = typeof PHOTO_TYPES[number];
export const PHOTO_TYPE_LABEL: Record<PhotoType, string> = {
  RECEIPT: 'Reçu', INVOICE: 'Facture', MOBILE_MONEY: 'Reçu Mobile Money', BANK_SLIP: 'Bordereau de banque', DELIVERY: 'Bon de livraison',
  ID_CARD: 'Carte d’identité (CNI)', PASSPORT: 'Passeport', OTHER_ID: 'Autre pièce d’identité', UTILITY_BILL: 'Facture d’eau ou d’électricité', OTHER: 'Autre document',
};
export const ID_TYPES: readonly PhotoType[] = ['ID_CARD', 'PASSPORT', 'OTHER_ID'];
export const MAX_PHOTOS_PER_OP = 3;
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
/** Longest side sent to the server: enough to read a receipt, light enough for a weak network. */
export const PHOTO_MAX_SIDE = 1600;
export type PhotoRef = { id: string; opId: string; docType: PhotoType };

export type PhotoReading = {
  docType: PhotoType; readable: boolean;
  /** Total written on a receipt, invoice or payment slip; null when absent or on an identity document. */
  amount: number | null; date: string;
  /** Seller, payer or holder of the identity document. */
  party: string; summary: string;
};

const clean = (v: unknown, max: number) => typeof v === 'string' ? v.replace(/[\r\n\x00-\x1f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** Keeps only what the carnet can use from the model's answer; anything doubtful becomes empty. */
export function normalizePhotoReading(raw: Record<string, unknown>, today: string): PhotoReading {
  const docType = (PHOTO_TYPES as readonly string[]).includes(String(raw['docType'])) ? raw['docType'] as PhotoType : 'OTHER';
  const isId = ID_TYPES.includes(docType);
  const amount = Number(raw['amount']);
  const date = clean(raw['date'], 10);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) && date <= today;
  return {
    docType, readable: raw['readable'] === true,
    // An identity document carries no amount; its dates (birth, expiry) are not the date of the operation.
    amount: !isId && Number.isSafeInteger(amount) && amount > 0 && amount <= 1_000_000_000_000 ? amount : null,
    date: !isId && validDate ? date : '',
    party: clean(raw['party'], 120), summary: isId ? '' : clean(raw['summary'], 120),
  };
}

export type PhotoPrefill = { amount?: string; opDate?: string; label?: string; customer?: string };
/** Fills only the fields still empty: what the owner typed always wins. `closedThrough` protects closed days. */
export function prefillFromReading(r: PhotoReading, kind: OpKind, current: { amount: string; label: string; customer: string; opDate: string }, today: string, closedThrough: string | null): PhotoPrefill {
  const out: PhotoPrefill = {};
  if (!r.readable) return out;
  const isId = ID_TYPES.includes(r.docType);
  if (r.amount !== null && current.amount === '' && kind !== 'CLOSE') out.amount = String(r.amount);
  if (r.date && current.opDate === today && r.date !== today && (!closedThrough || r.date > closedThrough)) out.opDate = r.date;
  const label = [r.summary, isId ? '' : r.party].filter(Boolean).join(' · ').slice(0, 200);
  if (label && current.label === '' && (kind === 'SALE' || kind === 'EXPENSE')) out.label = label;
  // The holder of an identity document, or the payer on a slip, is proposed as the customer.
  if (r.party && current.customer === '' && (kind === 'SETTLEMENT' || (kind === 'SALE' && isId))) out.customer = r.party.slice(0, 120);
  return out;
}

/** JPEG or PNG signature really present at the start of the file. */
export function imageMatches(mime: string, bytes: Uint8Array): boolean {
  const starts = (sig: number[]) => sig.every((v, i) => bytes[i] === v);
  return mime === 'image/jpeg' ? starts([255, 216, 255]) : mime === 'image/png' ? starts([137, 80, 78, 71, 13, 10, 26, 10]) : false;
}
