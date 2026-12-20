// Cahier cybersécurité du 19 décembre 2026 (C11.02, essai T11.02) : 20 téléchargements de documents par la même
// personne dans la même entreprise en 5 minutes arrêtent les téléchargements suivants et l'export d'ensemble
// jusqu'à ce que la fenêtre soit passée ; l'équipe est prévenue une fois par fenêtre. Pure : le comptage réel se
// fait au serveur sur le journal (engineBusiness.server.ts).
export const DOWNLOAD_BURST_MAX = 20;
export const DOWNLOAD_BURST_WINDOW_MS = 5 * 60_000;
export const DOWNLOAD_BURST_EVENT = 'download_burst';
/** Vrai dès que la fenêtre contient déjà le nombre limite : la demande suivante est refusée. */
export const burstReached = (downloadsInWindow: number) => downloadsInWindow >= DOWNLOAD_BURST_MAX;
/** Début de la fenêtre glissante. */
export const burstWindowStart = (now: number) => new Date(now - DOWNLOAD_BURST_WINDOW_MS).toISOString();
/** Une seule alerte d'équipe par personne et par tranche de 5 minutes. */
export const burstAlertKey = (userId: string, now: number) => `download-burst:${userId}:${Math.floor(now / DOWNLOAD_BURST_WINDOW_MS)}`;
