import { useEffect, useState } from 'react';
import { countryPack } from './countries';
import { appLang } from './appI18n';
import { FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, payableTariff, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';

/** Prices in the business country's currency (never FCFA outside the CFA zones), with the daily rate when needed. */
export function usePriceFmt(country: string): { fmt: (n: number) => string; rates: Rates | null } {
  const [rates, setRates] = useState<Rates | null>(null);
  const currency = countryPack(country)?.currency ?? 'XOF';
  useEffect(() => { if (!FIXED_PEGS_PER_EUR[currency]) void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE)); }, [currency]);
  return { fmt: n => payableTariff(country, n, appLang(), rates), rates };
}
