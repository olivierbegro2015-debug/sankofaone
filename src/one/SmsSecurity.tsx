// SMS second factor screens: the sign-in confirmation step and the settings card (enable / disable).
import { useEffect, useState, type FormEvent } from 'react';
import { MessageSquareLock, ShieldCheck } from 'lucide-react';
import logo from '@/assets/sankofa-one-logo-bright.png';
import { L } from './appI18n';
import { smsSendCode, smsStatus, smsVerifyCode } from './sms.functions';
import { SMS_CODE_LENGTH, type SmsPurpose } from './smsFactor';

type Status = Awaited<ReturnType<typeof smsStatus>>;

function CodeForm({ purpose, phone, onDone, label }: { purpose: SmsPurpose; phone?: string; onDone: () => void; label: string }) {
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function send() {
    setBusy(true); setError('');
    try { const r = await smsSendCode({ data: { purpose, phone } }); if (r.ok) setSentTo(r.phone); else setError(r.message); }
    catch { setError(L('Le SMS n’a pas pu être envoyé. Réessaie.')); }
    finally { setBusy(false); }
  }
  async function verify(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { const r = await smsVerifyCode({ data: { purpose, code } }); if (r.ok) onDone(); else setError(r.message); }
    catch { setError(L('Vérification impossible. Réessaie.')); }
    finally { setBusy(false); }
  }
  return <form onSubmit={verify} className="c5-sms-form">
    {!sentTo ? <button type="button" className="c5-btn" disabled={busy} onClick={() => void send()}>{busy ? L('Envoi…') : label}</button> : <>
      <p className="c5-note">{L('Code envoyé au')} <b>{sentTo}</b></p>
      <label className="c5-field">{L('Code reçu par SMS')}<input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, SMS_CODE_LENGTH))} inputMode="numeric" autoComplete="one-time-code" pattern={`\\d{${SMS_CODE_LENGTH}}`} required autoFocus /></label>
      <div className="c5-actions">
        <button type="submit" className="c5-btn" disabled={busy || code.length !== SMS_CODE_LENGTH}>{busy ? L('Vérification…') : L('Valider le code')}</button>
        <button type="button" className="c5-btn secondary" disabled={busy} onClick={() => void send()}>{L('Renvoyer un code')}</button>
      </div>
    </>}
    {error && <p className="one-error" role="alert">{error}</p>}
  </form>;
}

/** Shown after sign-in when the account has an SMS second factor and this session has not confirmed it. */
export function SmsGate({ phone, onDone, onLogout }: { phone: string; onDone: () => void; onLogout: () => void }) {
  return <div className="c5 c5-boot c5-sms-gate" role="main">
    <img src={logo} alt="Sankofa One" width={1146} height={226} />
    <section className="c5-panel">
      <p className="c5-eyebrow"><MessageSquareLock size={14} /> {L('Deuxième étape de connexion')}</p>
      <h1 className="c5-panel-title">{L('Confirme que c’est bien toi')}</h1>
      <p className="c5-sub">{L('Nous envoyons un code à 6 chiffres au')} {phone}.</p>
      <CodeForm purpose="signin" onDone={onDone} label={L('Recevoir mon code par SMS')} />
      <button type="button" className="c5-link-inline" onClick={onLogout}>{L('Se déconnecter')}</button>
    </section>
  </div>;
}

/** Settings card: enable or disable the SMS code at sign-in. */
export function SmsSettingsCard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [phone, setPhone] = useState('');
  const [step, setStep] = useState<'idle' | 'enroll' | 'disable'>('idle');
  const load = () => void smsStatus().then(setStatus).catch(() => setStatus(null));
  useEffect(load, []);
  const done = () => { setStep('idle'); setPhone(''); load(); };
  return <div className="aux-panel aux-padded c5-sms-card">
    <div className="aux-section-title"><ShieldCheck size={20} /><h3>{L('Code SMS à la connexion')}</h3></div>
    {!status ? <p className="c5-note">{L('Chargement…')}</p> : status.enabled ? <>
      <p className="c5-note ok">{L('Activé : un code est demandé à chaque nouvelle connexion, envoyé au')} {status.phone}.</p>
      {step === 'disable' ? <CodeForm purpose="disable" onDone={done} label={L('Recevoir un code pour désactiver')} /> : <button type="button" className="c5-btn secondary" onClick={() => setStep('disable')}>{L('Désactiver le code SMS')}</button>}
    </> : <>
      <p className="c5-note">{L('Après ton mot de passe, tu confirmes chaque nouvelle connexion avec un code reçu sur ton téléphone.')}</p>
      {!status.serviceReady && <p className="c5-note warn">{L('L’envoi de SMS sera disponible dès l’activation du service par Sankofa One.')}</p>}
      {status.serviceReady && (step === 'enroll' ? <>
        <label className="c5-field">{L('Ton numéro de téléphone')}<input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+225 07 00 00 00 00" maxLength={30} autoComplete="tel" /></label>
        <CodeForm key={phone} purpose="enroll" phone={phone} onDone={done} label={L('Recevoir le code de vérification')} />
      </> : <button type="button" className="c5-btn" onClick={() => setStep('enroll')}>{L('Activer le code SMS')}</button>)}
    </>}
  </div>;
}
