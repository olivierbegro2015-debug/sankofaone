// Nettoyage des réponses saisies, partagé par les règles des modifications d'entreprise (navigateur + serveur).
export const clean = (v: unknown, max: number) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max + 1);
/** Nombre entier saisi avec ou sans espaces ni points de milliers ; NaN si invalide. */
export const int = (v: unknown) => { const t = String(v ?? '').replace(/[\s.\u202f\u00a0]/g, ''); return /^\d{1,13}$/.test(t) ? Number(t) : NaN; };
