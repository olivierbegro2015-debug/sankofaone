import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { PARTNERS } from './connectors';
import { partnerStatus } from './connectors.functions';
import { L } from './appI18n';

export function PartnerLinks({ staff = false }: { staff?: boolean }) {
  const [active, setActive] = useState<Record<string, boolean>>({});
  useEffect(() => { void partnerStatus().then(rows => setActive(Object.fromEntries(rows.map(r => [r.id, r.active])))).catch(() => {}); }, []);
  return <div className="one-journey-note" aria-label={L("Services administratifs")}>
    <strong>Services administratifs ivoiriens</strong>
    <ul className="one-journey-checks">{PARTNERS.filter(p => staff || p.id !== 'CEPICI').map(p => <li key={p.id}>
      <span><a href={p.url} target="_blank" rel="noreferrer">{p.name} <ExternalLink size={12} /></a> — {p.role}.{' '}
        {active[p.id] ? L("Connexion API active.") : `Connexion API prête, en attente : ${p.agreement}.`}
        {!p.urlConfirmed && ' Adresse du portail à confirmer.'}
        {staff && <> Usages prévus : {p.uses.join(' ; ')}.</>}</span>
    </li>)}</ul>
  </div>;
}
