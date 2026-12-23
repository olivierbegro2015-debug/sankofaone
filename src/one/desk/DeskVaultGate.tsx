// Ouvre le coffre chiffré du téléphone pour le mode agent hors connexion (fonctionne aussi sans réseau).
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { KeyRound, Lock } from 'lucide-react';
import { L } from '../appI18n';
import { enableVault, MIN_PASSPHRASE, unlockVault, vaultStatus, type VaultStatus } from '../offlineVault';
import { errorText } from './types';

/** `copy` : mêmes gestes pour un autre usage du coffre (carnet hors connexion), avec ses propres phrases. */
export type VaultGateCopy = { off: string; locked: string; unsupported: string };
export function DeskVaultGate({ userId, children, copy }: { userId: string; children: ReactNode; copy?: VaultGateCopy }) {
  const noteClass = copy ? 'cn-hint' : 'gd-note', errorClass = copy ? 'one-r-error' : 'gd-error';
  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [pass, setPass] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const refresh = useCallback(() => { void vaultStatus(userId).then(setStatus); }, [userId]);
  useEffect(() => { refresh(); window.addEventListener('one:vault', refresh); return () => window.removeEventListener('one:vault', refresh); }, [refresh]);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    if (status === 'off') {
      if (pass.length < MIN_PASSPHRASE) { setError(`${L('La phrase secrète doit contenir au moins')} ${MIN_PASSPHRASE} ${L('caractères.')}`); return; }
      if (pass !== again) { setError(L('Les deux phrases ne sont pas identiques.')); return; }
    }
    setBusy(true);
    try {
      if (status === 'off') await enableVault(userId, pass);
      else if (!(await unlockVault(userId, pass))) { setError(L('Phrase secrète incorrecte.')); return; }
      setPass(''); setAgain(''); refresh();
    } catch (x) { setError(errorText(x, L('Ouverture impossible.'))); }
    finally { setBusy(false); }
  }
  if (status === null) return null;
  if (status === 'unlocked') return <>{children}</>;
  if (status === 'unsupported') return <p role="alert" className={errorClass}>{L(copy?.unsupported ?? 'Ce téléphone ne permet pas de garder des brouillons chiffrés (navigation privée ou stockage désactivé).')}</p>;
  return <form className="gd-vault" onSubmit={submit} style={{ display: 'grid', gap: 10 }}>
    <p className={noteClass}>{status === 'off'
      ? L(copy?.off ?? 'Choisis une phrase secrète pour ce téléphone. Elle chiffre tes recensements gardés ici. Sans elle, personne ne peut les lire, même pas toi : note-la bien.')
      : L(copy?.locked ?? 'Tape ta phrase secrète pour ouvrir les recensements gardés sur ce téléphone.')}</p>
    <label className="c5-field">{L('Phrase secrète')}<input className="c5-input" type="password" autoComplete={status === 'off' ? 'new-password' : 'current-password'} value={pass} onChange={e => setPass(e.target.value)} /></label>
    {status === 'off' && <label className="c5-field">{L('La même phrase, encore une fois')}<input className="c5-input" type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} /></label>}
    {error && <p role="alert" className={errorClass}>{error}</p>}
    <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}>{status === 'off' ? <KeyRound size={16} /> : <Lock size={16} />}{L(status === 'off' ? 'Activer le coffre de ce téléphone' : 'Ouvrir')}</button></div>
  </form>;
}
