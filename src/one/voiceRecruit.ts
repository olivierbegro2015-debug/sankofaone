// Recrutement des locuteurs natifs (back-office Voix natives) : règles pures, partagées par le serveur et l'écran.
// Recruter ne rend jamais une langue disponible aux clients : seules les voix validées et publiées sont jouées.
export const CANDIDATE_STATUS = {
  TO_CONTACT: 'À contacter',
  INTERVIEW: 'Entretien prévu',
  LANGUAGE_OK: 'Langue vérifiée — prêt à signer',
  SIGNED: 'Consentement signé',
  REFUSED: 'Écarté',
} as const;
export type CandidateStatus = keyof typeof CANDIDATE_STATUS;

const NEXT: Record<CandidateStatus, CandidateStatus[]> = {
  TO_CONTACT: ['INTERVIEW', 'REFUSED'],
  INTERVIEW: ['LANGUAGE_OK', 'REFUSED'],
  LANGUAGE_OK: ['SIGNED', 'REFUSED'],
  SIGNED: [],
  REFUSED: [],
};
export const nextStatuses = (s: CandidateStatus) => NEXT[s];

export interface CandidateInput { pseudonym: unknown; dialect?: unknown; region?: unknown; contact?: unknown; source?: unknown; notes?: unknown }
const len = (v: unknown, max: number, min = 0) => typeof v === 'string' && v.trim().length >= min && v.trim().length <= max;
const opt = (v: unknown, max: number) => v === undefined || v === null || len(v, max);

export function candidateError(c: CandidateInput): string | null {
  if (!len(c.pseudonym, 80, 2)) return 'Indique un pseudonyme de 2 à 80 caractères.';
  if (!opt(c.dialect, 80) || !opt(c.region, 80)) return 'Variante ou région trop longue.';
  if (!opt(c.contact, 120)) return 'Contact : 120 caractères au plus.';
  if (!opt(c.source, 120)) return 'Origine : 120 caractères au plus.';
  if (!opt(c.notes, 1000)) return 'Notes : 1000 caractères au plus.';
  return null;
}

/** Passage d'une étape à la suivante. SIGNED exige un locuteur de la même langue, actif, avec consentement et preuve jointe. */
export function transitionError(
  from: CandidateStatus, to: string, lang: string,
  speaker?: { lang: string; withdrawnAt: string | null; consentRecord: boolean; consentStore: boolean; hasEvidence: boolean } | null,
  checks?: { nativeSinceChildhood?: unknown; adult?: unknown },
): string | null {
  if (!(to in CANDIDATE_STATUS)) return 'Étape inconnue.';
  if (!NEXT[from].includes(to as CandidateStatus)) return 'Cette étape ne suit pas l’étape actuelle.';
  if (to === 'LANGUAGE_OK' && (checks?.nativeSinceChildhood !== true || checks?.adult !== true)) return 'Confirme que la personne est majeure et parle cette langue depuis l’enfance.';
  if (to === 'SIGNED') {
    if (!speaker) return 'Enregistre d’abord le consentement du locuteur, puis choisis-le.';
    if (speaker.lang !== lang) return 'Le locuteur choisi ne parle pas la langue de ce candidat.';
    if (speaker.withdrawnAt) return 'Ce locuteur a retiré son consentement.';
    if (!speaker.consentRecord || !speaker.consentStore) return 'Consentement d’enregistrement manquant.';
    if (!speaker.hasEvidence) return 'Joins d’abord la preuve signée du consentement.';
  }
  return null;
}
