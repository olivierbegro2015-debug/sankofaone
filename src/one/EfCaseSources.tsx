// Gérer › Mes états financiers › un dossier (lot 2) : import de la balance N, de la balance N-1 et du grand livre,
// aperçu avant import (colonnes modifiables), puis contrôles C01 à C12 et états du lot 3. Rien n'est corrigé automatiquement.
import { useEffect, useRef, useState } from 'react';
import { FileUp, LoaderCircle } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { userErrorText } from './userError';
import { reportLoadError } from './loadError';
import { EF_SOURCE_KINDS, EF_SOURCE_LABEL, EF_MAX_FILE_BYTES, ROLE_LABEL, analyzeSource, decodeText, detectFileFormat, fcfa, parseDelimited, rolesFor, type Analysis, type EfSourceKind, type Grid, type Role } from './efImport';
import type { EfCheck, EfCheckStatus } from './efChecks';
import './efLot2Terms';
import type { Statements } from './efStatements';
import { EfPaymentCard, EfStatementsView, type EfPayment, type EfVersion } from './EfStatementsView';

type Source = { id: string; kind: EfSourceKind; kindLabel: string; fileName: string; format: string; lineCount: number; skipped: number; createdAt: string; active: boolean };
type Detail = { payment?: EfPayment; case: { id: string; fiscalYear: number; revision: number; firstFiscalYear: boolean }; sources: Source[]; checks: EfCheck[]; summary: { blocking: number; alerts: number; later: number; ready: boolean }; open: boolean; statements?: Statements | null; versions?: EfVersion[] };
type Pending = { kind: EfSourceKind; file: File; bytes: Uint8Array; grid: Grid; analysis: Analysis; headerRow: number; columns: Partial<Record<Role, number>>; requestId: string };

const STATUS_LABEL: Record<EfCheckStatus, string> = { OK: 'Réussi', BLOQUANT: 'À corriger', ALERTE: 'À vérifier', NON_DISPONIBLE: 'Non disponible', NON_APPLICABLE: 'Sans objet', A_VENIR: 'À l’étape suivante' };
const STATUS_ICON: Record<EfCheckStatus, string> = { OK: '✓', BLOQUANT: '✕', ALERTE: '!', NON_DISPONIBLE: '–', NON_APPLICABLE: '–', A_VENIR: '…' };

function toBase64(bytes: Uint8Array): string {
  let bin = ''; const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) bin += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(bin);
}

export function EfCaseSources({ businessId, caseId, isOwner }: { businessId: string; caseId: string; isOwner: boolean }) {
  const base = `/v2/businesses/${businessId}/financial-statements/${caseId}`;
  const [d, setD] = useState<Detail | null>(null);
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string; rows?: { row: number; reason: string; value?: string }[] } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const [chooseKind, setChooseKind] = useState<EfSourceKind>('BALANCE_N');
  const load = () => { setFailed(false); return request<Detail>(base, { fresh: true }).then(setD).catch(e => { reportLoadError(e); setFailed(true); }); };
  useEffect(() => { void load(); }, [caseId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function pick(kind: EfSourceKind, file: File) {
    setMsg(null); setPending(null);
    if (file.size > EF_MAX_FILE_BYTES) { setMsg({ ok: false, text: L('Le fichier doit faire 5 Mo au plus.') }); return; }
    const bytes = new Uint8Array(await file.arrayBuffer());
    const format = detectFileFormat(bytes);
    if (!format) { setMsg({ ok: false, text: L('Formats acceptés : Excel (.xlsx), CSV ou texte (.txt). Les anciens fichiers .xls doivent être enregistrés en .xlsx.') }); return; }
    let grid: Grid;
    try { grid = format === 'XLSX' ? (await import('./efXlsx')).readXlsxGrid(bytes) : parseDelimited(decodeText(bytes).text); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? L(e.message) : L('Ce fichier Excel est illisible.') }); return; }
    const analysis = analyzeSource(kind, grid);
    setPending({ kind, file, bytes, grid, analysis, headerRow: analysis.ok ? analysis.headerRow : 0, columns: analysis.ok ? analysis.columns : {}, requestId: crypto.randomUUID() });
  }
  function remap(headerRow: number, columns: Partial<Record<Role, number>>) {
    if (!pending) return;
    setPending({ ...pending, headerRow, columns, analysis: analyzeSource(pending.kind, pending.grid, { headerRow, columns }) });
  }
  async function send() {
    if (!pending || !pending.analysis.ok || pending.analysis.rejects.length || busy) return;
    setBusy(true); setMsg(null);
    try {
      await request(`${base}/sources`, { method: 'POST', body: JSON.stringify({ kind: pending.kind, fileName: pending.file.name, contentBase64: toBase64(pending.bytes), clientRequestId: pending.requestId, mapping: { headerRow: pending.headerRow, columns: pending.columns } }) });
      setPending(null); setMsg({ ok: true, text: L('Fichier importé. Les contrôles sont à jour.') }); await load();
    } catch (e) {
      const rows = (e as { details?: { rejects?: { row: number; reason: string; value?: string }[] } }).details?.rejects;
      setMsg({ ok: false, text: userErrorText(e, L('L’import n’a pas pu être enregistré. Réessaie.')), ...(rows ? { rows } : {}) });
    } finally { setBusy(false); }
  }
  async function firstYear(value: boolean) {
    if (!d || busy) return;
    setBusy(true); setMsg(null);
    try { await request(`${base}/first-year`, { method: 'POST', body: JSON.stringify({ value, revision: d.case.revision }) }); await load(); }
    catch (e) { setMsg({ ok: false, text: userErrorText(e, L('Le changement n’a pas pu être enregistré. Réessaie.')) }); }
    finally { setBusy(false); }
  }

  if (failed) return <p className="one-r-error" role="alert">{L('Le dossier n’a pas pu être chargé.')} <button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></p>;
  if (!d) return <p className="c5-note">{L('Chargement…')}</p>;
  const a = pending?.analysis;
  const headerCells = pending ? (pending.grid[pending.headerRow] ?? []).map((c, j) => `${j + 1}. ${String(c ?? '').slice(0, 30) || '—'}`) : [];
  const canWrite = isOwner && d.open;

  return <div className="ef-case" style={{ marginTop: 12 }}>
    <h4>{L('Mes fichiers comptables')}</h4>
    <p className="c5-note">{L('Excel, CSV ou texte, y compris les exports de Sage et d’autres logiciels. Ton fichier d’origine est gardé tel quel ; ta comptabilité dans Sankofa n’est pas modifiée.')}</p>
    {canWrite && <div className="c5-form" style={{ marginTop: 8 }}>
      <label className="c5-field">{L('Type de fichier')}<select value={chooseKind} onChange={e => setChooseKind(e.target.value as EfSourceKind)}>{EF_SOURCE_KINDS.map(k => <option key={k} value={k}>{L(EF_SOURCE_LABEL[k])}</option>)}</select></label>
      <div className="c5-field"><span>&nbsp;</span><button type="button" className="c5-btn secondary" onClick={() => input.current?.click()}><FileUp size={15} />{L('Choisir le fichier')}</button></div>
      <input ref={input} type="file" hidden accept=".xlsx,.csv,.txt,text/csv,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e => { const f = e.target.files?.[0]; if (f) void pick(chooseKind, f); e.target.value = ''; }} />
    </div>}

    {pending && <div className="c5-panel" style={{ marginTop: 10 }} role="region" aria-label={L('Aperçu avant import')}>
      <p><strong>{L('Aperçu avant import')}</strong> · {L(EF_SOURCE_LABEL[pending.kind])} · {pending.file.name}</p>
      <div className="c5-form">
        <label className="c5-field">{L('Ligne des titres de colonnes')}<input type="number" min={1} max={40} value={pending.headerRow + 1} onChange={e => remap(Math.max(0, Math.min(39, Number(e.target.value) - 1)), pending.columns)} /></label>
        {rolesFor(pending.kind).map(role => <label key={role} className="c5-field">{L(ROLE_LABEL[role])}<select value={pending.columns[role] ?? ''} onChange={e => { const next = { ...pending.columns }; if (e.target.value === '') delete next[role]; else next[role] = Number(e.target.value); remap(pending.headerRow, next); }}><option value="">—</option>{headerCells.map((h, j) => <option key={j} value={j}>{h}</option>)}</select></label>)}
      </div>
      {a && !a.ok && <p className="one-r-error" role="alert">{L(a.message)}</p>}
      {a?.ok && <>
        <p className="c5-note">{L('Lignes lues')} : {a.totals.lines} · {L('Lignes ignorées (titres, totaux)')} : {a.skipped.length}{pending.kind !== 'GRAND_LIVRE' ? <> · {L('Total des soldes débiteurs')} : {fcfa(a.totals.closeD)} · {L('Total des soldes créditeurs')} : {fcfa(a.totals.closeC)}</> : <> · {L('Total débit')} : {fcfa(a.totals.movD)} · {L('Total crédit')} : {fcfa(a.totals.movC)}</>}</p>
        <div className="c5-table-wrap"><table className="c5-table">
          {pending.kind === 'GRAND_LIVRE'
            ? <><thead><tr><th>{L('Ligne')}</th><th>{L('Date')}</th><th>{L('Journal')}</th><th>{L('N° de pièce')}</th><th>{L('Compte')}</th><th>{L('Débit')}</th><th>{L('Crédit')}</th></tr></thead>
              <tbody>{a.ledger.slice(0, 8).map(l => <tr key={l.r}><td>{l.r}</td><td>{l.d}</td><td>{l.j}</td><td>{l.p}</td><td>{l.a}</td><td>{l.db ? fcfa(l.db) : ''}</td><td>{l.cr ? fcfa(l.cr) : ''}</td></tr>)}</tbody></>
            : <><thead><tr><th>{L('Ligne')}</th><th>{L('Compte')}</th><th>{L('Intitulé')}</th><th>{L('Solde débit')}</th><th>{L('Solde crédit')}</th></tr></thead>
              <tbody>{a.balance.slice(0, 8).map(l => <tr key={l.r}><td>{l.r}</td><td>{l.a}</td><td>{l.l}</td><td>{l.cd ? fcfa(l.cd) : ''}</td><td>{l.cc ? fcfa(l.cc) : ''}</td></tr>)}</tbody></>}
        </table></div>
        {a.closingSource === 'SIGNED' && <p className="c5-note">{L('Solde sur une seule colonne : un montant positif est lu comme débiteur.')}</p>}
        {a.closingSource === 'COMPUTED' && <p className="c5-note">{L('Pas de colonne de solde : le solde est calculé à partir de l’ouverture et des mouvements.')}</p>}
        {a.rejects.length > 0 && <div role="alert"><p className="one-r-error">{L('Des lignes sont illisibles. Corrige le fichier puis réessaie : rien n’a été importé.')} ({a.rejects.length})</p>
          <ul className="pg-list">{a.rejects.slice(0, 10).map(r => <li key={`${r.row}-${r.reason}`}>{L('Ligne')} {r.row} : {L(r.reason)}{r.value ? ` (${r.value})` : ''}</li>)}</ul></div>}
        {a.warnings.length > 0 && <ul className="pg-list">{a.warnings.slice(0, 5).map(w => <li key={`${w.row}-${w.reason}`}>{L('Ligne')} {w.row} : {L(w.reason)}{w.value ? ` (${w.value})` : ''}</li>)}</ul>}
      </>}
      <div className="c5-actions">
        <button type="button" className="c5-btn" disabled={busy || !a?.ok || a.rejects.length > 0} onClick={() => void send()}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : null}{L('Importer ce fichier')}</button>
        <button type="button" className="c5-btn secondary" disabled={busy} onClick={() => setPending(null)}>{L('Annuler')}</button>
      </div>
    </div>}

    {msg && <div role={msg.ok ? 'status' : 'alert'}><p className={msg.ok ? 'c5-note' : 'one-r-error'}>{msg.text}</p>
      {msg.rows && <ul className="pg-list">{msg.rows.slice(0, 10).map(r => <li key={`${r.row}-${r.reason}`}>{L('Ligne')} {r.row} : {L(r.reason)}{r.value ? ` (${r.value})` : ''}</li>)}</ul>}</div>}

    {d.sources.length > 0 && <ul className="pg-list" style={{ marginTop: 10 }}>{d.sources.map(s => <li key={s.id}><span><strong>{L(s.kindLabel)}</strong> · {s.fileName} · {s.lineCount} {L('lignes')} · {new Date(s.createdAt).toLocaleDateString('fr-FR')} · {s.active ? L('utilisé pour les contrôles') : L('ancienne version, conservée')}</span></li>)}</ul>}

    {isOwner && <label className="c5-check" style={{ marginTop: 10 }}><input type="checkbox" checked={d.case.firstFiscalYear} disabled={!d.open || busy} onChange={e => void firstYear(e.target.checked)} />{L('C’est le premier exercice de mon entreprise (pas d’exercice précédent)')}</label>}

    <h4 style={{ marginTop: 14 }}>{L('Contrôles des données')}</h4>
    <p className="c5-note" role="status">{d.summary.blocking ? `${d.summary.blocking} ${L(d.summary.blocking > 1 ? 'points à corriger' : 'point à corriger')}` : L('Aucun point bloquant à cette étape.')}{d.summary.alerts ? ` · ${d.summary.alerts} ${L(d.summary.alerts > 1 ? 'points à vérifier' : 'point à vérifier')}` : ''} · {L('Les autres contrôles se font à l’étape de production des états.')}</p>
    <ul className="ef-checks pg-list">{d.checks.map(c => <li key={c.code}>
      <span><strong>{c.code} · {L(c.title)}</strong> — <span aria-hidden>{STATUS_ICON[c.status]}</span> {L(STATUS_LABEL[c.status])}<br />{L(c.message)}
        {c.values && c.values.length > 0 && <><br /><small>{c.values.map(([k, v]) => `${L(k)} : ${v}`).join(' · ')}</small></>}</span>
    </li>)}</ul>
    <EfStatementsView staff={Boolean((d as { staff?: boolean }).staff)} base={base} statements={d.statements ?? null} versions={d.versions ?? []} canWrite={canWrite} ready={d.summary.ready} firstYear={d.case.firstFiscalYear} onDone={() => void load()} />
    {d.payment && <EfPaymentCard businessId={businessId} caseId={caseId} payment={d.payment} isOwner={isOwner} />}
  </div>;
}
