// Private reads run only inside sankofaApi. No private result is sent back to a linked phone.
import type { EngineContext } from './engineContext.server';
import type { Business, Workspace } from './types';
import type { WaDraft } from './whatsappNative';
import { WA_READ_VIEWS, type WaReadResult } from './whatsappParity';
import { fail } from './engineBase.server';
import { deadlines } from './insights';
type Handle = (method: string, path: string, body: unknown) => Promise<unknown>;
const short = (v: unknown) => typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v).slice(0, 500) : '—';
export async function readWhatsAppWorkspace(ctx: EngineContext, d: WaDraft, business: Business, handle: Handle): Promise<WaReadResult> {
  const view = String(d.values['readView']);
  const viewTitle = WA_READ_VIEWS[String(d.values['readGroup'])]?.[view]; if (!viewTitle) fail(400, 'INVALID_INPUT', 'Information inconnue.');
  const title = `${viewTitle} — ${business.name}`;
  const base = `/v2/businesses/${business.id}`;
  let rows: WaReadResult['rows'] = [];
  let note = 'Données lues dans ton espace sécurisé, jamais envoyées dans la conversation WhatsApp. Les listes affichent au plus 30 éléments.';
  if (view === 'CASH') {
    const book = await handle('GET', `${base}/activity-book`, {}) as { totals: Record<string, unknown>; currency: string };
    const labels: Record<string, string> = { resourcesCash: 'Argent reçu en espèces', resourcesOther: 'Argent reçu autrement', uses: 'Dépenses enregistrées', net: 'Recettes moins dépenses' };
    rows = Object.entries(book.totals).map(([key, v]) => ({ label: labels[key] ?? key, value: `${short(v)} ${short(book.currency)}` }));
    note += ' Le solde des mouvements enregistrés n’est ni un bénéfice fiscal ni un solde bancaire certifié.';
  } else if (['INVOICES', 'DEADLINES', 'FORMALIZATIONS', 'DOCUMENTS', 'CONTRACTS', 'REGISTRY', 'FINANCING'].includes(view)) {
    // Reuses the member-scoped workspace read, with exactly the same read permissions as the Web.
    const w = await handle('GET', `${base}/workspace`, {}) as Workspace;
    if (view === 'DOCUMENTS') rows = w.documents.slice(0, 30).map(r => ({ label: r.name, value: `${r.category} · v${r.version}` }));
    else if (view === 'DEADLINES') rows = deadlines(w.records).slice(0, 30).map(r => ({ label: r.title, value: `${r.dueDate} · ${r.status}` }));
    else {
      const kinds: Record<string, string[]> = { INVOICES: ['invoices'], FORMALIZATIONS: ['formalizations'], CONTRACTS: ['contracts'], REGISTRY: ['registry'], FINANCING: ['financing', 'opportunities'] };
      rows = w.records.filter(r => kinds[view]?.includes(r.kind)).slice(0, 30).map(r => ({ label: r.title, value: r.status }));
    }
  } else if (view === 'FISCAL') {
    const r = await handle('GET', `${base}/tax-profile`, {}) as Record<string, unknown> | null;
    if (r) rows = ['taxpayerId', 'regime', 'center', 'status', 'effectiveOn'].filter(k => r[k] !== undefined).map(k => ({ label: k, value: short(r[k]) }));
    note += ' Aucun montant d’impôt ni validation administrative n’est inventé.';
  } else if (view === 'SUBSCRIPTION') {
    const r = await handle('GET', `${base}/subscription`, {}) as Record<string, unknown>;
    const status = r['status'] && typeof r['status'] === 'object' ? r['status'] as Record<string, unknown> : r;
    rows = ['state', 'plan', 'endAt', 'daysLeft'].filter(k => status[k] !== undefined).map(k => ({ label: k, value: short(status[k]) }));
  } else if (view === 'EXPORT') {
    const result = await handle('GET', `${base}/export`, {});
    return { kind: 'wa-read', title, rows: [], note: 'Export privé de cette entreprise. Il contient les données et références documentaires, pas les fichiers du coffre.', download: { filename: 'sankofa-one-entreprise.json', content: JSON.stringify(result, null, 2) } };
  } else {
    const paths: Record<string, string> = { CHANGES: '/changes', WATCH: '/legal-watch', APPOINTMENTS: '/appointments', TRAVEL: '/travel', PRODUCTS: '/products', MARKETPLACE: '/marketplace', ORDERS: '/orders', CONNECTIONS: '/api-grants', NOTIFICATIONS: '/v2/notifications' };
    const suffix = paths[view]; if (!suffix) fail(400, 'INVALID_INPUT', 'Lecture inconnue.');
    const result = await handle('GET', suffix.startsWith('/v2/') ? suffix : base + suffix, {});
    const list = Array.isArray(result) ? result : result && typeof result === 'object' && Array.isArray((result as Record<string, unknown>)['grants']) ? (result as { grants: unknown[] }).grants : [];
    rows = list.slice(0, 30).filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object')).map(r => {
      const app = r['app'] && typeof r['app'] === 'object' ? r['app'] as Record<string, unknown> : {};
      return { label: short(r['title'] ?? r['name'] ?? r['topic'] ?? r['origin'] ?? app['name']), value: short(r['status'] ?? r['state'] ?? app['status'] ?? r['description'] ?? r['body'] ?? r['destination'] ?? r['publishedOn']) };
    });
  }
  // Defense-in-depth: private reads are never a reason to change the phone linkage or write its state.
  void ctx;
  return { kind: 'wa-read', title, rows, note };
}