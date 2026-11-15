// Owner, Côte d'Ivoire: ask Legalis Africa to transmit a recorded statutory modification to the Abidjan registry (e-TribCom).
import '@/one/lot12Terms';
import { reportLoadError } from './loadError';
import { useEffect, useState } from 'react';
import { Landmark } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { ETRIBCOM_PORTAL, MODIFICATION_DEADLINE_DAYS, STATUS_LABEL, modificationPieces, type TransmissionStatus } from './etribcom';
import type { AmendmentType } from './amendments';
import type { Business } from './types';

type Tr = { id: string; recordId: string; reference: string; status: TransmissionStatus; externalRef: string | null };

export function ETribComRequest({ business, recordId, amendmentType }: { business: Business; recordId: string; amendmentType: AmendmentType }) {
  const [list, setList] = useState<Tr[] | null>(null);
  const [mandate, setMandate] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const base = `/v2/businesses/${business.id}/etribcom`;
  useEffect(() => { void request<Tr[]>(base).then(setList).catch(e => { reportLoadError(e); setList([]); }); }, [base]);
  if (business.country !== 'CI' || business.role !== 'OWNER') return null;
  const mine = list?.find(t => t.recordId === recordId && !['REJECTED', 'FAILED'].includes(t.status));
  const send = async () => { setBusy(true); setError(''); try { const t = await request<Tr>(base, { method: 'POST', body: JSON.stringify({ recordId, mandate }) }); setList(l => [t, ...(l ?? [])]); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); } finally { setBusy(false); } };
  return <div className="one-r-note"><Landmark size={17} /><span>
    <b>{L('Greffe du Tribunal de commerce d’Abidjan (e-TribCom)')}</b> — {L('Déclaration modificative au RCCM dans les')} {MODIFICATION_DEADLINE_DAYS} {L('jours (AUDCG art. 52).')} <a href={ETRIBCOM_PORTAL} target="_blank" rel="noreferrer">e-TribCom ↗</a><br />
    {mine ? <>{L('Suivi')} : <b>{L(STATUS_LABEL[mine.status])}</b> · {mine.reference}{mine.externalRef ? ` · ${mine.externalRef}` : ''}</> : <>
      <small>{L('Pièces à prévoir (liste provisoire, à confirmer avec le greffe)')} : {modificationPieces(amendmentType).map(L).join(' · ')}.</small><br />
      <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" checked={mandate} onChange={e => setMandate(e.target.checked)} />{L('Je mandate Legalis Africa pour transmettre cette demande de modification au greffe. Je reste responsable des informations fournies.')}</label>
      <button className="one-r-btn one-r-small" disabled={busy || !mandate} onClick={() => void send()}>{L('Demander la transmission au greffe')}</button>
    </>}
    {error && <><br /><span role="alert">{error}</span></>}
  </span></div>;
}
