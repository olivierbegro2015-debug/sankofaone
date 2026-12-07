// V5.1 § 4.12 / § 12 — client follow-up after the official proof (J7 / J30 / J90). Browser-safe and deterministic.
// « Active » means at least one useful tool (invoice, cash book, contract, deadline) used in the window;
// an open but dormant account is never counted as active. Messages are in-app only and never push a purchase.
export const FOLLOWUP_VERSION = 'V51-FOLLOWUP-2026-11';
export type Milestone = 'D7' | 'D30' | 'D90';
export const MILESTONE_DAYS: Record<Milestone, number> = { D7: 7, D30: 30, D90: 90 };
export const MILESTONES = Object.keys(MILESTONE_DAYS) as Milestone[];
export const USEFUL_KINDS = ['invoices', 'contracts', 'obligations'] as const;
const DAY = 864e5;

/** Milestones reached and not yet processed, oldest first. */
export function dueMilestones(proofAt: string, done: ReadonlySet<string>, now = Date.now()): Milestone[] {
  const t = Date.parse(proofAt);
  if (!Number.isFinite(t)) return [];
  return MILESTONES.filter(m => now >= t + MILESTONE_DAYS[m] * DAY && !done.has(m));
}

/** Window used to decide activity: J7 and J30 count from the proof; J90 only the last 30 days (no dormant accounts). */
export function activityWindow(proofAt: string, m: Milestone): [number, number] {
  const t = Date.parse(proofAt);
  const end = t + MILESTONE_DAYS[m] * DAY;
  return [m === 'D90' ? t + 60 * DAY : t, end];
}

export function activeAt(proofAt: string, m: Milestone, activity: readonly string[]): boolean {
  const [from, to] = activityWindow(proofAt, m);
  return activity.some(a => { const x = Date.parse(a); return x >= from && x <= to; });
}

/** In-app message: the next useful step, with the subscription only mentioned as an option. */
export function followupMessage(m: Milestone, active: boolean, hasPlan: boolean): { title: string; body: string } {
  const plan = hasPlan ? '' : ' Les offres TPE et PME restent disponibles, sans engagement.';
  if (m === 'D7') return active
    ? { title: 'Une semaine après ton immatriculation', body: 'Bravo, tu utilises déjà ton espace. Pense à ajouter tes prochaines échéances.' }
    : { title: 'Une semaine après ton immatriculation', body: `Prochaine étape conseillée : fais ta première facture ou ajoute tes échéances.${plan}` };
  if (m === 'D30') return active
    ? { title: 'Ton premier mois', body: 'Ton entreprise est active sur SANKOFA ONE. Vérifie tes obligations du mois prochain.' }
    : { title: 'Ton premier mois', body: `Tu n’as pas encore utilisé tes outils : facture, caisse, contrat ou échéancier.${plan}` };
  return active
    ? { title: 'Trois mois avec SANKOFA ONE', body: 'Ton activité est suivie régulièrement. Garde tes pièces à jour dans ton coffre.' }
    : { title: 'Trois mois avec SANKOFA ONE', body: `Besoin d’aide pour reprendre ? Parle à l’assistant ou à un conseiller.${plan}` };
}
