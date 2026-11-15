// Équipe Sankofa : transmettre un dossier validé en interne au guichet de l'administration et suivre sa réponse.
// L'équipe ne valide ni ne délivre : elle transmet, puis renvoie les compléments demandés.
import { useCallback, useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { Landmark, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { FILING_LABEL, type FilingStatus } from './stateDesk';
import type { AdminReviewItem } from './types';

type DeskRow = { id: string; organization: string; country: string };
type FilingRow = { id: string; reference: string; status: FilingStatus; organization: string; infoRequest: string | null; decisionNote: string | null; officialReference: string | null; updatedAt: string };

export function StateDeskTransmit({ item, onRefresh }: { item: AdminReviewItem; onRefresh: () => void }) {
  const country = item.business?.country ?? '';
  const [desks, setDesks] = useState<DeskRow[] | null>(null);
  const [filings, setFilings] = useState<FilingRow[]>([]);
  const [chosen, setChosen] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const load = useCallback(() => {
    if (!/^[A-Z]{2}$/.test(country)) return;
    void request<DeskRow[]>(`/v2/admin/state-desk/desks/${country}`, { fresh: true }).then(d => { setDesks(d); setChosen(c => c || d[0]?.id || ''); }).catch(e => { reportLoadError(e); setDesks([]); });
    void request<FilingRow[]>(`/v2/admin/state-desk/filings/record/${item.id}`, { fresh: true }).then(setFilings).catch(e => { reportLoadError(e); setFilings([]); });
  }, [country, item.id]);
  useEffect(load, [load]);
  const open = filings.find(f => !['VALIDATED', 'REJECTED'].includes(f.status));
  if (!desks || (!desks.length && !filings.length)) return null;
  async function transmit() {
    setBusy(true); setError(''); setNotice('');
    try {
      const r = await request<{ reference: string; organization: string; documents: number }>('/v2/admin/state-desk/transmit', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, id: item.id, administrationId: chosen }) });
      setNotice(`Transmis à ${r.organization} (${r.reference}, ${r.documents} pièce(s)). L’administration seule valide et délivre.`); load(); onRefresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Transmission impossible.'); }
    finally { setBusy(false); }
  }
  async function resubmit(f: FilingRow) {
    setBusy(true); setError(''); setNotice('');
    try { await request(`/v2/admin/state-desk/filings/${f.id}/resubmit`, { method: 'POST', body: JSON.stringify({ note }) }); setNote(''); setNotice('Dossier renvoyé à l’administration avec les pièces à jour.'); load(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Renvoi impossible.'); }
    finally { setBusy(false); }
  }
  const consent = item.data['mandate'] === true && item.data['transmissionConsent'] === true;
  return <div className="one-library-pack">
    <h4><Landmark size={15} /> Guichet numérique de l’administration</h4>
    {filings.map(f => <p key={f.id} className="one-journey-note"><strong>{f.reference}</strong> · {f.organization} · {FILING_LABEL[f.status]}
      {f.status === 'NEEDS_INFO' && f.infoRequest ? ` — demandé : ${f.infoRequest}` : ''}{f.status === 'REJECTED' && f.decisionNote ? ` — motif : ${f.decisionNote}` : ''}{f.status === 'VALIDATED' && f.officialReference ? ` — n° ${f.officialReference}` : ''}</p>)}
    {open?.status === 'NEEDS_INFO' && <div className="one-journey-fields">
      <label>Note pour l’administration (facultatif)<textarea rows={2} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} /></label>
      <div className="one-journey-actions"><Button type="button" disabled={busy} onClick={() => void resubmit(open)}><Send size={15} /> Renvoyer à l’administration</Button></div>
    </div>}
    {item.status === 'APPROVED' && !open && desks.length > 0 && <>
      {desks.length > 1 && <label className="one-journey-fields">Administration qui reçoit le dossier<select value={chosen} onChange={e => setChosen(e.target.value)}>{desks.map(d => <option key={d.id} value={d.id}>{d.organization}</option>)}</select></label>}
      <p className="one-journey-note">{consent ? 'Le client a accepté la transmission. Les pièces rattachées au dossier sont envoyées ; l’administration instruit, valide et délivre elle-même.' : 'Le client n’a pas encore accepté la transmission à l’administration.'}</p>
      <div className="one-journey-actions"><Button type="button" disabled={busy || !consent} onClick={() => void transmit()}><Send size={15} /> Transmettre au guichet de l’administration</Button></div>
    </>}
    {error && <p role="alert" className="one-r-error">{error}</p>}{notice && <p role="status">{notice}</p>}
  </div>;
}
