import { useEffect, useState } from 'react';
import { BadgeCheck, Clock3, LoaderCircle, XCircle } from 'lucide-react';
import { request } from './api';
import { COUNTRIES } from './countries';
import { PartnerApi } from './PartnerApi';
import { Button } from '@/components/ui/button';
import { PartnerPortfolio } from './AdvisorAccess';
import { PartnerAppointments } from './ExpertAppointments';
import { PartnerServices } from './Marketplace';
import { PartnerBatches } from './PartnerBatches';
import { FEATURES } from './featureFlags';

import { PROFESSION_LABELS } from './partnerProfessions';
import { APPOINTMENT_PROFESSIONS } from './appointments';
import { PartnerTravel } from './TravelRequests';
import { CountrySearchSelect } from './CountrySearchSelect';
export { PROFESSION_LABELS };

type Application = { profession: string; organization: string; country: string; registrationNumber: string; phone: string; message: string | null; status: 'PENDING' | 'APPROVED' | 'REJECTED'; reviewNote: string | null } | null;

export function PartnerView({ onCreateClient, onOpenClient }: { onCreateClient: () => void; onOpenClient?: (id: string) => void }) {
  const [app, setApp] = useState<Application | undefined>(undefined);
  const [form, setForm] = useState({ profession: 'avocat', organization: '', country: 'CI', registrationNumber: '', phone: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  useEffect(() => { request<Application>('/v2/partner/me').then(setApp).catch(() => setApp(null)); }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setError('');
    try { setApp(await request<Application>('/v2/partner/apply', { method: 'POST', body: JSON.stringify(form) })); setEditing(false); }
    catch (err) { setError(err instanceof Error ? err.message : 'Envoi impossible.'); }
    finally { setBusy(false); }
  }
  if (app === undefined) return <p><LoaderCircle className="animate-spin" size={18} /> Chargement…</p>;
  if (app && !editing) {
    if (app.status === 'APPROVED') return <>{onOpenClient && ['expert_comptable', 'cabinet_gestion'].includes(app.profession) && <PartnerPortfolio onOpen={onOpenClient} />}{FEATURES.partner_batch_v51 && <PartnerBatches />}{(APPOINTMENT_PROFESSIONS as readonly string[]).includes(app.profession) && <PartnerAppointments />}{app.profession === 'agence_voyage' && <PartnerTravel country={app.country} />}<PartnerServices /><PartnerApi country={app.country} /><section className="one-panel pv-box">
      <h3><BadgeCheck size={22} /> Accès partenaire actif</h3>
      <p>{PROFESSION_LABELS[app.profession]} · {app.organization} · {COUNTRIES.find(c => c.code === app.country)?.name}</p>
      <p>Tu peux créer et suivre les entreprises de tes clients. Chaque entreprise a son propre coffre, son parcours de formalisation et son journal d’activité ; tu les retrouves dans le sélecteur « Mon entreprise » en haut du menu.</p>
      <Button onClick={onCreateClient}>Créer une entreprise pour un client</Button>
      <p className="pv-note">Tu restes seul responsable des actes de ta profession. Les étapes de validation Legalis Africa s’appliquent à tous les dossiers.</p>
    </section></>;
    return <section className="one-panel pv-box">
      <h3>{app.status === 'PENDING' ? <><Clock3 size={22} /> Candidature en cours de vérification</> : <><XCircle size={22} /> Candidature non retenue</>}</h3>
      <p>{PROFESSION_LABELS[app.profession]} · {app.organization} · n° {app.registrationNumber}</p>
      {app.status === 'PENDING' ? <p>Legalis Africa vérifie ton inscription à l’ordre ou ton agrément. Tu seras activé dès la validation.</p> : <p>{app.reviewNote || 'Contacte Legalis Africa pour en savoir plus.'}</p>}
      <Button variant="outline" onClick={() => { setForm({ ...form, ...app, message: app.message ?? '' }); setEditing(true); }}>Modifier ma candidature</Button>
    </section>;
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value });
  return <form className="one-panel pv-box pv-form" onSubmit={submit}>
    <h3>Demander l’accès partenaire</h3>
    <p>Notaires, avocats, conseillers juridiques agréés, commissaires de justice, experts-comptables, cabinets de gestion agréés, marketplaces, courtiers en assurance, banques, agences de voyages, FENACCI et UCCI.</p>
    <label>Profession<select value={form.profession} onChange={set('profession')}>{Object.entries(PROFESSION_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
    <label>Cabinet ou entreprise<input required minLength={2} maxLength={160} value={form.organization} onChange={set('organization')} /></label>
    <label>Pays d’exercice<CountrySearchSelect kind="operating" label="Pays d’exercice" value={form.country} onChange={country => setForm({ ...form, country })} /></label>
    <label>Numéro d’inscription à l’ordre, d’agrément ou RCCM<input required minLength={2} maxLength={80} value={form.registrationNumber} onChange={set('registrationNumber')} /></label>
    <label>Téléphone<input required minLength={6} maxLength={30} type="tel" value={form.phone} onChange={set('phone')} /></label>
    <label>Message (facultatif)<textarea maxLength={1000} rows={3} value={form.message} onChange={set('message')} /></label>
    {error && <p role="alert" className="pv-error">{error}</p>}
    <Button type="submit" disabled={busy}>{busy ? 'Envoi…' : 'Envoyer ma candidature'}</Button>
  </form>;
}
