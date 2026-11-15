// Lot A : lecture des interrupteurs côté serveur (cache court par instance) ; en cas d'erreur de lecture, valeur par défaut.
import { SWITCHES, switchState, type SwitchKey } from './switches';

type Db = { from: (t: string) => any };
let cache: { at: number; rows: { key: string; enabled: boolean }[] } | null = null;
const TTL_MS = 30_000;

export async function switchOn(db: Db, key: SwitchKey, nowMs = Date.now()): Promise<boolean> {
  if (!cache || nowMs - cache.at > TTL_MS) {
    const { data, error } = await db.from('feature_switches').select('key, enabled');
    if (error) return SWITCHES[key].default;
    cache = { at: nowMs, rows: (data ?? []) as { key: string; enabled: boolean }[] };
  }
  return switchState(cache.rows, key);
}

/** Après un changement par un administrateur : la prochaine lecture repart de la base. */
export const forgetSwitches = () => { cache = null; };
