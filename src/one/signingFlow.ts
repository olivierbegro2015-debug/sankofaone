// Signature en série : règles d'ordre partagées (navigateur, moteur, page publique).
export interface SignerState { position: number; status: 'WAITING' | 'SIGNED' }
export const MAX_SIGNERS = 10;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function nextSigner<T extends SignerState>(signers: T[]): T | null {
  return [...signers].sort((a, b) => a.position - b.position).find(s => s.status === 'WAITING') ?? null;
}
/** Un signataire ne peut signer que lorsque tous ceux qui le précèdent ont signé. */
export function isTurn(signers: SignerState[], position: number): boolean {
  return nextSigner(signers)?.position === position;
}
export function signersError(list: { name?: unknown; email?: unknown }[]): string | null {
  if (!Array.isArray(list) || list.length < 1) return 'Ajoute au moins un signataire.';
  if (list.length > MAX_SIGNERS) return `${MAX_SIGNERS} signataires au maximum.`;
  const emails = new Set<string>();
  for (const s of list) {
    const name = String(s.name ?? '').trim(), email = String(s.email ?? '').trim().toLowerCase();
    if (name.length < 2 || name.length > 120) return 'Chaque signataire doit avoir un nom.';
    if (!EMAIL.test(email) || email.length > 200) return `Adresse e-mail invalide : ${email || '(vide)'}.`;
    if (emails.has(email)) return 'Chaque signataire doit avoir une adresse e-mail différente.';
    emails.add(email);
  }
  return null;
}
