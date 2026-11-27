import { useLangRefresh } from '@/one/useUiLang';
import { useEffect, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Handshake } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { getBatchInvite } from '@/one/batchInvite.functions';
import { request } from '@/one/api';
import { countryName } from '@/one/countries';
import { PROFESSION_LABELS } from '@/one/partnerProfessions';
import { updateIntake } from '@/one/funnelTrack';
import type { Intent } from '@/one/intake';
import { L } from '@/one/appI18n';

export const Route = createFileRoute('/lot/$token')({
  loader: ({ params }) => getBatchInvite({ data: { token: params.token } }).catch(() => ({ ok: false as const })),
  head: () => ({ meta: [
    { title: 'Invitation partenaire — Sankofa One' },
    { name: 'description', content: 'Ton partenaire t’accompagne pour formaliser ton activité avec Sankofa One.' },
    { property: 'og:title', content: 'Invitation partenaire — Sankofa One' },
    { property: 'og:description', content: 'Accepte l’accompagnement de ton partenaire et formalise ton activité.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' },
  ] }),
  component: Invite,
});

function Invite() {
  useLangRefresh();
  const r = Route.useLoaderData();
  const { token } = Route.useParams();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session))); }, []);
  async function accept() {
    setBusy(true); setError('');
    try {
      const a = await request<{ itemId: string; intent: Intent; country: string; activity: string; city: string }>('/v2/partner-invite/accept', { method: 'POST', body: JSON.stringify({ token }) });
      updateIntake({ intent: a.intent, channel: 'partner', batchItem: a.itemId, country: a.country });
      try { sessionStorage.setItem('sankofa.country', a.country); sessionStorage.setItem('sankofa.invite', JSON.stringify({ activity: a.activity, city: a.city })); } catch { /* ignore */ }
      window.location.href = '/?espace=1';
    } catch (e) { setError(e instanceof Error ? e.message : L('Invitation impossible à accepter.')); }
    finally { setBusy(false); }
  }
  return <PublicShell>
    <C5Head eyebrow={L('Sankofa One · Invitation')} title={r.ok && r.firstName ? `${r.firstName}, ${L('ton partenaire t’accompagne')}` : L('Invitation')} />
    <section className="c5-panel pg-narrow" style={{ display: 'grid', gap: 12 }}>
      {!r.ok ? <p role="alert" className="pg-error">{L('Ce lien n’est pas valide ou a été annulé. Demande un nouveau lien à ton partenaire.')}</p>
      : r.expired ? <p role="alert" className="pg-error">{L('Ce lien a expiré. Demande un nouveau lien à ton partenaire.')}</p>
      : r.used ? <p role="status" className="pg-error">{L('Ce lien a déjà été utilisé. Connecte-toi pour retrouver ton dossier.')}</p>
      : <>
        <p><Handshake size={18} style={{ display: 'inline', verticalAlign: '-3px' }} /> <strong>{r.organization}</strong> · {L(PROFESSION_LABELS[r.profession] ?? r.profession)} · {countryName(r.country)}</p>
        <dl className="pg-summary"><dt>{L('Activité')}</dt><dd>{r.activity}</dd><dt>{L('Ville')}</dt><dd>{r.city}</dd>
          <dt>{L('Honoraires de formalisation')}</dt><dd>{L(r.partnerBilled ? 'Pris en charge par ton partenaire' : 'Payés par toi, au moment du dossier')}</dd></dl>
        {signedIn === false && <a className="c5-btn" href={`/?next=${encodeURIComponent(`/lot/${token}`)}#acces`}>{L('Créer mon compte ou me connecter')}</a>}
        {signedIn && <>
          <label className="c5-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>{L('J’accepte que ce partenaire suive l’avancement de mon dossier, conformément au mandat que j’ai signé.')}</span></label>
          <button className="c5-btn" disabled={!consent || busy} onClick={() => void accept()}>{busy ? L('Envoi…') : L('Accepter et continuer')}</button>
        </>}
        {error && <p role="alert" className="pg-error">{error}</p>}
      </>}
    </section>
  </PublicShell>;
}
