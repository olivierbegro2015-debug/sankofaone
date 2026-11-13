import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { authSecurityStatus } from './authOtp.functions';
import { request } from './api';
import {
  eraseOfflineVault, hasOfflineVault, isSafeOfflineEdit, lockOfflineVault,
  offlineOwnerHint, offlineStats, readOfflineQueue, removeOfflineEdit,
  unlockOfflineVault, unlockedOwner, markEditUncertain, type OfflineEdit,
} from './offlineVault';
import type { RecordItem, Session, Workspace } from './types';

type Status = { snapshots: number; pending: number; oldest: number | null };
const EMPTY: Status = { snapshots: 0, pending: 0, oldest: null };
const statusLabel = (at: number | null) => at ? new Date(at).toLocaleString('fr-FR') : 'jamais';

async function verifyOnline(userId: string): Promise<void> {
  if (!navigator.onLine) throw new Error('Le réseau est indisponible.');
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.id !== userId) throw new Error('Reconnecte-toi avec le même compte avant la synchronisation.');
  const sec = await authSecurityStatus();
  if (sec?.whatsapp?.active && !sec.sessionVerified) {
    throw new Error('Confirme d’abord ta deuxième étape de connexion WhatsApp.');
  }
}

/** Client-side sync deliberately runs only after explicit click and fresh authorization. */
async function syncDrafts(userId: string, businessId: string): Promise<number> {
  await verifyOnline(userId);
  const queue = await readOfflineQueue(userId);
  let sent = 0;
  for (const edit of queue) {
    if (!isSafeOfflineEdit(edit, userId)) throw new Error('Une action non autorisée est bloquée dans le coffre local.');
    if (edit.businessId !== businessId) throw new Error('Sélectionne la bonne entreprise avant la synchronisation.');
    // Workspace membership and record revision are re-checked online prior to any write.
    if (!navigator.onLine) throw new Error('Connexion perdue. Aucun envoi supplémentaire.');
    const workspace = await request<Workspace>(`/v2/businesses/${businessId}/workspace`);
    if (workspace.business.id !== businessId) throw new Error('Entreprise non autorisée.');
    const record = workspace.records.find((r: RecordItem) => r.id === edit.recordId && r.kind === 'formalizations');
    if (!record || record.status !== 'DRAFT') throw new Error('Le dossier n’est plus un brouillon. Vérifie les données en ligne.');
    if (record.revision !== edit.body.expectedRevision) {
      throw new Error('Conflit de version : le dossier a été modifié depuis ce brouillon. Compare les données avant de synchroniser.');
    }
    await verifyOnline(userId);
    try {
      await request(edit.path, { method: 'PATCH', body: JSON.stringify(edit.body) });
    } catch (error) {
      if (!navigator.onLine || error instanceof TypeError) {
        await markEditUncertain(userId, edit);
        throw new Error('Envoi interrompu : vérifie le dossier sur le serveur, aucune répétition automatique.');
      }
      throw error;
    }
    await removeOfflineEdit(userId, edit.id);
    sent++;
  }
  return sent;
}

export function OfflineCenter({ userId, businessId, onSynced }: {
  userId: string; businessId: string; onSynced?: () => void;
}) {
  const [online, setOnline] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(EMPTY);
  const [message, setMessage] = useState('');
  const [unlocked, setUnlocked] = useState(false);
  const update = useCallback(() => {
    setUnlocked(unlockedOwner() === userId);
    void hasOfflineVault(userId).then(setEnabled).catch(() => setEnabled(false));
    void offlineStats(userId).then(setStatus).catch(() => setStatus(EMPTY));
  }, [userId]);
  useEffect(() => {
    setOnline(navigator.onLine); update();
    const on = () => { setOnline(true); update(); };
    const off = () => { setOnline(false); update(); };
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    window.addEventListener('one:offline-vault', update);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
      window.removeEventListener('one:offline-vault', update);
    };
  }, [update]);
  async function run(fn: () => Promise<void>) {
    setBusy(true); setMessage('');
    try { await fn(); update(); } catch (e) { setMessage(e instanceof Error ? e.message : 'Action impossible.'); }
    finally { setPassword(''); setBusy(false); }
  }
  async function enableOrUnlock() {
    await run(async () => {
      if (!enabled) await verifyOnline(userId);
      await unlockOfflineVault(userId, password, !enabled);
      if (!enabled) {
        // Warm only the filtered, encrypted, scoped snapshots in the private vault.
        await request<Session>('/v2/session');
        if (businessId) await request<Workspace>(`/v2/businesses/${businessId}/workspace`);
      }
      setMessage('Coffre hors connexion déverrouillé. Les informations autorisées sont protégées sur cet appareil.');
    });
  }
  async function sync() {
    await run(async () => {
      const count = await syncDrafts(userId, businessId);
      setMessage(`${count} brouillon(s) synchronisé(s) avec contrôle des droits et des versions.`);
      onSynced?.();
    });
  }
  async function erase() {
    if (!window.confirm('Effacer définitivement les brouillons et les données chiffrées hors connexion de CE compte sur cet appareil ?')) return;
    await run(async () => { await eraseOfflineVault(userId); setMessage('Données locales effacées.'); });
  }
  return <section className="c5-panel" aria-label="Mode hors connexion sécurisé">
    <div className="c5-panel-head">
      <div><p className="c5-eyebrow">SANKOFA ONE V5.4</p><h2 className="c5-panel-title">Mon espace hors connexion</h2></div>
      <button type="button" className="c5-btn secondary small" onClick={() => setOpen(v => !v)} aria-expanded={open}>{open ? 'Réduire' : 'Gérer'}</button>
    </div>
    <p className="c5-note">{online ? 'Réseau disponible' : 'Hors connexion'} · {enabled ? (unlocked ? 'Coffre déverrouillé' : 'Coffre verrouillé') : 'Mode privé non activé'} · {status.pending} brouillon(s) en attente</p>
    {open && <>
      <p className="c5-note">Activation facultative, spécifique à cet appareil. Les résumés autorisés et les brouillons sont chiffrés avec une phrase secrète qui n’est jamais envoyée au serveur. Les pièces d’identité, documents, paiements et actions officielles restent en ligne. Hors réseau, les données sont indicatives et en lecture seule jusqu’à vérification du compte.</p>
      {!unlocked && <div className="c5-actions" style={{ alignItems: 'center', flexWrap: 'wrap' }}>
        <label className="c5-field" style={{ minWidth: 210, flex: 1 }}>
          Phrase secrète locale (12 caractères minimum)
          <input type="password" autoComplete="off" value={password} minLength={12} onChange={e => setPassword(e.target.value)} />
        </label>
        <button type="button" className="c5-btn" disabled={busy || password.length < 12 || (!enabled && !online)} onClick={() => void enableOrUnlock()}>
          {enabled ? 'Déverrouiller' : 'Activer le mode hors connexion'}
        </button>
      </div>}
      {unlocked && <div className="c5-actions">
        <button type="button" className="c5-btn secondary" onClick={() => { lockOfflineVault(); setMessage('Coffre verrouillé.'); }}>Verrouiller</button>
        <button type="button" className="c5-btn" disabled={busy || !online || !status.pending} onClick={() => void sync()}>Synchroniser mes brouillons</button>
      </div>}
      <p className="c5-note">Instantané local : {statusLabel(status.oldest)} · {status.snapshots} résumé(s) · {status.pending} brouillon(s). Après changement d’appareil, aucune récupération sans les données locales.</p>
      {enabled && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void erase()}>Effacer définitivement mes données locales</button>}
    </>}
    {message && <p role="status" className="c5-note">{message}</p>}
  </section>;
}

/** When no server session can be acquired offline, the user can unlock local, sanitized read-only snapshots. */
export function OfflineAccess({ onRestore }: {
  onRestore: (session: Session, workspace: Workspace | null) => void;
}) {
  const [hint] = useState(() => offlineOwnerHint());
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!hint || typeof navigator === 'undefined' || navigator.onLine) return null;
  async function unlock() {
    setBusy(true); setError('');
    try {
      await unlockOfflineVault(hint!, password);
      const { readOfflineSnapshot } = await import('./offlineVault');
      const info = await readOfflineSnapshot<Session>(hint!, '/v2/session');
      if (!info) throw new Error('Aucun résumé hors ligne autorisé pour ce compte.');
      const businessId = info.data.businesses[0]?.id;
      const saved = businessId ? await readOfflineSnapshot<Workspace>(hint!, `/v2/businesses/${businessId}/workspace`) : null;
      onRestore(info.data, saved?.data ?? null);
    } catch (e) { lockOfflineVault(); setError(e instanceof Error ? e.message : 'Impossible de déverrouiller le coffre.'); }
    finally { setPassword(''); setBusy(false); }
  }
  return <section className="c5-panel" style={{ maxWidth: 520, margin: '24px auto' }}>
    <h2 className="c5-panel-title">Consulter mon espace hors connexion</h2>
    <p className="c5-note">Seuls les résumés enregistrés volontairement sur cet appareil sont disponibles. Lecture seule : aucune validation ou opération officielle hors connexion.</p>
    <label className="c5-field">Phrase secrète locale<input type="password" autoComplete="off" minLength={12} value={password} onChange={e => setPassword(e.target.value)} /></label>
    <button type="button" className="c5-btn" disabled={busy || password.length < 12} onClick={() => void unlock()}>Déverrouiller mon espace</button>
    {error && <p role="alert" className="one-error">{error}</p>}
  </section>;
}
