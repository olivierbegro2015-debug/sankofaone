import { useLangRefresh } from '@/one/useUiLang';
import { useEffect, useState, type FormEvent } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Building2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { getDeskHandover } from '@/one/deskHandover.functions';
import { request } from '@/one/api';
import { L } from '@/one/appI18n';

export const Route = createFileRoute('/remise/$token')({
  loader: ({ params }) => getDeskHandover({ data: { token: params.token } }).catch(() => ({ ok: false as const })),
  head: () => ({ meta: [
    { title: 'Récupérer mon entreprise — Sankofa One' },
    { name: 'description', content: 'Ton entreprise a été créée au guichet numérique : récupère-la avec tes documents dans ton compte Sankofa One.' },
    { property: 'og:title', content: 'Récupérer mon entreprise — Sankofa One' },
    { property: 'og:description', content: 'Récupère l’entreprise créée pour toi au guichet numérique, avec tous tes documents.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: Handover,
});

function Handover() {
  useLangRefresh();
  const r = Route.useLoaderData();
  const { token } = Route.useParams();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [idNumber, setIdNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session))); }, []);
  async function accept(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const a = await request<{ businessId: string }>('/v2/desk-handover/accept', { method: 'POST', body: JSON.stringify({ token, idNumber }) });
      if (a.businessId) window.location.href = '/?espace=1';
    } catch (x) { setError(x instanceof Error ? x.message : L('Impossible de récupérer l’entreprise.')); }
    finally { setBusy(false); }
  }
  return <PublicShell>
    <C5Head eyebrow={L('Sankofa One · Guichet numérique')} title={r.ok && r.firstName ? `${r.firstName}, ${L('ton entreprise est prête')}` : L('Récupérer mon entreprise')} />
    <section className="c5-panel pg-narrow" style={{ display: 'grid', gap: 12 }}>
      {!r.ok ? <p role="alert" className="pg-error">{L('Ce lien n’est plus valable. Demande un nouveau lien à ton agent du guichet.')}</p>
      : r.expired ? <p role="alert" className="pg-error">{L('Ce lien a expiré. Demande un nouveau lien à ton agent du guichet.')}</p>
      : <>
        <p><Building2 size={18} style={{ display: 'inline', verticalAlign: '-3px' }} /> <strong>{r.businessName}</strong> · {L('créée avec')} {r.organization}</p>
        <p>{L('Récupère ton entreprise et tous tes documents dans ton propre compte. Tu pourras ensuite la gérer toi-même.')}</p>
        {signedIn === false && <a className="c5-btn" href={`/?next=${encodeURIComponent(`/remise/${token}`)}#acces`}>{L('Créer mon compte ou me connecter')}</a>}
        {signedIn && <form onSubmit={accept} style={{ display: 'grid', gap: 10 }}>
          <label className="c5-field">{L('Numéro de ta pièce d’identité (CNI ou passeport)')}<input className="c5-input" required maxLength={40} autoComplete="off" value={idNumber} onChange={e => setIdNumber(e.target.value)} /></label>
          <button className="c5-btn" type="submit" disabled={busy || !idNumber.trim()}>{busy ? L('Vérification…') : L('Récupérer mon entreprise')}</button>
        </form>}
        {error && <p role="alert" className="pg-error">{error}</p>}
      </>}
    </section>
  </PublicShell>;
}
