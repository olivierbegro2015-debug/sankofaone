import { L, appLocale } from './appI18n';
import { growth } from './dataAnalytics';

const fmt = (n: number) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ');
const mon = (m: string) => new Intl.DateTimeFormat(appLocale(), { month: 'short', timeZone: 'UTC' }).format(new Date(`${m}-01T00:00:00Z`));

/** One 12-month bar series with total and last-month change. */
export function SeriesCard({ title, series, unit = '' }: { title: string; series: { month: string; value: number }[]; unit?: string }) {
  const max = Math.max(1, ...series.map(s => Math.abs(s.value)));
  const total = series.reduce((s, x) => s + x.value, 0); const g = growth(series);
  return <div className="da-card">
    <header><h3>{L(title)}</h3><strong>{fmt(total)}{unit && <sub> {unit}</sub>}</strong>{g !== null && <em className={g >= 0 ? 'up' : 'down'}>{g >= 0 ? '+' : ''}{String(g).replace('.', ',')} %</em>}</header>
    <div className="da-bars" style={{ gridTemplateColumns: `repeat(${Math.max(1, series.length)}, minmax(0, 1fr))` }} role="img" aria-label={`${L(title)} : ${series.map(s => `${mon(s.month)} ${fmt(s.value)}`).join(', ')}`}>
      {series.map(s => <div key={s.month} title={`${s.month} · ${fmt(s.value)}`}><i><span style={{ height: `${Math.max(2, (Math.abs(s.value) / max) * 100)}%` }} className={s.value < 0 ? 'neg' : ''} /></i><small>{mon(s.month).slice(0, 1)}</small></div>)}
    </div>
  </div>;
}

export function ShareCard({ title, rows, unit = '', label = (k: string) => k }: { title: string; rows: { key: string; value: number; pct: number }[]; unit?: string; label?: (k: string) => string }) {
  return <div className="da-card"><header><h3>{L(title)}</h3></header>
    {rows.length ? <ul className="da-share">{rows.slice(0, 10).map(r => <li key={r.key}><span>{label(r.key)}</span><i style={{ width: `${r.pct}%` }} /><b>{fmt(r.value)}{unit ? ` ${unit}` : ''} · {String(r.pct).replace('.', ',')} %</b></li>)}</ul> : <p className="da-empty">{L('Pas encore de données.')}</p>}
  </div>;
}
export { fmt as daNumber };
