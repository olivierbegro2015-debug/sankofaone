// WhatsApp security code screens: the 6-box code entry, the sign-in step, the « Sécurité » card in
// Mon compte (activate, change number, deactivate, history, sign out everywhere) and the back-office settings.
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { History, LogOut, MessageCircle, ShieldCheck, Smartphone } from 'lucide-react';
import logo from '@/assets/sankofa-one-logo-bright.png';
import { supabase } from '@/integrations/supabase/client';
import { L, appLocale } from './appI18n';
import { COUNTRIES } from './countries';
import { OTP_LENGTH, OTP_RESEND_DELAY_MS, type ChannelSettings, type OtpOperation } from './authOtp';
import { authChannelAdmin, authSecurityStatus, saveAuthChannelSettings, startWhatsAppChallenge, verifyWhatsAppChallenge } from './authOtp.functions';

type Status = Awaited<ReturnType<typeof authSecurityStatus>>;
const lang = () => appLocale().slice(0, 2);
const errText = (e: unknown, fallback: string) => (e instanceof Error && e.message && e.message.length < 200 ? e.message : L(fallback));

/** Six separate boxes; pasting a full code fills them all. */
function CodeBoxes({ value, onChange, disabled }: { value: string; onChange: (v: string) => void; disabled?: boolean }) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const set = (i: number, d: string) => {
    const chars = value.padEnd(OTP_LENGTH, ' ').split('');
    chars[i] = d || ' ';
    onChange(chars.join('').replace(/\s+$/, '').replace(/\s/g, ''));
  };
  const paste = (e: ClipboardEvent<HTMLInputElement>) => {
    const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (digits) { e.preventDefault(); onChange(digits); refs.current[Math.min(digits.length, OTP_LENGTH - 1)]?.focus(); }
  };
  const key = (i: number, e: KeyboardEvent<HTMLInputElement>) => { if (e.key === 'Backspace' && !value[i] && i > 0) refs.current[i - 1]?.focus(); };
  return <div className="c5-otp-boxes" role="group" aria-label={L('Code à 6 chiffres')}>
    {Array.from({ length: OTP_LENGTH }, (_, i) => <input key={i} ref={el => { refs.current[i] = el; }} value={value[i] ?? ''} disabled={disabled}
      inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} maxLength={1} aria-label={`${L('Chiffre')} ${i + 1}`} autoFocus={i === 0}
      onPaste={paste} onKeyDown={e => key(i, e)} onChange={e => { const d = e.target.value.replace(/\D/g, '').slice(-1); set(i, d); if (d && i < OTP_LENGTH - 1) refs.current[i + 1]?.focus(); }} />)}
  </div>;
}

function useTick() { const [now, setNow] = useState(Date.now()); useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []); return now; }

/** Requests a code for one operation, then lets the user type it. */
function WhatsAppCode({ operation, phone, country, label, onDone }: { operation: OtpOperation; phone?: string; country?: string; label: string; onDone: () => void }) {
  const [challenge, setChallenge] = useState<{ id: string; phone: string; expiresAt: number; sentAt: number } | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const now = useTick();
  async function send() {
    setBusy(true); setError(''); setCode('');
    try {
      const r = await startWhatsAppChallenge({ data: { operation, phone, country, lang: lang() } });
      if (r.ok) setChallenge({ id: r.challengeId, phone: r.phone, expiresAt: Date.parse(r.expiresAt), sentAt: Date.now() }); else setError(r.message);
    } catch (e) { setError(errText(e, 'Le code n’a pas pu être envoyé. Réessaie.')); }
    finally { setBusy(false); }
  }
  async function verify() {
    if (!challenge || code.length !== OTP_LENGTH) return;
    setBusy(true); setError('');
    try { const r = await verifyWhatsAppChallenge({ data: { challengeId: challenge.id, code } }); if (r.ok) onDone(); else { setError(r.message); setCode(''); } }
    catch (e) { setError(errText(e, 'Vérification impossible. Réessaie.')); }
    finally { setBusy(false); }
  }
  useEffect(() => { if (code.length === OTP_LENGTH && !busy) void verify(); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = challenge ? Math.max(0, Math.round((challenge.expiresAt - now) / 1000)) : 0;
  const resendIn = challenge ? Math.max(0, Math.ceil((challenge.sentAt + OTP_RESEND_DELAY_MS - now) / 1000)) : 0;
  return <div className="c5-sms-form">
    {!challenge ? <button type="button" className="c5-btn c5-btn-wa" disabled={busy} onClick={() => void send()}><MessageCircle size={17} /> {busy ? L('Envoi…') : label}</button> : <>
      <p className="c5-note">{L('Code envoyé sur WhatsApp au')} <b>{challenge.phone}</b></p>
      <CodeBoxes value={code} onChange={setCode} disabled={busy || left === 0} />
      <p className="c5-note">{left > 0 ? `${L('Valable encore')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : L('Code expiré. Demande un nouveau code.')}</p>
      <div className="c5-actions">
        <button type="button" className="c5-btn" disabled={busy || code.length !== OTP_LENGTH || left === 0} onClick={() => void verify()}>{busy ? L('Vérification…') : L('Valider le code')}</button>
        <button type="button" className="c5-btn secondary" disabled={busy || resendIn > 0} onClick={() => void send()}>{resendIn > 0 ? `${L('Renvoyer dans')} ${resendIn} s` : L('Renvoyer un code')}</button>
      </div>
    </>}
    {error && <p className="one-error" role="alert">{error}</p>}
  </div>;
}

/** Shown after sign-in when the account uses the WhatsApp code and this session has not confirmed it. */
export function WhatsAppGate({ phone, smsFallback, onUseSms, onDone, onLogout }: { phone: string; smsFallback: boolean; onUseSms: () => void; onDone: () => void; onLogout: () => void }) {
  return <div className="c5 c5-boot c5-sms-gate" role="main">
    <img src={logo} alt="Sankofa One" width={1146} height={226} />
    <section className="c5-panel">
      <p className="c5-eyebrow"><MessageCircle size={14} /> {L('Deuxième étape de connexion')}</p>
      <h1 className="c5-panel-title">{L('Confirme que c’est bien toi')}</h1>
      <p className="c5-sub">{L('Nous envoyons un code à 6 chiffres sur WhatsApp au')} {phone}.</p>
      <WhatsAppCode operation="signin" onDone={onDone} label={L('Recevoir mon code sur WhatsApp')} />
      {smsFallback && <button type="button" className="c5-link-inline" onClick={onUseSms}>{L('Recevoir plutôt le code par SMS')}</button>}
      <p className="c5-note">{L('Sankofa One ne te demandera jamais ce code par téléphone ou par message.')}</p>
      <button type="button" className="c5-link-inline" onClick={onLogout}>{L('Se déconnecter')}</button>
    </section>
  </div>;
}

const EVENT_LABEL: Record<string, string> = {
  enroll_verify: 'Activation du code WhatsApp', signin_verify: 'Connexion confirmée', change_new_verify: 'Changement de numéro',
  revoke_verify: 'Désactivation du code WhatsApp', change_old_verified: 'Ancien numéro confirmé', signin_send: 'Code de connexion envoyé',
  enroll_send: 'Code d’activation envoyé', change_old_send: 'Code envoyé à l’ancien numéro', change_new_send: 'Code envoyé au nouveau numéro', revoke_send: 'Code de désactivation envoyé',
};
const RESULT_LABEL: Record<string, string> = { ok: 'réussi', refused: 'refusé', failed: 'échec' };

function PhoneFields({ country, setCountry, phone, setPhone }: { country: string; setCountry: (c: string) => void; phone: string; setPhone: (p: string) => void }) {
  return <>
    <label className="c5-field">{L('Pays du numéro')}<select value={country} onChange={e => setCountry(e.target.value)}>{[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => <option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
    <label className="c5-field">{L('Ton numéro WhatsApp')}<input type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="07 07 00 00 00" maxLength={30} autoComplete="tel" /></label>
  </>;
}

/** Mon compte → Sécurité: WhatsApp number, reinforced change, deactivation, history, global sign-out. */
export function WhatsAppSecurityCard() {
  const [status, setStatus] = useState<Status | null>(null);
  const [step, setStep] = useState<'idle' | 'enroll' | 'change_old' | 'change_new' | 'revoke'>('idle');
  const [country, setCountry] = useState('CI');
  const [phone, setPhone] = useState('');
  const [notice, setNotice] = useState('');
  const load = () => void authSecurityStatus().then(setStatus).catch(() => setStatus(null));
  useEffect(load, []);
  const done = (msg: string) => { setStep('idle'); setPhone(''); setNotice(L(msg)); load(); };
  const wa = status?.whatsapp;
  return <div className="aux-panel aux-padded c5-sms-card">
    <div className="aux-section-title"><Smartphone size={20} /><h3>{L('Code WhatsApp à la connexion')}</h3></div>
    {notice && <p className="c5-note ok" role="status">{notice}</p>}
    {!status || !wa ? <p className="c5-note">{L('Chargement…')}</p> : wa.active ? <>
      <p className="c5-note ok"><ShieldCheck size={14} /> {L('Activé sur le')} <b>{wa.phone}</b>{wa.verifiedAt ? ` · ${L('vérifié le')} ${new Date(wa.verifiedAt).toLocaleDateString(appLocale())}` : ''}</p>
      {step === 'idle' && <div className="c5-actions">
        <button type="button" className="c5-btn secondary" onClick={() => { setNotice(''); setStep('change_old'); }}>{L('Modifier mon numéro')}</button>
        <button type="button" className="c5-btn secondary" onClick={() => { setNotice(''); setStep('revoke'); }}>{L('Désactiver')}</button>
      </div>}
      {step === 'change_old' && <><p className="c5-note">{L('Étape 1 sur 2 : confirme d’abord avec ton numéro actuel.')}</p><WhatsAppCode operation="change_old" label={L('Recevoir un code sur mon numéro actuel')} onDone={() => setStep('change_new')} /></>}
      {step === 'change_new' && <><p className="c5-note">{L('Étape 2 sur 2 : indique ton nouveau numéro.')}</p><PhoneFields country={country} setCountry={setCountry} phone={phone} setPhone={setPhone} /><WhatsAppCode key={`${country}${phone}`} operation="change_new" phone={phone} country={country} label={L('Recevoir un code sur le nouveau numéro')} onDone={() => done('Ton nouveau numéro est enregistré. Tes autres appareils devront le confirmer.')} /></>}
      {step === 'revoke' && <WhatsAppCode operation="revoke" label={L('Recevoir un code pour désactiver')} onDone={() => done('Le code WhatsApp est désactivé.')} />}
      {step !== 'idle' && <button type="button" className="c5-link-inline" onClick={() => setStep('idle')}>{L('Annuler')}</button>}
    </> : !wa.serviceReady ? <p className="c5-note warn">{L('Le code WhatsApp sera disponible dès l’activation du service par Sankofa One.')}</p> : step === 'enroll' ? <>
      <PhoneFields country={country} setCountry={setCountry} phone={phone} setPhone={setPhone} />
      {!wa.countries.includes(country) && <p className="c5-note warn">{L('Le code WhatsApp n’est pas encore disponible pour ce pays. Garde le code SMS ou ton mot de passe.')}</p>}
      <WhatsAppCode key={`${country}${phone}`} operation="enroll" phone={phone} country={country} label={L('Recevoir le code de vérification')} onDone={() => done('Code WhatsApp activé. Il sera demandé à chaque nouvelle connexion.')} />
      <button type="button" className="c5-link-inline" onClick={() => setStep('idle')}>{L('Annuler')}</button>
    </> : <button type="button" className="c5-btn c5-btn-wa" onClick={() => { setNotice(''); setStep('enroll'); }}><MessageCircle size={17} /> {L('Activer le code WhatsApp')}</button>}

    {status && status.history.length > 0 && <details className="c5-sec-history"><summary><History size={14} /> {L('Historique de sécurité')}</summary><ul>
      {status.history.map((h, i) => <li key={i}><span>{L(EVENT_LABEL[h.event] ?? h.event)}</span><span>{L(RESULT_LABEL[h.result] ?? h.result)}</span><time>{new Date(h.at).toLocaleString(appLocale(), { dateStyle: 'short', timeStyle: 'short' })}</time></li>)}
    </ul></details>}
    <button type="button" className="c5-btn secondary" onClick={() => { if (confirm(L('Déconnecter tous tes appareils, y compris celui-ci ?'))) void supabase.auth.signOut({ scope: 'global' }); }}><LogOut size={16} /> {L('Déconnecter tous mes appareils')}</button>
  </div>;
}

/** Back office (global admins): channel activation per country, code lifetime, caps, test mode and volumes. */
export function AuthChannelAdmin() {
  const [data, setData] = useState<Awaited<ReturnType<typeof authChannelAdmin>> | null>(null);
  const [form, setForm] = useState<ChannelSettings | null>(null);
  const [testNumbers, setTestNumbers] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const load = () => void authChannelAdmin().then(d => { setData(d); setForm(d.settings); setTestNumbers(d.settings.testNumbers.join('\n')); }).catch(e => setError(errText(e, 'Accès refusé.')));
  useEffect(load, []);
  if (error) return <p className="one-error" role="alert">{error}</p>;
  if (!data || !form) return <p className="c5-note">{L('Chargement…')}</p>;
  const toggle = (c: string) => setForm({ ...form, countries: form.countries.includes(c) ? form.countries.filter(x => x !== c) : [...form.countries, c] });
  async function save() {
    setMsg(''); setError('');
    const numbers = testNumbers.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
    try { const r = await saveAuthChannelSettings({ data: { ...form!, testNumbers: numbers } }); if (r.ok) { setMsg(L('Réglages enregistrés.')); load(); } else setError(r.message); }
    catch (e) { setError(errText(e, 'Enregistrement impossible.')); }
  }
  return <div className="aux-panel aux-padded c5-sms-card">
    <div className="aux-section-title"><MessageCircle size={20} /><h3>{L('Code WhatsApp : réglages')}</h3></div>
    <p className={`c5-note ${data.configured ? 'ok' : 'warn'}`}>{data.configured ? L('Compte WhatsApp et modèle d’authentification configurés.') : L('Non opérationnel : secrets WhatsApp ou modèle d’authentification approuvé manquants.')}</p>
    <label className="c5-check"><input type="checkbox" checked={form.enabled} onChange={e => setForm({ ...form, enabled: e.target.checked })} /> {L('Canal activé')}</label>
    {!form.enabled && <p className="c5-note">{L('Désactivé, le canal bloque la connexion des comptes qui ont activé le code WhatsApp sans code SMS.')}</p>}
    <label className="c5-check"><input type="checkbox" checked={form.testMode} onChange={e => setForm({ ...form, testMode: e.target.checked })} /> {L('Mode test : uniquement les numéros ci-dessous')}</label>
    <label className="c5-field">{L('Numéros de test (format +225…)')}<textarea rows={3} value={testNumbers} onChange={e => setTestNumbers(e.target.value)} /></label>
    <div className="c5-actions">
      <label className="c5-field">{L('Durée du code (secondes)')}<input type="number" min={60} max={900} value={form.codeTtlSeconds} onChange={e => setForm({ ...form, codeTtlSeconds: Number(e.target.value) })} /></label>
      <label className="c5-field">{L('Essais maximum')}<input type="number" min={1} max={10} value={form.maxAttempts} onChange={e => setForm({ ...form, maxAttempts: Number(e.target.value) })} /></label>
      <label className="c5-field">{L('Plafond mensuel de messages')}<input type="number" min={0} value={form.monthlyMessageCap} onChange={e => setForm({ ...form, monthlyMessageCap: Number(e.target.value) })} /></label>
    </div>
    <fieldset className="c5-country-grid"><legend>{L('Pays ouverts')}</legend>{[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(c => <label key={c.code} className="c5-check"><input type="checkbox" checked={form.countries.includes(c.code)} onChange={() => toggle(c.code)} /> {c.name}</label>)}</fieldset>
    <button type="button" className="c5-btn" onClick={() => void save()}>{L('Enregistrer')}</button>
    {msg && <p className="c5-note ok" role="status">{msg}</p>}
    <h4>{L('Messages envoyés')}</h4>
    {data.usage.length === 0 ? <p className="c5-note">{L('Aucun message envoyé.')}</p> : <table className="c5-usage"><thead><tr><th>{L('Mois')}</th><th>{L('Pays')}</th><th>{L('Envoyés')}</th><th>{L('Remis')}</th><th>{L('Échecs')}</th></tr></thead><tbody>
      {data.usage.map((u, i) => <tr key={i}><td>{String(u.period).slice(0, 7)}</td><td>{u.country}</td><td>{u.sent}</td><td>{u.delivered}</td><td>{u.failed}</td></tr>)}
    </tbody></table>}
  </div>;
}
