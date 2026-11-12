// Back-office: partners' API access requests and e-TribCom (Tribunal de commerce d'Abidjan) modification transmissions.
import '@/one/lot12Terms';
import { useCallback, useEffect, useState } from 'react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { ETRIBCOM_GUIDE, ETRIBCOM_PORTAL, UNCERTAINTIES } from './etribcom';
import { Button } from '@/components/ui/button';

type Req = { id: string; appName: string; family: string; scopes: string[]; countries: string[]; useCase: string; status: string; createdAt: string; partner: { organization: string; profession: string; country: string; status: string } | null };
type Tr = { id: string; businessName: string | null; amendmentType: string; reference: string; channel: string; status: string; statusLabel: string; externalRef: string | null; createdAt: string };

export function AdminApiRequests() {
  const [rows, setRows] = useState<Req[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { request<Req[]>('/v2/admin/api-requests').then(setRows).catch(e => setError(e instanceof Error ? e.message : L('Chargement impossible.'))); }, []);
  useEffect(load, [load]);
  const decide = async (r: Req, decision: 'APPROVED' | 'REFUSED') => {
    setError('');
    const agreementReference = decision === 'APPROVED' ? (prompt(L('Référence de la convention signée (obligatoire si l’application lit ou envoie des données de personnes)')) ?? '') : '';
    const note = prompt(L('Note pour le partenaire (facultatif)')) ?? '';
    try { await request(`/v2/admin/api-requests/${r.id}`, { method: 'POST', body: JSON.stringify({ decision, agreementReference, note }) }); load(); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); }
  };
  const pending = (rows ?? []).filter(r => r.status === 'PENDING');
  return <section className="c5-panel">
    <h2 className="c5-panel-title">{L('Demandes d’accès API des partenaires')}</h2>
    <p className="c5-note">{L('Une fois approuvée, l’application apparaît dans l’espace du partenaire, qui génère lui-même sa clé : la clé secrète ne passe jamais par l’équipe.')}</p>
    {error && <p role="alert" className="c5-error">{error}</p>}
    {rows === null ? <p>{L('Chargement…')}</p> : pending.length === 0 ? <p className="c5-note">{L('Aucune demande en attente.')}</p> : <div className="c5-table-wrap"><table className="c5-table">
      <thead><tr><th>{L('Partenaire')}</th><th>{L('Application')}</th><th>{L('Usage')}</th><th /></tr></thead>
      <tbody>{pending.map(r => <tr key={r.id}>
        <td>{r.partner ? <>{r.partner.organization}<br /><small>{r.partner.profession} · {r.partner.country} · {r.partner.status}</small></> : '—'}</td>
        <td><b>{r.appName}</b><br /><small>{r.scopes.join(', ')} · {r.countries.join(', ') || L('tous pays')}</small></td>
        <td><small>{r.useCase}</small></td>
        <td><Button size="sm" onClick={() => void decide(r, 'APPROVED')}>{L('Approuver')}</Button> <Button size="sm" variant="outline" onClick={() => void decide(r, 'REFUSED')}>{L('Refuser')}</Button></td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}

export function AdminETribCom() {
  const [data, setData] = useState<{ configured: boolean; items: Tr[] } | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => { request<{ configured: boolean; items: Tr[] }>('/v2/admin/etribcom').then(setData).catch(e => setError(e instanceof Error ? e.message : L('Chargement impossible.'))); }, []);
  useEffect(load, [load]);
  const act = async (t: Tr, body: Record<string, unknown>) => { setError(''); try { await request(`/v2/admin/etribcom/${t.id}`, { method: 'POST', body: JSON.stringify(body) }); load(); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); } };
  const manual = (t: Tr) => { const ext = prompt(L('Référence de dépôt affichée par e-TribCom')); if (!ext) return; if (!confirm(L('Confirmes-tu avoir vérifié le mandat du dirigeant avant ce dépôt ?'))) return; void act(t, { action: 'manual', externalRef: ext, mandateChecked: true }); };
  const status = (t: Tr) => { const s = prompt(L('Nouveau statut : ACKNOWLEDGED, INFO_REQUESTED, REJECTED ou REGISTRY_REPORTED'))?.trim().toUpperCase(); if (!s) return; void act(t, { action: 'status', status: s, note: prompt(L('Message pour le client (facultatif)')) ?? '' }); };
  const verify = (t: Tr) => { const doc = prompt(L('Identifiant du document : extrait RCCM modifié, déposé dans le coffre de l’entreprise')); if (!doc) return; if (!confirm(L('Confirmes-tu avoir vérifié cet extrait auprès du greffe ?'))) return; void act(t, { action: 'verify', documentId: doc.trim(), authenticityConfirmed: true }); };
  return <section className="c5-panel">
    <h2 className="c5-panel-title">{L('e-TribCom — modifications au greffe d’Abidjan')}</h2>
    <p className="c5-note">{data?.configured ? L('Connecteur actif : la transmission part directement vers e-TribCom.') : L('Aucune convention : le connecteur est en veille. Dépose la demande sur le portail du tribunal, puis enregistre la référence ici.')} <a href={ETRIBCOM_PORTAL} target="_blank" rel="noreferrer">{L('Portail e-TribCom')} ↗</a> · <a href={ETRIBCOM_GUIDE} target="_blank" rel="noreferrer">{L('Guide officiel')} ↗</a></p>
    <ul className="c5-sl-list">{UNCERTAINTIES.map(u => <li key={u} className="no">— {L(u)}</li>)}</ul>
    {error && <p role="alert" className="c5-error">{error}</p>}
    {!data ? <p>{L('Chargement…')}</p> : data.items.length === 0 ? <p className="c5-note">{L('Aucune demande de modification pour le moment.')}</p> : <div className="c5-table-wrap"><table className="c5-table">
      <thead><tr><th>{L('Entreprise')}</th><th>{L('Modification')}</th><th>{L('État')}</th><th /></tr></thead>
      <tbody>{data.items.map(t => <tr key={t.id}>
        <td>{t.businessName ?? '—'}<br /><small>{t.reference} · {new Date(t.createdAt).toLocaleDateString(appLocale())}</small></td>
        <td>{t.amendmentType}</td>
        <td><span className="c5-badge">{L(t.statusLabel)}</span>{t.externalRef && <><br /><small>{t.externalRef} · {t.channel}</small></>}</td>
        <td>{t.status === 'PREPARED' && <>{data.configured && <Button size="sm" onClick={() => void act(t, { action: 'send' })}>{L('Transmettre')}</Button>} <Button size="sm" variant="outline" onClick={() => manual(t)}>{L('Déposé sur le portail')}</Button></>}
          {['SENT', 'ACKNOWLEDGED', 'INFO_REQUESTED'].includes(t.status) && <Button size="sm" variant="outline" onClick={() => status(t)}>{L('Mettre à jour')}</Button>}
          {t.status === 'REGISTRY_REPORTED' && <Button size="sm" onClick={() => verify(t)}>{L('Vérifier l’inscription')}</Button>}</td>
      </tr>)}</tbody>
    </table></div>}
  </section>;
}
