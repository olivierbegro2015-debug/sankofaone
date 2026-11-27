import { useLangRefresh } from '@/one/useUiLang';
import { useEffect, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Building2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { getPartnerHandover } from '@/one/partnerHandover.functions';
import { request } from '@/one/api';
import { countryName } from '@/one/countries';
import { PROFESSION_LABELS } from '@/one/partnerProfessions';
import { loginHref } from '@/one/loginLink';
import { L } from '@/one/appI18n';

export const Route = createFileRoute('/confier/$token')({
  loader: ({ params }) => getPartnerHandover({ data: { token: params.token } }).catch(() => ({ ok: false as const })),
  head: () => ({ meta: [
    { title: 'Récupérer mon entreprise — Sankofa One' },
    { name: 'description', content: 'Ton partenaire a créé ton entreprise avec Sankofa One : récupère-la dans ton propre compte.' },
    { property: 'og:title', content: 'Récupérer mon entreprise — Sankofa One' },
    { property: 'og:description', content: 'Récupère l’entreprise que ton partenaire a créée pour toi, avec tous tes documents.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' }, { name: 'referrer', content: 'no-referrer' },
  ] }),
  component: PartnerHandover,
});

function PartnerHandover() {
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
      await request<{ businessId: string }>('/v2/partner-handover/accept', { method: 'POST', body: JSON.stringify({ token, consent: true }) });
      window.location.href = '/?espace=1';
    } catch (x) { setError(x instanceof Error ? x.message : L('Impossible de récupérer l’entreprise.')); }
    finally { setBusy(false); }
  }
  return <PublicShell>
    <C5Head eyebrow={L('Sankofa One · Ton partenaire')} title={L('Récupère ton entreprise')} />
    <section className="c5-panel pg-narrow" style={{ display: 'grid', gap: 12 }}>
      {!r.ok ? <p role="alert" className="pg-error">{L('Ce lien n’est plus valable. Demande un nouveau lien à ton partenaire.')}</p>
      : r.expired ? <p role="alert" className="pg-error">{L('Ce lien a expiré. Demande un nouveau lien à ton partenaire.')}</p>
      : <>
        <p><Building2 size={18} style={{ display: 'inline', verticalAlign: '-3px' }} /> <strong>{r.businessName}</strong> · {countryName(r.country)}</p>
        <p>{L('Créée pour toi par')} <strong>{r.organization}</strong> · {L(PROFESSION_LABELS[r.profession] ?? r.profession)}</p>
        <p>{L('Récupère ton entreprise et tous tes documents dans ton propre compte. Tu deviens le dirigeant : c’est toi qui décides.')}</p>
        {signedIn === false && <a className="c5-btn" href={loginHref(r.country, 'signup', { next: `/confier/${token}` })}>{L('Je m’inscris ou je me connecte')}</a>}
        {signedIn && <>
          <label className="c5-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>{L('J’accepte que mon partenaire garde un accès pour m’accompagner. Il prépare, mais ne valide rien à ma place. Je peux retirer cet accès à tout moment.')}</span></label>
          <button className="c5-btn" disabled={!consent || busy} onClick={() => void accept()}>{busy ? L('Envoi…') : L('Récupérer mon entreprise')}</button>
        </>}
        {error && <p role="alert" className="pg-error">{error}</p>}
      </>}
    </section>
  </PublicShell>;
}
