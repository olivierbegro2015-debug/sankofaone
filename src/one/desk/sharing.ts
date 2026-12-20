// COLLECTIF F02-06 : accords de partage de données d'une campagne. The agency proposes, a global Legalis Africa
// admin validates. Default level: aggregated figures only (small counts masked). Data per person only for people
// who said "yes" themselves to that very agreement; silence = nothing shared, and the "yes" can be withdrawn.
// Browser-safe rules, shared by the desk screens, the server and the tests.
export const SHARING_VERSION = 'partage-2026.11-v1';
export const MAX_AGREEMENT_DAYS = 730;
// Cahiers du 19 décembre 2026 (cybersécurité C10.04, GUDE-PME observatoire) : moins de dix personnes = masqué.
export const SMALL_COUNT = 10;

export const RECIPIENT_KINDS = ['FUNDER', 'PROGRAMME', 'PARTNER', 'OTHER'] as const;
export type RecipientKind = (typeof RECIPIENT_KINDS)[number];
export const RECIPIENT_KIND_LABEL: Record<RecipientKind, string> = { FUNDER: 'Financeur', PROGRAMME: 'Programme d’aide ou projet', PARTNER: 'Partenaire de la campagne', OTHER: 'Autre organisme' };

export const PURPOSES = ['FOLLOWUP', 'EVALUATION', 'SUPPORT', 'FUNDING'] as const;
export type Purpose = (typeof PURPOSES)[number];
export const PURPOSE_LABEL: Record<Purpose, string> = { FOLLOWUP: 'Suivi du programme', EVALUATION: 'Évaluation et statistiques', SUPPORT: 'Accompagnement des entrepreneurs', FUNDING: 'Financement des entrepreneurs' };

export const LEVELS = ['AGGREGATE', 'INDIVIDUAL'] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_LABEL: Record<Level, string> = { AGGREGATE: 'Chiffres globaux seulement', INDIVIDUAL: 'Données par personne, seulement si elle dit oui' };

/** What may leave, person by person. Phone, ID numbers and documents are never in this list. */
export const SHARE_FIELDS = ['NAME', 'PLACE', 'ACTIVITY', 'STEP', 'AID'] as const;
export type ShareField = (typeof SHARE_FIELDS)[number];
export const SHARE_FIELD_LABEL: Record<ShareField, string> = { NAME: 'Nom et prénom', PLACE: 'Commune et ville', ACTIVITY: 'Secteur et activité', STEP: 'Étape du dossier', AID: 'Aide accordée' };
export const NEVER_SHARED = 'Le téléphone, les numéros de pièce d’identité et les documents ne sont jamais partagés.';

export type AgreementStatus = 'PROPOSED' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN' | 'REVOKED';
export type AgreementState = 'PROPOSED' | 'ACTIVE' | 'NOT_STARTED' | 'EXPIRED' | 'REJECTED' | 'WITHDRAWN' | 'REVOKED';
export const STATE_LABEL: Record<AgreementState, string> = { PROPOSED: 'À valider par Legalis Africa', ACTIVE: 'En cours', NOT_STARTED: 'Validé, pas encore commencé', EXPIRED: 'Terminé', REJECTED: 'Refusé', WITHDRAWN: 'Retiré', REVOKED: 'Arrêté' };

export type AgreementInput = {
  campaignId: string; recipientName: string; recipientKind: string; purpose: string; level: string; fields: string[];
  startsOn: string; endsOn: string; reference: string; note?: string | undefined;
};

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const days = (a: string, b: string) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
export const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

/** First problem of a proposed agreement, or '' when it can be sent for validation. */
export function agreementError(a: AgreementInput, day = today()): string {
  const name = (a.recipientName ?? '').trim();
  if (name.length < 2 || name.length > 160) return 'Écris le nom de l’organisme qui reçoit les données.';
  if (!RECIPIENT_KINDS.includes(a.recipientKind as RecipientKind)) return 'Choisis le type d’organisme.';
  if (!PURPOSES.includes(a.purpose as Purpose)) return 'Choisis à quoi serviront les données.';
  if (!LEVELS.includes(a.level as Level)) return 'Choisis ce qui est partagé.';
  const fields = a.fields ?? [];
  if (fields.some(f => !SHARE_FIELDS.includes(f as ShareField)) || new Set(fields).size !== fields.length) return 'Information à partager inconnue.';
  if (a.level === 'INDIVIDUAL' && fields.length === 0) return 'Coche au moins une information à partager par personne.';
  if (a.level === 'AGGREGATE' && fields.length > 0) return 'Avec les chiffres globaux, aucune information par personne n’est partagée.';
  if (!DATE.test(a.startsOn ?? '') || !DATE.test(a.endsOn ?? '') || Number.isNaN(Date.parse(a.startsOn)) || Number.isNaN(Date.parse(a.endsOn))) return 'Indique la date de début et la date de fin.';
  if (days(a.startsOn, a.endsOn) < 1) return 'La date de fin doit venir après la date de début.';
  if (days(day, a.endsOn) < 0) return 'La date de fin est déjà passée.';
  if (days(a.startsOn, a.endsOn) > MAX_AGREEMENT_DAYS) return 'Un accord dure au plus 2 ans. Il pourra être renouvelé.';
  const ref = (a.reference ?? '').trim();
  if (ref.length < 2 || ref.length > 120) return 'Écris la référence de la convention signée avec cet organisme.';
  if ((a.note ?? '').length > 1000) return 'La note est trop longue.';
  return '';
}

/** Effective state today: a validated agreement shares only between its dates and until it is stopped. */
export function agreementState(a: { status: AgreementStatus; startsOn: string; endsOn: string }, day = today()): AgreementState {
  if (a.status !== 'APPROVED') return a.status;
  if (day < a.startsOn) return 'NOT_STARTED';
  if (day > a.endsOn) return 'EXPIRED';
  return 'ACTIVE';
}
export const sharingAllowed = (s: AgreementState) => s === 'ACTIVE';

/** Allowed status changes (also enforced by a database trigger). */
export function transitionError(from: AgreementStatus, to: AgreementStatus): string {
  const ok = (from === 'PROPOSED' && (to === 'APPROVED' || to === 'REJECTED' || to === 'WITHDRAWN')) || (from === 'APPROVED' && to === 'REVOKED');
  return ok ? '' : from === 'REVOKED' ? 'Cet accord est déjà arrêté.' : 'Cet accord a déjà changé. Actualise.';
}

const frDay = (iso: string) => { const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; };
/** Exact sentence read to the person before recording their "yes" (stored with the consent). */
export function consentText(a: { recipientName: string; purpose: Purpose; fields: ShareField[]; endsOn: string }, organization: string): string {
  const what = a.fields.map(f => SHARE_FIELD_LABEL[f].toLowerCase()).join(', ');
  return `J’accepte que ${organization} transmette les informations suivantes me concernant à ${a.recipientName.trim()} : ${what}. Ce sera seulement pour : ${PURPOSE_LABEL[a.purpose].toLowerCase()}, jusqu’au ${frDay(a.endsOn)}. Je peux retirer mon accord quand je veux.`;
}

export type ConsentEvent = { granted: boolean; seq: number; at: string };
/** Latest choice of the person for one agreement wins; no event = no consent. */
export const consentGranted = (events: readonly ConsentEvent[]) => [...events].sort((x, y) => y.seq - x.seq)[0]?.granted === true;

export function consentStepError(o: { grant: boolean; current: boolean; personSaidYes: boolean; state: AgreementState; level: Level }): string {
  if (o.level !== 'INDIVIDUAL') return 'Cet accord ne partage que des chiffres globaux : aucun accord personnel n’est demandé.';
  if (o.grant) {
    if (!sharingAllowed(o.state)) return 'Cet accord n’est pas en cours : on ne peut plus recueillir d’accord.';
    if (!o.personSaidYes) return 'La personne doit dire oui elle-même. Sans son oui, rien n’est partagé.';
    if (o.current) return 'La personne a déjà dit oui.';
    return '';
  }
  return o.current ? '' : 'Il n’y a pas d’accord à retirer.';
}

// ---------- Fichiers partagés ----------
export type ShareRow = { id: string; reference: string; firstName: string; lastName: string; commune: string; city: string; sector: string; trade: string; step: string; aid: number };

const masked = (n: number, k = SMALL_COUNT) => (n > 0 && n < k ? `< ${k}` : String(n));
/** Shown in place of a count that would let a masked one be worked out from the total. */
export const HIDDEN_COUNT = 'Masqué';
/**
 * One breakdown of a known total. Counts from 1 to k-1 are masked, and the smallest other counts are hidden too
 * until what is hidden leaves several possible answers for every masked count (« total − the shown ones » must
 * not give one back). When even hiding everything is not enough, no row says which group is small.
 * Cahier cybersécurité C10.04, cahier GUDE-PME T20 : aucun effectif déductible.
 */
export function maskBreakdown(cells: readonly [string, number][], k = SMALL_COUNT): [string, string][] {
  const small = (n: number) => n > 0 && n < k;
  const smalls = cells.filter(([, n]) => small(n));
  if (!smalls.length) return cells.map(([name, n]) => [name, String(n)]);
  const others = cells.map(([, n], i) => ({ n, i })).filter(c => c.n >= k).sort((x, y) => x.n - y.n || x.i - y.i);
  const extra = new Set<number>();
  let hidden = smalls.reduce((t, [, n]) => t + n, 0);
  // Marge : ce qui reste à répartir une fois chaque groupe caché ramené à son minimum (1 ou k).
  // Il faut au moins deux groupes cachés, sinon le seul caché se lit par soustraction.
  const enough = () => smalls.length + extra.size >= 2 && hidden - k * extra.size - smalls.length >= Math.ceil(k / 2);
  for (const c of others) { if (enough()) break; extra.add(c.i); hidden += c.n; }
  const blur = !enough();
  return cells.map(([name, n], i) => [name, n === 0 ? '0' : small(n) ? (blur ? HIDDEN_COUNT : `< ${k}`) : extra.has(i) ? HIDDEN_COUNT : String(n)]);
}
/** Figures of the campaign by step, sector and commune; any count between 1 and 9 is masked, and no masked count can be deduced. */
export function aggregateTable(rows: readonly ShareRow[], label: { step: (s: string) => string; sector: (s: string) => string }, k = SMALL_COUNT): string[][] {
  const out: string[][] = [['Entrepreneurs recensés', 'Total', masked(rows.length, k)]];
  const group = (title: string, key: (r: ShareRow) => string) => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(key(r) || 'Non renseigné', (m.get(key(r) || 'Non renseigné') ?? 0) + 1);
    // Par nom, jamais par nombre : la place d'une ligne ne doit rien dire d'un nombre masqué.
    const cells = [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    for (const [name, shown] of maskBreakdown(cells, k)) out.push([title, name, shown]);
  };
  group('Étape', r => label.step(r.step));
  group('Secteur', r => label.sector(r.sector));
  group('Commune', r => r.commune);
  const helped = rows.filter(r => r.aid > 0).length;
  const [aid] = maskBreakdown([['Bénéficiaires', helped], ['Sans aide', rows.length - helped]], k);
  out.push(['Aide accordée', 'Bénéficiaires', aid?.[1] ?? masked(helped, k)]);
  return out;
}

/** One line per person who said yes, with only the agreed information (the reference is always there). */
export function individualTable(rows: readonly ShareRow[], fields: readonly ShareField[], consented: ReadonlySet<string>, label: { step: (s: string) => string; sector: (s: string) => string }): { header: string[]; lines: string[][] } {
  const header = ['Référence'];
  if (fields.includes('NAME')) header.push('Prénom', 'Nom');
  if (fields.includes('PLACE')) header.push('Commune', 'Ville');
  if (fields.includes('ACTIVITY')) header.push('Secteur', 'Activité');
  if (fields.includes('STEP')) header.push('Étape');
  if (fields.includes('AID')) header.push('Aide accordée (FCFA)');
  const lines = rows.filter(r => consented.has(r.id)).map(r => {
    const l = [r.reference];
    if (fields.includes('NAME')) l.push(r.firstName, r.lastName);
    if (fields.includes('PLACE')) l.push(r.commune, r.city);
    if (fields.includes('ACTIVITY')) l.push(label.sector(r.sector), r.trade);
    if (fields.includes('STEP')) l.push(label.step(r.step));
    if (fields.includes('AID')) l.push(String(r.aid));
    return l;
  });
  return { header, lines };
}
