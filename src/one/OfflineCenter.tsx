import './carnetOfflineTerms';
// P18/P19 — Paramètres hors connexion et centre des conflits (V5.4). Réutilise les styles existants des paramètres.
import '@/one/v5/plainTerms';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, LockKeyhole, RefreshCw, ShieldCheck, Trash2, WifiOff } from 'lucide-react';
import { currentUserId, deleteLegacyAction, legacyActions, rawCall, type LegacyAction } from './api';
import { L, appLocale } from './appI18n';
import { diffFields, SYNC_STATE_LABELS, type OfflineDraftField } from './offlineSync';
import { deleteOp, enableVault, lastSyncedAt, listOps, lockVault, MIN_PASSPHRASE, resolveConflict, syncNow, unlockVault, vaultStatus, wipeVault, type LocalOp, type SendResult, type VaultStatus } from './offlineVault';

const FIELD_LABELS: Record<OfflineDraftField, string> = { companyName: 'Nom de l’entreprise', activity: 'Activité', address: 'Adresse' };

export async function sendSync(cmd: Parameters<Parameters<typeof syncNow>[1]>[0]): Promise<SendResult> {
  const r = await rawCall('POST', `/v2/businesses/${cmd.businessId}/sync/commit`, cmd);
  return r.ok ? { ok: true, result: r.result } : { ok: false, status: r.status, code: r.code, message: r.message, details: r.details };
}

export function OfflineCenter() {
  const [userId, setUserId] = useState('');
  const [status, setStatus] = useState<VaultStatus>('off');
  const [ops, setOps] = useState<LocalOp[]>([]);
  const [opsFailed, setOpsFailed] = useState(false);
  const [legacy, setLegacy] = useState<LegacyAction[]>([]);
  const [last, setLast] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [pass, setPass] = useState(''); const [pass2, setPass2] = useState(''); const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false); const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [keep, setKeep] = useState<Record<string, OfflineDraftField[]>>({});

  const reload = useCallback(async () => {
    const uid = await currentUserId(); setUserId(uid); if (!uid) return;
    const st = await vaultStatus(uid); setStatus(st); setLegacy(legacyActions(uid)); setLast(await lastSyncedAt(uid));
    let failed = false;
    setOps(st === 'unlocked' ? await listOps(uid).catch(() => { failed = true; return []; }) : []);
    setOpsFailed(failed);
  }, []);
  useEffect(() => {
    setOnline(navigator.onLine); void reload();
    const on = () => setOnline(true), off = () => setOnline(false), ch = () => void reload();
    addEventListener('online', on); addEventListener('offline', off); addEventListener('one:vault', ch);
    return () => { removeEventListener('online', on); removeEventListener('offline', off); removeEventListener('one:vault', ch); };
  }, [reload]);

  async function act(task: () => Promise<void>) { setBusy(true); setError(''); setNotice(''); try { await task(); } catch (e) { setError(e instanceof Error ? e.message : L('Opération impossible.')); } finally { setBusy(false); void reload(); } }
  const enable = (e: FormEvent) => { e.preventDefault(); if (pass !== pass2) { setError(L('Les deux phrases secrètes sont différentes.')); return; } void act(async () => { await enableVault(userId, pass); setPass(''); setPass2(''); setNotice(L('Coffre activé sur cet appareil. Tes brouillons autorisés seront chiffrés ici.')); window.dispatchEvent(new Event('one:vault-snapshot')); }); };
  const unlock = (e: FormEvent) => { e.preventDefault(); void act(async () => { const ok = await unlockVault(userId, pass); setPass(''); if (!ok) throw new Error(L('Phrase secrète incorrecte.')); window.dispatchEvent(new Event('one:vault-snapshot')); }); };
  const sync = (unknownId?: string) => void act(async () => {
    const r = await syncNow(userId, sendSync, unknownId ? { includeUnknown: unknownId } : {});
    if (r.busy) { setNotice(L('Un envoi est déjà en cours dans un autre onglet.')); return; }
    if (r.sent) window.dispatchEvent(new CustomEvent('one:synced', { detail: { sent: r.sent, failed: [] } }));
    if (r.stopped) setError(L(r.stopped)); else setNotice(r.sent ? `${r.sent} ${L('brouillon(s) enregistré(s) sur le serveur.')}` : L('Rien à synchroniser.'));
  });
  const queued = ops.filter(o => o.state === 'QUEUED' || o.state === 'LOCAL_DRAFT').length;
  const fmt = (iso: string) => new Date(iso).toLocaleString(appLocale(), { dateStyle: 'medium', timeStyle: 'short' });

  return <div className="aux-settings-grid">
    <div className="aux-panel aux-padded">
      <div className="aux-section-title"><WifiOff size={20} /><h3>{L('Hors connexion sur cet appareil')}</h3></div>
      <dl className="aux-definition-list">
        <div><dt>{L('Réseau')}</dt><dd>{online ? L('En ligne') : L('Hors connexion')}</dd></div>
        <div><dt>{L('Coffre')}</dt><dd>{status === 'unsupported' ? L('Indisponible sur ce navigateur') : status === 'off' ? L('Non activé') : status === 'locked' ? L('Verrouillé') : L('Déverrouillé')}</dd></div>
        <div><dt>{L('Dernière synchronisation')}</dt><dd>{last ? fmt(last) : '—'}</dd></div>
        {status === 'unlocked' && <div><dt>{L('Brouillons en attente')}</dt><dd>{opsFailed ? L('Lecture impossible') : queued}</dd></div>}
        {status === 'unlocked' && opsFailed && <p className="aux-feedback aux-error" role="alert">{L('Les brouillons de cet appareil n’ont pas pu être lus. Ils ne sont pas effacés : réessaie avant de vider le coffre.')} <button type="button" className="aux-button" onClick={() => void reload()}><RefreshCw size={15} />{L('Réessayer')}</button></p>}
      </dl>
      {error && <p className="aux-feedback aux-error" role="alert">{error}</p>}
      {notice && <p className="aux-feedback aux-success" role="status"><CheckCircle2 size={17} />{notice}</p>}
      {status === 'unsupported' && <p className="aux-body-copy">{L('Ce navigateur bloque le stockage local (navigation privée ou réglage). Utilise SANKOFA ONE en ligne.')}</p>}
      {status === 'off' && <form className="aux-form" onSubmit={enable}>
        <ul className="aux-security-list">
          <li><ShieldCheck size={17} /><span>{L('Sont gardés, chiffrés : la liste de tes entreprises et le nom, l’activité et l’adresse de tes brouillons de création.')}</span></li>
          <li><ShieldCheck size={17} /><span>{L('Le carnet peut garder ses montants et le nom ou contact du client, chiffrés. Les pièces d’identité, photos, paiements en ligne et signatures ne sont jamais gardés.')}</span></li>
          <li><LockKeyhole size={17} /><span>{L('La phrase secrète n’est enregistrée nulle part : si tu l’oublies, le coffre devra être effacé.')}</span></li>
          <li><LockKeyhole size={17} /><span>{L('Sur un appareil partagé, n’active pas ce mode.')}</span></li>
        </ul>
        <label>{L('Phrase secrète locale')}<input type="password" autoComplete="new-password" minLength={MIN_PASSPHRASE} required value={pass} onChange={e => setPass(e.target.value)} /></label>
        <label>{L('Confirme la phrase secrète')}<input type="password" autoComplete="new-password" minLength={MIN_PASSPHRASE} required value={pass2} onChange={e => setPass2(e.target.value)} /></label>
        <label className="aux-check"><input type="checkbox" required checked={ack} onChange={e => setAck(e.target.checked)} /> {L('J’ai compris : rien n’est envoyé sans ma demande, et une action hors connexion n’a aucune valeur officielle.')}</label>
        <button className="aux-button aux-primary" disabled={busy || !online || !ack}>{L('Activer le hors connexion sur cet appareil')}</button>
        {!online && <p className="aux-small-copy">{L('L’activation se fait une fois connecté.')}</p>}
      </form>}
      {status === 'locked' && <form className="aux-form" onSubmit={unlock}>
        <label>{L('Phrase secrète locale')}<input type="password" autoComplete="current-password" required value={pass} onChange={e => setPass(e.target.value)} /></label>
        <button className="aux-button aux-primary" disabled={busy}>{L('Déverrouiller')}</button>
        <button type="button" className="aux-button" disabled={busy} onClick={() => { if (confirm(L('Effacer le coffre de cet appareil ? Les brouillons non transmis seront perdus.'))) void act(() => wipeVault(userId)); }}><Trash2 size={15} />{L('Effacer le coffre')}</button>
      </form>}
      {status === 'unlocked' && <div className="aux-form">
        <button className="aux-button aux-primary" disabled={busy || !online || !queued} onClick={() => sync()}><RefreshCw size={15} />{L('Synchroniser maintenant')}</button>
        <button className="aux-button" disabled={busy} onClick={() => lockVault()}><LockKeyhole size={15} />{L('Verrouiller')}</button>
        <p className="aux-small-copy">{L('La synchronisation vérifie ta session, ton code de connexion, ton entreprise et la version du dossier. Une consultation hors connexion ne revalide pas tes droits.')}</p>
      </div>}
    </div>
    <div className="aux-panel aux-padded">
      <div className="aux-section-title"><RefreshCw size={20} /><h3>{L('Brouillons et conflits')}</h3></div>
      {status !== 'unlocked' ? <p className="aux-body-copy">{L('Déverrouille le coffre pour voir tes brouillons locaux.')}</p> : !ops.length ? <p className="aux-body-copy">{L('Aucun brouillon local.')}</p> :
        <div className="aux-business-list">{ops.map(op => <article key={op.operationId}><div>
          <h4>{op.draftTitle || L('Brouillon de création')}</h4>
          <p>{L(SYNC_STATE_LABELS[op.state])} · {fmt(op.createdAt)}</p>
          {op.message && <small>{L(op.message)}</small>}
          {op.state === 'CONFLICT' && op.server && <div className="aux-form">
            {diffFields(op.fields, op.server.fields).map(d => <label key={d.key} className="aux-check"><input type="checkbox" disabled={d.same} checked={(keep[op.operationId] ?? []).includes(d.key)} onChange={e => setKeep(k => ({ ...k, [op.operationId]: e.target.checked ? [...(k[op.operationId] ?? []), d.key] : (k[op.operationId] ?? []).filter(x => x !== d.key) }))} /> <span><strong>{L(FIELD_LABELS[d.key])}</strong><br />{L('Mon brouillon local')} : {d.local || '—'}<br />{L('Dernière version serveur')} : {d.server || '—'}</span></label>)}
            <button className="aux-button" disabled={busy} onClick={() => void act(async () => { await resolveConflict(userId, op.operationId, []); setNotice(L('Version serveur conservée.')); })}>{L('Conserver la version serveur')}</button>
            <button className="aux-button aux-primary" disabled={busy || !(keep[op.operationId] ?? []).length} onClick={() => void act(async () => { await resolveConflict(userId, op.operationId, keep[op.operationId] ?? []); setNotice(L('Nouveau brouillon préparé à partir de la version serveur. Synchronise-le pour l’envoyer.')); })}>{L('Copier mes choix dans un nouveau brouillon')}</button>
          </div>}
          {op.state === 'UNKNOWN_RESULT' && <button className="aux-button" disabled={busy || !online} onClick={() => sync(op.operationId)}>{L('Vérifier sur le serveur')}</button>}
          {(op.state === 'SYNCED' || op.state === 'REJECTED' || op.state === 'QUEUED' || op.state === 'LOCAL_DRAFT') && <button className="aux-button" disabled={busy} onClick={() => { if (op.state === 'SYNCED' || confirm(L('Supprimer ce brouillon local ?'))) void act(() => deleteOp(userId, op.operationId)); }}><Trash2 size={15} />{op.state === 'SYNCED' ? L('Retirer de la liste') : L('Supprimer')}</button>}
        </div></article>)}</div>}
      {legacy.length > 0 && <>
        <div className="aux-section-title" style={{ marginTop: 20 }}><ShieldCheck size={20} /><h3>{L('Anciennes actions hors ligne')}</h3></div>
        <p className="aux-small-copy">{L('Ces actions préparées avec l’ancienne version ne seront jamais renvoyées automatiquement. Refais-les en ligne si besoin, puis supprime-les.')}</p>
        <div className="aux-business-list">{legacy.map(a => <article key={a.id}><div><h4>{a.method} · {a.path.split('/').slice(-2).join('/')}</h4><p>{fmt(a.at)}{a.uncertain ? ` · ${L('résultat inconnu')}` : ''}</p></div><button className="aux-button" onClick={() => deleteLegacyAction(userId, a.id)}><Trash2 size={15} />{L('Supprimer')}</button></article>)}</div>
      </>}
    </div>
  </div>;
}
