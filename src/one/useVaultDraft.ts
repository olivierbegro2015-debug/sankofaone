import { useCallback, useEffect, useRef, useState } from 'react';
import { readFormDraft, saveFormDraft, unlockedFor, type FormDraftKind } from './offlineVault';

/**
 * Private form answers (financing file…) are kept on the device only inside the opt-in encrypted vault.
 * Vault closed = nothing is written; the old clear-text copy is erased on first open.
 */
export function useVaultDraft<T>(userId: string, businessId: string, form: FormDraftKind, legacyKey: string) {
  const [state, setState] = useState<{ loaded: boolean; restored: T | null; kept: boolean }>({ loaded: false, restored: null, kept: false });
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    let live = true;
    try { localStorage.removeItem(legacyKey); } catch { /* storage unavailable */ }
    readFormDraft<T>(userId, businessId, form).catch(() => null)
      .then(restored => { if (live) setState({ loaded: true, restored, kept: unlockedFor(userId) }); });
    const onVault = () => setState(s => ({ ...s, kept: unlockedFor(userId) }));
    addEventListener('one:vault', onVault);
    return () => { live = false; removeEventListener('one:vault', onVault); if (timer.current) clearTimeout(timer.current); };
  }, [userId, businessId, form, legacyKey]);
  const save = useCallback((data: T) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void saveFormDraft(userId, businessId, form, data).catch(() => false); }, 400);
  }, [userId, businessId, form]);
  return { ...state, save };
}
