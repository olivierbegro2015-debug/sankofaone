import { useEffect, useState } from 'react';
import { ExternalLink, Radar } from 'lucide-react';
import { request } from './api';
import { L, appLang, appLocale } from './appI18n';
import { WATCH_NOTICE } from './legalWatch';
import type { Business } from './types';
import './auxiliary.css';

type Item = { id: string; country: string; url: string; host: string; title: string; summary: Record<string, string>; action: Record<string, string>; category: string; publishedOn: string | null; sentAt: string };
const CATEGORY: Record<string, string> = { fiscal: 'Fiscal', juridique: 'Juridique', social: 'Social', douane: 'Douane', autre: 'Autre' };

/** Client view of the automatic legal & tax watch: only what SANKOFA ONE IA sent for this company. */
export function LegalWatchPanel({ business }: { business: Business }) {
  const [items, setItems] = useState<Item[] | null>(null);
  useEffect(() => { let on = true; request<Item[]>(`/v2/businesses/${business.id}/legal-watch`).then(r => on && setItems(r)).catch(() => on && setItems([])); return () => { on = false; }; }, [business.id]);
  const lang = appLang();
  const pick = (m: Record<string, string>) => m[lang] || m['fr'] || '';
  return <section className="one-panel lw-box" aria-labelledby="lw-title">
    <h3 id="lw-title"><Radar size={18} aria-hidden /> {L('Veille juridique et fiscale')}</h3>
    {items === null ? <p>{L('Chargement…')}</p> : items.length === 0 ? <p>{L('Aucune nouvelle information officielle pour ton entreprise pour le moment.')}</p> :
      <ul className="lw-list">{items.map(i => <li key={i.id} className="lw-item">
        <div className="lw-meta"><span className="lw-tag">{L(CATEGORY[i.category] ?? 'Autre')}</span><small>{new Date(i.sentAt).toLocaleDateString(appLocale())} · {i.host}</small></div>
        <strong>{i.title}</strong>
        <p>{pick(i.summary)}</p>
        {pick(i.action) && <p className="lw-action"><b>{L('À vérifier')} :</b> {pick(i.action)}</p>}
        <a href={i.url} target="_blank" rel="noopener noreferrer">{L('Lire le texte officiel')} <ExternalLink size={14} aria-hidden /></a>
      </li>)}</ul>}
    <small className="lw-notice">{L(WATCH_NOTICE)}</small>
  </section>;
}
