import { createFileRoute } from '@tanstack/react-router';
import { BadgeCheck, ShieldAlert, ShieldCheck } from 'lucide-react';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { L, appLocale } from '@/one/appI18n';
import '@/one/v5/plainTerms';
import { getBusinessPassport } from '@/one/passport.functions';
import { PASSPORT_NOTICE } from '@/one/businessPassport';
import { TRUST_LABEL } from '@/one/guidance';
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
      {p.items.length > 0 && <ul className="c5-trust-list">{p.items.map(i => <li key={i.id} className={`lvl-${i.level.toLowerCase()}`}><span>{L(i.label)}</span><span className="c5-trust-level">{L(TRUST_LABEL[i.level])}</span></li>)}</ul>}
      <p className="c5-note" style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}><ShieldCheck size={15} /> {L('Partagé avec')} {r.recipient} · {L('jusqu’au')} {date(r.expiresAt)}</p>
      <p className="sim-small">{L(PASSPORT_NOTICE)}</p>
    </section>
  </PublicShell>;
}
