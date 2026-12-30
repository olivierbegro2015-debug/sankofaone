import type { Rates } from './countryPresentation';

let cache: { at: number; value: Rates } | null = null;
/** Taux du jour publiés (base EUR), mis en cache 12 h ; uniquement pour des équivalents indicatifs. */
export async function fetchRates(): Promise<Rates | null> {
  if (cache && Date.now() - cache.at < 12 * 36e5) return cache.value;
  try {
    const res = await fetch('https://open.er-api.com/v6/latest/EUR', { signal: AbortSignal.timeout(5000) });
    const body = await res.json() as { result?: string; rates?: Record<string, number>; time_last_update_utc?: string };
    if (body.result !== 'success' || !body.rates) return cache?.value ?? null;
    cache = { at: Date.now(), value: { perEur: body.rates, date: body.time_last_update_utc ?? '' } };
    return cache.value;
  } catch { return cache?.value ?? null; }
}
