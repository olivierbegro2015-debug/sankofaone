// Coût de l'IA du mois par fonctionnalité et par utilisateur, tarifs et plafonds (alerte seulement). Administrateurs globaux.
import { useCallback, useEffect, useState } from 'react';
import { Coins } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import type { CostLine } from './aiCost';
import './aiCosts.css';

export type AiCostReport = { month: string; truncated: boolean; rates: { inputPerMillion: number; outputPerMillion: number } | null; userCapUsd: number | null; featureCaps: Record<string, number>;
  byFeature: CostLine[]; byUser: (CostLine & { name: string })[]; users: number; total: { calls: number; input: number; output: number; costUsd: number | null }; alerts: number };

const usd = (n: number | null) => n === null ? '—' : `${n.toLocaleString(undefined, { maximumFractionDigits: 2 })} USD`;
const LEVEL: Record<CostLine['level'], string> = { OK: 'Sous le plafond', ALERT_80: 'Plus de 80 %', ALERT_100: 'Plafond dépassé', NO_CAP: 'Pas de plafond', UNKNOWN: 'Coût inconnu' };
const levelClass = (l: CostLine['level']) => l === 'ALERT_100' ? 'c5-badge warm' : l === 'ALERT_80' ? 'c5-badge warm' : 'c5-badge';

/** `preview` affiche un rapport fourni (contrôle visuel) sans appeler le serveur. */
export function AdminAiCosts({ preview }: { preview?: AiCostReport } = {}) {
  const [r, setR] = useState<AiCostReport | null>(null);
  const [err, setErr] = useState('');
  const [ok, setOk] = useState('');
  const [f, setF] = useState({ input: '', output: '', userCap: '' });
  const [caps, setCaps] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const fill = useCallback((x: AiCostReport) => {
    setErr(''); setR(x);
    setF({ input: x.rates ? String(x.rates.inputPerMillion) : '', output: x.rates ? String(x.rates.outputPerMillion) : '', userCap: x.userCapUsd === null ? '' : String(x.userCapUsd) });
    setCaps(Object.fromEntries([...x.byFeature.map(l => [l.key, ''] as const), ...Object.entries(x.featureCaps).map(([k, v]) => [k, String(v)] as const)]));
  }, []);
  const load = useCallback(() => { if (preview) { fill(preview); return; } request<AiCostReport>('/v2/admin/ai-costs', { fresh: true }).then(fill).catch(e => setErr(e instanceof Error ? e.message : L('Chargement impossible.'))); }, [preview, fill]);
  useEffect(load, [load]);
  async function save() {
    setBusy(true); setErr(''); setOk('');
    try {
      await request('/v2/admin/ai-costs/settings', { method: 'POST', body: JSON.stringify({ inputPerMillion: f.input, outputPerMillion: f.output, userCapUsd: f.userCap, featureCaps: caps }) });
      setOk(L('Enregistré')); load();
    } catch (e) { setErr(e instanceof Error ? e.message : L('Changement impossible.')); } finally { setBusy(false); }
  }
  return <section className="c5-panel" aria-labelledby="aicost-title">
    <h2 id="aicost-title" className="c5-panel-title"><Coins size={18} /> {L('Coût de l’IA par utilisateur et par fonctionnalité')}</h2>
    {err && <p className="one-r-error" role="alert">{err}</p>}
    {ok && <p className="c5-note" role="status">{ok}</p>}
    {!r ? (!err && <p className="c5-note">{L('Chargement…')}</p>) : <>
      <p className="c5-note">{L('Mois')} {r.month} · {r.total.calls} {L('appels')} · {r.total.input.toLocaleString()} {L('jetons lus')} · {r.total.output.toLocaleString()} {L('jetons écrits')} · <b>{r.total.costUsd === null ? L('Coût inconnu : tarifs à renseigner') : usd(r.total.costUsd)}</b>{r.alerts > 0 && <> · <span className="c5-badge warm">{r.alerts} {L('alertes')}</span></>}</p>
      <div className="c5-row" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
        <label className="c5-field">{L('Tarif lecture (USD par million de jetons)')}<input inputMode="decimal" value={f.input} onChange={e => setF({ ...f, input: e.target.value })} /></label>
        <label className="c5-field">{L('Tarif écriture (USD par million de jetons)')}<input inputMode="decimal" value={f.output} onChange={e => setF({ ...f, output: e.target.value })} /></label>
        <label className="c5-field">{L('Plafond mensuel par utilisateur (USD)')}<input inputMode="decimal" value={f.userCap} onChange={e => setF({ ...f, userCap: e.target.value })} /></label>
      </div>
      <h3>{L('Par fonctionnalité')}</h3>
      <div className="c5-table-wrap"><table className="aicost-table"><thead><tr><th>{L('Fonctionnalité')}</th><th>{L('Appels')}</th><th>{L('Coût')}</th><th>{L('Plafond mensuel (USD)')}</th><th>{L('État')}</th></tr></thead><tbody>
        {r.byFeature.length === 0 && <tr><td colSpan={5}>{L('Aucun appel ce mois-ci.')}</td></tr>}
        {r.byFeature.map(l => <tr key={l.key}><td data-label={L('Fonctionnalité')}>{l.key}</td><td data-label={L('Appels')}>{l.calls}</td><td data-label={L('Coût')}>{usd(l.costUsd)}</td><td data-label={L('Plafond mensuel (USD)')}><input className="aicost-cap" aria-label={`${L('Plafond')} ${l.key}`} inputMode="decimal" value={caps[l.key] ?? ''} onChange={e => setCaps({ ...caps, [l.key]: e.target.value })} /></td><td data-label={L('État')}><span className={levelClass(l.level)}>{L(LEVEL[l.level])}</span></td></tr>)}
      </tbody></table></div>
      <h3>{L('Par utilisateur')} ({r.users})</h3>
      <div className="c5-table-wrap"><table className="aicost-table"><thead><tr><th>{L('Utilisateur')}</th><th>{L('Appels')}</th><th>{L('Coût')}</th><th>{L('État')}</th></tr></thead><tbody>
        {r.byUser.length === 0 && <tr><td colSpan={4}>{L('Aucun appel ce mois-ci.')}</td></tr>}
        {r.byUser.map(l => <tr key={l.key}><td data-label={L('Utilisateur')}>{l.name}</td><td data-label={L('Appels')}>{l.calls}</td><td data-label={L('Coût')}>{usd(l.costUsd)}</td><td data-label={L('État')}><span className={levelClass(l.level)}>{L(LEVEL[l.level])}</span></td></tr>)}
      </tbody></table></div>
      <p className="c5-note">{L('Les plafonds déclenchent une alerte ; ils ne bloquent jamais l’IA.')}</p>
      <button type="button" className="c5-btn small" disabled={busy} onClick={() => void save()}>{L('Enregistrer les tarifs et plafonds')}</button>
    </>}
  </section>;
}
