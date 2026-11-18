// Menu shown to each kind of account. Presentation only: the server still decides every right.
export interface MenuSession { isAdmin?: boolean; isPartner?: boolean; desk?: 'HEAD' | 'AGENT' | null }

/** Partners and state-desk agents (never admins, desk accounts have their own shell): only the lower part of the menu. */
export const partnerOnlyMenu = (s: MenuSession | null | undefined) => Boolean(s?.isPartner && !s.isAdmin && !s.desk);
