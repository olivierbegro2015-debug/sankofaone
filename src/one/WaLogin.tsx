// « Continuer avec WhatsApp »: sign up or sign in with a phone number only (code sent on WhatsApp).
import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { L, appLocale } from './appI18n';
import { OTP_LENGTH, OTP_RESEND_DELAY_MS } from './authOtp';
import { waLoginAvailability, waLoginComplete, waLoginStart, waLoginVerify } from './waLogin.functions';
import { CountrySearchSelect } from './CountrySearchSelect';
import { userErrorText } from './userError';
import './uxLotETerms';

type Step = 'phone' | 'code' | 'profile';

export function WaLogin({ country: initialCountry, onSignedIn }: { country: string; onSignedIn?: () => void }) {
  const [avail, setAvail] = useState<{ available: boolean; countries: string[] } | null>(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>('phone');
  const [country, setCountry] = useState(initialCountry || 'CI');
  const [phone, setPhone] = useState('');
  const [ch, setCh] = useState<{ id: string; nonce: string; phone: string; expiresAt: number; sentAt: number } | null>(null);
  const [code, setCode] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now());
  useEffect(() => { void waLoginAvailability().then(setAvail).catch(() => setAvail({ available: false, countries: [] })); }, []);
  useEffect(() => { if (step !== 'code') return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [step]);

  const finish = async (tokenHash: string) => {
    const { error: e } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });
    if (e) throw new Error(L('Connexion impossible pour le moment. Réessaie.'));
    onSignedIn?.();
  };
  const run = async (fn: () => Promise<void>) => { setBusy(true); setError(''); try { await fn(); } catch (e) { setError(userErrorText(e, L('Une erreur est survenue. Réessaie.'))); } finally { setBusy(false); } };

  const send = () => run(async () => {
    const r = await waLoginStart({ data: { phone, country, lang: appLocale().slice(0, 2) } });
    if (!r.ok) { setError(L(r.message)); return; }
    setCh({ id: r.challengeId, nonce: r.nonce, phone: r.phone, expiresAt: Date.parse(r.expiresAt), sentAt: Date.now() }); setCode(''); setStep('code');
  });
  const verify = () => run(async () => {
    if (!ch) return;
    const r = await waLoginVerify({ data: { challengeId: ch.id, nonce: ch.nonce, code } });
    if (!r.ok) { setError(L(r.message)); setCode(''); return; }
    if (r.status === 'new') { setStep('profile'); return; }
    await finish(r.tokenHash);
  });
  const complete = () => run(async () => {
    if (!ch) return;
    const r = await waLoginComplete({ data: { challengeId: ch.id, nonce: ch.nonce, firstName, lastName, acceptTerms: true } });
    if (!r.ok) { setError(L(r.message)); return; }
    await finish(r.tokenHash);
  });

  if (!avail) return null;
  // Pays pas encore ouvert : le bouton d'envoi reste bloqué, l'avertissement explique quoi faire.
  const countryOpen = avail.countries.includes(country);
  const left = ch ? Math.max(0, Math.round((ch.expiresAt - now) / 1000)) : 0;
  const resendIn = ch ? Math.max(0, Math.ceil((ch.sentAt + OTP_RESEND_DELAY_MS - now) / 1000)) : 0;
  return <div className="c5-wa-login">
    {!open ? <>
      <button type="button" className="c5-btn c5-btn-wa" disabled={!avail.available} onClick={() => setOpen(true)}><MessageCircle size={18} /> {L('Continuer avec mon numéro WhatsApp')}</button>
      {!avail.available && <p className="c5-note">{L('La connexion par numéro WhatsApp s’ouvrira dès l’activation du service. Utilise ton e-mail en attendant.')}</p>}
    </> : <div className="c5-form">
      {step === 'phone' && <form onSubmit={e => { e.preventDefault(); if (countryOpen) void send(); }} className="c5-form">
        <p className="c5-sub">{L('Pas besoin d’e-mail : tu reçois un code sur WhatsApp. Si tu n’as pas encore de compte, il est créé.')}</p>
        <label className="c5-field">{L('Pays du numéro')}<CountrySearchSelect kind="phone" label={L('Pays du numéro')} value={country} onChange={setCountry} /></label>
        {!countryOpen && <p className="c5-note warn">{L('Pas encore ouvert dans ce pays : utilise ton e-mail.')}</p>}
        <label className="c5-field">{L('Ton numéro WhatsApp')}<input type="tel" value={phone} onChange={e => setPhone(e.target.value)} required maxLength={30} autoComplete="tel" placeholder="07 07 00 00 00" /></label>
        <button className="c5-btn c5-btn-wa" type="submit" disabled={busy || !phone.trim() || !countryOpen}><MessageCircle size={17} /> {busy ? L('Envoi…') : L('Recevoir mon code sur WhatsApp')}</button>
      </form>}
      {step === 'code' && ch && <form onSubmit={e => { e.preventDefault(); void verify(); }} className="c5-form">
        <p className="c5-note">{L('Code envoyé sur WhatsApp au')} <b>{ch.phone}</b></p>
        <label className="c5-field">{L('Code à 6 chiffres')}<input value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, OTP_LENGTH))} inputMode="numeric" autoComplete="one-time-code" pattern={`\\d{${OTP_LENGTH}}`} required autoFocus className="c5-otp-single" /></label>
        <p className="c5-note">{left > 0 ? `${L('Valable encore')} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : L('Code expiré. Demande un nouveau code.')}</p>
        <div className="c5-actions">
          <button className="c5-btn" type="submit" disabled={busy || code.length !== OTP_LENGTH || left === 0}>{busy ? L('Vérification…') : L('Valider le code')}</button>
          <button className="c5-btn secondary" type="button" disabled={busy || resendIn > 0} onClick={() => void send()}>{resendIn > 0 ? `${L('Renvoyer dans')} ${resendIn} s` : L('Renvoyer un code')}</button>
        </div>
        <p className="c5-note">{L('Sankofa One ne te demandera jamais ce code par téléphone ou par message.')}</p>
      </form>}
      {step === 'profile' && <form onSubmit={e => { e.preventDefault(); void complete(); }} className="c5-form">
        <p className="c5-note ok">{L('Numéro confirmé. Dernière étape : ton nom.')}</p>
        <label className="c5-field">{L('Prénom')}<input value={firstName} onChange={e => setFirstName(e.target.value)} required maxLength={60} autoComplete="given-name" /></label>
        <label className="c5-field">{L('Nom')}<input value={lastName} onChange={e => setLastName(e.target.value)} required maxLength={60} autoComplete="family-name" /></label>
        <label className="c5-check"><input type="checkbox" checked={terms} onChange={e => setTerms(e.target.checked)} required /> <span>{L('J’accepte les')} <a href="/cgu" target="_blank" rel="noreferrer">{L('conditions d’utilisation')}</a> {L('et la')} <a href="/confidentialite" target="_blank" rel="noreferrer">{L('politique de confidentialité')}</a>.</span></label>
        <button className="c5-btn" type="submit" disabled={busy || !terms || !firstName.trim() || !lastName.trim()}>{busy ? L('Création…') : L('Je m’inscris')}</button>
      </form>}
      {error && <p className="one-error" role="alert">{error}</p>}
      <button type="button" className="c5-link-inline" onClick={() => { setOpen(false); setStep('phone'); setError(''); setCh(null); }}>{L('Utiliser plutôt mon e-mail')}</button>
    </div>}
    <p className="c5-or"><span>{L('ou avec ton e-mail')}</span></p>
  </div>;
}
