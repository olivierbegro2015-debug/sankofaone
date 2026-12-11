// Frais du guichet : le responsable propose une grille (4 façons de payer), Legalis Africa la valide ; elle
// s'applique seulement aux dossiers ouverts ensuite. Same checks as the engine (tariff.ts).
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, LoaderCircle, Send, Wallet } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { fcfa } from '../money';
import { C5Head } from '../v5/Shell';
import { FEE_LABELS, FEE_TYPES, PAY_MODES, payModeLabel, tariffError, tariffTotals, type FeeType, type PayMode, type TariffLine } from './tariff';
import { day, errorText, type TariffsView } from './types';
import { PAYABLE } from '../payments';

const STATUS: Record<string, string> = { PROPOSED: 'En attente de validation par Legalis Africa', APPROVED: 'Validée — appliquée aux nouveaux dossiers', REJECTED: 'Refusée', WITHDRAWN: 'Retirée', SUPERSEDED: 'Remplacée' };

export function DeskTariffs({ organization }: { organization: string }) {
  const [view, setView] = useState<TariffsView | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); return request<TariffsView>('/v2/desk/tariffs', { fresh: true }).then(v => { setView(v); setError(''); }).catch(e => setError(errorText(e, L('Chargement impossible.')))); }, []);
  useEffect(() => { void load(); }, [load]);
  if (!view) return error ? <><p role="alert" className="gd-error">{error}</p><button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></> : <p role="status"><LoaderCircle className="animate-spin" size={18} /></p>;
  const pending = view.items.find(i => i.status === 'PROPOSED');
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Frais du guichet')} sub={L('Qui paie quoi pour chaque dossier ouvert.')} />
    <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <h2 className="c5-panel-title"><Wallet size={17} /> {L('Grille appliquée aujourd’hui')}{view.effective.version ? ` · v${view.effective.version}` : ''}</h2>
      <p className="gd-ok"><Check size={16} />{L(payModeLabel(view.effective.mode, organization))}</p>
      <Lines lines={view.effective.lines} organization={organization} />
      {!view.effective.version && <p className="gd-note">{L('Aucune grille validée : l’entrepreneur paie le tarif public de SANKOFA ONE.')}</p>}
    </section>
    {view.canPropose && (pending ? <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <h2 className="c5-panel-title">{L('Proposition')} v{pending.version} · {L(STATUS['PROPOSED']!)}</h2>
      <Lines lines={pending.lines} organization={organization} />
      <div className="c5-actions"><button type="button" className="c5-btn secondary" onClick={() => void request(`/v2/desk/tariffs/${pending.id}/withdraw`, { method: 'POST', body: '{}' }).then(load).catch(e => setError(errorText(e, L('Action impossible.'))))}>{L('Retirer cette proposition')}</button></div>
    </section> : <Propose organization={organization} onDone={load} />)}
    {error && <p role="alert" className="gd-error">{error}</p>}
    {view.items.length > 0 && <details className="c5-panel"><summary className="c5-panel-title">{L('Historique des grilles')} ({view.items.length})</summary>
      <ul className="gd-docs" style={{ marginTop: 10 }}>{view.items.map(i => <li key={i.id}><span><strong>v{i.version}</strong> · {L(payModeLabel(i.mode, organization))} · {L(STATUS[i.status] ?? i.status)}{i.decisionNote ? ` · ${i.decisionNote}` : ''}</span><small>{day(i.proposedAt)}</small></li>)}</ul>
    </details>}
  </>;
}

function Lines({ lines, organization }: { lines: TariffLine[]; organization: string }) {
  const t = tariffTotals({ mode: 'MIXED', lines });
  return <ul className="gd-docs">
    {lines.map(l => <li key={l.type}><span>{L(FEE_LABELS[l.type])} · {fcfa(l.amount)}</span><small>{l.agency ? `${organization} : ${fcfa(l.agency)} · ` : ''}{l.waived ? `${L('exonéré')} : ${fcfa(l.waived)} · ` : ''}{L('entrepreneur')} : {fcfa(l.amount - l.agency - l.waived)}</small></li>)}
    <li><span><strong>{L('Total par dossier')}</strong></span><small>{L('entrepreneur')} {fcfa(t.entrepreneur)} · {organization} {fcfa(t.agency)}{t.waived ? ` · ${L('exonéré')} ${fcfa(t.waived)}` : ''}</small></li>
  </ul>;
}

function Propose({ organization, onDone }: { organization: string; onDone: () => void }) {
  const [mode, setMode] = useState<PayMode>('AGENCY');
  const [rows, setRows] = useState<Record<FeeType, { on: boolean; amount: string; agency: string; waived: boolean }>>({
    SERVICE: { on: true, amount: String(PAYABLE.FORMALISATION.amount), agency: String(PAYABLE.FORMALISATION.amount), waived: false }, DOCUMENTS: { on: false, amount: '0', agency: '0', waived: false }, OFFICIAL: { on: false, amount: '0', agency: '0', waived: false },
  });
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lines: TariffLine[] = FEE_TYPES.filter(t => rows[t].on).map(t => {
    const amount = Number.parseInt(rows[t].amount, 10) || 0;
    const agency = mode === 'AGENCY' ? amount : mode === 'MIXED' ? Number.parseInt(rows[t].agency, 10) || 0 : 0;
    return { type: t, amount, agency, waived: mode === 'FREE' && rows[t].waived ? amount : 0 };
  });
  async function submit(e: FormEvent) {
    e.preventDefault(); setError('');
    const err = tariffError({ mode, lines });
    if (err) { setError(L(err)); return; }
    setBusy(true);
    try { await request('/v2/desk/tariffs', { method: 'POST', body: JSON.stringify({ mode, lines, note }) }); onDone(); }
    catch (x) { setError(errorText(x, L('Envoi impossible.'))); }
    finally { setBusy(false); }
  }
  const set = (t: FeeType, patch: Partial<(typeof rows)[FeeType]>) => setRows(r => ({ ...r, [t]: { ...r[t], ...patch } }));
  return <form className="c5-panel" style={{ display: 'grid', gap: 12 }} onSubmit={submit}>
    <h2 className="c5-panel-title"><Send size={17} /> {L('Proposer une nouvelle grille')}</h2>
    <div className="gd-counters">{PAY_MODES.map(m => <button key={m} type="button" className={mode === m ? 'on' : ''} aria-pressed={mode === m} onClick={() => setMode(m)}>{L(payModeLabel(m, organization))}</button>)}</div>
    <ul className="gd-list">{FEE_TYPES.map(t => <li key={t} className="gd-item" style={{ display: 'grid', gap: 8 }}>
      <label className="gd-check"><input type="checkbox" checked={rows[t].on} disabled={t === 'SERVICE'} onChange={e => set(t, { on: e.target.checked })} /><span><strong>{L(FEE_LABELS[t])}</strong></span></label>
      {rows[t].on && <div className="gd-inline">
        <label className="c5-field">{L('Montant par dossier (FCFA)')}<input className="c5-input" type="number" min={0} value={rows[t].amount} onChange={e => set(t, { amount: e.target.value })} /></label>
        {mode === 'MIXED' && <label className="c5-field">{`${L('Part payée par')} ${organization}`}<input className="c5-input" type="number" min={0} value={rows[t].agency} onChange={e => set(t, { agency: e.target.value })} /></label>}
        {mode === 'FREE' && <label className="gd-check"><input type="checkbox" checked={rows[t].waived} onChange={e => set(t, { waived: e.target.checked })} /><span>{L('Exonéré par la convention')}</span></label>}
      </div>}
    </li>)}</ul>
    <Lines lines={lines} organization={organization} />
    <label className="c5-field">{L('Référence de la convention ou explication (facultatif)')}<textarea className="c5-input" rows={2} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} /></label>
    <p className="gd-note">{L('Rien ne change avant la validation par Legalis Africa. La grille validée s’applique seulement aux dossiers ouverts ensuite.')}</p>
    {error && <p role="alert" className="gd-error">{error}</p>}
    <div className="c5-actions"><button className="c5-btn" type="submit" disabled={busy}><Send size={16} />{busy ? L('Envoi…') : L('Envoyer pour validation')}</button></div>
  </form>;
}
