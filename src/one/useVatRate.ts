import { useEffect, useState } from 'react';
import { getVatRate } from './vat.functions';

const cache = new Map<string, number>();
/** Taux de TVA (points de base) du pays ; 0 tant qu'il n'est pas chargé ou réglé. Le montant payé est toujours recalculé par le serveur. */
export function useVatRate(country: string | null | undefined): number {
  const key = (country ?? '').toUpperCase();
  const [bp, setBp] = useState(() => cache.get(key) ?? 0);
  useEffect(() => {
    if (!/^[A-Z]{2}$/.test(key)) return;
    if (cache.has(key)) { setBp(cache.get(key)!); return; }
    let alive = true;
    getVatRate({ data: { country: key } }).then(r => { cache.set(key, r.rateBp); if (alive) setBp(r.rateBp); }).catch(() => {});
    return () => { alive = false; };
  }, [key]);
  return bp;
}
