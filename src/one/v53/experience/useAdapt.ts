// Browser hook: reads the personalization consent once and evaluates the ADAPT rules for the active business.
// Any failure keeps the standard experience. The resume frequency cap is kept per device and per account.
import { useEffect, useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { FEATURES } from '../../featureFlags';
import { COUNTRIES } from '../../countries';
import type { Business, RecordItem } from '../../types';
import { adapt, type AdaptOutput } from '../behavior/adapt';
import { getUxPreferences } from '../v53.functions';

const capKey = (userId: string) => `sankofa.adapt.resume.${userId}`;
// Several tiles mount together: one shared read in flight per account instead of one per tile.
const inflight = new Map<string, Promise<{ personalization: boolean }>>();
const DAY = 864e5;

export function useAdapt(userId: string, business: Business | undefined, formalization: RecordItem | undefined): AdaptOutput & { markResumeShown: () => void } {
  const read = useServerFn(getUxPreferences);
  const [consent, setConsent] = useState(false);
  const [lastShown, setLastShown] = useState<number | null>(null);
  useEffect(() => {
    if (!FEATURES.v53_adapt) return;
    let live = true;
    let p = inflight.get(userId);
    if (!p) { p = read().finally(() => inflight.delete(userId)); inflight.set(userId, p); }
    void p.then(r => { if (live) setConsent(r.personalization); }).catch(() => {});
    try { const v = Number(localStorage.getItem(capKey(userId))); if (v) setLastShown(v); } catch { /* private mode */ }
    return () => { live = false; };
  }, [userId]);
  const out = useMemo(() => {
    const updated = formalization?.updatedAt ? new Date(formalization.updatedAt).getTime() : null;
    return adapt({
      enabled: FEATURES.v53_adapt, consent,
      intent: business?.initialIntent ?? null,
      countryActive: Boolean(business && COUNTRIES.some(c => c.code === business.country)),
      formStatus: formalization?.status ?? null,
      draftIdleDays: updated ? Math.floor((Date.now() - updated) / DAY) : null,
      officialProof: formalization?.status === 'OFFICIAL_PROOF_RECORDED',
      lastResumeShownDaysAgo: lastShown ? Math.floor((Date.now() - lastShown) / DAY) : null,
    });
  }, [consent, business, formalization, lastShown]);
  const markResumeShown = () => { const now = Date.now(); try { localStorage.setItem(capKey(userId), String(now)); } catch { /* ignore */ } setLastShown(now); };
  return { ...out, markResumeShown };
}
