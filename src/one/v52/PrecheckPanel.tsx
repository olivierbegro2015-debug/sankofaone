// E06/E07 — PreCheck result in three zones (satisfied, to correct, to check by a person) and the portable dossier
// download. The result is recomputed from the dossier on screen; the engine re-runs it on submission and export.
import '@/one/lot12Terms';
import '@/one/v52/v52Terms';
import { useEffect, useState } from 'react';
import { CheckCircle2, Download, ShieldCheck, TriangleAlert, UserSearch } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { FEATURES } from '../featureFlags';
import { trackUx } from '../funnelTrack';
import { PRECHECK_NOTICE, SEVERITY_LABEL, STATE_LABEL, runPrecheck } from './precheck';
import type { Business, DocumentItem, RecordItem } from '../types';

export function PrecheckPanel({ business, record, documents }: { business: Business; record: RecordItem; documents: DocumentItem[] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (FEATURES.v52_precheck) trackUx('ux_precheck_completed', { country: business.country }); }, [record.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!FEATURES.v52_precheck) return null;
  const r = runPrecheck({ record, businessLegalForm: business.legalForm, country: business.country, documents, actorRole: business.role });
  const fix = r.anomalies.filter(a => a.zone === 'FIX'), manual = r.anomalies.filter(a => a.zone === 'MANUAL');
  const tone = r.state === 'READY_INTERNAL' ? '' : 'warm';
  async function download() {
    setBusy(true); setError('');
    try {
      const out = await request<{ filename: string; base64: string }>(`/v2/businesses/${business.id}/formalizations/${record.id}/export`, { method: 'POST', body: '{}' });
      const bytes = Uint8Array.from(atob(out.base64), ch => ch.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/zip' }));
      const a = document.createElement('a'); a.href = url; a.download = out.filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) { setError(e instanceof Error ? e.message : L('Téléchargement impossible.')); } finally { setBusy(false); }
  }
  return <section className="c5-panel" aria-label={L('Contrôle PreCheck')}>
    <div className="c5-row"><span><strong>{L('Contrôle du dossier (PreCheck)')}</strong><small>{L('Règles')} {r.version}</small></span><span className={`c5-badge ${tone}`}>{L(STATE_LABEL[r.state])}</span></div>
    <p className="c5-note c5-note-flex"><ShieldCheck size={16} /> {L(PRECHECK_NOTICE)}</p>
    <div className="c5-rows">
      <details open={!fix.length}><summary><CheckCircle2 size={15} /> {L('Éléments satisfaits')} ({r.satisfied.length})</summary><ul>{r.satisfied.map(s => <li key={s}>{L(s)}</li>)}</ul></details>
      <details open={fix.length > 0}><summary><TriangleAlert size={15} /> {L('À corriger')} ({fix.length})</summary><ul>{fix.map(a => <li key={a.ruleId + a.field}><span className={`c5-badge ${a.severity === 'BLOCKER' || a.severity === 'MAJOR' ? 'warm' : ''}`}>{L(SEVERITY_LABEL[a.severity])}</span> {L(a.message)} <small>{L(a.fix)}</small></li>)}</ul></details>
      <details><summary><UserSearch size={15} /> {L('À vérifier par l’équipe')} ({manual.length})</summary><ul>{manual.map(a => <li key={a.ruleId + a.field}>{L(a.message)} <small>{L(a.fix)}</small></li>)}</ul></details>
    </div>
    {FEATURES.v52_portable_dossier && business.role === 'OWNER' && <div className="c5-actions"><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void download()}><Download size={15} />{busy ? L('Préparation…') : L('Télécharger mon dossier')}</button><small>{L('Archive avec l’inventaire des pièces et leurs empreintes. Télécharger ton dossier ne vaut pas dépôt.')}</small></div>}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </section>;
}
