// « + Recenser un entrepreneur » : 3 écrans courts (Identifier, Comprendre l'activité, Consentement), sans RCCM ni
// paiement. Same checks as the engine (census.ts); a replayed sending returns the same census, never a second one.
import { useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, Check, CloudOff, MessageCircle, Printer, Smartphone, UserPlus } from 'lucide-react';
import { ApiRequestError, request } from '../api';
import { L } from '../appI18n';
import { C5Head } from '../v5/Shell';
import { countryPack } from '../countries';
import { CHANNELS, NEEDS, REVENUE_BANDS, SECTORS, activityError, consentError, identityError, proposeSituation, revenueBandLabel, SITUATIONS } from './census';
import { flowLabel } from './flow';
import { day, errorText, type CensusCreateResult, type CensusItem, type DuplicateCandidate, type UnitRow } from './types';
import { censusActivity, censusBody, draftName, type CensusActivityForm, type CensusConsentForm, type CensusDraft, type CensusIdentityForm } from './offlineCensus';
import { deleteCensusDraft, saveCensusDraft } from '../offlineVault';
import { DeskVaultGate } from './DeskVaultGate';

/** Mode agent hors connexion : proposé seulement quand l'envoi n'a pas pu partir (pas de réseau ou coupure). */
export type DeskOffline = { userId: string; deskKey: string; onDrafts: () => void };

const LANGS = ['Français', 'Anglais', 'Portugais', 'Arabe', 'Dioula', 'Baoulé', 'Bété', 'Sénoufo', 'Agni', 'Wolof', 'Bambara', 'Mooré', 'Haoussa', 'Lingala', 'Swahili'];

export function DeskCensusForm({ country, organization, agentName, campaigns, cohorts = [], onDone, onAgain, onOpen, offline, draft }: { country: string; organization: string; agentName: string; campaigns: UnitRow[]; cohorts?: UnitRow[]; onDone: () => void; onAgain: () => void; onOpen: (id: string) => void; offline?: DeskOffline | undefined; draft?: CensusDraft | null | undefined }) {
  const requestId = useMemo(() => draft?.id ?? crypto.randomUUID().replace(/-/g, ''), [draft]);
  const [step, setStep] = useState(draft ? 3 : 1);
  const [a, setA] = useState<CensusIdentityForm>(draft?.a ?? { firstName: '', lastName: '', usualName: '', phone: '', regionLabel: '', city: '', commune: '', district: '', location: '', language: 'Français', channel: 'DESK' });
  const [b, setB] = useState<CensusActivityForm>(draft?.b ?? { trade: '', sector: '', startedOn: '', existing: true, workers: '1', partners: 'ALONE', revenueBand: '', hasRccm: false, hasDfe: false, otherProof: '', needsLicense: false, need: 'FORMALIZATION' });
  const [c, setC] = useState<CensusConsentForm>(draft?.c ?? { infoGiven: false, mandate: false, mandateReference: '', campaignId: '' });
  const [error, setError] = useState(draft?.state === 'REJECTED' && draft.message ? draft.message : '');
  const [busy, setBusy] = useState(false);
  const [dups, setDups] = useState<DuplicateCandidate[]>([]);
  const [done, setDone] = useState<CensusItem | null>(null);
  const [canKeep, setCanKeep] = useState(false);
  const [kept, setKept] = useState(false);
  const currency = countryPack(country)?.currency ?? 'XOF';
  const activity = censusActivity(b);
  const setText = <T extends Record<string, unknown>>(set: (f: (p: T) => T) => void, k: keyof T) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { const v = e.target.value; set(p => ({ ...p, [k]: v })); };
  const next = (e: FormEvent) => {
    e.preventDefault(); setError('');
    const err = step === 1 ? identityError({ ...a, phone: a.phone || undefined }) : activityError(activity, new Date().toISOString().slice(0, 10));
    if (err) { setError(L(err)); return; }
    setStep(step + 1); window.scrollTo({ top: 0 });
  };
  async function save(confirmNotDuplicate = false) {
    setError('');
    const err = consentError(c);
    if (err) { setError(L(err)); return; }
    setBusy(true); setCanKeep(false);
    try {
      const body = censusBody(a, b, c, requestId, confirmNotDuplicate);
      const r = await request<CensusCreateResult>('/v2/desk/census', { method: 'POST', body: JSON.stringify(body) });
      if (r.created) {
        if (draft && offline) await deleteCensusDraft(offline.userId, draft.id).catch(() => undefined); // enregistré : plus rien à garder sur le téléphone
        setDone(r.created); setDups([]); window.scrollTo({ top: 0 });
      } else setDups(r.duplicates);
    } catch (x) {
      setError(errorText(x, L('Enregistrement impossible.')));
      if (offline && x instanceof ApiRequestError && (x.code === 'OFFLINE' || x.code === 'UNKNOWN_RESULT')) setCanKeep(true);
    }
    finally { setBusy(false); }
  }
  async function keep() {
    if (!offline) return;
    setError(''); setBusy(true);
    try {
      const at = new Date().toISOString();
      await saveCensusDraft({ id: requestId, userId: offline.userId, deskKey: offline.deskKey, savedAt: draft?.savedAt ?? at, updatedAt: at, state: 'QUEUED', a, b, c });
      setKept(true); window.scrollTo({ top: 0 });
    } catch (x) { setError(errorText(x, L('Impossible de garder ce recensement sur le téléphone.'))); }
    finally { setBusy(false); }
  }
  if (kept && offline) return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Gardé sur ce téléphone')} sub={draftName({ a })} />
    <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <p className="gd-ok"><Smartphone size={16} />{draftName({ a })} {L('est gardé sur ce téléphone, chiffré. Il n’est pas encore enregistré au guichet : envoie-le dès que le réseau revient.')}</p>
      <div className="c5-actions"><button type="button" className="c5-btn" onClick={offline.onDrafts}>{L('Voir les recensements à envoyer')}</button><button type="button" className="c5-btn secondary" onClick={onAgain}>{L('Recenser une autre personne')}</button></div>
    </section>
  </>;
  if (done) return <Acknowledgement item={done} organization={organization} agentName={agentName} phone={a.phone} onOpen={() => onOpen(done.id)} onAnother={onAgain} />;
  const proposal = SITUATIONS.find(s => s.id === proposeSituation(activity, Boolean(countryPack(country)?.ohada)));
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Recenser un entrepreneur')} sub={`${L('Étape')} ${step} / 3 · ${L(step === 1 ? 'Identifier' : step === 2 ? 'Comprendre l’activité' : 'Consentement et orientation')}`} />
    <ol className="gd-steps" aria-label={L('Étapes du recensement')}>{['Identifier', 'Comprendre l’activité', 'Consentement'].map((s, i) => <li key={s} className={i + 1 < step ? 'done' : i + 1 === step ? 'now' : ''}><b>{i + 1 < step ? <Check size={12} /> : i + 1}</b>{L(s)}</li>)}</ol>
    {step === 1 && <form className="c5-panel" onSubmit={next} style={{ display: 'grid', gap: 14 }}>
      <div className="gd-grid">
        <label className="c5-field">{L('Prénom')}<input className="c5-input" maxLength={60} value={a.firstName} onChange={setText(setA, 'firstName')} /></label>
        <label className="c5-field">{L('Nom')}<input className="c5-input" maxLength={60} value={a.lastName} onChange={setText(setA, 'lastName')} /></label>
        <label className="c5-field">{L('Ou nom sous lequel il est connu')}<input className="c5-input" maxLength={120} value={a.usualName} onChange={setText(setA, 'usualName')} /></label>
        <label className="c5-field">{L('Téléphone (s’il en a un)')}<input className="c5-input" type="tel" maxLength={30} value={a.phone} onChange={setText(setA, 'phone')} /></label>
        <label className="c5-field">{L('Ville')}<input className="c5-input" required maxLength={120} value={a.city} onChange={setText(setA, 'city')} /></label>
        <label className="c5-field">{L('Commune')}<input className="c5-input" required maxLength={120} value={a.commune} onChange={setText(setA, 'commune')} /></label>
        <label className="c5-field">{L('Quartier')}<input className="c5-input" maxLength={120} value={a.district} onChange={setText(setA, 'district')} /></label>
        <label className="c5-field">{L('Région')}<input className="c5-input" maxLength={120} value={a.regionLabel} onChange={setText(setA, 'regionLabel')} /></label>
        <label className="c5-field">{L('Lieu de l’activité (facultatif)')}<input className="c5-input" maxLength={200} placeholder={L('Repère, marché, rue…')} value={a.location} onChange={setText(setA, 'location')} /></label>
        <label className="c5-field">{L('Langue préférée')}<input className="c5-input" list="gd-langs" maxLength={40} value={a.language} onChange={setText(setA, 'language')} /><datalist id="gd-langs">{LANGS.map(l => <option key={l} value={l} />)}</datalist></label>
        <label className="c5-field">{L('Comment est-il arrivé ?')}<select className="c5-input" value={a.channel} onChange={setText(setA, 'channel')}>{CHANNELS.map(ch => <option key={ch.id} value={ch.id}>{L(ch.label)}</option>)}</select></label>
      </div>
      {error && <p role="alert" className="gd-error">{error}</p>}
      <div className="c5-actions"><button className="c5-btn" type="submit">{L('Continuer')}<ArrowRight size={16} /></button><button type="button" className="c5-btn secondary" onClick={onDone}>{L('Annuler')}</button></div>
    </form>}
    {step === 2 && <form className="c5-panel" onSubmit={next} style={{ display: 'grid', gap: 14 }}>
      <div className="gd-grid">
        <label className="c5-field">{L('Métier ou activité principale')}<input className="c5-input" required maxLength={400} value={b.trade} onChange={setText(setB, 'trade')} /></label>
        <label className="c5-field">{L('Secteur')}<select className="c5-input" value={b.sector} onChange={setText(setB, 'sector')}><option value="">{L('Choisis')}</option>{SECTORS.map(s => <option key={s.id} value={s.id}>{L(s.label)}</option>)}</select></label>
        <label className="c5-field">{L('Début de l’activité (année, ou année-mois)')}<input className="c5-input" maxLength={7} placeholder="2021 ou 2021-06" value={b.startedOn} onChange={setText(setB, 'startedOn')} /></label>
        <label className="c5-field">{L('Personnes qui travaillent dans l’activité')}<input className="c5-input" type="number" min={0} max={10000} value={b.workers} onChange={setText(setB, 'workers')} /></label>
        <label className="c5-field">{L('Chiffre d’affaires (s’il veut le dire)')}<select className="c5-input" value={b.revenueBand} onChange={setText(setB, 'revenueBand')}><option value="">{L('Pas renseigné')}</option>{REVENUE_BANDS.map(r => <option key={r} value={r}>{L(revenueBandLabel(r, currency))}</option>)}</select></label>
        <label className="c5-field">{L('Besoin principal')}<select className="c5-input" value={b.need} onChange={setText(setB, 'need')}>{NEEDS.map(n => <option key={n.id} value={n.id}>{L(n.label)}</option>)}</select></label>
        <label className="c5-field">{L('Autre justificatif (facultatif)')}<input className="c5-input" maxLength={120} placeholder={L('Patente, carte de commerçant…')} value={b.otherProof} onChange={setText(setB, 'otherProof')} /></label>
      </div>
      <div className="gd-grid">
        <Choice label="L’activité existe déjà ?" value={b.existing} onChange={v => setB(p => ({ ...p, existing: v }))} yesLabel="Oui, elle existe" noLabel="Non, c’est un projet" />
        <Choice label="Seul ou avec des associés ?" value={b.partners === 'ALONE'} onChange={v => setB(p => ({ ...p, partners: v ? 'ALONE' : 'SEVERAL' }))} yesLabel="Seul" noLabel="Avec des associés" />
        <Choice label="A-t-il déjà un RCCM ?" value={b.hasRccm} onChange={v => setB(p => ({ ...p, hasRccm: v }))} />
        <Choice label="A-t-il déjà un numéro fiscal (DFE, NIF…) ?" value={b.hasDfe} onChange={v => setB(p => ({ ...p, hasDfe: v }))} />
        <Choice label="L’activité demande-t-elle un agrément ?" value={b.needsLicense} onChange={v => setB(p => ({ ...p, needsLicense: v }))} />
      </div>
      {error && <p role="alert" className="gd-error">{error}</p>}
      <div className="c5-actions"><button type="button" className="c5-btn secondary" onClick={() => setStep(1)}><ArrowLeft size={16} />{L('Retour')}</button><button className="c5-btn" type="submit">{L('Continuer')}<ArrowRight size={16} /></button></div>
    </form>}
    {step === 3 && <section className="c5-panel" style={{ display: 'grid', gap: 14 }}>
      <label className="gd-check"><input type="checkbox" checked={c.infoGiven} onChange={e => setC(p => ({ ...p, infoGiven: e.target.checked }))} /><span>{L('J’ai expliqué à l’entrepreneur, dans sa langue, que ses informations sont notées par')} {organization} {L('et SANKOFA ONE pour l’orienter et suivre sa formalisation, qu’il peut demander à les voir ou à les corriger, et qu’elles ne sont pas vendues.')}</span></label>
      <label className="gd-check"><input type="checkbox" checked={c.mandate} onChange={e => setC(p => ({ ...p, mandate: e.target.checked }))} /><span>{L('Il a signé son mandat sur papier : il me charge de faire les démarches pour lui (tu peux aussi le faire plus tard, avant d’ouvrir le dossier).')}</span></label>
      {c.mandate && <label className="c5-field">{L('Numéro du mandat papier (facultatif)')}<input className="c5-input" maxLength={60} value={c.mandateReference} onChange={e => setC(p => ({ ...p, mandateReference: e.target.value }))} /></label>}
      {campaigns.length > 0 && <label className="c5-field">{L('Campagne (facultatif)')}<select className="c5-input" value={c.campaignId} onChange={e => setC(p => ({ ...p, campaignId: e.target.value, cohortId: '' }))}><option value="">{L('Hors campagne')}</option>{campaigns.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {c.campaignId && cohorts.some(u => u.parentId === c.campaignId) && <label className="c5-field">{L('Groupe de bénéficiaires (facultatif)')}<select className="c5-input" value={c.cohortId ?? ''} onChange={e => setC(p => ({ ...p, cohortId: e.target.value }))}><option value="">{L('Aucun groupe')}</option>{cohorts.filter(u => u.parentId === c.campaignId).map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>}
      {proposal && <p className="gd-ok"><Check size={16} />{L('Orientation proposée')} : {L(proposal.label)} → {L(proposal.path)}</p>}
      {dups.length > 0 && <section className="c5-panel" role="alert" style={{ display: 'grid', gap: 10 }}>
        <h2 className="c5-panel-title">{L('Cette personne est peut-être déjà recensée')}</h2>
        <ul className="gd-list">{dups.map(d => d.hidden ? <li key="hidden" className="gd-item"><div><strong>{L('Doublon possible hors de ton périmètre')}</strong><small>{L('Vois avec ton superviseur avant d’enregistrer.')}</small></div></li> : <li key={d.id} className="gd-item"><div><strong>{d.reference} · {d.name}</strong><small>{d.commune} · {L(flowLabel(d.status))} · {d.reasons.map(r => L(r === 'PHONE' ? 'même téléphone' : 'nom proche, même commune')).join(', ')}</small></div><button type="button" className="c5-btn secondary small" onClick={() => onOpen(d.id)}>{L('Ouvrir')}</button></li>)}</ul>
        <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy} onClick={() => void save(true)}>{L('Ce n’est pas la même personne : enregistrer')}</button></div>
      </section>}
      {error && <p role="alert" className="gd-error">{error}</p>}
      {canKeep && offline && <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
        <h2 className="c5-panel-title"><CloudOff size={17} /> {L('Pas de réseau ?')}</h2>
        <p className="gd-note">{L('Garde ce recensement sur ce téléphone, chiffré. Tu l’enverras quand le réseau revient : il ne sera jamais créé deux fois.')}</p>
        <DeskVaultGate userId={offline.userId}><div className="c5-actions"><button type="button" className="c5-btn" disabled={busy} onClick={() => void keep()}><Smartphone size={16} />{L('Garder sur ce téléphone')}</button></div></DeskVaultGate>
      </section>}
      <div className="c5-actions"><button type="button" className="c5-btn secondary" onClick={() => setStep(2)}><ArrowLeft size={16} />{L('Retour')}</button>{dups.length === 0 && <button type="button" className="c5-btn" disabled={busy} onClick={() => void save(false)}><UserPlus size={16} />{busy ? L('Enregistrement…') : L('Enregistrer le recensement')}</button>}</div>
    </section>}
  </>;
}

function Choice({ label, value, onChange, yesLabel = 'Oui', noLabel = 'Non' }: { label: string; value: boolean; onChange: (v: boolean) => void; yesLabel?: string; noLabel?: string }) {
  return <fieldset className="c5-field" style={{ border: 0, padding: 0, margin: 0 }}><legend>{L(label)}</legend>
    <div className="gd-counters">{[true, false].map(v => <button key={String(v)} type="button" className={value === v ? 'on' : ''} aria-pressed={value === v} onClick={() => onChange(v)}>{L(v ? yesLabel : noLabel)}</button>)}</div>
  </fieldset>;
}

function Acknowledgement({ item, organization, agentName, phone, onOpen, onAnother }: { item: CensusItem; organization: string; agentName: string; phone: string; onOpen: () => void; onAnother: () => void }) {
  const text = `${L('Bonjour')} ${item.name}, ${L('tu es recensé au guichet numérique de')} ${organization}. ${L('Ta référence')} : ${item.reference}. ${L('Aucun paiement ne t’est demandé pour ce recensement.')}`;
  const digits = phone.replace(/\D/g, '');
  return <>
    <C5Head eyebrow={L('Guichet numérique')} title={L('Accusé de recensement')} sub={`${item.reference} · ${day(item.createdAt)}`} />
    <section className="c5-panel" style={{ display: 'grid', gap: 10 }}>
      <p className="gd-ok"><Check size={16} />{item.name} {L('est recensé.')}</p>
      <ul className="gd-docs">
        <li><span>{L('Référence unique')}</span><strong>{item.reference}</strong></li>
        <li><span>{L('Guichet')}</span><span>{organization}</span></li>
        <li><span>{L('Agent')}</span><span>{agentName}</span></li>
        <li><span>{L('Lieu')}</span><span>{item.commune} · {item.city}</span></li>
      </ul>
      <p className="gd-note">{L('Ce recensement ne crée pas d’entreprise et ne demande aucun paiement. La suite dépend du parcours choisi avec l’entrepreneur.')}</p>
      <div className="c5-actions gd-noprint">
        <button type="button" className="c5-btn" onClick={onOpen}>{L('Continuer : diagnostic et parcours')}<ArrowRight size={16} /></button>
        <button type="button" className="c5-btn secondary" onClick={() => window.print()}><Printer size={15} />{L('Imprimer l’accusé')}</button>
        {digits && <a className="c5-btn secondary" href={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer"><MessageCircle size={15} />{L('Envoyer par WhatsApp')}</a>}
        <button type="button" className="c5-btn secondary" onClick={onAnother}>{L('Recenser une autre personne')}</button>
      </div>
    </section>
  </>;
}
