// Import d'un fichier de recensement (CSV ou Excel, 10 000 lignes au plus) : aperçu, envoi par lots de 50 que l'on
// peut reprendre sans créer de doublon, rapport de chaque ligne non importée, annulation de l'import entier.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Download, FileUp, LoaderCircle, XCircle } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { toCsv } from '../csv';
import { C5Head } from '../v5/Shell';
import { IMPORT_CHUNK, IMPORT_COLUMNS, importTemplate, parseCsv, planImport, type ImportIssue, type ImportPlan } from './importFile';
import { day, errorText, saveCsv, type UnitRow } from './types';

type ImportRow = { id: string; fileName: string; total: number; created: number; status: 'OPEN' | 'DONE' | 'CANCELLED'; createdAt: string; mine: boolean };
type LineResult = { line: number; outcome: 'CREATED' | 'ALREADY' | 'DUPLICATE' | 'ERROR'; reference?: string; reason?: string };
const FIELD_LABEL: Record<string, string> = { firstName: 'prénom et nom (ou nom d’usage)', city: 'ville', commune: 'commune', trade: 'activité', sector: 'secteur' };

export function DeskImport({ campaigns, cohorts = [] }: { campaigns: UnitRow[]; cohorts?: UnitRow[] }) {
  const [history, setHistory] = useState<ImportRow[] | null>(null);
  const [fileName, setFileName] = useState('');
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [informed, setInformed] = useState(false);
  const [campaignId, setCampaignId] = useState('');
  const [cohortId, setCohortId] = useState('');
  const [progress, setProgress] = useState<{ sent: number; total: number } | null>(null);
  const [report, setReport] = useState<{ id: string; results: LineResult[]; issues: ImportIssue[] } | null>(null);
  const [error, setError] = useState('');
  const stop = useRef(false);
  const loadHistory = useCallback(() => request<ImportRow[]>('/v2/desk/imports', { fresh: true }).then(setHistory).catch(e => { setHistory([]); setError(errorText(e, L('Chargement impossible.'))); }), []);
  useEffect(() => { void loadHistory(); }, [loadHistory]);

  async function read(file?: File) {
    setError(''); setPlan(null); setReport(null);
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) { setError(L('Fichier trop lourd (15 Mo maximum).')); return; }
    try {
      let rows: unknown[][];
      if (/\.xlsx$/i.test(file.name)) { const { readSheet } = await import('read-excel-file/browser'); rows = (await readSheet(file)) as unknown[][]; }
      else if (/\.(csv|txt)$/i.test(file.name)) rows = parseCsv(await file.text());
      else { setError(L('Choisis un fichier Excel (.xlsx) ou CSV.')); return; }
      setFileName(file.name); setPlan(planImport(rows.map(r => r.map(c => c instanceof Date ? c.toISOString().slice(0, 7) : c)), new Date().toISOString().slice(0, 10)));
    } catch (e) { setError(errorText(e, L('Impossible de lire ce fichier.'))); }
  }

  async function run(resume?: { id: string; results: LineResult[] }) {
    if (!plan) return;
    setError(''); stop.current = false;
    try {
      const imp = resume ? { id: resume.id } : await request<ImportRow>('/v2/desk/imports', { method: 'POST', body: JSON.stringify({ fileName, total: plan.lines.length, campaignId: campaignId || undefined, cohortId: campaignId && cohortId ? cohortId : undefined, informed }) });
      const results: LineResult[] = resume ? [...resume.results] : [];
      const doneLines = new Set(results.filter(r => r.outcome !== 'ERROR' || !/réseau|connexion|Réessaie/i.test(r.reason ?? '')).map(r => r.line));
      const todo = plan.lines.filter(l => !doneLines.has(l.line));
      setProgress({ sent: plan.lines.length - todo.length, total: plan.lines.length });
      for (let i = 0; i < todo.length; i += IMPORT_CHUNK) {
        if (stop.current) break;
        const chunk = todo.slice(i, i + IMPORT_CHUNK);
        try {
          const r = await request<{ results: LineResult[] }>(`/v2/desk/imports/${imp.id}/rows`, { method: 'POST', body: JSON.stringify({ rows: chunk }) });
          results.push(...r.results);
        } catch (e) {
          setReport({ id: imp.id, results, issues: plan.issues });
          setError(`${errorText(e, L('Envoi interrompu.'))} ${L('Tu peux reprendre : les lignes déjà envoyées ne seront pas créées deux fois.')}`);
          setProgress(null); return;
        }
        setProgress({ sent: plan.lines.length - todo.length + Math.min(i + IMPORT_CHUNK, todo.length), total: plan.lines.length });
      }
      if (!stop.current) await request(`/v2/desk/imports/${imp.id}/finish`, { method: 'POST', body: '{}' });
      setReport({ id: imp.id, results, issues: plan.issues }); setProgress(null); void loadHistory();
    } catch (e) { setError(errorText(e, L('Import impossible.'))); setProgress(null); }
  }

  async function cancel(id: string) {
    if (!window.confirm(L('Annuler cet import ? Les entrepreneurs importés sans dossier ouvert seront arrêtés (rien n’est effacé).'))) return;
    try { const r = await request<{ stopped: number; kept: number }>(`/v2/desk/imports/${id}/cancel`, { method: 'POST', body: '{}' }); setError(''); window.alert(`${r.stopped} ${L('recensement(s) arrêté(s)')} · ${r.kept} ${L('gardé(s) car déjà en dossier')}`); void loadHistory(); }
    catch (e) { setError(errorText(e, L('Annulation impossible.'))); }
  }

  const notImported = report ? [...report.issues.map(i => ({ line: i.line, reason: i.reason })), ...report.results.filter(r => r.outcome === 'DUPLICATE' || r.outcome === 'ERROR').map(r => ({ line: r.line, reason: r.reason ?? '' }))].sort((a, b) => a.line - b.line) : [];
  const created = report?.results.filter(r => r.outcome === 'CREATED' || r.outcome === 'ALREADY').length ?? 0;
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Importer un fichier')} sub={L('Pour une campagne : jusqu’à 10 000 entrepreneurs d’un coup, depuis Excel ou un fichier CSV.')} />
    <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <h2 className="c5-panel-title"><FileUp size={17} /> {L('1. Choisis le fichier')}</h2>
      <p className="gd-note">{L('Première ligne = noms des colonnes. Colonnes obligatoires : prénom et nom (ou nom d’usage), ville, commune, activité, secteur.')}</p>
      <div className="c5-actions">
        <button type="button" className="c5-btn secondary small" onClick={() => saveCsv('modele-import-guichet.csv', toCsv(importTemplate()[0]!, [importTemplate()[1]!]))}><Download size={14} />{L('Télécharger le modèle')}</button>
        <label className="c5-btn" style={{ cursor: 'pointer' }}><FileUp size={16} />{L('Choisir le fichier')}<input type="file" hidden accept=".xlsx,.csv,.txt" onChange={e => void read(e.target.files?.[0])} /></label>
      </div>
      <details><summary className="gd-note">{L('Colonnes reconnues')}</summary><p className="gd-note">{IMPORT_COLUMNS.map(c => c.names[0]).join(' · ')}</p></details>
    </section>
    {error && <p role="alert" className="gd-error">{error}</p>}
    {plan && !report && <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <h2 className="c5-panel-title">{L('2. Aperçu')} · {fileName}</h2>
      {plan.missing.length > 0 ? <p className="gd-error">{L('Colonnes manquantes')} : {plan.missing.map(f => L(FIELD_LABEL[f] ?? f)).join(', ')}. {L('Rien ne sera importé.')}</p> : <>
        <ul className="gd-docs">
          <li><span>{L('Lignes prêtes')}</span><b>{plan.lines.length}</b></li>
          <li><span>{L('Lignes à corriger (non importées)')}</span><b>{plan.issues.length}</b></li>
          {plan.unknown.length > 0 && <li><span>{L('Colonnes ignorées')}</span><small>{plan.unknown.join(', ')}</small></li>}
        </ul>
        {plan.issues.length > 0 && <ul className="gd-docs">{plan.issues.slice(0, 8).map(i => <li key={i.line}><span>{L('Ligne')} {i.line}</span><small>{L(i.reason)}</small></li>)}{plan.issues.length > 8 && <li><span>…</span><small>{plan.issues.length - 8} {L('autres, dans le rapport')}</small></li>}</ul>}
        {campaigns.length > 0 && <label className="c5-field">{L('Campagne')}<select className="c5-input" value={campaignId} onChange={e => { setCampaignId(e.target.value); setCohortId(''); }}><option value="">{L('Hors campagne')}</option>{campaigns.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
        {campaignId && cohorts.some(u => u.parentId === campaignId) && <label className="c5-field">{L('Groupe de bénéficiaires')}<select className="c5-input" value={cohortId} onChange={e => setCohortId(e.target.value)}><option value="">{L('Aucun groupe')}</option>{cohorts.filter(u => u.parentId === campaignId).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
        <label className="gd-check"><input type="checkbox" checked={informed} onChange={e => setInformed(e.target.checked)} /><span>{L('Chaque personne de ce fichier a été informée, avant d’être notée, de l’usage de ses informations et de son droit de les voir ou de les corriger.')}</span></label>
        {progress ? <p role="status"><LoaderCircle className="animate-spin" size={16} /> {progress.sent} / {progress.total} {L('lignes envoyées')} <button type="button" className="c5-btn secondary small" onClick={() => { stop.current = true; }}>{L('Mettre en pause')}</button></p>
          : <div className="c5-actions"><button type="button" className="c5-btn" disabled={!informed || plan.lines.length === 0} onClick={() => void run()}><Check size={16} />{L('Importer')} {plan.lines.length} {L('lignes')}</button></div>}
        <p className="gd-note">{L('Les doublons possibles ne sont pas importés : ils sont listés dans le rapport pour être vérifiés au guichet.')}</p>
      </>}
    </section>}
    {report && <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <h2 className="c5-panel-title">{L('3. Rapport')}</h2>
      <ul className="gd-docs"><li><span>{L('Entrepreneurs importés')}</span><b>{created}</b></li><li><span>{L('Lignes non importées')}</span><b>{notImported.length}</b></li></ul>
      <div className="c5-actions">
        {notImported.length > 0 && <button type="button" className="c5-btn secondary" onClick={() => saveCsv(`lignes-non-importees-${fileName.replace(/\.[^.]+$/, '')}.csv`, toCsv(['Ligne du fichier', 'Raison'], notImported.map(n => [n.line, n.reason])))}><Download size={15} />{L('Télécharger les lignes non importées')}</button>}
        {plan && report.results.length < plan.lines.length && <button type="button" className="c5-btn" onClick={() => void run({ id: report.id, results: report.results })}>{L('Reprendre l’envoi')}</button>}
        <button type="button" className="c5-btn secondary" onClick={() => { setPlan(null); setReport(null); setInformed(false); }}>{L('Importer un autre fichier')}</button>
      </div>
    </section>}
    <section className="c5-panel" style={{ display: 'grid', gap: 8 }}>
      <h2 className="c5-panel-title">{L('Imports précédents')}</h2>
      {history === null ? <p role="status"><LoaderCircle className="animate-spin" size={16} /></p> : history.length === 0 ? <p className="gd-note">{L('Aucun import pour le moment.')}</p>
        : <ul className="gd-list">{history.map(h => <li key={h.id} className="gd-item"><div><strong>{h.fileName}</strong><small>{day(h.createdAt)} · {h.created} / {h.total} {L('importés')} · {L(h.status === 'CANCELLED' ? 'Annulé' : h.status === 'DONE' ? 'Terminé' : 'En cours')}</small></div>
          {h.status !== 'CANCELLED' && <button type="button" className="c5-btn secondary small" onClick={() => void cancel(h.id)}><XCircle size={14} />{L('Annuler l’import')}</button>}</li>)}</ul>}
    </section>
  </>;
}
