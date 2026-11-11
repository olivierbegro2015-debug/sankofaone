import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { COUNTRIES } from './countries';
import type { Business } from './types';
import { L } from './appI18n';
import { GuidedFields } from './GuidedFields';
import { C5Head } from './v5/Shell';
import { DossierSteps } from './v5/DossierTrack';
import { clearIntake, readIntake } from './funnelTrack';
export function FirstBusiness({ onCreated }: { onCreated: (id: string) => Promise<void> }) {
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [country, setCountry] = useState('CI');
  const [intent, setIntent] = useState<string | undefined>(undefined);
  const [invite, setInvite] = useState<{ activity?: string; city?: string }>({});
  useEffect(() => { setIntent(readIntake().intent); try { setInvite(JSON.parse(sessionStorage.getItem('sankofa.invite') ?? '{}')); } catch { /* ignore */ } }, []);
  const registered = intent === 'ALREADY_REGISTERED';
  useEffect(() => { try { const c = sessionStorage.getItem('sankofa.country'); if (c && COUNTRIES.some(x => x.code === c)) setCountry(c); } catch { /* ignore */ } }, []);
  const forms = { EI: 'Activité individuelle (EI)', SARLU: 'Société, seul associé (SARLU)', SARL: 'Société, plusieurs associés (SARL)', SASU: 'Société par actions, seul associé (SASU)', SAS: 'Société par actions (SAS)', SA: 'Société anonyme (SA)', SCOOPS: 'Coopérative simplifiée (SCOOPS)', 'COOP-CA': 'Coopérative avec conseil (COOP-CA)', ASSOCIATION: 'Association', ONG: 'ONG', FONDATION: 'Fondation' };
  const structure = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('structure') : null;
  return <section className="one-journey c5-journey"><C5Head eyebrow={L("Dossier express · 1/4")} title={L(registered ? 'Ajoute ton entreprise' : 'Parlons de ton activité')} sub={L("Quelques informations suffisent pour commencer. Ton dossier est sauvegardé à chaque étape.")} /><DossierSteps current={0} /><form className="c5-panel" onSubmit={async e => {
    e.preventDefault(); if (!ready) return; setBusy(true); setError('');
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    // The diagnostic answers (no personal data) travel with the first business; the journey id prevents duplicates.
    try { const business = await request<Business>('/v2/businesses', { method: 'POST', body: JSON.stringify({ ...fields, intake: readIntake() }) }); clearIntake(); try { sessionStorage.removeItem('sankofa.invite'); } catch { /* ignore */ } await onCreated(business.id); }
    catch (e) { setError(e instanceof Error ? e.message : L("Création impossible.")); }
    finally { setBusy(false); }
  }}><GuidedFields onReady={setReady}><label className="one-r-field">{L('Nom de ton activité')}<input name="name" required maxLength={120} /></label><label className="one-r-field">{L('Pays')}<select name="country" value={country} onChange={e => setCountry(e.target.value)}>{COUNTRIES.map(country => <option key={country.code} value={country.code}>{country.name}</option>)}</select></label><label className="one-r-field">{L('Ville')}<input name="city" required maxLength={120} key={`c-${invite.city ?? ""}`} defaultValue={invite.city ?? ""} /></label><label className="one-r-field">{L('Que vends-tu ou quel service proposes-tu ?')}<input name="activity" required maxLength={400} key={`a-${invite.activity ?? ""}`} defaultValue={invite.activity ?? ""} /></label><label className="one-r-field">{L('Forme juridique')}<select name="legalForm" defaultValue={structure && Object.hasOwn(forms, structure) ? structure : 'SARLU'}>{Object.entries(forms).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></GuidedFields>{error && <p role="alert">{error}</p>}{ready && <><p className="c5-note">{L(registered ? 'Ajoute ensuite ton RCCM ou ton certificat d’immatriculation dans tes documents : l’équipe le vérifie avant de confirmer ton entreprise.' : 'Ce profil prépare ta création ; il ne remplace pas une immatriculation.')}</p><Button disabled={busy}><Plus />{L('Confirmer mon activité')}</Button></>}</form></section>;
}