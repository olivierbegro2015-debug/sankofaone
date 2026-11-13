// P16/P17 — Operator queue. Pure and deterministic: derives the queue from persisted statuses,
// country capabilities and recorded evidence. It never authorizes a filing nor changes a status.
import { countryCapability } from './countryCapability';

export type QueueBucket = 'TO_QUALIFY' | 'INCOMPLETE' | 'STANDARD_CHECK' | 'LEGAL_EXCEPTION' | 'READY_FOR_FILING' | 'DEPOSIT_DECLARED' | 'AWAITING_AUTHORITY' | 'PROOF_TO_VERIFY' | 'DONE';

export interface QueueInput {
  id: string;
  kind: string;
  status: string;
  updatedAt: string;
  data: Record<string, unknown>;
  business?: { country?: string | null } | null;
}

/** V5.1 § 8 queue labels (operational projections, never persisted statuses), in workflow order. */
export const BUCKET_LABEL: Record<QueueBucket, string> = {
  TO_QUALIFY: 'Nouveau à qualifier', INCOMPLETE: 'Pièces manquantes', STANDARD_CHECK: 'Contrôle automatique', LEGAL_EXCEPTION: 'Revue juridique',
  READY_FOR_FILING: 'Prêt au dépôt', DEPOSIT_DECLARED: 'Dépôt déclaré avec preuve', AWAITING_AUTHORITY: 'Attente autorité', PROOF_TO_VERIFY: 'Preuve à vérifier', DONE: 'Finalisé',
};
export const BUCKET_ORDER = Object.keys(BUCKET_LABEL) as QueueBucket[];
/** A declared filing stays « déclaré » for 48 h (receipt check), then counts as waiting for the authority. */
const DECLARED_WINDOW_MS = 48 * 3600 * 1000;

const filled = (v: unknown) => typeof v === 'string' ? v.trim() !== '' : v !== undefined && v !== null && v !== false;

/** Queue bucket of a record. A missing or unknown country is never defaulted to Côte d’Ivoire. */
export function classify(item: QueueInput, now = Date.now()): QueueBucket {
  if (item.status === 'OFFICIAL_PROOF_RECORDED') return 'DONE';
  if (item.status === 'INCOMPLETE' || item.status === 'DRAFT') return 'INCOMPLETE';
  const cap = countryCapability(item.business?.country ?? '');
  if (item.kind !== 'formalizations') return 'STANDARD_CHECK';
  if (!cap) return 'TO_QUALIFY';
  // Already registered company: the certificate goes straight to proof verification (no filing).
  if (item.status === 'IN_REVIEW' && item.data['origin'] === 'EXISTING_REGISTRATION') return 'PROOF_TO_VERIFY';
  if (item.status === 'IN_REVIEW') return cap.level === 'PILOT' ? 'STANDARD_CHECK' : 'LEGAL_EXCEPTION';
  if (item.status === 'APPROVED' || item.status === 'PREPARED') return 'READY_FOR_FILING';
  if (item.status === 'DEPOSIT_REPORTED') {
    if (filled(item.data['officialReference'])) return 'PROOF_TO_VERIFY';
    return now - new Date(item.updatedAt).getTime() < DECLARED_WINDOW_MS ? 'DEPOSIT_DECLARED' : 'AWAITING_AUTHORITY';
  }
  return 'TO_QUALIFY';
}

export interface QueueCounters { nouveaux: number; aControler: number; exceptions: number; preuves: number }

export function counters(items: QueueInput[]): QueueCounters {
  const b = items.map(classify);
  return {
    nouveaux: b.filter(x => x === 'TO_QUALIFY').length,
    aControler: b.filter(x => x === 'STANDARD_CHECK' || x === 'INCOMPLETE').length,
    exceptions: b.filter(x => x === 'LEGAL_EXCEPTION').length,
    preuves: b.filter(x => x === 'PROOF_TO_VERIFY' || x === 'AWAITING_AUTHORITY' || x === 'DEPOSIT_DECLARED').length,
  };
}

/** Priority from waiting time (days since the last update) and bucket. */
export function priority(item: QueueInput, now = Date.now()): 'Haute' | 'Normale' {
  const days = (now - new Date(item.updatedAt).getTime()) / 86_400_000;
  return classify(item) === 'LEGAL_EXCEPTION' || days > 3 ? 'Haute' : 'Normale';
}

export interface CheckItem { label: string; state: 'done' | 'now' | 'todo' }

/** P17 checklist. The filing is shown as done only with recorded deposit data. */
export function operatorChecklist(item: QueueInput): CheckItem[] {
  const reviewed = ['APPROVED', 'PREPARED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'].includes(item.status);
  const deposited = ['DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'].includes(item.status) && (filled(item.data['depositReference']) || filled(item.data['depositDate']));
  const proof = item.status === 'OFFICIAL_PROOF_RECORDED';
  const steps: [string, boolean][] = [
    ['Pièce d’identité contrôlée', reviewed],
    ['Activité et forme juridique cohérentes', reviewed],
    ['Documents générés et relus', reviewed],
    ['Dépôt auprès de l’autorité', deposited],
    ['Preuve officielle vérifiée', proof],
  ];
  const first = steps.findIndex(([, d]) => !d);
  return steps.map(([label, d], i) => ({ label, state: d ? 'done' : i === first ? 'now' : 'todo' }));
}

// ---- V6.0 lot P2 : file paginée côté serveur ----
// Le serveur lit une projection légère du périmètre (statut, pays, origine, référence officielle, date),
// classe chaque dossier avec classify(), calcule les compteurs sur tout le périmètre, puis ne renvoie qu'une page.
export const QUEUE_PAGE_SIZE = 20;
/** Au-delà, la file est tronquée (signalée à l'écran) plutôt que de charger un périmètre illimité. */
export const QUEUE_SCAN_LIMIT = 5000;
export type QueueFilter = QueueBucket | 'ACTIVE';
export interface QueueQuery { page: number; filter: QueueFilter; country: string | null; search: string }

/** Normalise les filtres non fiables reçus du navigateur. */
export function parseQueueQuery(input: unknown): QueueQuery {
  const o = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const page = Math.min(10_000, Math.max(1, Math.floor(Number(o['page'])) || 1));
  const f = o['filter'];
  const filter: QueueFilter = typeof f === 'string' && (BUCKET_ORDER as string[]).includes(f) ? f as QueueBucket : 'ACTIVE';
  const c = o['country'];
  const country = typeof c === 'string' && /^[A-Z]{2}$/.test(c) ? c : null;
  const search = typeof o['search'] === 'string' ? (o['search'] as string).trim().slice(0, 80) : '';
  return { page, filter, country, search };
}

export type QueueLight = QueueInput & { title: string; businessName: string };

/** Référence, titre ou entreprise contiennent le texte cherché (sans accents ni casse). */
export function queueMatches(item: Pick<QueueLight, 'id' | 'title' | 'businessName'>, search: string, reference: (id: string) => string) {
  const norm = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const term = norm(search.trim());
  if (!term) return true;
  return [reference(item.id), item.title, item.businessName].some(v => norm(v).includes(term));
}

/**
 * Page de la file : compteurs et étapes calculés sur tout le périmètre (après recherche), tri par date de mise à jour
 * décroissante puis identifiant, page découpée en dernier. Renvoie seulement les identifiants de la page.
 */
export function queuePage(items: QueueLight[], q: QueueQuery, reference: (id: string) => string, now = Date.now()) {
  const found = items.filter(i => queueMatches(i, q.search, reference));
  const sorted = [...found].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id));
  const withBucket = sorted.map(i => ({ id: i.id, bucket: classify(i, now) }));
  const buckets = Object.fromEntries(BUCKET_ORDER.map(b => [b, withBucket.filter(x => x.bucket === b).length])) as Record<QueueBucket, number>;
  const shown = withBucket.filter(x => q.filter === 'ACTIVE' ? x.bucket !== 'DONE' : x.bucket === q.filter);
  const pages = Math.max(1, Math.ceil(shown.length / QUEUE_PAGE_SIZE));
  const page = Math.min(q.page, pages);
  return {
    page, pageSize: QUEUE_PAGE_SIZE, total: shown.length,
    active: withBucket.filter(x => x.bucket !== 'DONE').length,
    buckets,
    counters: {
      nouveaux: buckets.TO_QUALIFY,
      aControler: buckets.STANDARD_CHECK + buckets.INCOMPLETE,
      exceptions: buckets.LEGAL_EXCEPTION,
      preuves: buckets.PROOF_TO_VERIFY + buckets.AWAITING_AUTHORITY + buckets.DEPOSIT_DECLARED,
    } satisfies QueueCounters,
    ids: shown.slice((page - 1) * QUEUE_PAGE_SIZE, page * QUEUE_PAGE_SIZE).map(x => x.id),
  };
}
