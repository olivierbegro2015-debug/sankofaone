import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { COUNTRIES } from './countries';
import type { Business } from './types';
import { L } from './appI18n';
import { GuidedFields } from './GuidedFields';
export function FirstBusiness({ onCreated }: { onCreated: (id: string) => Promise<void> }) {
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const forms = { EI: 'Activité individuelle (EI)', SARLU: 'Société, seul associé (SARLU)', SARL: 'Société, plusieurs associés (SARL)', SASU: 'Société par actions, seul associé (SASU)', SAS: 'Société par actions (SAS)', SA: 'Société anonyme (SA)', SCOOPS: 'Coopérative simplifiée (SCOOPS)', 'COOP-CA': 'Coopérative avec conseil (COOP-CA)', ASSOCIATION: 'Association', ONG: 'ONG', FONDATION: 'Fondation' };
  const structure = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('structure') : null;
  return <section className="one-journey"><h1>{L("Parlons de ton activité")}</h1><form onSubmit={async e => {
    e.preventDefault(); if (!ready) return; setBusy(true); setError('');
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try { const business = await request<Business>('/v2/businesses', { method: 'POST', body: JSON.stringify(fields) }); await onCreated(business.id); }
    catch (e) { setError(e instanceof Error ? e.message : L("Création impossible.")); }
    finally { setBusy(false); }
  }}><GuidedFields onReady={setReady}><label className="one-r-field">{L('Nom de ton activité')}<input name="name" required maxLength={120} /></label><label className="one-r-field">{L('Pays')}<select name="country" defaultValue="CI">{COUNTRIES.map(country => <option key={country.code} value={country.code}>{country.name}</option>)}</select></label><label className="one-r-field">{L('Ville')}<input name="city" required maxLength={120} /></label><label className="one-r-field">{L('Que vends-tu ou quel service proposes-tu ?')}<input name="activity" required maxLength={400} /></label><label className="one-r-field">{L('Forme juridique')}<select name="legalForm" defaultValue={structure && Object.hasOwn(forms, structure) ? structure : 'SARLU'}>{Object.entries(forms).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></GuidedFields>{error && <p role="alert">{error}</p>}{ready && <><p>{L('Ce profil prépare ta création ; il ne remplace pas une immatriculation.')}</p><Button disabled={busy}><Plus />{L('Confirmer mon activité')}</Button></>}</form></section>;
}