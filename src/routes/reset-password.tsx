import { useLangRefresh } from '@/one/useUiLang';
import { PasswordInput } from '@/one/PasswordInput';
import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useState, type FormEvent } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';

export const Route = createFileRoute('/reset-password')({
  head: () => ({ meta: [
    { title: 'Nouveau mot de passe — SANKOFA ONE' },
    { name: 'description', content: 'Choisis un nouveau mot de passe pour ton compte SANKOFA ONE.' },
    { property: 'og:title', content: 'Nouveau mot de passe — SANKOFA ONE' },
    { property: 'og:description', content: 'Choisis un nouveau mot de passe pour ton compte SANKOFA ONE.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: ResetPassword,
});

function ResetPassword() {
  useLangRefresh();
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
  return <PublicShell>
    <C5Head eyebrow="ONE ID" title="Choisis un nouveau mot de passe" sub="8 caractères minimum." />
    <form className="c5-panel pg-narrow" style={{ display: 'grid', gap: 14 }} onSubmit={submit}>
      <label className="c5-field" htmlFor="np">Nouveau mot de passe<PasswordInput id="np" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} autoComplete="new-password" /></label>
      {error && <p className="pg-error" role="alert">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" disabled={busy}>{busy ? 'Un instant…' : 'Enregistrer'} →</button></div>
    </form>
  </PublicShell>;
}
