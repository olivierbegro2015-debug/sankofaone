// Gérer › Mes états financiers › un dossier (lot 3) : aperçu des états calculés, production d'une version (projet non validé)
// et téléchargement PDF / Excel ; lot 4 : paiement unique avant la revue. Rien n'est validé ni déposé ici.
import { useState } from 'react';
import { CreditCard, Download, FileCheck2, LoaderCircle } from 'lucide-react';
import { startEfPayment } from './payments.functions';
import { fcfa } from './money';
import { request } from './api';
import { L } from './appI18n';
import { userErrorText } from './userError';
import type { Amount, Statements } from './efStatements';
import { certificationError, NOT_CERTIFIED_MESSAGE } from './efCertification';
import './efLot3Terms';
import './quoteTerms';

export type EfPayment = { amount: number; correctionsIncluded: number; paidAt: string | null; pending: boolean; open: boolean; blocker: string };
export type EfVersion = { id: string; version: number; regime: string; generatorVersion: string; createdAt: string; certification?: { expertName: string; orderNumber: string; certifiedOn: string } | null };
const amount = (v: Amount, firstYear: boolean) => v === null ? L(firstYear ? 'sans objet' : 'non disponible') : Math.round(v / 100) === 0 ? '–' : `${Math.round(v / 100).toLocaleString('fr-FR')}`;

/** Paiement unique du dossier : après les contrôles et des états produits, avant la revue d'un professionnel. */
export function EfPaymentCard({ businessId, caseId, payment, isOwner }: { businessId: string; caseId: string; payment: EfPayment; isOwner: boolean }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pay = async () => {
    if (busy) return; setBusy(true); setErr('');
    try { const r = await startEfPayment({ data: { businessId, caseId } }); if (r.ok) window.location.assign(r.url); else setErr(L(r.message)); }
    catch { setErr(L('Paiement impossible pour le moment.')); }
    finally { setBusy(false); }
  };
  return <section style={{ marginTop: 16 }} aria-labelledby="ef-payment-title">
    <h4 id="ef-payment-title"><CreditCard size={16} /> {L('Paiement du dossier')}</h4>
    <p className="c5-note">{fcfa(payment.amount)} · {L('paiement unique, sans abonnement')} · {payment.correctionsIncluded} {L(payment.correctionsIncluded > 1 ? 'séries de corrections comprises' : 'série de corrections comprise')} ; {L('au-delà, sur devis.')}</p>
    {payment.paidAt ? <p className="c5-note" role="status">{L('Payé le')} {new Date(payment.paidAt).toLocaleDateString('fr-FR')} · {L('prêt pour la revue d’un professionnel. Rien n’est validé ni déposé à ce stade.')}</p>
      : payment.pending ? <>
        <p className="c5-note" role="status">{L('Paiement en cours de confirmation. Le dossier passera « prêt pour la revue » dès que le paiement est confirmé.')}</p>
        {/* Paiement réservé mais page non ouverte : la même transaction est rouverte, jamais un second paiement. */}
        {isOwner && <div className="c5-actions"><button type="button" className="c5-btn secondary small" disabled={busy || !!payment.blocker} onClick={() => void pay()}>{L('Reprendre mon paiement')}</button></div>}
      </>
      : isOwner && <>
        <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy || !!payment.blocker} onClick={() => void pay()}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : null}{L('Payer et envoyer en revue')}</button></div>
        {payment.blocker && <p className="c5-note">{L(payment.blocker)}</p>}
      </>}
    {err && <p className="one-r-error" role="alert">{err}</p>}
  </section>;
}

export function EfStatementsView({ staff = false, base, statements, versions, canWrite, ready, firstYear, onDone }: { staff?: boolean; base: string; statements: Statements | null; versions: EfVersion[]; canWrite: boolean; ready: boolean; firstYear: boolean; onDone: () => void }) {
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
    {versions.length > 0 && <ul className="pg-list" style={{ marginTop: 10 }}>{versions.map(v => { const cert = v.certification ?? null; const can = staff || Boolean(cert); return <li key={v.id}><span><strong>{L('Version')} {v.version}</strong> · {new Date(v.createdAt).toLocaleDateString('fr-FR')} · {cert ? `${L('certifiée par')} ${cert.expertName} (${cert.orderNumber}) ${L('le')} ${new Date(cert.certifiedOn).toLocaleDateString('fr-FR')}` : L('à certifier par un expert-comptable')}</span>
      {can && <>{' '}<button type="button" className="c5-btn secondary small" disabled={!!busy} onClick={() => void download(v, 'pdf')}>{busy === `${v.id}-pdf` ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} PDF</button>
      {' '}<button type="button" className="c5-btn secondary small" disabled={!!busy} onClick={() => void download(v, 'xlsx')}>{busy === `${v.id}-xlsx` ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} Excel</button></>}
      {!can && <p className="c5-note">{L(NOT_CERTIFIED_MESSAGE)}</p>}
      {staff && !cert && <CertifyForm base={base} versionId={v.id} onDone={onDone} />}</li>; })}</ul>}
  </section>;
}

function CertifyForm({ base, versionId, onDone }: { base: string; versionId: string; onDone: () => void }) {
  const [f, setF] = useState({ expertName: '', orderNumber: '', certifiedOn: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    const bad = certificationError(f, new Date().toISOString().slice(0, 10)); if (bad) { setErr(L(bad)); return; }
    setBusy(true); setErr('');
    try { await request(`${base}/versions/${versionId}/certify`, { method: 'POST', body: JSON.stringify(f) }); onDone(); }
    catch (x) { setErr(x instanceof Error ? x.message : L('Action impossible.')); } finally { setBusy(false); }
  }
  return <form onSubmit={save} className="c5-form" aria-label={L('Enregistrer la certification')}>
    <label>{L('Expert-comptable')}<input value={f.expertName} onChange={e => setF({ ...f, expertName: e.target.value })} required /></label>
    <label>{L('N° d’inscription à l’Ordre')}<input value={f.orderNumber} onChange={e => setF({ ...f, orderNumber: e.target.value })} required /></label>
    <label>{L('Date de certification')}<input type="date" value={f.certifiedOn} onChange={e => setF({ ...f, certifiedOn: e.target.value })} required /></label>
    {err && <p className="one-r-error" role="alert">{err}</p>}
    <button type="submit" className="c5-btn small" disabled={busy}>{L('Enregistrer la certification')}</button>
  </form>;
}
