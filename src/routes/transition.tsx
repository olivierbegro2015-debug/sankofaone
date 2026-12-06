import { createFileRoute, Link } from '@tanstack/react-router';
import { useState } from 'react';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { L } from '@/one/appI18n';
import { useLangRefresh } from '@/one/useUiLang';
import { ITF_WEIGHTS, PNRI_STEPS, computeItf, isPnriCountry, type ItfPart } from '@/one/pnriCi';

export const Route = createFileRoute('/transition')({
  head: () => ({ meta: [
    { title: 'Passer de l’informel au formel · Sankofa One Côte d’Ivoire' },
    { name: 'description', content: 'Parcours en 9 étapes et indice de transition vers la formalité pour les entrepreneurs de Côte d’Ivoire.' },
  ] }),
  component: Transition,
});

const LABELS: Record<ItfPart, string> = {
  identification: 'Identification', formalisation: 'Formalisation administrative', gestion: 'Gestion et comptabilité',
  fiscal: 'Conformité fiscale', social: 'Protection sociale', formation: 'Formation', financement: 'Préparation financière',
};

function Transition() {
  useLangRefresh();
  const country = usePublicCountry();
  const [p, setP] = useState<Record<ItfPart, number>>({ identification: 0, formalisation: 0, gestion: 0, fiscal: 0, social: 0, formation: 0, financement: 0 });
  if (!isPnriCountry(country)) return <PublicShell><div className="tutorial-page"><h1>{L('Parcours réservé à la Côte d’Ivoire')}</h1><p><Link to="/simulateur">{L('Faire mon diagnostic')}</Link></p></div></PublicShell>;
  const score = computeItf(p);
  return <PublicShell><div className="tutorial-page">
    <h1>{L('Passer de l’informel au formel')}</h1>
    <ol style={{ display: 'grid', gap: 8, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', padding: 0, listStyle: 'none' }}>
      {PNRI_STEPS.map(([t, h], i) => <li key={t} className="c5-card" style={{ padding: 10 }}><strong>{i + 1}. {L(t)}</strong><br /><small>{L(h)}</small></li>)}
    </ol>
    <h2>{L('Où en es-tu ?')}</h2>
    <p aria-live="polite"><strong data-testid="itf-score">{String(score).replace('.', ',')} / 100</strong></p>
    {(Object.keys(ITF_WEIGHTS) as ItfPart[]).map(k => <label key={k} style={{ display: 'block', margin: '10px 0' }}>
      {L(LABELS[k])} ({ITF_WEIGHTS[k]} pts) : {Math.round(p[k] * 100)} %
      <input type="range" min={0} max={100} step={10} value={p[k] * 100} onChange={e => setP({ ...p, [k]: Number(e.target.value) / 100 })} style={{ width: '100%' }} />
    </label>)}
    <p><small>{L('Indice interne d’essai : ce n’est ni une preuve officielle, ni une note de crédit, ni un motif d’exclusion.')}</small></p>
    <p><Link className="c5-btn" to="/simulateur">{L('Commencer gratuitement')}</Link></p>
  </div></PublicShell>;
}
