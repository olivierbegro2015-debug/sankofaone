import { PasswordInput } from '@/one/PasswordInput';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { supabase } from '@/integrations/supabase/client';
import '../one/one.css';

export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [
    { title: 'Nouveau mot de passe — Sankofa One' },
    { name: 'description', content: 'Choisissez un nouveau mot de passe pour votre compte Sankofa One.' },
    { property: 'og:title', content: 'Nouveau mot de passe — Sankofa One' },
    { property: 'og:description', content: 'Choisissez un nouveau mot de passe pour votre compte Sankofa One.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setError(error.message); else navigate({ to: '/' });
  }
  return <div className="one-welcome"><section className="one-welcome-form" style={{ gridColumn: '1 / -1' }}><form className="one-welcome-form-inner" onSubmit={submit}>
    <span className="one-eyebrow">SANKOFA ONE</span><h2>Choisissez un nouveau mot de passe</h2>
    <label htmlFor="np">Nouveau mot de passe</label><PasswordInput id="np" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" />
    {error && <div className="one-error" role="alert">{error}</div>}
    <button className="one-button primary" disabled={busy}>{busy ? 'Un instant…' : 'Enregistrer'}</button>
  </form></section></div>;
}
