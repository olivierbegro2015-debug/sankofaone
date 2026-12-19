// Règles partagées des rendez-vous avec un expert partenaire (navigateur et serveur).
// Le client demande, un partenaire validé du même pays et de la profession choisie confirme un créneau.
export const APPOINTMENT_PROFESSIONS = ['avocat', 'notaire', 'expert_comptable', 'conseiller_juridique', 'cabinet_juridique_fiscal_comptable', 'commissaire_justice', 'cabinet_gestion', 'courtier_assurance'] as const;
export const APPOINTMENT_MODES = { visio: 'Visioconférence', telephone: 'Téléphone', presentiel: 'Au cabinet' } as const;
export const APPOINTMENT_STATUS = { REQUESTED: 'En attente d’un expert', CONFIRMED: 'Confirmé', CANCELLED: 'Annulé', DONE: 'Terminé' } as const;
export const MIN_LEAD_HOURS = 2;
export const MAX_DAYS_AHEAD = 60;

export type AppointmentRequest = { profession: string; topic: string; mode: string; slots: string[] };

/** Recheck the selected slot when the expert accepts, not only when the client requested it. */
export function acceptanceSlotError(slot: string, preferred: readonly string[], nowMs: number): string | null {
  if (!preferred.includes(slot)) return 'Choisis un des créneaux proposés.';
  const at = Date.parse(slot);
  if (!Number.isFinite(at) || at <= nowMs) return 'Ce créneau est passé : demande un nouveau créneau au client.';
  return null;
}

export function slotError(iso: string, nowMs: number): string | null {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 'Créneau invalide.';
  if (t < nowMs + MIN_LEAD_HOURS * 3600_000) return `Choisis un créneau au moins ${MIN_LEAD_HOURS} h à l’avance.`;
  if (t > nowMs + MAX_DAYS_AHEAD * 86400_000) return `Choisis un créneau dans les ${MAX_DAYS_AHEAD} prochains jours.`;
  return null;
}

export function appointmentError(r: AppointmentRequest, nowMs: number): string | null {
  if (!(APPOINTMENT_PROFESSIONS as readonly string[]).includes(r.profession)) return 'Type d’expert invalide.';
  if (!(r.mode in APPOINTMENT_MODES)) return 'Mode de rendez-vous invalide.';
  if (typeof r.topic !== 'string' || r.topic.trim().length < 5 || r.topic.trim().length > 1000) return 'Décris ton besoin (5 à 1000 caractères).';
  if (!Array.isArray(r.slots) || r.slots.length < 1 || r.slots.length > 3) return 'Propose de 1 à 3 créneaux.';
  for (const s of r.slots) { const e = slotError(s, nowMs); if (e) return e; }
  return null;
}

/** Un partenaire peut accepter si validé, même pays, même profession et demande encore ouverte. */
export function canAccept(partner: { status: string; profession: string; country: string } | null, appt: { status: string; profession: string; country: string }): boolean {
  return Boolean(partner && partner.status === 'APPROVED' && partner.profession === appt.profession && partner.country === appt.country && appt.status === 'REQUESTED');
}

/** « Africa/Abidjan (GMT+0) », « Europe/Paris (GMT+2) », « Asia/Kolkata (GMT+5:30) » : fuseau du téléphone, montré avec les créneaux. */
export function zoneLabel(timeZone: string, offsetMinutesEastOfUtc: number): string {
  const sign = offsetMinutesEastOfUtc < 0 ? '−' : '+';
  const abs = Math.abs(Math.trunc(offsetMinutesEastOfUtc)), h = Math.floor(abs / 60), m = abs % 60;
  const gmt = `GMT${sign}${h}${m ? `:${String(m).padStart(2, '0')}` : ''}`;
  return timeZone ? `${timeZone} (${gmt})` : gmt;
}
