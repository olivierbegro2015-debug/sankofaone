// Fingerprint / face sign-in screens: the sign-in button (Welcome) and the « Mon compte » card.
import '@/one/v5/plainTerms';
import { useEffect, useState } from 'react';
import { Fingerprint, ShieldCheck, Trash2 } from 'lucide-react';
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { supabase } from '@/integrations/supabase/client';
import { L, appLocale } from './appI18n';
import { userErrorText } from './userError';
import { passkeyClaimSession, passkeyLoginOptions, passkeyLoginVerify, passkeyRegisterOptions, passkeyRegisterVerify, passkeyRevoke, passkeyStatus } from './passkey.functions';

const cancelled = (e: unknown) => e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError');
const message = (e: unknown, fallback: string) => (cancelled(e) || (e instanceof Error && e.message.length >= 200) ? L(fallback) : userErrorText(e, L(fallback)));

function useSupported() {
  const [ok, setOk] = useState(false);
  useEffect(() => { setOk(browserSupportsWebAuthn()); }, []);
  return ok;
}

/** « Se connecter avec mon empreinte ou mon visage » on the sign-in form. */
// Credential ids used on this browser (public identifiers, not secrets) to mark « cet appareil ».
const HERE_KEY = 'sankofa.passkeys.here';
function localIds(): string[] { try { const v = JSON.parse(localStorage.getItem(HERE_KEY) ?? '[]'); return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(-10) : []; } catch { return []; } }
function rememberHere(id: string) { try { localStorage.setItem(HERE_KEY, JSON.stringify([...localIds().filter(x => x !== id), id].slice(-10))); } catch { /* storage unavailable */ } }

export function PasskeyLogin({ onSignedIn }: { onSignedIn: () => void }) {
  const supported = useSupported();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!supported) return null;
  const go = async () => {
    setBusy(true); setError('');
    try {
      const start = await passkeyLoginOptions();
      if (!start.ok) throw new Error(L(start.message));
      const credential = await startAuthentication({ optionsJSON: start.options });
      const res = await passkeyLoginVerify({ data: { challengeId: start.challengeId, credential } });
      if (!res.ok) throw new Error(L(res.message));
      rememberHere(credential.id);
      const { error: e } = await supabase.auth.verifyOtp({ token_hash: res.tokenHash, type: 'email' });
      if (e) throw new Error(L('Connexion impossible pour le moment. Réessaie.'));
      await passkeyClaimSession({ data: { grantId: res.grantId, grant: res.grant } }).catch(() => null);
      onSignedIn();
    } catch (e) { setError(cancelled(e) ? L('Empreinte ou visage non reconnu, ou demande annulée. Réessaie ou utilise ton mot de passe.') : message(e, 'Connexion impossible pour le moment. Réessaie.')); }
    finally { setBusy(false); }
  };
  return <div className="c5-passkey-login">
    <button type="button" className="c5-btn c5-btn-passkey" disabled={busy} onClick={() => void go()}><Fingerprint size={18} /> {busy ? L('Vérification…') : L('Se connecter avec mon empreinte ou mon visage')}</button>
    {error && <p className="c5-note warn" role="alert">{error}</p>}
  </div>;
}

type Status = Awaited<ReturnType<typeof passkeyStatus>>;

/** « Connexion par empreinte ou visage » card in Mon compte: add this device, list and remove devices. */
export function PasskeyCard() {
  const supported = useSupported();
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const load = () => passkeyStatus().then(setStatus).catch(() => setError(L('Chargement impossible. Réessaie.')));
  const [mine, setMine] = useState<string[]>([]);
  useEffect(() => { setMine(localIds()); void load(); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(''); setNotice(''); try { await fn(); } catch (e) { if (!cancelled(e)) setError(message(e, 'Une erreur est survenue. Réessaie.')); } finally { setBusy(false); } };
  const add = () => run(async () => {
    const start = await passkeyRegisterOptions();
    if (!start.ok) throw new Error(L(start.message));
    const credential = await startRegistration({ optionsJSON: start.options });
    const res = await passkeyRegisterVerify({ data: { challengeId: start.challengeId, credential } });
    if (!res.ok) throw new Error(L(res.message));
    rememberHere(credential.id);
    setNotice(L('C’est fait : la prochaine fois, connecte-toi avec ton empreinte ou ton visage.'));
    setMine(localIds());
    await load();
  });
  const remove = (id: string) => run(async () => {
    const res = await passkeyRevoke({ data: { id } });
    if (!res.ok) throw new Error(L(res.message));
    setNotice(L('Appareil retiré.'));
    await load();
  });
  const isHere = (p: { credentialId: string; thisSite: boolean }) => p.thisSite && mine.includes(p.credentialId);
  const here = status?.passkeys.some(isHere) ?? false;
  return <div className="aux-panel aux-padded c5-passkey-card">
    <div className="aux-section-title"><Fingerprint size={20} /><h3>{L('Connexion par empreinte ou visage')}</h3></div>
    <p className="aux-body-copy">{L('Plus besoin de mot de passe : ton téléphone te reconnaît. Ton empreinte reste dans ton téléphone.')}</p>
    {notice && <p className="c5-note ok" role="status"><ShieldCheck size={14} /> {notice}</p>}
    {error && <p className="c5-note warn" role="alert">{error}</p>}
    {!status ? <p className="c5-note">{L('Chargement…')}</p> : <>
      {status.passkeys.length > 0 && <ul className="c5-passkey-list">
        {status.passkeys.map(p => <li key={p.id}>
          <Fingerprint size={16} />
          <span><b>{p.label || L('Appareil')}</b>{isHere(p) ? ` · ${L('cet appareil')}` : ''}<small>{L('Ajouté le')} {new Date(p.createdAt).toLocaleDateString(appLocale())}{p.lastUsedAt ? ` · ${L('utilisé le')} ${new Date(p.lastUsedAt).toLocaleDateString(appLocale())}` : ''}</small></span>
          <button type="button" className="c5-link-inline" disabled={busy} onClick={() => void remove(p.id)} aria-label={L('Retirer cet appareil')}><Trash2 size={15} /> {L('Retirer')}</button>
        </li>)}
      </ul>}
      {!supported ? <p className="c5-note warn">{L('Ce navigateur ne peut pas utiliser l’empreinte. Essaie Chrome ou Safari.')}</p>
        : !status.siteSupported ? <p className="c5-note warn">{L('L’empreinte ne marche pas sur cette adresse.')}</p>
        : !here && status.passkeys.length < status.max && <button type="button" className="c5-btn c5-btn-passkey" disabled={busy} onClick={() => void add()}><Fingerprint size={17} /> {busy ? L('Vérification…') : L('Activer sur cet appareil')}</button>}
    </>}
  </div>;
}
