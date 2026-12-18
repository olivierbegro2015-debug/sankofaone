// V5.2 § 5 — PreCheck: deterministic, versioned checks of a formalization dossier before it is sent for review.
// Browser-safe: the same rules run on screen and in the engine. Its result is an internal Sankofa control only:
// it never means the CEPICI or any authority accepted, validated or registered anything (V52-006, AT-03).
import { expressPieces, linkedDocument, PROJECT_FIELDS, submitBlockers } from '../v5/express';
import { countryPack } from '../countries';
import { associatesError, MULTI_ASSOCIATE_FORMS, needsContributionAuditor, parseAssociates } from '../associates';
import { regulatedRequirements } from '../regulatedActivities';
import type { DocumentItem, RecordItem } from '../types';

export const PRECHECK_VERSION = 'PRECHECK-2026-11-27';
export type Severity = 'BLOCKER' | 'MAJOR' | 'MINOR' | 'INFO';
export type PrecheckState = 'DRAFT' | 'INCOMPLETE' | 'REVIEW_REQUIRED' | 'READY_INTERNAL' | 'BLOCKED';
/** zone: OK = satisfied, FIX = to correct by the client, MANUAL = to be checked by a person. */
export type Anomaly = { ruleId: string; severity: Severity; zone: 'FIX' | 'MANUAL'; field: string; message: string; fix: string; source?: string; missing?: boolean };
export type PrecheckResult = { version: string; state: PrecheckState; anomalies: Anomaly[]; satisfied: string[] };

export const STATE_LABEL: Record<PrecheckState, string> = {
  DRAFT: 'Brouillon', INCOMPLETE: 'Incomplet', REVIEW_REQUIRED: 'À revoir', READY_INTERNAL: 'Prêt à transmettre (contrôle interne Sankofa)', BLOCKED: 'Bloqué',
};
export const SEVERITY_LABEL: Record<Severity, string> = { BLOCKER: 'Bloquant', MAJOR: 'Majeur', MINOR: 'Mineur', INFO: 'Information' };
/** Shown with every result. */
export const PRECHECK_NOTICE = 'Ce contrôle est réalisé par SANKOFA. Il ne vaut ni validation, ni acceptation, ni agrément du guichet officiel ou d’une autre autorité.';
/** Words a PreCheck result must never contain (AT-03). */
export const FORBIDDEN_WORDING = /valid[ée]+ (par le )?CEPICI|dossier validé CEPICI|dépôt effectué|acte officiel reçu|nom disponible|agréé par|homologu/i;

const filled = (v: unknown) => typeof v === 'string' && v.trim().length > 0;
const FIELD_LABEL: Record<string, string> = { companyName: 'Nom de l’entreprise', activity: 'Activité', address: 'Adresse du siège', manager: 'Dirigeant' };

/** Counted by the engine (never by the browser): same company name in the same country, other open dossiers of this company. */
export type DuplicateSignals = { sameNameElsewhere: number; otherOpenDossiers: number };
export type PrecheckInput = { record: RecordItem | undefined; businessLegalForm: string; country: string; documents: DocumentItem[]; actorRole?: string; today?: string; duplicates?: DuplicateSignals };
/** Name comparison key: case, accents, punctuation and legal-form words are ignored. */
export function companyNameKey(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/\b(sarlu?|sasu?|sa|ei|snc|scs|gie|scoops?|ets|etablissements?|societe|ste|entreprise)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

export function runPrecheck({ record, businessLegalForm, country, documents, actorRole = 'OWNER', today = new Date().toISOString().slice(0, 10), duplicates }: PrecheckInput): PrecheckResult {
  const anomalies: Anomaly[] = [];
  const satisfied: string[] = [];
  if (!record) return { version: PRECHECK_VERSION, state: 'DRAFT', anomalies, satisfied };
  const d = record.data;
  const add = (a: Anomaly) => anomalies.push(a);

  // Acting for someone else without a mandate blocks any transmission (§ 5.2 BLOCKER).
  if (actorRole !== 'OWNER') add({ ruleId: 'PC-MANDATE-01', severity: 'BLOCKER', zone: 'FIX', field: 'mandate', message: 'Ce dossier est préparé par une personne qui n’est pas le dirigeant.', fix: 'Le dirigeant doit lui-même confirmer l’envoi, ou fournir un mandat écrit vérifié par l’équipe.' });

  for (const k of PROJECT_FIELDS) {
    if (filled(d[k])) satisfied.push(FIELD_LABEL[k]!);
    else add({ ruleId: `PC-FIELD-${k}`, severity: 'MAJOR', zone: 'FIX', field: k, message: `${FIELD_LABEL[k]} non renseigné.`, fix: `Complète « ${FIELD_LABEL[k]} ».`, missing: true });
  }
  if (filled(d['manager'])) satisfied.push(FIELD_LABEL['manager']!);
  else add({ ruleId: 'PC-FIELD-manager', severity: 'MAJOR', zone: 'FIX', field: 'manager', message: 'Dirigeant non indiqué.', fix: 'Indique le nom du dirigeant tel qu’il figure sur sa pièce d’identité.', missing: true });

  if (d['legalForm'] !== businessLegalForm) add({ ruleId: 'PC-FORM-01', severity: 'MAJOR', zone: 'FIX', field: 'legalForm', message: d['legalForm'] ? 'La forme juridique du dossier diffère de celle de l’entreprise.' : 'Forme juridique du dossier non choisie.', fix: 'Choisis la même forme juridique que celle de ton entreprise.', missing: true });

  const pieces = expressPieces(country, businessLegalForm, d, documents);
  for (const p of pieces) {
    if (p.status === 'PROVIDED') { satisfied.push(p.label); continue; }
    if (p.status === 'TO_PROVIDE') add({ ruleId: `PC-PIECE-${p.key}`, severity: 'MAJOR', zone: 'FIX', field: p.key, message: `${p.label} manquante.`, fix: p.detail ? `Ajoute : ${p.detail}.` : `Ajoute ${p.label.toLowerCase()} dans tes documents.`, missing: true });
    else if (p.status === 'TO_CONFIRM') add({ ruleId: `PC-CONFIRM-${p.key}`, severity: 'MINOR', zone: 'MANUAL', field: p.key, message: `${p.label} : à confirmer.`, fix: p.detail ?? 'L’équipe confirme si cette pièce est demandée pour ton dossier.' });
  }

  // Engine submission rules stay the reference: anything they refuse is missing here too.
  // (fields, form and pieces are covered above; the personal phone rule of the entreprenant is added here).
  for (const b of submitBlockers(record, businessLegalForm, documents)) if (/téléphone/i.test(b)) add({ ruleId: 'PC-PHONE-01', severity: 'MAJOR', zone: 'FIX', field: 'contact', message: b, fix: b, missing: true });

  // Identity document validity, when a reading was confirmed.
  // Same field as the confirmed ID reading (IdentityScan) and the staff form: idExpiryDate.
  const expiry = d['idExpiryDate'];
  if (typeof expiry === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(expiry) && expiry < today) add({ ruleId: 'PC-ID-EXPIRED', severity: 'BLOCKER', zone: 'FIX', field: 'identityDocumentId', message: 'La pièce d’identité est expirée.', fix: 'Ajoute une pièce d’identité en cours de validité.' });

  // Same file used for two different pieces (V52-010): flagged, never deleted.
  const used = new Map<string, string[]>();
  for (const p of pieces) { const doc = linkedDocument(d, p.key, documents); if (doc) used.set(doc.checksum, [...(used.get(doc.checksum) ?? []), p.label]); }
  for (const [, labels] of used) if (labels.length > 1) add({ ruleId: 'PC-DOC-DUPLICATE', severity: 'MINOR', zone: 'FIX', field: 'documents', message: `Le même fichier est utilisé pour : ${labels.join(', ')}.`, fix: 'Vérifie que chaque pièce correspond au bon document. L’original reste conservé.' });

  // Données dont dépendent les actes générés : capital, associés et apports (contrôlées avant toute génération).
  const form = String(d['legalForm'] ?? businessLegalForm);
  const capital = Number(d['capital']) || undefined;
  const company = ['SARL', 'SARLU', 'SAS', 'SASU', 'SA'].includes(form);
  if (company && !capital) add({ ruleId: 'PC-CAPITAL-01', severity: 'MAJOR', zone: 'FIX', field: 'capital', message: 'Capital non indiqué : les statuts ne peuvent pas être remplis.', fix: 'Indique le montant du capital.', missing: true });
  if ((MULTI_ASSOCIATE_FORMS as readonly string[]).includes(form)) {
    const list = parseAssociates(d['associates']);
    const err = list ? associatesError(list, capital, Number(d['shareValue']) || undefined, form) : 'Ajoute les associés et leurs apports.';
    if (err) add({ ruleId: 'PC-ASSOC-01', severity: 'MAJOR', zone: 'FIX', field: 'associates', message: `Associés : ${err}`, fix: err, missing: !list });
    else if (capital && needsContributionAuditor(list!, capital, form)) add({ ruleId: 'PC-ASSOC-AUDITOR', severity: 'MINOR', zone: 'MANUAL', field: 'associates', message: 'Les biens apportés doivent être évalués par un commissaire aux apports.', fix: 'L’équipe t’aide à en désigner un avant la signature des statuts.' });
  }
  for (const r of regulatedRequirements(String(d['activity'] ?? ''), country, form)) {
    if (r.formError) add({ ruleId: `PC-REG-FORM-${r.category}`, severity: 'BLOCKER', zone: 'FIX', field: 'legalForm', message: r.formError, fix: 'Choisis la forme juridique imposée pour cette activité.' });
    add({ ruleId: `PC-REG-${r.category}`, severity: 'MINOR', zone: 'MANUAL', field: 'activity', message: `Activité réglementée (${r.label}) : pièces en plus.`, fix: r.pieces.join(' ; ') });
  }

  if (!countryPack(country)) add({ ruleId: 'PC-COUNTRY', severity: 'MAJOR', zone: 'MANUAL', field: 'country', message: 'Pays sans règles vérifiées dans SANKOFA ONE.', fix: 'Un juriste vérifie le dossier avant tout envoi.' });
  // Possible duplicates: never blocking (homonyms exist), always checked by a person before any filing.
  if (duplicates && duplicates.sameNameElsewhere > 0) add({ ruleId: 'PC-DUP-NAME', severity: 'MAJOR', zone: 'MANUAL', field: 'companyName', message: 'Une autre entreprise inscrite sur SANKOFA ONE dans ce pays porte un nom très proche.', fix: 'L’équipe vérifie qu’il ne s’agit pas d’un doublon avant le dépôt. Tu peux aussi choisir un nom plus distinctif.' });
  if (duplicates && duplicates.otherOpenDossiers > 0) add({ ruleId: 'PC-DUP-DOSSIER', severity: 'MAJOR', zone: 'MANUAL', field: 'dossier', message: 'Un autre dossier de création de cette entreprise est déjà en cours.', fix: 'L’équipe vérifie qu’un seul dossier est déposé. Tu peux annuler celui qui ne sert plus.' });
  add({ ruleId: 'PC-NAME-INFO', severity: 'INFO', zone: 'MANUAL', field: 'companyName', message: 'La disponibilité du nom n’est pas vérifiée par Sankofa.', fix: 'Seul le guichet officiel la confirme lors du dépôt.' });

  return { version: PRECHECK_VERSION, state: precheckState(anomalies, record), anomalies, satisfied };
}

export function precheckState(anomalies: Anomaly[], record: RecordItem): PrecheckState {
  if (anomalies.some(a => a.severity === 'BLOCKER')) return 'BLOCKED';
  const touched = PROJECT_FIELDS.some(k => filled(record.data[k]));
  if (!touched) return 'DRAFT';
  if (anomalies.some(a => a.missing)) return 'INCOMPLETE';
  if (anomalies.some(a => a.severity === 'MAJOR')) return 'REVIEW_REQUIRED';
  return 'READY_INTERNAL';
}

/** The engine refuses submission for review unless the PreCheck is ready (or only needs a manual check by the team). */
export const precheckAllowsSubmission = (state: PrecheckState) => state === 'READY_INTERNAL' || state === 'REVIEW_REQUIRED';
