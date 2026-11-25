// Lot 5 : devis de dépôt en région côté dirigeant. N'apparaît que si la vente est ouverte et qu'un devis a été envoyé.
import { useEffect, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { fcfa } from './money';
import { userErrorText } from './userError';
import type { Line } from './regionalDeposit';
import './regionalDepositTerms';

type Quote = { id: string; kind: 'QUOTE' | 'AMENDMENT'; pack: 'P1' | 'P2' | 'P3' | null; extraTrips: number; base: number; supplement: number; extra: number; sankofaTotal: number; disbursements: Line[]; officialFees: Line[]; status: string; revision: number };
type Data = { open: boolean; packs?: Record<string, { label: string; detail: string }>; quotes: Quote[] };

export function RegionalQuoteCard({ businessId, recordId }: { businessId: string; recordId: string }) {
  const [data, setData] = useState<Data | null>(null);
  const [consent, setConsent] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const [readFailed, setReadFailed] = useState(false);
  const load = () => request<Data>(`/v2/businesses/${businessId}/regional-deposit/${recordId}`, { fresh: true }).then(d => { setData(d); setReadFailed(false); }).catch(() => { setData(null); setReadFailed(true); });
  useEffect(() => { void load(); }, [businessId, recordId]); // eslint-disable-line react-hooks/exhaustive-deps
  if (readFailed) return <p role="alert" className="one-error">{L('Lecture impossible.')}</p>;
  if (!data?.open || !data.quotes.length) return null;

  async function decide(q: Quote, accept: boolean) {
    setBusy(q.id); setMsg('');
    try { await request(`/v2/businesses/${businessId}/regional-deposit/${recordId}/quotes/${q.id}/${accept ? 'accept' : 'decline'}`, { method: 'POST', body: JSON.stringify({ revision: q.revision, consent: accept }) }); await load(); }
    catch (e) { setMsg(userErrorText(e, L('Ta réponse n’a pas pu être enregistrée. Réessaie.'))); }
    finally { setBusy(''); }
  }
  return <div className="c5-rows" aria-label={L('Dépôt en région')}>
    {data.quotes.map(q => <div key={q.id}>
      <div className="c5-row"><span><strong>{q.kind === 'QUOTE' ? `${L('Dépôt en région')} · ${q.pack ? L(data.packs?.[q.pack]?.label ?? q.pack) : ''}` : `${L('Déplacements en plus')} · ${q.extraTrips}`}</strong>{q.pack && data.packs?.[q.pack] ? <small>{L(data.packs[q.pack]?.detail ?? '')}</small> : null}</span><span className="c5-badge">{L(q.status === 'SENT' ? 'À accepter' : q.status === 'ACCEPTED' ? 'Accepté' : 'Refusé')}</span></div>
      {q.kind === 'QUOTE' && <div className="c5-row"><span>{L('Honoraires Sankofa')}</span><span className="c5-badge">{fcfa(q.base)}</span></div>}
      {q.kind === 'QUOTE' && <div className="c5-row"><span>{L('Supplément dépôt en région')}</span><span className="c5-badge">{fcfa(q.supplement)}</span></div>}
      {q.extra > 0 && <div className="c5-row"><span>{L('Déplacements en plus')}</span><span className="c5-badge">{fcfa(q.extra)}</span></div>}
      <div className="c5-row"><span><strong>{L('Total Sankofa')}</strong></span><span className="c5-badge">{fcfa(q.sankofaTotal)}</span></div>
      {q.disbursements.map((l, i) => <div key={`d${i}`} className="c5-row"><span>{l.label}<small>{L('Débours estimés, justifiés après la mission')}</small></span><span className="c5-badge warm">{l.amount === null ? L('À confirmer') : fcfa(l.amount)}</span></div>)}
      {q.officialFees.map((l, i) => <div key={`f${i}`} className="c5-row"><span>{l.label}<small>{L('Payés à l’autorité, à part')}</small></span><span className="c5-badge warm">{l.amount === null ? L('À confirmer') : fcfa(l.amount)}</span></div>)}
      {q.status === 'SENT' && <>
        <label className="c5-check"><input type="checkbox" checked={Boolean(consent[q.id])} onChange={e => setConsent(c => ({ ...c, [q.id]: e.target.checked }))} /><span>{L('J’accepte ce devis. Les débours et les frais officiels sont payés à part.')}</span></label>
        <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy === q.id || !consent[q.id]} onClick={() => void decide(q, true)}>{busy === q.id ? <LoaderCircle size={16} className="one-r-spin" /> : null}{L('J’accepte')}</button><button type="button" className="c5-btn secondary" disabled={busy === q.id} onClick={() => void decide(q, false)}>{L('Je refuse')}</button></div>
      </>}
    </div>)}
    {msg && <p className="one-r-error" role="alert">{msg}</p>}
  </div>;
}
