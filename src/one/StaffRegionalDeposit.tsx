// Lot 5 : back-office › dossier › Dépôt en région. Devis en 4 parties, missions plafonnées, garde des originaux et journal.
// Vente fermée : le devis reste un brouillon interne tant que l'interrupteur regional_deposit_sales est coupé.
import { useEffect, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import { request } from './api';
import { fcfa } from './money';
import { userErrorText } from './userError';
import { REGIONAL_PACKS, REGIONAL_EXTRA_TRIP_FCFA, type RegionalPack } from './payments';
import { CUSTODY_LABEL, MISSION_LABEL, QUOTE_STATUS_LABEL, quoteTotals, type CustodyAction, type Line, type MissionKind } from './regionalDeposit';

type Corr = { id: string; name: string; cityLabel: string; phone: string; status: string };
type Quote = { id: string; kind: 'QUOTE' | 'AMENDMENT'; pack: RegionalPack | null; extraTrips: number; sankofaTotal: number; disbursements: Line[]; officialFees: Line[]; status: keyof typeof QUOTE_STATUS_LABEL; revision: number; createdAt: string };
type Mission = { id: string; kind: MissionKind; correspondentId: string; capFcfa: number; spentFcfa: number | null; status: string; proofReference: string; revision: number };
type State = { city: string; regional: boolean; entreprenant: boolean; salesOpen: boolean; circuitValidated: boolean; correspondents: Corr[]; eligibility: { ok: boolean; reasons: string[] }; quotes: Quote[]; missions: Mission[]; custodyNext: CustodyAction[]; journal: { entity: string; action: string; payload: Record<string, unknown>; at: string; mine: boolean }[] };

const parseLines = (t: string): Line[] => t.split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.length > 200 ? null : l.match(/^(.*?)[\s:;]+(\d[\d\s.]*)$/); return m?.[1] !== undefined && m[2] !== undefined ? { label: m[1].trim(), amount: Number(m[2].replace(/\D/g, '')) } : { label: l, amount: null }; });

export function StaffRegionalDeposit({ recordId }: { recordId: string }) {
  const [s, setS] = useState<State | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');
  const [pack, setPack] = useState<RegionalPack>('P1');
  const [disb, setDisb] = useState('');
  const [fees, setFees] = useState('');
  const [mission, setMission] = useState<{ kind: MissionKind; correspondentId: string; cap: string }>({ kind: 'DEPOT', correspondentId: '', cap: '' });
  const [done, setDone] = useState<Record<string, { proof: string; spent: string }>>({});
  const [custody, setCustody] = useState<{ action: CustodyAction | ''; holder: string; items: string }>({ action: '', holder: '', items: '' });
  const [trips, setTrips] = useState('1');
  const base = `/v2/admin/regional-deposit`;
  const load = () => request<State>(`${base}/records/${recordId}`, { fresh: true }).then(d => { setS(d); setErr(''); }).catch(e => setErr(userErrorText(e, 'Le dépôt en région n’a pas pu être chargé.')));
  useEffect(() => { void load(); }, [recordId]); // eslint-disable-line react-hooks/exhaustive-deps
  const call = async (key: string, path: string, body: unknown, ok: string) => {
    setBusy(key); setMsg('');
    try { await request(path, { method: 'POST', body: JSON.stringify(body) }); setMsg(ok); await load(); return true; }
    catch (e) { setMsg(userErrorText(e, 'L’opération n’a pas abouti.')); return false; }
    finally { setBusy(''); }
  };
  if (err) return <p className="one-r-error" role="alert">{err}</p>;
  if (!s) return <p>Chargement…</p>;
  if (!s.regional) return <p>{s.entreprenant ? 'Entreprenant : pas de dépôt en région (e-Entreprenant).' : `Siège à ${s.city || 'ville non indiquée'} : pas de dépôt en région.`}</p>;

  const preview = quoteTotals({ pack, disbursements: parseLines(disb), officialFees: parseLines(fees) });
  const active = s.quotes.find(q => q.kind === 'QUOTE' && ['DRAFT', 'SENT', 'ACCEPTED'].includes(q.status));
  const corrName = (id: string) => s.correspondents.find(c => c.id === id)?.name ?? '—';
  return <div className="c5-rows">
    <div className="c5-row"><span>Ville du siège<small>{s.city}</small></span><span className={`c5-badge ${s.salesOpen ? '' : 'warm'}`}>{s.salesOpen ? 'Vente ouverte' : 'Vente fermée'}</span></div>
    <div className="c5-row"><span>Voie de dépôt visée</span><span className={`c5-badge ${s.circuitValidated ? '' : 'warm'}`}>{s.circuitValidated ? 'Oui' : 'Non'}</span></div>
    <div className="c5-row"><span>Correspondants validés<small>{s.correspondents.map(c => c.name).join(', ') || 'Aucun dans cette ville'}</small></span><span className={`c5-badge ${s.correspondents.length ? '' : 'warm'}`}>{s.correspondents.length}</span></div>
    {!s.eligibility.ok && <p><small>{s.eligibility.reasons.join(' ')}</small></p>}

    <h5>Devis</h5>
    {s.quotes.map(q => <div key={q.id} className="c5-row"><span>{q.kind === 'QUOTE' ? `${q.pack} · ${REGIONAL_PACKS[q.pack!].label}` : `Avenant · ${q.extraTrips} déplacement(s)`}<small>Total Sankofa {fcfa(q.sankofaTotal)} · débours {q.disbursements.length} ligne(s) · frais officiels {q.officialFees.length} ligne(s) · {q.createdAt.slice(0, 10)}</small></span>
      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}><span className="c5-badge">{QUOTE_STATUS_LABEL[q.status]}</span>
        {q.status === 'DRAFT' && <button type="button" className="c5-btn small" disabled={!s.eligibility.ok || Boolean(busy)} title={s.eligibility.ok ? '' : s.eligibility.reasons.join(' ')} onClick={() => void call(q.id, `${base}/quotes/${q.id}/send`, { revision: q.revision }, 'Devis envoyé au client.')}>Envoyer</button>}
        {(q.status === 'DRAFT' || q.status === 'SENT') && <button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={() => void call(q.id, `${base}/quotes/${q.id}/cancel`, { revision: q.revision }, 'Devis annulé.')}>Annuler</button>}
      </span></div>)}
    {!active && <div className="c5-form">
      <label className="c5-field">Supplément (un seul par dossier)<select value={pack} onChange={e => setPack(e.target.value as RegionalPack)}>{(Object.keys(REGIONAL_PACKS) as RegionalPack[]).map(p => <option key={p} value={p}>{p} · {REGIONAL_PACKS[p].label} · {fcfa(REGIONAL_PACKS[p].supplement)} · {REGIONAL_PACKS[p].detail}</option>)}</select></label>
      <label className="c5-field c5-span">Débours estimés (une ligne par poste : « Transport aller-retour 12000 »)<textarea rows={2} value={disb} onChange={e => setDisb(e.target.value)} /></label>
      <label className="c5-field c5-span">Frais officiels (repris de l’ordre de recette ; sans montant = « à confirmer »)<textarea rows={2} value={fees} onChange={e => setFees(e.target.value)} /></label>
      <p className="c5-span"><small>Honoraires {fcfa(preview.base)} + supplément {fcfa(preview.supplement)} = {fcfa(preview.sankofaTotal)} · débours {fcfa(preview.disbursementsTotal)} à part · frais officiels {fcfa(preview.officialKnown)}{preview.officialUnknown ? ` + ${preview.officialUnknown} à confirmer` : ''}, payés à l’autorité.</small></p>
      <div className="c5-actions c5-span"><button type="button" className="c5-btn" disabled={Boolean(busy)} onClick={() => void call('quote', `${base}/records/${recordId}/quotes`, { pack, disbursements: parseLines(disb), officialFees: parseLines(fees) }, 'Brouillon de devis enregistré.').then(ok => { if (ok) { setDisb(''); setFees(''); } })}>{busy === 'quote' ? <LoaderCircle size={16} className="animate-spin" /> : null}Préparer le devis</button></div>
    </div>}
    {active?.status === 'ACCEPTED' && <div className="c5-form">
      <label className="c5-field">Avenant : déplacements en plus ({fcfa(REGIONAL_EXTRA_TRIP_FCFA)} chacun, à faire accepter)<input inputMode="numeric" value={trips} onChange={e => setTrips(e.target.value.replace(/\D/g, '').slice(0, 2))} /></label>
      <div className="c5-actions"><button type="button" className="c5-btn secondary" disabled={Boolean(busy)} onClick={() => void call('amend', `${base}/quotes/${active.id}/amendments`, { extraTrips: Number(trips) }, 'Avenant préparé.')}>Préparer l’avenant</button></div>
    </div>}

    <h5>Ordres de mission</h5>
    {s.missions.map(m => <div key={m.id} className="c5-row"><span>{MISSION_LABEL[m.kind]} · {corrName(m.correspondentId)}<small>Plafond {fcfa(m.capFcfa)}{m.spentFcfa !== null ? ` · dépensé ${fcfa(m.spentFcfa)}` : ''}{m.proofReference ? ` · reçu ${m.proofReference}` : ''}</small></span>
      {m.status === 'PLANNED' ? <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <input aria-label="Référence du reçu" placeholder="Réf. du reçu" value={done[m.id]?.proof ?? ''} onChange={e => setDone(d => ({ ...d, [m.id]: { proof: e.target.value, spent: d[m.id]?.spent ?? '' } }))} style={{ width: 120 }} />
        <input aria-label="Dépense réelle" placeholder="Dépense" inputMode="numeric" value={done[m.id]?.spent ?? ''} onChange={e => setDone(d => ({ ...d, [m.id]: { proof: d[m.id]?.proof ?? '', spent: e.target.value.replace(/\D/g, '') } }))} style={{ width: 90 }} />
        <button type="button" className="c5-btn small" disabled={Boolean(busy)} onClick={() => void call(m.id, `${base}/missions/${m.id}/done`, { revision: m.revision, proofReference: done[m.id]?.proof ?? '', spentFcfa: Number(done[m.id]?.spent || 0) }, 'Mission terminée.')}>Terminée</button>
        <button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={() => void call(m.id, `${base}/missions/${m.id}/cancel`, { revision: m.revision }, 'Mission annulée.')}>Annuler</button>
      </span> : <span className="c5-badge">{m.status === 'DONE' ? 'Terminée' : 'Annulée'}</span>}</div>)}
    {active?.status === 'ACCEPTED' ? <div className="c5-form">
      <label className="c5-field">Mission<select value={mission.kind} onChange={e => setMission(v => ({ ...v, kind: e.target.value as MissionKind }))}>{(Object.keys(MISSION_LABEL) as MissionKind[]).map(k => <option key={k} value={k}>{MISSION_LABEL[k]}</option>)}</select></label>
      <label className="c5-field">Correspondant<select value={mission.correspondentId} onChange={e => setMission(v => ({ ...v, correspondentId: e.target.value }))}><option value="">Choisis…</option>{s.correspondents.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
      <label className="c5-field">Plafond de débours (FCFA)<input inputMode="numeric" value={mission.cap} onChange={e => setMission(v => ({ ...v, cap: e.target.value.replace(/\D/g, '').slice(0, 6) }))} /></label>
      <div className="c5-actions"><button type="button" className="c5-btn secondary" disabled={Boolean(busy) || !mission.correspondentId || !mission.cap} onClick={() => void call('mission', `${base}/records/${recordId}/missions`, { kind: mission.kind, correspondentId: mission.correspondentId, capFcfa: Number(mission.cap) }, 'Ordre de mission créé.')}>Créer l’ordre de mission</button></div>
    </div> : <p><small>Les missions s’ouvrent quand le client a accepté le devis.</small></p>}

    <h5>Garde des originaux</h5>
    <div className="c5-form">
      <label className="c5-field">Étape<select value={custody.action} onChange={e => setCustody(v => ({ ...v, action: e.target.value as CustodyAction }))}><option value="">Choisis…</option>{s.custodyNext.map(a => <option key={a} value={a}>{CUSTODY_LABEL[a]}</option>)}</select></label>
      <label className="c5-field">Qui les détient maintenant<input value={custody.holder} maxLength={160} onChange={e => setCustody(v => ({ ...v, holder: e.target.value }))} /></label>
      <label className="c5-field c5-span">Pièces concernées<input value={custody.items} maxLength={500} placeholder="CNI originale, bail enregistré…" onChange={e => setCustody(v => ({ ...v, items: e.target.value }))} /></label>
      <div className="c5-actions c5-span"><button type="button" className="c5-btn secondary" disabled={Boolean(busy) || !custody.action} onClick={() => void call('custody', `${base}/records/${recordId}/custody`, custody, 'Étape enregistrée.').then(ok => { if (ok) setCustody({ action: '', holder: '', items: '' }); })}>Enregistrer l’étape</button></div>
    </div>

    {s.journal.length > 0 && <details><summary>Journal ({s.journal.length})</summary><ul>{s.journal.map((e, i) => <li key={i}><small>{e.at.slice(0, 16).replace('T', ' ')} · {CUSTODY_LABEL[e.action as CustodyAction] ?? e.action}{typeof e.payload['holder'] === 'string' ? ` · ${e.payload['holder']}` : ''}{e.mine ? ' · toi' : ''}</small></li>)}</ul></details>}
    {msg && <p role="status">{msg}</p>}
  </div>;
}
