// Cahier UX PRO-02 : préférence « afficher les détails », gardée sur l'appareil ; sans stockage, fermé par défaut.
const KEY = 'sankofa.details.v1';
export function detailsPreference(): boolean { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } }
export function rememberDetails(open: boolean): void { try { if (open) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch { /* préférence non gardée */ } }
