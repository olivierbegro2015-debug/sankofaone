// Fingerprint / face sign-in screens: the sign-in button (Welcome) and the « Mon compte » card.
import { useEffect, useState } from 'react';
import { Fingerprint, ShieldCheck, Trash2 } from 'lucide-react';
import { browserSupportsWebAuthn, startAuthentication, startRegistration } from '@simplewebauthn/browser';
import { supabase } from '@/integrations/supabase/client';
import { L, appLocale } from './appI18n';
import { passkeyClaimSession, passkeyLoginOptions, passkeyLoginVerify, passkeyRegisterOptions, passkeyRegisterVerify, passkeyRevoke, passkeyStatus } from './passkey.functions';

const cancelled = (e: unknown) => e instanceof Error && (e.name === 'NotAllowedError' || e.name === 'AbortError');
const message = (e: unknown, fallback: string) => (e instanceof Error && e.message && e.message.length < 200 && !cancelled(e) ? e.message : L(fallback));

function useSupported() {
  const [ok, setOk] = useState(false);
  useEffect(() => { setOk(browserSupportsWebAuthn()); }, []);
  return ok;
}

/** « Se connecter avec mon empreinte ou mon visage » on the sign-in form. */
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
      const { error: e } = await supabase.auth.verifyOtp({ token_hash: res.tokenHash, type: 'email' });
      if (e) throw new Error(L('Connexion impossible pour le moment. Réessaie.'));
      await passkeyClaimSession({ data: { grantId: res.grantId, grant: res.grant } }).catch(() => null);
      onSignedIn();
    } catch (e) { if (!cancelled(e)) setError(message(e, 'Connexion impossible pour le moment. Réessaie.')); }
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
  useEffect(() => { void load(); }, []);
  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(''); setNotice(''); try { await fn(); } catch (e) { if (!cancelled(e)) setError(message(e, 'Une erreur est survenue. Réessaie.')); } finally { setBusy(false); } };
  const add = () => run(async () => {
    const start = await passkeyRegisterOptions();
    if (!start.ok) throw new Error(L(start.message));
    const credential = await startRegistration({ optionsJSON: start.options });
    const res = await passkeyRegisterVerify({ data: { challengeId: start.challengeId, credential } });
    if (!res.ok) throw new Error(L(res.message));
    setNotice(L('C’est fait : la prochaine fois, connecte-toi avec ton empreinte ou ton visage.'));
    await load();
  });
  const remove = (id: string) => run(async () => {
    const res = await passkeyRevoke({ data: { id } });
    if (!res.ok) throw new Error(L(res.message));
    setNotice(L('Appareil retiré.'));
    await load();
  });
  const here = status?.passkeys.some(p => p.here) ?? false;
  return <div className="aux-panel aux-padded c5-passkey-card">
    <div className="aux-section-title"><Fingerprint size={20} /><h3>{L('Connexion par empreinte ou visage')}</h3></div>
    <p className="aux-body-copy">{L('Plus besoin de mot de passe : ton téléphone reconnaît ton empreinte ou ton visage. Ils restent dans ton téléphone, Sankofa One ne les reçoit jamais.')}</p>
    {notice && <p className="c5-note ok" role="status"><ShieldCheck size={14} /> {notice}</p>}
    {error && <p className="c5-note warn" role="alert">{error}</p>}
    {!status ? <p className="c5-note">{L('Chargement…')}</p> : <>
      {status.passkeys.length > 0 && <ul className="c5-passkey-list">
        {status.passkeys.map(p => <li key={p.id}>
          <Fingerprint size={16} />
          <span><b>{p.label || L('Appareil')}</b>{p.here ? ` · ${L('cet appareil')}` : ''}<small>{L('Ajouté le')} {new Date(p.createdAt).toLocaleDateString(appLocale())}{p.lastUsedAt ? ` · ${L('utilisé le')} ${new Date(p.lastUsedAt).toLocaleDateString(appLocale())}` : ''}</small></span>
          <button type="button" className="c5-link-inline" disabled={busy} onClick={() => void remove(p.id)} aria-label={L('Retirer cet appareil')}><Trash2 size={15} /> {L('Retirer')}</button>
        </li>)}
      </ul>}
      {!supported ? <p className="c5-note warn">{L('Ce navigateur ne permet pas la connexion par empreinte. Essaie avec Chrome ou Safari à jour.')}</p>
        : !status.siteSupported ? <p className="c5-note warn">{L('La connexion par empreinte n’est pas disponible sur cette adresse.')}</p>
        : !here && status.passkeys.length < status.max && <button type="button" className="c5-btn c5-btn-passkey" disabled={busy} onClick={() => void add()}><Fingerprint size={17} /> {busy ? L('Vérification…') : L('Activer sur cet appareil')}</button>}
    </>}
  </div>;
}
