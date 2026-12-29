// Menu shown to each kind of account. Presentation only: the server still decides every right.
export interface MenuSession { isAdmin?: boolean; isPartner?: boolean; partnerStatus?: string | null; desk?: 'HEAD' | 'AGENT' | null; businesses?: readonly unknown[] }

/** Partners and state-desk agents (never admins, desk accounts have their own shell): only the lower part of the menu. */
export const partnerOnlyMenu = (s: MenuSession | null | undefined) => Boolean(s?.isPartner && !s.isAdmin && !s.desk);

/** Owner rule (23 déc. 2026): an account that uses SANKOFA ONE as a person or a plain company (it has a company and no
 * partner file, desk or team role) gets neither « Partenaires » nor « Guichet numérique ». The server refuses the same. */
export const clientOnlyMenu = (s: MenuSession | null | undefined) => Boolean(s && !s.isAdmin && !s.isPartner && !s.partnerStatus && !s.desk && (s.businesses?.length ?? 0) > 0);
export const CLIENT_ONLY_MESSAGE = 'Ton compte est un compte client : l’espace partenaire et le guichet numérique ne lui sont pas ouverts. Pour devenir partenaire, crée un compte séparé.';
/** Remembered on this device so public pages opened by a signed-in client hide the same two entries. Presentation only. */
export const CLIENT_ONLY_KEY = 'sankofa.clientOnly';
