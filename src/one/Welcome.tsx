import { useState, type FormEvent } from 'react';
import { ArrowRight, BriefcaseBusiness, Check, CirclePlus, ShieldCheck, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import './one.css';

const spaces = [
  { id: 'create', title: 'Créer', icon: CirclePlus },
  { id: 'manage', title: 'Gérer', icon: BriefcaseBusiness },
  { id: 'secure', title: 'Sécuriser', icon: ShieldCheck },
  { id: 'grow', title: 'Développer', icon: TrendingUp },
];

export function Welcome() {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setInfo('');
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Adresse e-mail ou mot de passe incorrect.' : error.message);
      } else if (mode === 'signup') {
        if (password.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères.');
        const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name: name.trim() }, emailRedirectTo: window.location.origin } });
        if (error) throw new Error(error.message);
        if (!data.session) setInfo('Vérifiez votre boîte e-mail pour confirmer votre compte, puis connectez-vous.');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw new Error(error.message);
        setInfo('Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.');
      }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  return <div className="one-welcome"><section className="one-welcome-story"><div className="one-wordmark">SANKOFA <b>one</b><small>PAR LEGALIS AFRICA</small></div><span className="one-welcome-label">VOTRE ENTREPRISE. TOUT SIMPLEMENT.</span><h1>Vos ambitions.<br />Notre engagement.<br /><em>Un seul espace.</em></h1><p>De la première idée à votre prochaine étape de croissance, avancez avec clarté.</p><div className="one-welcome-spaces">{spaces.map(s => <span key={s.id}><s.icon size={20} />{s.title}</span>)}</div><footer>CÔTE D’IVOIRE <span>·</span> CONÇU POUR LES ENTREPRENEURS</footer></section>
    <section className="one-welcome-form"><span className="one-welcome-country">🇨🇮 &nbsp; Pays pilote · Côte d’Ivoire</span>
      <form className="one-welcome-form-inner" onSubmit={submit}>
        <span className="one-eyebrow">BIENVENUE SUR SANKOFA ONE</span>
        <h2>{mode === 'signup' ? <>Créez votre<br />espace entreprise.</> : mode === 'reset' ? <>Mot de passe<br />oublié ?</> : <>Votre prochain chapitre<br />commence ici.</>}</h2>
        <p>{mode === 'signup' ? 'Un compte, toutes vos entreprises.' : mode === 'reset' ? 'Recevez un lien pour choisir un nouveau mot de passe.' : 'Connectez-vous pour retrouver vos dossiers.'}</p>
        <div className="one-demo-note"><ShieldCheck size={21} /><div><strong>Version pilote</strong><p>Aucune opération officielle ni transaction réelle. N’ajoutez pas de données personnelles sensibles.</p></div></div>
        {mode === 'signup' && <><label htmlFor="w-name">Nom complet</label><input id="w-name" value={name} onChange={e => setName(e.target.value)} required maxLength={120} autoComplete="name" /></>}
        <label htmlFor="w-email">Adresse e-mail</label><input id="w-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
        {mode !== 'reset' && <><label htmlFor="w-pass">Mot de passe</label><input id="w-pass" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === 'signup' ? 8 : 1} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></>}
        {error && <div className="one-error" role="alert">{error}</div>}
        {info && <div className="one-demo-note" role="status"><Check size={18} /><div><p>{info}</p></div></div>}
        <button className="one-button primary" type="submit" disabled={busy}>{busy ? 'Un instant…' : mode === 'signup' ? 'Créer mon compte' : mode === 'reset' ? 'Envoyer le lien' : 'Se connecter'}<ArrowRight size={18} /></button>
        <small>
          {mode === 'signin' ? <><button type="button" className="one-text-button" onClick={() => setMode('signup')}>Créer un compte</button> · <button type="button" className="one-text-button" onClick={() => setMode('reset')}>Mot de passe oublié</button></> : <button type="button" className="one-text-button" onClick={() => setMode('signin')}>J’ai déjà un compte</button>}
        </small>
        <div className="one-welcome-trust"><Check size={14} />Données persistantes <span>·</span><Check size={14} />Accès par entreprise</div>
      </form>
      <span className="one-welcome-help">SANKOFA ONE · LEGALIS AFRICA</span></section></div>;
}
