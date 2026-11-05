// Lecture de reçu : normalisation pure de la proposition de l'IA. Rien n'est enregistré sans confirmation.
import type { PayMode, QuickKind } from './syscohada';

export const RECEIPT_KINDS: QuickKind[] = ['PURCHASE_GOODS', 'SUPPLIES', 'RENT', 'TELECOM', 'SALARY', 'TAXES', 'OTHER_EXPENSE'];
export interface ReceiptProposal { readable: boolean; amount: number | null; date: string; merchant: string; kind: QuickKind; pay: PayMode | ''; vatIncluded: boolean }

const clean = (v: unknown, max = 80) => typeof v === 'string' ? v.replace(/[\r\n\x00-\x1f<>]/g, ' ').trim().slice(0, max) : '';

export function normalizeReceipt(raw: Record<string, unknown>, today = new Date().toISOString().slice(0, 10)): ReceiptProposal {
  const amount = Number(raw['amount']);
  const date = clean(raw['date'], 10);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && date <= today;
  const kind = RECEIPT_KINDS.includes(raw['category'] as QuickKind) ? raw['category'] as QuickKind : 'OTHER_EXPENSE';
  const pay = ({ CASH: '571', MOBILE_MONEY: '585', BANK: '521' } as Record<string, PayMode>)[String(raw['payment'])] ?? '';
  return {
    readable: raw['readable'] === true,
    amount: Number.isSafeInteger(amount) && amount > 0 ? amount : null,
    date: validDate ? date : '',
    merchant: clean(raw['merchant']),
    kind, pay, vatIncluded: raw['vatIncluded'] === true,
  };
}
