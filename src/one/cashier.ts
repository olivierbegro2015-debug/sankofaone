// Rôle caissier (cahier du 17 déc. 2026, IAM-01) — browser-safe, pure rules.
// The cashier is a member for the carnet only: he writes what passes through the till today, sees today's lines and
// never cancels, reopens a closing, touches the bank or the owner's own money. Every other space is refused by the engine.
import type { Account, CarnetOp, CarnetState, FieldError, OpInput, OpKind } from './carnet';

export const CASHIER_ROLE = 'CASHIER';
export const CASHIER_KINDS: readonly OpKind[] = ['SALE', 'EXPENSE', 'SETTLEMENT', 'CLOSE'];
export const CASHIER_ACCOUNTS: readonly Account[] = ['CASH', 'MOBILE'];
export const MAX_CASHIERS_PER_BUSINESS = 3;
export const CASHIER_ONLY_MESSAGE = 'Ton accès de caissier ouvre seulement le carnet de cette entreprise.';

const err = (field: string, message: string): FieldError => ({ field, message });

/** What a cashier may not send; `today` and `latest` are the server's dates (latest = tomorrow UTC, for evening entries east of Greenwich). */
export function cashierOpError(i: OpInput, today: string, latest: string): FieldError | null {
  if (i.kind === 'CANCEL') return err('kind', 'Le caissier n’annule pas une opération et ne rouvre pas une clôture : demande au dirigeant.');
  if (!CASHIER_KINDS.includes(i.kind)) return err('kind', 'Le caissier enregistre seulement les ventes, les dépenses, les règlements des clients et la clôture de la caisse.');
  if (i.opDate !== today && i.opDate !== latest) return err('opDate', 'Le caissier écrit seulement sur la journée en cours.');
  if ((i.received?.BANK ?? 0) > 0 || i.account === 'BANK' || i.toAccount === 'BANK') return err(i.kind === 'SALE' ? 'received' : 'account', 'Le caissier n’écrit pas sur le compte en banque.');
  return null;
}

type ViewLike = { today: string; state: CarnetState; ops: CarnetOp[] };
/** What the cashier's screen receives: today's lines without photos, no bank balance. The money still owed stays, he needs it to record a settlement. */
export function cashierView<T extends ViewLike>(v: T): T & { cashier: true } {
  return {
    ...v, cashier: true, invoiceLinks: [],
    state: { ...v.state, balances: { ...v.state.balances, BANK: 0 } },
    ops: v.ops.filter(o => o.opDate >= v.today).map(({ photos: _photos, ...o }) => o),
  };
}

/** Message, or null when this account can become a cashier. One sentence for every refusal about the account, so the form does not reveal who has an account. */
export function cashierGrantError(found: boolean, alreadyMember: boolean, isSelf: boolean, current: number): string | null {
  if (current >= MAX_CASHIERS_PER_BUSINESS) return `Maximum ${MAX_CASHIERS_PER_BUSINESS} caissiers par entreprise.`;
  if (!found || alreadyMember || isSelf) return 'Ce compte ne peut pas devenir caissier. Vérifie que la personne a créé et confirmé son compte SANKOFA ONE avec cet e-mail, et qu’elle n’a pas déjà un accès à cette entreprise.';
  return null;
}
