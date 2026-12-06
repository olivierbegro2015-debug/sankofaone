import { useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { Building2, CalendarClock, FileSignature, Handshake, Landmark, Layers, Plane, Plug, Store, Users } from 'lucide-react';
import { StateDesk } from './StateDesk';
import { PartnerContractCard } from './PartnerContractCard';
import type { ContractStatus } from './partnerContract';
import { L } from './appI18n';
import './v5/homeSectionsTerms';
import { SlideRow } from './SlideRow';
import './partnerSpace.css';
import './v5/digitalTerms';
import './techPartnerTerms';
import { BadgeCheck, Clock3, LoaderCircle, XCircle } from 'lucide-react';
import { request } from './api';
import { COUNTRIES } from './countries';
import { PartnerApi } from './PartnerApi';
import { Button } from '@/components/ui/button';
import { PartnerPortfolio } from './AdvisorAccess';
import { PartnerAppointments } from './ExpertAppointments';
import { PartnerServices } from './Marketplace';
import { PartnerBatches } from './PartnerBatches';
import { PartnerClientele } from './PartnerClientele';
import { FEATURES } from './featureFlags';

import { AGENCY_PROFESSIONS, PROFESSION_LABELS } from './partnerProfessions';
import { professionTabs } from './partnerAccess';
import { PartnerTravel } from './TravelRequests';
import { PartnerYouthCard } from './YouthCard';
import { CountrySearchSelect } from './CountrySearchSelect';
import { userErrorText } from './userError';
import './uxLotDTerms';
export { PROFESSION_LABELS };

type Application = { profession: string; organization: string; country: string; registrationNumber: string; phone: string; message: string | null; status: 'PENDING' | 'APPROVED' | 'REJECTED'; reviewNote: string | null; verification?: { checkedOn: string; recordedAt: string } | null } | null;

export function PartnerView({ onCreateClient, onOpenClient }: { onCreateClient: () => void; onOpenClient?: (id: string) => void }) {
  const [app, setApp] = useState<Application | undefined>(undefined);
  const [form, setForm] = useState({ profession: 'avocat', organization: '', country: 'CI', registrationNumber: '', phone: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [contract, setContract] = useState<ContractStatus | null>(null);
  // Agent ou validateur ajouté par une administration : son espace est le guichet, sans candidature personnelle.
  const [agent, setAgent] = useState<boolean | undefined>(undefined);
  // A failed read is not « no application »: the person can retry instead of seeing an empty application form.
  const [loadFailed, setLoadFailed] = useState(false);
  const loadApp = () => { setLoadFailed(false); setApp(undefined); request<Application>('/v2/partner/me', { fresh: true }).then(setApp).catch(e => { reportLoadError(e); setLoadFailed(true); }); };
  useEffect(loadApp, []);
  useEffect(() => { if (app !== null) return; request<{ desk: { manager: boolean } | null }>('/v2/state/me', { fresh: true }).then(r => setAgent(Boolean(r.desk && !r.desk.manager))).catch(() => setAgent(false)); }, [app]);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { setApp(await request<Application>('/v2/partner/apply', { method: 'POST', body: JSON.stringify(form) })); setEditing(false); }
    catch (err) { setError(userErrorText(err, L('Envoi impossible.'))); }
    finally { setBusy(false); }
  }
  if (loadFailed) return <div className="one-r-error" role="alert"><p>{L('Ton espace partenaire n’a pas pu être chargé.')}</p><Button variant="outline" onClick={loadApp}>{L('Réessayer')}</Button></div>;
  if (app === undefined || (app === null && agent === undefined)) return <p><LoaderCircle className="animate-spin" size={18} /> Chargement…</p>;
  if (app === null && agent) return <StateDesk />;
  if (app && !editing) {
    if (app.status === 'APPROVED') return <PartnerHome app={app} onCreateClient={onCreateClient} {...(onOpenClient ? { onOpenClient } : {})} />;
    const pending = app.status === 'PENDING';
    const signed = contract === 'SIGNED' || contract === 'COUNTERSIGNED';
    const steps = [
      { title: L('Compte créé'), state: 'done' },
      { title: L('Candidature envoyée'), state: 'done' },
      { title: L('Convention signée'), state: signed ? 'done' : pending ? 'now' : '' },
      { title: L('Vérification de ton agrément'), state: app.verification ? 'done' : !pending ? 'ko' : signed ? 'now' : '' },
      { title: L('Espace partenaire ouvert'), state: '' },
    ];
    return <section className="pw" aria-label={L('Espace partenaire')}>
      <div className="pw-status">
        <span className={`pw-icon ${pending ? '' : 'ko'}`}>{pending ? <Clock3 size={24} /> : <XCircle size={24} />}</span>
        <div><h3>{pending ? L('Candidature en cours de vérification') : L('Candidature non retenue')}</h3>
          <p>{L(PROFESSION_LABELS[app.profession] ?? app.profession)} · {app.organization} · {COUNTRIES.find(c => c.code === app.country)?.name ?? app.country} · n° {app.registrationNumber}</p></div>
      </div>
      <PartnerContractCard onStatus={setContract} />
      {app.country === 'CI' && app.verification && <p className="pw-text">{L('Contrôle de l’inscription ou de l’agrément enregistré')} · {app.verification.checkedOn}</p>}
      <ol className="pw-steps five">{steps.map((st, i) => <li key={st.title} className={st.state}><b>{st.state === 'done' ? <BadgeCheck size={15} /> : st.state === 'ko' ? <XCircle size={15} /> : i + 1}</b><span>{st.title}</span></li>)}</ol>
      <p className="pw-text">{pending ? (signed ? L('Legalis Africa vérifie ton inscription à l’ordre ou ton agrément, puis contresigne ta convention : ton espace complet s’ouvre aussitôt et tu es prévenu.') : L('Signe ta convention de partenariat : Legalis Africa vérifie ensuite ton agrément et contresigne pour ouvrir ton espace complet.')) : (app.reviewNote || L('Contacte Legalis Africa pour en savoir plus.'))}</p>
      <h4 className="pw-sub">{L('Dans ton espace, dès la validation')}</h4>
      <ul className="pw-tools">
        <li><Users size={18} /><span>{L('Tes clients')}</span></li>
        <li><Building2 size={18} /><span>{L('Créer l’entreprise d’un client')}</span></li>
        <li><CalendarClock size={18} /><span>{L('Rendez-vous')}</span></li>
        <li><Store size={18} /><span>{L('Prestations')}</span></li>
      </ul>
      <div className="c5-actions"><Button variant="outline" onClick={() => { setForm({ ...form, ...app, message: app.message ?? '' }); setEditing(true); }}>{L('Modifier ma candidature')}</Button><a className="c5-btn secondary" href="/partenaires">{L('Voir la page partenaires')}</a></div>
    </section>;
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  return <form className="one-panel pv-box pv-form" onSubmit={submit}>
    <h3>Demander l’accès partenaire</h3>
    <p>Notaires, avocats, conseillers juridiques agréés, commissaires de justice, experts-comptables, cabinets de gestion agréés, marketplaces, courtiers en assurance, banques, agences de voyages, FENACCI, UCCI et administrations publiques.</p>
    <label>Profession<select value={form.profession} onChange={set('profession')}>{Object.entries(PROFESSION_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    <label>Cabinet ou entreprise<input required minLength={2} maxLength={160} value={form.organization} onChange={set('organization')} /></label>
    <label>Pays d’exercice<CountrySearchSelect kind="operating" label="Pays d’exercice" value={form.country} onChange={country => setForm({ ...form, country })} /></label>
    <label>Numéro d’inscription à l’ordre, d’agrément ou RCCM<input required minLength={2} maxLength={80} value={form.registrationNumber} onChange={set('registrationNumber')} /></label>
    <label>Téléphone<input required minLength={6} maxLength={30} type="tel" value={form.phone} onChange={set('phone')} /></label>
    <label>{L('Message (facultatif)')}<textarea maxLength={1000} rows={3} value={form.message} onChange={set('message')} /></label>
    {error && <p role="alert" className="pv-error">{error}</p>}
    <Button type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer ma candidature'}</Button>
  </form>;
}

type Tab = { id: string; label: string; icon: typeof Users; show: boolean };
/** Approved partner home: identity card first, then one tool at a time (tabs) instead of a long stack of forms. */
function PartnerHome({ app, onCreateClient, onOpenClient }: { app: NonNullable<Application>; onCreateClient: () => void; onOpenClient?: (id: string) => void }) {
  // Formalization agencies (GUDE-PME in Côte d'Ivoire): registering entrepreneurs comes first.
  const agency = AGENCY_PROFESSIONS.includes(app.profession);
  const reserved = professionTabs(app.profession);
  const tabs: Tab[] = ([
    ...(agency ? [{ id: 'lots', label: 'Mes entrepreneurs', icon: Layers, show: true }] : []),
    { id: 'guichet', label: 'Guichet de l’État', icon: Landmark, show: reserved.includes('guichet') },
    { id: 'apports', label: 'Apporter des clients', icon: Handshake, show: reserved.includes('apports') },
    { id: 'clients', label: 'Mes clients', icon: Users, show: Boolean(onOpenClient) && reserved.includes('clients') },
    { id: 'lots', label: 'Inscriptions par lot', icon: Layers, show: FEATURES.partner_batch_v51 && !agency },
    { id: 'rdv', label: 'Rendez-vous', icon: CalendarClock, show: reserved.includes('rdv') },
    { id: 'voyages', label: 'Billets d’avion', icon: Plane, show: reserved.includes('voyages') },
    { id: 'carte_jeunes', label: 'Carte Jeunes', icon: BadgeCheck, show: reserved.includes('carte_jeunes') },
    { id: 'prestations', label: 'Mes prestations', icon: Store, show: true },
    { id: 'api', label: 'API partenaire', icon: Plug, show: true },
    { id: 'convention', label: 'Ma convention', icon: FileSignature, show: true },
  ] as Tab[]).filter(t => t.show);
  const [tab, setTab] = useState(tabs[0]?.id ?? 'prestations');
  const country = COUNTRIES.find(c => c.code === app.country)?.name;
  return <div className="ps">
    {app.country === 'CI' && <div className="c5-actions"><Button variant="outline" onClick={() => setTab('prestations')}><Store size={16} />{L('Publier ma première prestation')}</Button></div>}
    <section className="ps-card" aria-labelledby="ps-title">
      <span className="ps-badge" aria-hidden><BadgeCheck size={26} /></span>
      <div className="ps-id">
        <p className="ps-eyebrow">{L('Accès partenaire actif')}</p>
        <h3 id="ps-title">{app.organization}</h3>
        <p className="ps-meta"><span>{L(PROFESSION_LABELS[app.profession] ?? app.profession)}</span><span>{country}</span></p>
      </div>
      <Button className="ps-cta" onClick={agency ? () => setTab('lots') : onCreateClient}><Building2 size={16} aria-hidden /> {L(agency ? 'Inscrire des entrepreneurs' : 'Créer une entreprise pour un client')}</Button>
      <p className="ps-note">{L(agency ? 'Chaque entrepreneur reçoit son lien, garde son compte et ses documents. Tu suis l’avancement de son dossier.' : 'Chaque entreprise cliente a son coffre, son parcours et son journal ; retrouve-les dans « Mon entreprise ». Tu restes seul responsable des actes de ta profession.')}</p>
    </section>
    <PartnerContractCard onlyIfToSign />
    <SlideRow><div className="ps-tabs" role="tablist" aria-label={L('Outils partenaire')}>{tabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}><t.icon size={16} aria-hidden />{L(t.label)}</button>)}</div></SlideRow>
    <div className="ps-panel" role="tabpanel">
      {tab === 'guichet' && <StateDesk />}
      {tab === 'apports' && <PartnerClientele onCreateClient={onCreateClient} {...(FEATURES.partner_batch_v51 ? { onBatches: () => setTab('lots') } : {})} />}
      {tab === 'clients' && onOpenClient && <PartnerPortfolio onOpen={onOpenClient} />}
      {tab === 'lots' && <PartnerBatches />}
      {tab === 'rdv' && <PartnerAppointments />}
      {tab === 'voyages' && <PartnerTravel country={app.country} />}
      {tab === 'carte_jeunes' && <PartnerYouthCard />}
      {tab === 'prestations' && <PartnerServices />}
      {tab === 'api' && <PartnerApi country={app.country} />}
      {tab === 'convention' && <PartnerContractCard />}
    </div>
  </div>;
}
