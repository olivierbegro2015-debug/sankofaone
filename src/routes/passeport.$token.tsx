import { useLangRefresh } from '@/one/useUiLang';
import { createFileRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { BadgeCheck, Download, ShieldAlert, ShieldCheck } from 'lucide-react';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { L, appLocale } from '@/one/appI18n';
import '@/one/v5/plainTerms';
import '@/one/lot4Terms';
import { downloadBusinessPassport, getBusinessPassport } from '@/one/passport.functions';
import { PASSPORT_NOTICE, PROOF_LABEL, REASON_LABEL } from '@/one/businessPassport';
import { countryName } from '@/one/countries';

export const Route = createFileRoute('/passeport/$token')({
  loader: ({ params }) => /^[0-9a-f]{64}$/.test(params.token) ? getBusinessPassport({ data: { token: params.token } }) : { ok: false as const },
  head: () => ({ meta: [
    { title: 'Passeport entreprise — Sankofa One' },
    { name: 'description', content: 'Passeport d’entreprise partagé par son dirigeant depuis Sankofa One, pour une durée limitée.' },
    { property: 'og:title', content: 'Passeport entreprise — Sankofa One' },
    { property: 'og:description', content: 'Ce que l’entreprise a prouvé, partagé avec son accord.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: Passport,
});

function Passport() {
  useLangRefresh();
  const r = Route.useLoaderData();
  const date = (x: string) => new Date(x.length === 10 ? `${x}T00:00:00Z` : x).toLocaleDateString(appLocale(), { dateStyle: 'long', timeZone: 'UTC' });
  if (!r.ok || r.state !== 'ACTIVE') return <PublicShell>
    <C5Head eyebrow="Sankofa One" title={L('Passeport entreprise')} />
    <section className="c5-panel pg-narrow"><p role="alert" className="pg-error"><ShieldAlert size={16} /> {L(!r.ok ? 'Ce lien n’est pas valide.' : r.state === 'REVOKED' ? 'L’entreprise a arrêté ce partage.' : 'Ce lien a expiré.')}</p></section>
  </PublicShell>;
  const p = r.passport;
  return <PublicShell>
    <C5Head eyebrow={`Sankofa One · ${L('Passeport entreprise')}`} title={p.business.name} sub={`${p.business.legalForm} · ${countryName(p.business.country)}${p.business.city ? ` · ${p.business.city}` : ''}`} />
    <section className="c5-panel pg-narrow" style={{ display: 'grid', gap: 14 }}>
      <p className={p.registered ? 'pg-check ok' : 'c5-note'}>{p.registered ? <BadgeCheck size={16} /> : null} {L(p.registered ? 'Entreprise immatriculée' : 'Entreprise en cours de création')}</p>
      {p.business.activity && <p className="c5-note">{p.business.activity}</p>}
      {p.officialId && <div className="c5-row"><span>{L('Numéro officiel (RCCM)')}{p.officialDate && <small>{L('Délivré le')} {date(p.officialDate)}</small>}</span><span className="c5-badge">{p.officialId}</span></div>}
      {p.pendingRecheck && <p className="c5-note">{L('Papier officiel lu automatiquement, en cours de vérification par l’équipe.')}</p>}
      {p.items.length > 0 && <ul className="c5-trust-list">{p.items.map(i => <li key={i.id} className={`lvl-${i.level.toLowerCase()}`}>
        <span>{L(i.label)}<small className="c5-trust-src">{L('Source')} : {L(i.source)}{i.asOf ? ` · ${L('au')} ${date(i.asOf)}` : ''}{i.stale ? <> · <b>{L('à mettre à jour')}</b></> : null}</small></span>
        <span className="c5-trust-level">{L(PROOF_LABEL[i.proof])}</span></li>)}</ul>}
      {p.documents && <div><strong>{L('Documents')}</strong> <small>({L('nombre seulement, sans les fichiers')})</small>
        {p.documents.length ? <ul className="c5-trust-list">{p.documents.map(d => <li key={d.status}><span>{L(d.label)}</span><span className="c5-trust-level">{d.count}</span></li>)}</ul> : <p className="c5-note">{L('Aucun document.')}</p>}</div>}
      {p.history && <div><strong>{L('Étapes du dossier')}</strong>
        {p.history.length ? <ul className="c5-trust-list">{p.history.map((h, i) => <li key={i}><span>{L(h.label)}</span><span className="c5-trust-level">{date(h.date)}</span></li>)}</ul> : <p className="c5-note">{L('Aucune étape datée.')}</p>}</div>}
      <p className="c5-note" style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}><ShieldCheck size={15} /> {L('Partagé avec')} {r.recipient}{r.reason ? ` · ${L(REASON_LABEL[r.reason])}` : ''} · {L('jusqu’au')} {date(r.expiresAt)}</p>
      <Export token={Route.useParams().token} />
      <p className="sim-small">{L('Empreinte du contenu partagé (SHA-256)')} : <code style={{ overflowWrap: 'anywhere' }}>{r.fingerprint}</code></p>
      <p className="sim-small">{L(PASSPORT_NOTICE)}</p>
    </section>
  </PublicShell>;
}

/** Download of the same content as a PDF with its manifest; refused once the link is stopped or expired. */
function Export({ token }: { token: string }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  async function run() {
    setBusy(true); setMsg('');
    try {
      const r = await downloadBusinessPassport({ data: { token } });
      if (!r.ok) { setMsg(L(r.state === 'REVOKED' ? 'L’entreprise a arrêté ce partage.' : r.state === 'EXPIRED' ? 'Ce lien a expiré.' : 'Ce lien n’est pas valide.')); return; }
      const bytes = Uint8Array.from(atob(r.base64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      const a = document.createElement('a'); a.href = url; a.download = r.fileName; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch { setMsg(L('Ça n’a pas marché. Réessaie.')); } finally { setBusy(false); }
  }
  return <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={() => void run()} disabled={busy}><Download size={14} />{L('Télécharger en PDF')}</button>{msg && <p role="alert" className="pg-error">{msg}</p>}</div>;
}
