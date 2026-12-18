// Back-office (administrateurs globaux) : grilles de frais proposées par les guichets des agences PME (GUDE-PME…),
// validation ou refus avec motif, et règlement de la part payée par l'agence. Rules: src/one/desk/tariff.ts.
import { useCallback, useEffect, useState } from 'react';
import { Building2, Check, FlaskConical, LoaderCircle, Share2, Wallet } from 'lucide-react';
import { request } from './api';
import { countryName } from './countries';
import { fcfa } from './money';
import { FEE_LABELS, payModeLabel, settlementRefError, tariffTotals } from './desk/tariff';
import type { SharingAgreement, TariffItem } from './desk/types';

type Proposal = TariffItem & { applicationId: string; organization: string; country: string };
type Settlement = { applicationId: string; organization: string; country: string; due: number; dueCount: number; paid: number };
const day = (iso: string) => new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(iso));
const msg = (e: unknown) => e instanceof Error ? e.message : 'Action impossible.';

export function AdminAgencyDesks() {
  const [data, setData] = useState<{ tariffs: Proposal[]; settlements: Settlement[] } | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const load = useCallback(() => request<{ tariffs: Proposal[]; settlements: Settlement[] }>('/v2/admin/desk-tariffs', { fresh: true }).then(setData).catch(e => { setData({ tariffs: [], settlements: [] }); setError(msg(e)); }), []);
  useEffect(() => { void load(); }, [load]);
  if (!data) return <p><LoaderCircle className="animate-spin" size={18} /> Chargement…</p>;
  const pending = data.tariffs.filter(t => t.status === 'PROPOSED'), approved = data.tariffs.filter(t => t.status === 'APPROVED');
  return <div className="pv-box">
    {error && <p role="alert" className="pv-error">{error}</p>}
    {done && <p role="status" className="pv-note"><Check size={14} /> {done}</p>}
    <section className="pv-item" style={{ display: 'grid', gap: 8 }}>
      <h3 style={{ margin: 0 }}><FlaskConical size={16} /> Voir le guichet comme un agent</h3>
      <p className="pv-note" style={{ margin: 0 }}>Visite en mode test, avec des dossiers d’exemple du GUDE-PME. Tu changes de rôle (direction, agent, contrôleur juridique…). Rien n’est enregistré ni envoyé.</p>
      <span><button type="button" className="c5-btn small" onClick={() => window.dispatchEvent(new Event('one:desk-demo'))}>Ouvrir le guichet en mode test</button></span>
    </section>
    <p className="pv-note">Chaque guichet propose ses frais ; rien ne s’applique avant ta validation, et seulement aux dossiers ouverts ensuite.</p>
    <h3><Wallet size={16} /> Grilles à valider · {pending.length}</h3>
    {pending.length === 0 ? <p className="pv-note">Aucune proposition en attente.</p> : <ul className="pv-list">{pending.map(t => <Decide key={t.id} t={t} onDone={m => { setDone(m); setError(''); void load(); }} onError={setError} />)}</ul>}
    <h3>Grilles appliquées · {approved.length}</h3>
    {approved.length === 0 ? <p className="pv-note">Aucune grille validée : les guichets appliquent le tarif public.</p> : <ul className="pv-list">{approved.map(t => <li key={t.id} className="pv-item"><Summary t={t} /></li>)}</ul>}
    <AdminSharing />
    <h3><Building2 size={16} /> Part payée par les agences</h3>
    {data.settlements.length === 0 ? <p className="pv-note">Aucun frais à la charge d’une agence pour le moment.</p> : <ul className="pv-list">{data.settlements.map(s => <Settle key={s.applicationId} s={s} onDone={m => { setDone(m); setError(''); void load(); }} onError={setError} />)}</ul>}
  </div>;
}

function Summary({ t }: { t: Proposal }) {
  const tot = tariffTotals({ mode: t.mode, lines: t.lines });
  return <><strong>{t.organization}</strong> · {countryName(t.country)} · v{t.version} · {payModeLabel(t.mode, t.organization)} · proposée le {day(t.proposedAt)}
    <br />{t.lines.map(l => `${FEE_LABELS[l.type]} ${fcfa(l.amount)}${l.agency ? ` (agence ${fcfa(l.agency)})` : ''}${l.waived ? ' (exonéré)' : ''}`).join(' · ')} — entrepreneur {fcfa(tot.entrepreneur)}, agence {fcfa(tot.agency)} par dossier
    {t.note ? <><br />Note : {t.note}</> : null}</>;
}

function Decide({ t, onDone, onError }: { t: Proposal; onDone: (m: string) => void; onError: (m: string) => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  async function decide(decision: 'APPROVED' | 'REJECTED') {
    if (note.trim().length < 2) { onError('Écris le motif de ta décision.'); return; }
    setBusy(true);
    try { await request(`/v2/admin/desk-tariffs/${t.id}/decide`, { method: 'POST', body: JSON.stringify({ decision, note: note.trim() }) }); onDone(decision === 'APPROVED' ? 'Grille validée.' : 'Grille refusée.'); }
    catch (e) { onError(msg(e)); } finally { setBusy(false); }
  }
  return <li className="pv-item" style={{ display: 'grid', gap: 8 }}>
    <span><Summary t={t} /></span>
    <input className="c5-input" placeholder="Motif ou référence de la convention" maxLength={2000} value={note} onChange={e => setNote(e.target.value)} aria-label="Motif de la décision" />
    <span style={{ display: 'flex', gap: 8 }}><button type="button" className="c5-btn small" disabled={busy} onClick={() => void decide('APPROVED')}>Valider</button><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void decide('REJECTED')}>Refuser</button></span>
  </li>;
}

function Settle({ s, onDone, onError }: { s: Settlement; onDone: (m: string) => void; onError: (m: string) => void }) {
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  async function settle() {
    const err = settlementRefError(ref);
    if (err) { onError(err); return; }
    setBusy(true);
    try { const r = await request<{ settled: number; amount: number }>(`/v2/admin/desk-settlements/${s.applicationId}`, { method: 'POST', body: JSON.stringify({ reference: ref.trim(), expectedCount: s.dueCount, expectedAmount: s.due }) }); onDone(`${r.settled} frais réglés (${fcfa(r.amount)}).`); setRef(''); }
    catch (e) { onError(msg(e)); } finally { setBusy(false); }
  }
  return <li className="pv-item" style={{ display: 'grid', gap: 8 }}>
    <span><strong>{s.organization}</strong> · {countryName(s.country)} · à régler : {fcfa(s.due)} ({s.dueCount} frais) · déjà réglé : {fcfa(s.paid)}</span>
    {s.dueCount > 0 && <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input className="c5-input" placeholder="Référence du virement ou de la facture" maxLength={80} value={ref} onChange={e => setRef(e.target.value)} aria-label="Référence du règlement" /><button type="button" className="c5-btn small" disabled={busy} onClick={() => void settle()}>Marquer comme réglé</button></span>}
  </li>;
}

type AdminAgreement = SharingAgreement & { organization: string; country: string; campaignName: string };
/** Data-sharing agreements proposed by the desks: validate or refuse with a note, stop one in force. */
function AdminSharing() {
  const [items, setItems] = useState<AdminAgreement[] | null>(null);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const load = useCallback(() => request<AdminAgreement[]>('/v2/admin/desk-sharing', { fresh: true }).then(setItems).catch(e => { setItems([]); setError(msg(e)); }), []);
  useEffect(() => { void load(); }, [load]);
  if (!items) return null;
  const pending = items.filter(a => a.status === 'PROPOSED'), current = items.filter(a => a.status !== 'PROPOSED');
  const ok = (m: string) => { setDone(m); setError(''); void load(); };
  return <>
    <h3><Share2 size={16} /> Accords de partage de données à valider · {pending.length}</h3>
    {error && <p role="alert" className="pv-error">{error}</p>}
    {done && <p role="status" className="pv-note"><Check size={14} /> {done}</p>}
    <p className="pv-note">Par défaut, seuls des chiffres globaux partent. Par personne : seulement pour celles qui ont dit oui à cet accord. Le téléphone, les numéros de pièce et les documents ne partent jamais.</p>
    {pending.length === 0 ? <p className="pv-note">Aucun accord en attente.</p> : <ul className="pv-list">{pending.map(a => <SharingDecide key={a.id} a={a} onDone={ok} onError={setError} />)}</ul>}
    {current.length > 0 && <><h3>Accords validés · {current.length}</h3><ul className="pv-list">{current.map(a => <SharingDecide key={a.id} a={a} onDone={ok} onError={setError} />)}</ul></>}
  </>;
}

function SharingDecide({ a, onDone, onError }: { a: AdminAgreement; onDone: (m: string) => void; onError: (m: string) => void }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  async function send(path: string, body: Record<string, unknown>, done: string) {
    if (note.trim().length < 3) { onError(a.status === 'PROPOSED' ? 'Écris le motif de ta décision.' : 'Écris pourquoi l’accord est arrêté.'); return; }
    setBusy(true);
    try { await request(`/v2/admin/desk-sharing/${a.id}/${path}`, { method: 'POST', body: JSON.stringify(body) }); setNote(''); onDone(done); }
    catch (e) { onError(msg(e)); } finally { setBusy(false); }
  }
  return <li className="pv-item" style={{ display: 'grid', gap: 8 }}>
    <span><strong>{a.organization}</strong> · {countryName(a.country)} · campagne « {a.campaignName} » → <strong>{a.recipientName}</strong> ({a.recipientKindLabel}) · {a.stateLabel}
      <br />Pour : {a.purposeLabel} · {a.levelLabel}{a.fieldLabels.length ? ` : ${a.fieldLabels.join(', ')}` : ''}
      <br />Du {day(a.startsOn)} au {day(a.endsOn)} · convention {a.reference}{a.yes !== null ? ` · ${a.yes} oui` : ''} · {a.exports} fichier(s) remis
      {a.note ? <><br />Note : {a.note}</> : null}{a.decisionNote ? <><br />Décision : {a.decisionNote}</> : null}{a.revokeReason ? <><br />Arrêté : {a.revokeReason}</> : null}</span>
    {(a.status === 'PROPOSED' || a.status === 'APPROVED') && <>
      <input className="c5-input" placeholder={a.status === 'PROPOSED' ? 'Motif de ta décision' : 'Raison de l’arrêt'} maxLength={1000} value={note} onChange={e => setNote(e.target.value)} aria-label={a.status === 'PROPOSED' ? 'Motif de la décision' : 'Raison de l’arrêt'} />
      <span style={{ display: 'flex', gap: 8 }}>
        {a.status === 'PROPOSED' && <><button type="button" className="c5-btn small" disabled={busy} onClick={() => void send('decide', { decision: 'APPROVED', note: note.trim() }, 'Accord validé.')}>Valider</button><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void send('decide', { decision: 'REJECTED', note: note.trim() }, 'Accord refusé.')}>Refuser</button></>}
        {a.status === 'APPROVED' && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void send('revoke', { reason: note.trim() }, 'Accord arrêté : plus rien n’est partagé.')}>Arrêter l’accord</button>}
      </span>
    </>}
  </li>;
}
