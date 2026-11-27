import { useLangRefresh } from '@/one/useUiLang';
import { useEffect, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Inbox, ShieldCheck } from 'lucide-react';
import '@/one/apiTerms';
import { supabase } from '@/integrations/supabase/client';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { getSubmissionInvite, refuseSubmissionInvite } from '@/one/submissionInvite.functions';
import { request } from '@/one/api';
import { countryName } from '@/one/countries';
import { updateIntake } from '@/one/funnelTrack';
import { API_FAMILIES } from '@/one/apiAccess';
import type { Intent } from '@/one/intake';
import { L, appLocale } from '@/one/appI18n';

export const Route = createFileRoute('/reprise/$token')({
  loader: ({ params }) => /^[A-Za-z0-9_-]{43}$/.test(params.token) ? getSubmissionInvite({ data: { token: params.token } }).catch(() => ({ ok: false as const })) : { ok: false as const },
  head: () => ({ meta: [
    { title: 'Proposition reçue — Sankofa One' },
    { name: 'description', content: 'Une application partenaire te propose de continuer avec Sankofa One. Tu décides : accepter ou refuser.' },
    { property: 'og:title', content: 'Proposition reçue — Sankofa One' },
    { property: 'og:description', content: 'Accepte ou refuse la proposition envoyée par une application partenaire.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex' }, { name: 'referrer', content: 'no-referrer' },
  ] }),
  component: Reprise,
});

const familyLabel = (f: string) => API_FAMILIES.find(([id]) => id === f)?.[1] ?? f;

function Reprise() {
  useLangRefresh();
  const r = Route.useLoaderData();
  const { token } = Route.useParams();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [consent, setConsent] = useState(false);
  const [share, setShare] = useState(false);
  const [contact, setContact] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState<'' | 'refused'>('');
  useEffect(() => { void supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session))); }, []);

  async function accept() {
    setBusy(true); setError('');
    try {
      const a = await request<{ kind: 'LEAD' | 'DOSSIER'; country: string; activity?: string; city?: string; intent?: Intent | null; campaign?: string }>('/v2/api-submissions/accept', { method: 'POST', body: JSON.stringify({ token, consent, contact, shareProgress: share }) });
      if (a.kind === 'LEAD') {
        updateIntake({ channel: 'partner', country: a.country, ...(a.campaign ? { campaign: a.campaign } : {}), ...(a.intent ? { intent: a.intent } : {}) });
        try { sessionStorage.setItem('sankofa.country', a.country); sessionStorage.setItem('sankofa.invite', JSON.stringify({ activity: a.activity, city: a.city })); } catch { /* ignore */ }
      }
      window.location.href = '/?espace=1';
    } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible. Réessaie.')); }
    finally { setBusy(false); }
  }
  async function refuse() {
    setBusy(true); setError('');
    try { const x = await refuseSubmissionInvite({ data: { token } }); if (x.ok) setDone('refused'); else setError(L('Cette proposition a déjà été traitée.')); }
    catch { setError(L('Action impossible. Réessaie.')); }
    finally { setBusy(false); }
  }

  const ok = r.ok ? r : null;
  return <PublicShell>
    <C5Head eyebrow={L('Sankofa One · Proposition reçue')} title={ok ? `${ok.firstName}, ${L('une application te propose de continuer avec Sankofa One')}` : L('Proposition reçue')} />
    <section className="c5-panel pg-narrow" style={{ display: 'grid', gap: 12 }}>
      {!ok ? <p role="alert" className="pg-error">{L('Ce lien n’est pas valide ou a été annulé.')}</p>
      : done === 'refused' ? <p role="status">{L('C’est noté : tu as refusé. Les informations envoyées ont été effacées.')}</p>
      : ok.status !== 'RECEIVED' || ok.expired ? <p role="alert" className="pg-error">{ok.expired || ok.status === 'EXPIRED' ? L('Ce lien a expiré : les informations ont été effacées. Demande un nouvel envoi.') : L('Cette proposition a déjà été traitée.')}</p>
      : <>
        <p><Inbox size={18} style={{ display: 'inline', verticalAlign: '-3px' }} /> <strong>{ok.app.name}</strong> · {L(familyLabel(ok.app.family))} · {countryName(ok.country)}</p>
        <dl className="pg-summary">
          <dt>{L('Proposition')}</dt><dd>{ok.kind === 'DOSSIER' ? L('Dossier de création à préparer') : L('Prise de contact pour formaliser ton activité')}</dd>
          {ok.companyName && <><dt>{L('Entreprise')}</dt><dd>{ok.companyName}{ok.legalForm ? ` · ${ok.legalForm}` : ''}</dd></>}
          <dt>{L('Activité')}</dt><dd>{ok.activity}</dd><dt>{L('Ville')}</dt><dd>{ok.city}</dd>
          <dt>{L('Contact transmis')}</dt><dd>{ok.contact}</dd>
          <dt>{L('Ton accord recueilli')}</dt><dd>{L(ok.consentMethod)}{ok.consentAt ? ` · ${new Date(ok.consentAt).toLocaleDateString(appLocale())}` : ''}</dd>
          <dt>{L('Valable jusqu’au')}</dt><dd>{new Date(ok.expiresAt).toLocaleDateString(appLocale())}</dd>
        </dl>
        <p className="c5-note"><ShieldCheck size={16} style={{ display: 'inline', verticalAlign: '-3px' }} /> {L('Rien n’est créé dans Sankofa One tant que tu n’as pas accepté. Si tu acceptes, un brouillon est créé dans ton compte : tu le complètes, tu ajoutes toi-même tes pièces et tu confirmes avant tout envoi. Aucun dossier n’est déposé automatiquement auprès d’une administration.')}</p>
        {signedIn === false && <a className="c5-btn" href={`/?next=${encodeURIComponent(`/reprise/${token}`)}#acces`}>{L('Créer mon compte ou me connecter')}</a>}
        {signedIn && <>
          <label className="c5-field">{L('Confirme le numéro ou l’e-mail que tu as donné à cette application')}<input value={contact} onChange={e => setContact(e.target.value)} maxLength={160} autoComplete="off" placeholder={ok.contact} disabled={busy} /></label>
          <label className="c5-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} disabled={busy} /><span>{ok.kind === 'DOSSIER' ? L('J’accepte que Sankofa One crée ce brouillon de dossier dans mon compte avec ces informations.') : L('J’accepte de continuer avec Sankofa One avec ces informations.')}</span></label>
          {ok.canShareProgress && <label className="c5-check"><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} disabled={busy} /><span>{L('Facultatif : j’autorise cette application à suivre l’avancement de mon dossier (statut seulement). Je peux le retirer à tout moment dans Paramètres.')}</span></label>}
          <button className="c5-btn" disabled={!consent || contact.trim().length < 6 || busy} onClick={() => void accept()}>{busy ? L('Envoi…') : L('Accepter et continuer')}</button>
        </>}
        <button className="c5-btn secondary" type="button" disabled={busy} onClick={() => void refuse()}>{L('Refuser et effacer ces informations')}</button>
      </>}
      {error && <p role="alert" className="pg-error">{error}</p>}
    </section>
  </PublicShell>;
}
