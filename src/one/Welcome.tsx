import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, BriefcaseBusiness, Check, CirclePlus, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import './one.css';
import './africa.css';
import atelierImage from '@/assets/sankofa-african-atelier.jpg';
import logoImage from '@/assets/sankofa-one-logo-deep.png';

const spaces = [
  { id: 'create', title: 'Créer', icon: CirclePlus },
  { id: 'manage', title: 'Gérer', icon: BriefcaseBusiness },
  { id: 'secure', title: 'Sécuriser', icon: ShieldCheck },
  { id: 'grow', title: 'Développer', icon: TrendingUp },
];

type Mode = 'signin' | 'signup' | 'reset' | 'otp';

export function Welcome() {
  const [mode, setMode] = useState<Mode>('signin');
  // Arrivée depuis le simulateur : /?mode=signup ou /?mode=otp ouvre directement le bon formulaire.
  useEffect(() => { const m = new URLSearchParams(window.location.search).get('mode'); if (m === 'signup' || m === 'otp' || m === 'signin') setMode(m); }, []);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  function switchMode(next: Mode) {
    setMode(next); setError(''); setInfo(''); setOtpSent(false); setCode('');
  }

  async function sendOtp() {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) throw new Error(frenchAuthError(error.message));
    setOtpSent(true);
    setInfo('Un code à 6 chiffres vient d’être envoyé à votre adresse e-mail. Il est valable quelques minutes.');
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setInfo('');
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(frenchAuthError(error.message));
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name: name.trim() }, emailRedirectTo: window.location.origin } });
        if (error) throw new Error(frenchAuthError(error.message));
        if (!data.session) setInfo('Vérifiez votre boîte e-mail pour confirmer votre compte, puis connectez-vous.');
      } else if (mode === 'otp') {
        if (!otpSent) {
          await sendOtp();
        } else {
          const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
          if (error) throw new Error('Code incorrect ou expiré. Demandez un nouveau code.');
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw new Error(frenchAuthError(error.message));
        setInfo('Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.');
      }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  const heading = mode === 'signup' ? <>Créez votre<br />espace entreprise.</>
    : mode === 'reset' ? <>Mot de passe<br />oublié ?</>
    : mode === 'otp' ? <>Connexion<br />par code.</>
    : <>Votre prochain chapitre<br />commence ici.</>;
  const subheading = mode === 'signup' ? 'Un compte, toutes vos entreprises.'
    : mode === 'reset' ? 'Recevez un lien pour choisir un nouveau mot de passe.'
    : mode === 'otp' ? 'Recevez un code à usage unique par e-mail, sans mot de passe.'
    : 'Connectez-vous pour retrouver vos dossiers.';
  const submitLabel = busy ? 'Un instant…'
    : mode === 'signup' ? 'Créer mon compte'
    : mode === 'reset' ? 'Envoyer le lien'
    : mode === 'otp' ? (otpSent ? 'Vérifier le code' : 'Recevoir mon code')
    : 'Se connecter';

  return <div className="one-welcome"><header className="one-welcome-top"><img className="one-welcome-logo" src={logoImage} alt="Sankofa One, par Legalis Africa" width={1146} height={226} /></header><section className="one-welcome-story"><img className="one-africa-image" src={atelierImage} alt="" width={1536} height={1024} /><span className="one-welcome-label">VOTRE ENTREPRISE. TOUT SIMPLEMENT.</span><h1 className="one-welcome-brand">Sankofa One</h1><p>Vos ambitions prennent racine. Votre entreprise avance.</p><div className="one-welcome-spaces">{spaces.map(s => <span key={s.id}><s.icon size={20} />{s.title}</span>)}</div><div className="one-welcome-links"><Link to="/simulateur"><Sparkles size={16} />Simulateur juridique</Link><Link to="/simulateur"><ArrowRight size={16} />Parler à Djeli, notre IA</Link></div><footer>CÔTE D’IVOIRE <span>·</span> CONÇU POUR LES ENTREPRENEURS</footer></section>
    <section className="one-welcome-form"><span className="one-welcome-country">🇨🇮 &nbsp; Pays pilote · Côte d’Ivoire</span>
      <form className="one-welcome-form-inner" onSubmit={submit}>
        <span className="one-eyebrow">BIENVENUE SUR SANKOFA ONE</span>
        <h2>{heading}</h2>
        <p>{subheading}</p>
        <div className="one-demo-note"><ShieldCheck size={21} /><div><strong>Version pilote</strong><p>Aucune opération officielle ni transaction réelle. N’ajoutez pas de données personnelles sensibles.</p></div></div>
        {mode === 'signup' && <><label htmlFor="w-name">Nom complet</label><input id="w-name" value={name} onChange={e => setName(e.target.value)} required maxLength={120} autoComplete="name" /></>}
        <label htmlFor="w-email">Adresse e-mail</label><input id="w-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" disabled={mode === 'otp' && otpSent} />
        {(mode === 'signin' || mode === 'signup') && <><label htmlFor="w-pass">Mot de passe</label><input id="w-pass" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === 'signup' ? 8 : 1} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></>}
        {mode === 'otp' && otpSent && <><label htmlFor="w-code">Code reçu par e-mail</label><input id="w-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" placeholder="••••••" style={{ letterSpacing: '0.5em', textAlign: 'center', fontSize: '1.2rem' }} /></>}
        {error && <div className="one-error" role="alert">{error}</div>}
        {info && <div className="one-demo-note" role="status"><Check size={18} /><div><p>{info}</p></div></div>}
        <button className="one-button primary" type="submit" disabled={busy}>{submitLabel}<ArrowRight size={18} /></button>
        <small>
          {mode === 'signin' && <><button type="button" className="one-text-button" onClick={() => switchMode('otp')}>Connexion par code</button> · <button type="button" className="one-text-button" onClick={() => switchMode('signup')}>Créer un compte</button> · <button type="button" className="one-text-button" onClick={() => switchMode('reset')}>Mot de passe oublié</button></>}
          {mode === 'otp' && <>{otpSent && <><button type="button" className="one-text-button" onClick={() => { setError(''); setInfo(''); void sendOtp().catch(e => setError((e as Error).message)); }}>Renvoyer un code</button> · </>}<button type="button" className="one-text-button" onClick={() => switchMode('signin')}>Connexion classique</button></>}
          {(mode === 'signup' || mode === 'reset') && <button type="button" className="one-text-button" onClick={() => switchMode('signin')}>J’ai déjà un compte</button>}
        </small>
        <div className="one-welcome-trust"><Check size={14} />Données persistantes <span>·</span><Check size={14} />Accès par entreprise</div>
      </form>
      <span className="one-welcome-help">SANKOFA ONE · LEGALIS AFRICA</span></section></div>;
}

function frenchAuthError(m: string): string {
  const wait = m.match(/after (\d+) seconds?/i);
  if (wait) return `Par sécurité, patientez ${wait[1]} secondes avant de redemander un code.`;
  if (/rate limit|too many/i.test(m)) return 'Trop de demandes. Réessayez dans quelques minutes.';
  if (/signups not allowed|user not found/i.test(m)) return 'Aucun compte ne correspond à cette adresse. Créez d’abord votre compte.';
  if (/invalid login credentials/i.test(m)) return 'Adresse e-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(m)) return 'Confirmez d’abord votre adresse e-mail via le lien reçu.';
  if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cette adresse. Connectez-vous.';
  if (/password/i.test(m) && /(weak|pwned|leaked|short)/i.test(m)) return 'Mot de passe trop faible ou déjà compromis. Choisissez-en un autre.';
  if (/could not be delivered|suppress|bounce/i.test(m)) return 'Les e-mails vers cette adresse ne sont pas distribuables. Vérifiez l’adresse ou utilisez-en une autre.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Adresse e-mail invalide.';
  return m;
}
