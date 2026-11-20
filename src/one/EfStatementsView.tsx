// Gérer › Mes états financiers › un dossier (lot 3) : aperçu des états calculés, production d'une version (projet non validé)
// et téléchargement PDF / Excel. Rien n'est validé, déposé ni payé ici.
import { useState } from 'react';
import { Download, FileCheck2, LoaderCircle } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { userErrorText } from './userError';
import type { Amount, Statements } from './efStatements';
import './efLot3Terms';

export type EfVersion = { id: string; version: number; regime: string; generatorVersion: string; createdAt: string };
const amount = (v: Amount, firstYear: boolean) => v === null ? L(firstYear ? 'sans objet' : 'non disponible') : Math.round(v / 100) === 0 ? '–' : `${Math.round(v / 100).toLocaleString('fr-FR')}`;

export function EfStatementsView({ base, statements, versions, canWrite, ready, firstYear, onDone }: { base: string; statements: Statements | null; versions: EfVersion[]; canWrite: boolean; ready: boolean; firstYear: boolean; onDone: () => void }) {
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const blocking = statements ? statements.issues.some(i => i.level === 'BLOQUANT') || !statements.controls.balanced || !statements.controls.resultMatches : true;

  async function produce() {
    if (busy) return;
    setBusy('produce'); setMsg(null);
    try {
      const r = await request<{ reused: boolean; version: EfVersion }>(`${base}/statements`, { method: 'POST', body: JSON.stringify({ clientRequestId: requestId }) });
      setMsg({ ok: true, text: r.reused ? `${L('Ces états existent déjà : version')} ${r.version.version}.` : `${L('Version')} ${r.version.version} ${L('produite. Tu peux télécharger le PDF et l’Excel.')}` });
      setRequestId(crypto.randomUUID()); onDone();
    } catch (e) { setMsg({ ok: false, text: userErrorText(e, L('Les états n’ont pas pu être produits. Réessaie.')) }); }
    finally { setBusy(''); }
  }
  async function download(v: EfVersion, format: 'pdf' | 'xlsx') {
    if (busy) return;
    setBusy(`${v.id}-${format}`); setMsg(null);
    try {
      const f = await request<{ fileName: string; mime: string; base64: string }>(`${base}/versions/${v.id}/${format}`, { fresh: true });
      const bytes = Uint8Array.from(atob(f.base64), ch => ch.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: f.mime }));
      const a = document.createElement('a'); a.href = url; a.download = f.fileName; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) { setMsg({ ok: false, text: userErrorText(e, L('Le fichier n’a pas pu être téléchargé. Réessaie.')) }); }
    finally { setBusy(''); }
  }

  return <section style={{ marginTop: 16 }} aria-labelledby="ef-statements-title">
    <h4 id="ef-statements-title"><FileCheck2 size={16} /> {L('Mes états (projet)')}</h4>
    <p className="c5-note">{L('Calculés à partir de ta balance, selon le SYSCOHADA révisé. Ce sont des projets : un professionnel habilité doit les vérifier et les viser avant tout dépôt.')}</p>
    {!statements ? <p className="c5-note">{L('Importe la balance de l’exercice pour voir tes états.')}</p> : <>
      <p className="c5-note" role="status">{L('Actif')} : {amount(statements.controls.actif, false)} FCFA · {L('Passif')} : {amount(statements.controls.passif, false)} FCFA · {L(statements.controls.balanced ? 'équilibré' : 'non équilibré')} · {L('Résultat')} : {amount(statements.controls.result, false)} FCFA</p>
      {statements.issues.length > 0 && <ul className="pg-list">{statements.issues.map(i => <li key={i.code}><span><strong>{L(i.level === 'BLOQUANT' ? 'À corriger' : 'À vérifier')}</strong> — {L(i.message)}{i.values?.length ? <><br /><small>{i.values.map(([k, v]) => `${L(k)} : ${v}`).join(' · ')}</small></> : null}</span></li>)}</ul>}
      {statements.tables.map(t => <details key={t.key} style={{ marginTop: 8 }}>
        <summary>{L(t.title)}</summary>
        <div style={{ overflowX: "auto" }}><table className="c5-table">
          <thead><tr><th>{L('Réf.')}</th><th>{L('Libellé')}</th>{t.columns.map(c => <th key={c} style={{ textAlign: 'right' }}>{L(c)}</th>)}</tr></thead>
          <tbody>{t.rows.map(r => <tr key={r.code}><td>{r.code}</td><td>{r.total ? <strong>{L(r.label)}</strong> : L(r.label)}</td>{r.values.map((v, j) => <td key={j} style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>{r.total ? <strong>{amount(v, firstYear)}</strong> : amount(v, firstYear)}</td>)}</tr>)}</tbody>
        </table></div>
      </details>)}
      {canWrite && <div className="c5-actions" style={{ marginTop: 10 }}>
        <button type="button" className="c5-btn" disabled={!!busy || !ready || blocking} onClick={() => void produce()}>{busy === 'produce' ? <LoaderCircle size={16} className="animate-spin" /> : null}{L('Produire mes états (PDF et Excel)')}</button>
      </div>}
      {canWrite && (!ready || blocking) && <p className="c5-note">{L('Corrige d’abord les points à corriger : les états ne sont produits que lorsque tout se tient.')}</p>}
    </>}
    {msg && <p className={msg.ok ? 'c5-note' : 'one-r-error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
    {versions.length > 0 && <ul className="pg-list" style={{ marginTop: 10 }}>{versions.map(v => <li key={v.id}><span><strong>{L('Version')} {v.version}</strong> · {new Date(v.createdAt).toLocaleDateString('fr-FR')} · {L('projet non validé')}</span>
      {' '}<button type="button" className="c5-btn secondary small" disabled={!!busy} onClick={() => void download(v, 'pdf')}>{busy === `${v.id}-pdf` ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} PDF</button>
      {' '}<button type="button" className="c5-btn secondary small" disabled={!!busy} onClick={() => void download(v, 'xlsx')}>{busy === `${v.id}-xlsx` ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} Excel</button></li>)}</ul>}
  </section>;
}
