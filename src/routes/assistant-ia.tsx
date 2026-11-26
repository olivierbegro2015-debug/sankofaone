import { useLangRefresh } from '@/one/useUiLang';
import { createFileRoute } from '@tanstack/react-router';
import { ArrowRight, Check, Info, Sparkles, X } from 'lucide-react';
import { L } from '@/one/appI18n';
import { aiLabel } from '@/one/djeliPersona';
import { COMPANY } from '@/one/legal';
import { PublicShell, usePublicCountry } from '@/one/v5/PublicShell';
import { AI_DOES, AI_DOES_NOT, AI_GOOD_TO_KNOW } from '@/one/aiScope';
import '@/one/v5/aiTerms';

export const Route = createFileRoute('/assistant-ia')({
  head: () => ({ meta: [
    { title: 'Ce que fait l’assistant IA de Sankofa One' },
    { name: 'description', content: 'L’assistant IA de Sankofa One explique, guide et prépare. Il ne décide pas à ta place, ne valide pas ton dossier et ne délivre aucun document officiel.' },
    { property: 'og:title', content: 'L’assistant IA de Sankofa One : ce qu’il fait et ne fait pas' },
    { property: 'og:description', content: 'Il t’aide dans ta langue pour créer et gérer ton entreprise. Les décisions et les documents officiels restent aux personnes et à l’administration.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: AssistantScopePage,
});

function AssistantScopePage() {
  useLangRefresh();
  const country = usePublicCountry();
  const name = aiLabel(country);
  return <PublicShell active="none">
    <section className="pg-hero">
      <p className="c5-eyebrow">{L('Assistant IA')}</p>
      <h1>{name} : <em>{L('ce qu’il fait, ce qu’il ne fait pas')}</em></h1>
      <p>{L('L’assistant IA t’aide à comprendre et à préparer. Les décisions restent à toi, et les documents officiels à l’administration.')}</p>
      <div className="v31-hero-actions">
        <a className="v31-cta" href={`/djeli?country=${country}`}><Sparkles size={18} /> {L('Poser une question')} <ArrowRight size={18} /></a>
      </div>
    </section>

    <div className="pg-two">
      <section className="c5-panel" aria-labelledby="ai-does"><h2 id="ai-does" className="c5-panel-title"><Check size={18} /> {L('Ce qu’il fait')}</h2>
        <ul className="pg-list">{AI_DOES.map(x => <li key={x}><Check size={15} aria-hidden />{L(x)}</li>)}</ul></section>
      <section className="c5-panel" aria-labelledby="ai-not"><h2 id="ai-not" className="c5-panel-title"><X size={18} /> {L('Ce qu’il ne fait pas')}</h2>
        <ul className="pg-list pg-list-no">{AI_DOES_NOT.map(x => <li key={x}><X size={15} aria-hidden />{L(x)}</li>)}</ul></section>
    </div>

    <section className="c5-panel" aria-labelledby="ai-know">
      <h2 id="ai-know" className="c5-panel-title"><Info size={18} /> {L('Bon à savoir')}</h2>
      <ul className="pg-list">{AI_GOOD_TO_KNOW.map(x => <li key={x}><Info size={15} aria-hidden />{L(x)}</li>)}</ul>
      <div className="c5-actions"><a className="c5-btn" href={`mailto:${COMPANY.email}`}>{L('Contacter Legalis Africa par e-mail')} →</a></div>
    </section>
  </PublicShell>;
}
