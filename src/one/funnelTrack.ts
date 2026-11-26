// Browser-only funnel tracking (V5.1 § 11): one random journey id per device, PII-free events, deduplicated
// by the database (one row per journey and event). Failures are silent and never block the user.
import { supabase } from '@/integrations/supabase/client';
import { attributionFrom, sanitizeIntake, type Intake } from './intake';
import { keepFirstCampaign } from './campaigns';
import { FEATURES } from './featureFlags';
import { safeExtra, type ClientUxEvent } from './v53/analytics/events';

const KEY = 'sankofa.intake';
type ClientEvent = 'landing_viewed' | 'intent_selected' | 'diagnostic_started' | 'diagnostic_completed' | 'quote_viewed' | 'one_id_created' | ClientUxEvent;

const isTest = () => /^(localhost|127\.)|id-preview--|lovableproject\.com$/.test(window.location.hostname);
const channel = (): Intake['channel'] => ((window as unknown as { Capacitor?: unknown }).Capacitor ? 'mobile' : 'web');

/** Current intake (created on first call, attribution read from the URL). */
export function readIntake(): Intake {
  let current: Intake | null = null;
  try { current = sanitizeIntake(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { /* ignore */ }
  if (!current) current = { correlationId: crypto.randomUUID(), channel: channel() };
  const { campaign: incoming, ...attr } = attributionFrom(window.location.search);
  // La première campagne vue reste retenue 30 jours (choix d'Olivier) ; ensuite une nouvelle peut la remplacer.
  const first = keepFirstCampaign(current, incoming, Date.now());
  const { campaign: _c, campaignAt: _a, campaignSent: _s, ...rest } = current;
  const next: Intake = { ...rest, ...attr, ...first, ...(first.campaign && first.campaign === current.campaign && current.campaignSent ? { campaignSent: true } : {}) };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* private mode */ }
  return next;
}
export function updateIntake(patch: Partial<Intake>): Intake {
  const next = sanitizeIntake({ ...readIntake(), ...patch }) ?? readIntake();
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ }
  return next;
}
/** After the business is created, the next journey starts fresh (a new business needs a new id). */
export function clearIntake(): void { try { localStorage.removeItem(KEY); } catch { /* ignore */ } }

export function track(event: ClientEvent, extra: { country?: string; ruleset?: string } = {}): void {
  try {
    const i = readIntake();
    const country = extra.country ?? i.country, ruleset = extra.ruleset ?? i.ruleset;
    void (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        await supabase.rpc('record_funnel_event', {
          _correlation_id: i.correlationId, _event: event, _channel: i.channel, _is_test: isTest(),
          ...(country ? { _country: country } : {}), ...(i.intent ? { _intent: i.intent } : {}), ...(ruleset ? { _ruleset_version: ruleset } : {}),
        });
        return;
      }
      // Visitors without an account: server-side, rate limited per origin.
      const { recordPublicFunnelEvent } = await import('./funnelPublic.functions');
      await recordPublicFunnelEvent({ data: { correlationId: i.correlationId, event, channel: i.channel, isTest: isTest(),
        ...(country ? { country } : {}), ...(i.intent ? { intent: i.intent } : {}), ...(ruleset ? { ruleset } : {}) } });
    })().then(() => {}, () => {});
  } catch { /* never block */ }
}

/** V5.3 UX event (cahier § 9.2): same PII-free pipeline, extra values checked by safeExtra. */
export function trackUx(event: ClientUxEvent, extra: { country?: string; ruleset?: string } = {}): void {
  if (!FEATURES.v53_ux_events) return;
  try { track(event, safeExtra(extra)); } catch { /* a rejected value is simply not sent */ }
}
