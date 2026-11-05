import { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { COUNTRIES } from './countries';
import type { Business } from './types';
import { L } from './appI18n';
export function FirstBusiness({ onCreated }: { onCreated: (id: string) => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <section className="one-journey"><h1>{L("Lance la création de ton entreprise")}</h1><p>{L("Indique le projet à formaliser. Gérer, Sécuriser et Développer s’ouvriront dès l’immatriculation réalisée, avec ton abonnement.")}</p><form onSubmit={async e => {
    e.preventDefault(); setBusy(true); setError('');
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    try { const business = await request<Business>('/v2/businesses', { method: 'POST', body: JSON.stringify(fields) }); await onCreated(business.id); }
    catch (e) { setError(e instanceof Error ? e.message : L("Création impossible.")); }
    finally { setBusy(false); }
  }}><div className="one-journey-fields"><label>Dénomination<input name="name" required maxLength={120} /></label><label>Pays<select name="country" defaultValue="CI">{COUNTRIES.map(country => <option key={country.code} value={country.code}>{country.name}</option>)}</select></label><label>Forme juridique<select name="legalForm" defaultValue={typeof window !== 'undefined' && ['EI', 'SARLU', 'SARL', 'SASU', 'SAS', 'SA', 'SCOOPS', 'COOP-CA', 'ASSOCIATION', 'ONG', 'FONDATION'].includes(new URLSearchParams(window.location.search).get('structure') ?? '') ? new URLSearchParams(window.location.search).get('structure')! : 'SARLU'}>{['EI', 'SARLU', 'SARL', 'SASU', 'SAS', 'SA', 'SCOOPS', 'COOP-CA', 'ASSOCIATION', 'ONG', 'FONDATION'].map(form => <option key={form}>{form}</option>)}</select></label><label>Ville<input name="city" required maxLength={120} /></label><label>Activité<input name="activity" required maxLength={400} /></label></div><p className="one-journey-note">Profil préparatoire ; aucune immatriculation n’est créée par cette saisie.</p>{error && <p role="alert">{error}</p>}<Button disabled={busy}><Plus />Créer mon profil entreprise</Button></form></section>;
}