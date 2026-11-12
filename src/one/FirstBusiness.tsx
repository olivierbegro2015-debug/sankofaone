import '@/one/lot12Terms';
import './entreprenantTerms';
import { useEffect, useState } from 'react';
import { Plus, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { COUNTRIES } from './countries';
import type { Business } from './types';
import { L } from './appI18n';
import { GuidedFields } from './GuidedFields';
import { C5Head } from './v5/Shell';
import { DossierSteps } from './v5/DossierTrack';
import { clearIntake, readIntake } from './funnelTrack';
import { ENTREPRENANT_FORM, canPrepare, entreprenantOffered, qualifyEntreprenant, type Answers } from './entrepreneurStatus';
import { EntreprenantOrientation, clearOrientation, readOrientation } from './EntreprenantOrientation';
import { isStructure, structureOffered } from './legalStructures';
import { StructureGuide } from './StructureGuide';
import { EEntreprenantGuide } from './EEntreprenantGuide';
import { redirectOnlyEntreprenant } from './eEntreprenant';

const FORMS: Record<string, string> = { ENTREPRENANT: 'Statut d’entreprenant (personne seule, déclaration gratuite)', EI: 'Activité individuelle (EI)', SARLU: 'Société, seul associé (SARLU)', SARL: 'Société, plusieurs associés (SARL)', SASU: 'Société par actions, seul associé (SASU)', SAS: 'Société par actions (SAS)', SA: 'Société anonyme (SA)', SCOOPS: 'Coopérative simplifiée (SCOOPS)', 'COOP-CA': 'Coopérative avec conseil (COOP-CA)', ASSOCIATION: 'Association', ONG: 'ONG', FONDATION: 'Fondation', SCI: 'Société civile immobilière (SCI)', GIE: 'Groupement d’intérêt économique (GIE)', SUCCURSALE: 'Succursale d’une société', BUREAU_REP: 'Bureau de représentation (société étrangère)' };

export function FirstBusiness({ onCreated }: { onCreated: (id: string) => Promise<void> }) {
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [country, setCountry] = useState('CI');
  const [intent, setIntent] = useState<string | undefined>(undefined);
  const [invite, setInvite] = useState<{ activity?: string; city?: string }>({});
  const [legalForm, setLegalForm] = useState('SARLU');
  const [orientation, setOrientation] = useState<Answers | null>(null);
  const [guide, setGuide] = useState(false);
  useEffect(() => { setIntent(readIntake().intent); try { setInvite(JSON.parse(sessionStorage.getItem('sankofa.invite') ?? '{}')); } catch { /* ignore */ } }, []);
  useEffect(() => {
    try { const c = sessionStorage.getItem('sankofa.country'); if (c && COUNTRIES.some(x => x.code === c)) setCountry(c); } catch { /* ignore */ }
    const structure = new URLSearchParams(window.location.search).get('structure');
    const saved = readOrientation();
    // An orientation finished on the public page continues here (same answers, no new question).
    if (saved && canPrepare(qualifyEntreprenant(saved))) { setOrientation(saved); setCountry(saved.country); setLegalForm(ENTREPRENANT_FORM); }
    else if (structure && Object.hasOwn(FORMS, structure)) setLegalForm(structure);
  }, []);
  const registered = intent === 'ALREADY_REGISTERED';
  const entOffered = entreprenantOffered(country);
  const entreprenant = legalForm === ENTREPRENANT_FORM && entOffered;
  // Côte d'Ivoire: no Sankofa dossier for the entreprenant status, only e-Entreprenant + the AI guide.
  const redirectOnly = entreprenant && redirectOnlyEntreprenant(country) && !guide;
  const needsOrientation = !redirectOnly && (guide || (entreprenant && (!orientation || orientation.country !== country)));
  const activity = invite.activity ?? orientation?.activity ?? '';
  const forms = Object.entries(FORMS).filter(([v]) => (v !== ENTREPRENANT_FORM || entOffered) && (!isStructure(v) || structureOffered(v, country)));
  // A structure chosen for an OHADA state falls back to SARLU when the country changes to one where it is not offered.
  useEffect(() => { if (isStructure(legalForm) && !structureOffered(legalForm, country)) setLegalForm('SARLU'); }, [country, legalForm]);

  // The form stays mounted (hidden) while the orientation runs, so typed values are kept.
  const orientationView = needsOrientation && <><C5Head eyebrow={L("Dossier express · 1/4")} title={L('Formaliser mon activité')} sub={L('Cinq questions simples pour savoir si le statut d’entreprenant peut te convenir.')} /><DossierSteps current={0} />
    <EntreprenantOrientation initialCountry={country} prepareLabel="Continuer vers e-Entreprenant"
      onPrepare={ans => { setOrientation(ans); setCountry(ans.country); setLegalForm(ENTREPRENANT_FORM); setGuide(false); }}
      onChooseForm={(form, ans) => { if (ans.country) setCountry(ans.country); setLegalForm(form); setGuide(false); setOrientation(null); clearOrientation(); }} />
    <div className="c5-actions"><button type="button" className="c5-btn secondary small" onClick={() => { setGuide(false); if (legalForm === ENTREPRENANT_FORM) setLegalForm('EI'); }}>{L('Choisir une autre forme')}</button></div>
  </>;

  const redirectView = redirectOnly && <><C5Head eyebrow={L('Formaliser mon activité')} title={L('Le statut d’entreprenant te convient-il ?')} sub={L('Tu te déclares toi-même, gratuitement, sur e-Entreprenant. Sankofa One t’y emmène et répond à tes questions.')} />
    <EEntreprenantGuide onOtherForm={() => { clearOrientation(); setOrientation(null); setLegalForm('EI'); }} /></>;

  return <section className="one-journey c5-journey">{orientationView}{redirectView}<div hidden={Boolean(needsOrientation || redirectOnly)}><C5Head eyebrow={L("Dossier express · 1/4")} title={L(registered ? 'Ajoute ton entreprise' : 'Parlons de ton activité')} sub={L("Quelques informations suffisent pour commencer. Ton dossier est sauvegardé à chaque étape.")} /><DossierSteps current={0} /><form className="c5-panel" onSubmit={async e => {
    e.preventDefault(); if (!ready) return; setBusy(true); setError('');
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    // The diagnostic answers (no personal data) travel with the first business; the journey id prevents duplicates.
    try { const business = await request<Business>('/v2/businesses', { method: 'POST', body: JSON.stringify({ ...fields, legalForm, intake: readIntake(), ...(entreprenant && orientation ? { entreprenant: orientation } : {}) }) }); clearIntake(); clearOrientation(); try { sessionStorage.removeItem('sankofa.invite'); } catch { /* ignore */ } await onCreated(business.id); }
    catch (e) { setError(e instanceof Error ? e.message : L("Création impossible.")); }
    finally { setBusy(false); }
  }}>{!registered && <p className="c5-note c5-note-flex"><Sparkles size={15} /> {L('Je ne sais pas quel statut choisir')} · <button type="button" className="c5-link-inline" onClick={() => setGuide(true)}>{L('Guide-moi')}</button></p>}
    {entreprenant && orientation && <p className="c5-note ok">{L('Orientation enregistrée')} : {L(qualifyEntreprenant(orientation).title)} · <button type="button" className="c5-link-inline" onClick={() => { setOrientation(null); setGuide(true); }}>{L('Modifier mes réponses')}</button></p>}
    <GuidedFields onReady={setReady}><label className="one-r-field">{L('Nom de ton activité')}<input name="name" required maxLength={120} /></label><label className="one-r-field">{L('Pays')}<select name="country" value={country} onChange={e => setCountry(e.target.value)}>{COUNTRIES.map(country => <option key={country.code} value={country.code}>{country.name}</option>)}</select></label><label className="one-r-field">{L('Ville')}<input name="city" required maxLength={120} key={`c-${invite.city ?? ""}`} defaultValue={invite.city ?? ""} /></label><label className="one-r-field">{L('Que vends-tu ou quel service proposes-tu ?')}<input name="activity" required maxLength={400} key={`a-${activity}`} defaultValue={activity} /></label><label className="one-r-field">{L('Forme juridique')}<select value={legalForm} onChange={e => setLegalForm(e.target.value)}>{forms.map(([value, label]) => <option key={value} value={value}>{L(label)}</option>)}</select></label></GuidedFields>{isStructure(legalForm) && <StructureGuide code={legalForm} country={country} />}{error && <p role="alert">{error}</p>}{ready && <><p className="c5-note">{L(registered ? 'Ajoute ensuite ton RCCM ou ton certificat d’immatriculation dans tes documents : l’équipe le vérifie avant de confirmer ton entreprise.' : entreprenant ? 'Ce profil prépare ta déclaration d’entreprenant ; il ne vaut ni déclaration officielle ni autorisation d’exercer.' : 'Ce profil prépare ta création ; il ne remplace pas une immatriculation.')}</p><Button disabled={busy}><Plus />{L('Confirmer mon activité')}</Button></>}</form></div></section>;
}
