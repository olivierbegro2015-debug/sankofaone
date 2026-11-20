// Which menu entries a signed-out visitor may open. Owner rule (18 nov. 2026): every client menu needs a
// signed-in account; only Accueil, the country list and the partner page stay open. Pure and browser-safe.
export type NavId = 'home' | 'create' | 'manage' | 'secure' | 'grow' | 'djeli' | 'dossiers' | 'countries' | 'backoffice' | 'partner' | 'settings';
const PUBLIC_NAV: readonly NavId[] = ['home', 'countries', 'partner'];
export const isPublicNav = (id: NavId) => PUBLIC_NAV.includes(id);
export const isPrivateNav = (id: NavId) => !isPublicNav(id);
