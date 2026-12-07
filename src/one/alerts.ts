/** Alertes client par opération (in-app aujourd'hui ; e-mail, SMS et WhatsApp s'activent quand leurs canaux sont connectés). */
const KIND_FR: Record<string, string> = { FORMALIZATIONS: 'Formalisation', INVOICES: 'Facture', CONTRACTS: 'Contrat', OBLIGATIONS: 'Échéance', FINANCING: 'Financement', OPPORTUNITIES: 'Opportunité', TICKETS: 'Demande d’assistance', PERMITS: 'Autorisation' };
const FIXED: Record<string, string> = {
  BUSINESS_CREATED_DRAFT: 'Entreprise créée dans ton espace',
  DOCUMENT_STORED: 'Nouveau document ajouté au coffre',
  DOCUMENT_SIGNED: 'Document signé électroniquement',
  JOURNAL_DRAFT_CREATED: 'Écriture de caisse enregistrée',
  JOURNAL_VALIDATED: 'Écriture de caisse validée',
  PUBLIC_PROFILE_PUBLISHED: 'Profil public publié',
  PUBLIC_PROFILE_HIDDEN: 'Profil public masqué',
  FINANCING_CONSENT_REVOKED: 'Consentement de financement retiré',
  DOCUMENT_CORRECTION_ASK_CLIENT: 'Un complément t’est demandé pour un projet de document',
};
export const ALERT_CHANNELS = ['in_app', 'email', 'sms', 'whatsapp'] as const;

export function alertFor(action: string): { title: string; body: string } | null {
  const body = 'Détail disponible dans ton espace SANKOFA ONE.';
  if (FIXED[action]) return { title: FIXED[action]!, body };
  const m = /^([A-Z]+)_(CREATED|UPDATED)$/.exec(action);
  if (m && KIND_FR[m[1]!]) return { title: `${m[2] === 'CREATED' ? 'Nouveau dossier' : 'Dossier mis à jour'} : ${KIND_FR[m[1]!]}`, body };
  const g = /^GATE_BLOCKED_(.+)$/.exec(action);
  if (g) return { title: 'Action bloquée : contrôle préalable requis', body: 'Complète les éléments demandés pour poursuivre.' };
  return null;
}
