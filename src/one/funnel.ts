// V5.1 § 12 — deterministic funnel KPIs for the management dashboard. Test rows are excluded, PENDING payments
// never count as paid, APPROVED never counts as registered: only OFFICIAL_PROOF_RECORDED does.
export const FUNNEL_VERSION = 'V51-KPI-2026-11';

export type FunnelEvent = { correlation_id: string; event: string; channel: string; country: string | null; intent: string | null; is_test: boolean };
export type FunnelBusiness = { id: string; country: string; initial_intent: string | null; onboarding_channel: string | null; is_test: boolean; created_at: string };
export type FunnelRecord = { business_id: string; status: string };
export type FunnelPayment = { business_id: string; product: string; status: string };

const SUBMITTED = ['IN_REVIEW', 'APPROVED', 'PREPARED', 'DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'];
const DEPOSITED = ['DEPOSIT_REPORTED', 'OFFICIAL_PROOF_RECORDED'];
const rate = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);

export type Stage = { id: string; label: string; count: number };
export type FunnelReport = {
  version: string; stages: Stage[];
  rates: { id: string; label: string; value: number | null }[];
  byCountry: { key: string; diagnostics: number; businesses: number; dossiers: number; paid: number; registered: number }[];
  byChannel: { key: string; diagnostics: number; businesses: number }[];
  byIntent: { key: string; selected: number; businesses: number }[];
  excludedTests: number;
};

export function funnelReport(input: { events: FunnelEvent[]; businesses: FunnelBusiness[]; formalizations: FunnelRecord[]; payments: FunnelPayment[] }): FunnelReport {
  const events = input.events.filter(e => !e.is_test);
  const biz = input.businesses.filter(b => !b.is_test);
  const live = new Set(biz.map(b => b.id));
  const excludedTests = input.events.length - events.length + input.businesses.length - biz.length;
  const uniq = (ev: string, f: (e: FunnelEvent) => boolean = () => true) => new Set(events.filter(e => e.event === ev && f(e)).map(e => e.correlation_id)).size;
  const forms = input.formalizations.filter(r => live.has(r.business_id));
  const withForm = new Set(forms.map(r => r.business_id));
  const submitted = new Set(forms.filter(r => SUBMITTED.includes(r.status)).map(r => r.business_id));
  const deposited = new Set(forms.filter(r => DEPOSITED.includes(r.status)).map(r => r.business_id));
  const registered = new Set(forms.filter(r => r.status === 'OFFICIAL_PROOF_RECORDED').map(r => r.business_id));
  const paid = new Set(input.payments.filter(p => p.status === 'PAID' && live.has(p.business_id) && p.product !== 'TPE' && p.product !== 'PME').map(p => p.business_id));
  const subscribed = new Set(input.payments.filter(p => p.status === 'PAID' && live.has(p.business_id) && (p.product === 'TPE' || p.product === 'PME')).map(p => p.business_id));
  const diagnostics = uniq('diagnostic_completed');
  const accounts = uniq('one_id_created');
  const informal = uniq('diagnostic_completed', e => e.intent === 'ALREADY_OPERATING');
  const stages: Stage[] = [
    { id: 'landing', label: 'Visites de l’accueil', count: uniq('landing_viewed') },
    { id: 'intent', label: 'Intention choisie', count: uniq('intent_selected') },
    { id: 'informal', label: 'Prospects informels qualifiés', count: informal },
    { id: 'diagnostic', label: 'Diagnostics terminés', count: diagnostics },
    { id: 'quote', label: 'Devis consultés', count: uniq('quote_viewed') },
    { id: 'account', label: 'Comptes ONE ID créés', count: accounts },
    { id: 'business', label: 'Activités enregistrées', count: biz.length },
    { id: 'dossier', label: 'Dossiers de formalisation', count: withForm.size },
    { id: 'submitted', label: 'Dossiers envoyés', count: submitted.size },
    { id: 'paid', label: 'Dossiers payés', count: paid.size },
    { id: 'deposited', label: 'Dossiers déposés', count: deposited.size },
    { id: 'registered', label: 'Immatriculations prouvées', count: registered.size },
    { id: 'subscribed', label: 'Abonnés', count: subscribed.size },
  ];
  const rates = [
    { id: 'diag_account', label: 'Diagnostic → compte', value: rate(accounts, diagnostics) },
    { id: 'account_dossier', label: 'Compte → dossier', value: rate(withForm.size, biz.length) },
    { id: 'dossier_paid', label: 'Dossier → payant', value: rate(paid.size, submitted.size) },
    { id: 'proof', label: 'Immatriculation prouvée / dossiers déposés', value: rate(registered.size, deposited.size) },
    { id: 'subscription', label: 'Immatriculées → abonnées', value: rate([...registered].filter(b => subscribed.has(b)).length, registered.size) },
  ];
  const countries = new Set([...events.map(e => e.country).filter((c): c is string => Boolean(c)), ...biz.map(b => b.country)]);
  const byCountry = [...countries].map(key => {
    const ids = new Set(biz.filter(b => b.country === key).map(b => b.id));
    const n = (s: Set<string>) => [...s].filter(b => ids.has(b)).length;
    return { key, diagnostics: uniq('diagnostic_completed', e => e.country === key), businesses: ids.size, dossiers: n(withForm), paid: n(paid), registered: n(registered) };
  }).sort((a, b) => b.diagnostics + b.businesses - (a.diagnostics + a.businesses));
  const channels = new Set([...events.map(e => e.channel), ...biz.map(b => b.onboarding_channel ?? 'non renseigné')]);
  const byChannel = [...channels].map(key => ({ key, diagnostics: uniq('diagnostic_completed', e => e.channel === key), businesses: biz.filter(b => (b.onboarding_channel ?? 'non renseigné') === key).length }));
  const byIntent = ['ALREADY_OPERATING', 'NEW_ACTIVITY', 'ALREADY_REGISTERED', 'non renseigné'].map(key => ({
    key, selected: key === 'non renseigné' ? 0 : uniq('intent_selected', e => e.intent === key),
    businesses: biz.filter(b => (b.initial_intent ?? 'non renseigné') === key).length,
  }));
  return { version: FUNNEL_VERSION, stages, rates, byCountry, byChannel, byIntent, excludedTests };
}
