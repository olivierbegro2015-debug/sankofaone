// V5.3 § 7 — governed microcopy library (browser-safe). Each sensitive message carries its version, scope, owner and
// review state; only REVIEWED or ACTIVE copies are shown. A language without an approved text falls back to French
// (marked as such) rather than inventing local regulatory terms. Tutoiement is the project rule, so the cahier's
// « vous » examples are rewritten with « tu ».
export type CopyStatus = 'DRAFT' | 'REVIEWED' | 'ACTIVE' | 'RETIRED';
export type CopyLocale = 'fr' | 'en' | 'pt' | 'es' | 'ar';
export type CopyEntry = {
  id: string; scenario: string; channel: 'web' | 'whatsapp' | 'all';
  countryScope: 'ALL' | string[]; version: string; complianceOwner: string; reviewedAt: string | null;
  activeFrom: string; activeUntil: string | null; status: CopyStatus;
  text: Partial<Record<CopyLocale, string>> & { fr: string };
};

const owner = 'Legalis Africa — juriste produit';
const e = (id: string, scenario: string, fr: string, extra: Partial<CopyEntry> = {}): CopyEntry => ({
  id, scenario, channel: 'all', countryScope: 'ALL', version: '1.0', complianceOwner: owner, reviewedAt: '2026-11-12',
  activeFrom: '2026-11-12', activeUntil: null, status: 'ACTIVE', text: { fr }, ...extra,
});

export const COPY_LIBRARY: CopyEntry[] = [
  e('home.question', 'Accueil', 'Que veux-tu faire pour ton activité aujourd’hui ?'),
  e('informal.discover', 'Informel', 'Découvre les démarches adaptées à ta situation.'),
  e('documents.why', 'Documents', 'Cette pièce nous aide à vérifier ton dossier.'),
  e('precheck.ready', 'PreCheck', 'Ton dossier est prêt pour notre transmission interne.'),
  e('existing.discover', 'Entreprise existante', 'Découvre ton espace avant de compléter tes justificatifs.'),
  e('payment.detail', 'Paiement', 'Voici le détail des prestations et des frais connus.'),
  e('whatsapp.resume', 'WhatsApp', 'Veux-tu reprendre là où tu t’es arrêté ?', { channel: 'whatsapp' }),
  e('tax.indicative', 'Fiscalité', 'Échéances indicatives — profil fiscal à confirmer.'),
  e('adapt.why', 'Suggestions', 'Pourquoi cet ordre ?'),
  e('demo.notice', 'Démonstration Gérer', 'Exemple fictif : aucune donnée réelle n’est affichée.'),
];

/** Wording the cahier forbids: fake urgency, unproven scarcity, invented social proof, guilt and official approval claims. */
export const FORBIDDEN_COPY: { id: string; pattern: RegExp; why: string }[] = [
  { id: 'urgency', pattern: /derni[eè]re chance|avant qu.il ne soit trop tard|offre (limit[ée]e|expire)|plus que \d+ ?(h|heures?|jours?|places?)|d[ée]p[êe]che-toi|last chance/i, why: 'Urgence fictive' },
  { id: 'loss', pattern: /tu (vas )?perdre ton dossier|ton dossier sera (perdu|supprim[ée]) aujourd/i, why: 'Menace de perte' },
  { id: 'official', pattern: /approuv[ée] (par (le )?)?cepici|immatriculation garantie|valid[ée] par l.[ée]tat|cr[ée]e officiellement en quelques clics/i, why: 'Décision officielle attribuée à Sankofa' },
  { id: 'social', pattern: /\d[\d\s.]* (entrepreneurs|clients|utilisateurs) (nous font confiance|satisfaits)/i, why: 'Preuve sociale non vérifiée' },
  { id: 'guilt', pattern: /tu dois te formaliser maintenant|sans elle tout sera refus[ée]|tes imp[ôo]ts sont d[ée]finitivement calcul[ée]s/i, why: 'Culpabilisation ou certitude fiscale' },
];

export function lintCopy(text: string): string[] {
  return FORBIDDEN_COPY.filter(f => f.pattern.test(text)).map(f => f.id);
}

const visible = (c: CopyEntry, now: Date) => (c.status === 'ACTIVE' || c.status === 'REVIEWED') && c.reviewedAt !== null
  && new Date(c.activeFrom) <= now && (!c.activeUntil || new Date(c.activeUntil) > now);

/** Approved text for a key, locale and country, with a visible French fallback. */
export function copyFor(id: string, locale: CopyLocale, country: string, now = new Date()): { text: string; fallback: boolean } | null {
  const c = COPY_LIBRARY.find(x => x.id === id && visible(x, now) && (x.countryScope === 'ALL' || x.countryScope.includes(country)));
  if (!c) return null;
  const t = c.text[locale];
  return t ? { text: t, fallback: false } : { text: c.text.fr, fallback: locale !== 'fr' };
}
