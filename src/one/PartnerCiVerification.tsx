import { useState } from 'react';
import { BadgeCheck, ClipboardCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { currentPartnerVerification, type PartnerIdentity } from './partnerVerification';
import { registrationHintFor } from './partnerProfessions';

export function PartnerCiVerification({ app, busy, onSaved }: { app: PartnerIdentity & { id: string; status: string; verification?: unknown }; busy: boolean; onSaved: () => void }) {
  const existing = currentPartnerVerification(app, app.verification);
  const [issuer, setIssuer] = useState(existing?.issuer ?? '');
  const [source, setSource] = useState(existing?.source ?? '');
  const [checkedOn, setCheckedOn] = useState(existing?.checkedOn ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [confirmed, setConfirmed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  if (app.country !== 'CI') return null;
  return <section aria-label={`Vérification de ${app.organization}`} className="grid gap-3 border-t border-border py-3">
    <h4 className="flex items-center gap-2 font-semibold"><ClipboardCheck size={17} />Vérification en Côte d’Ivoire</h4>
    <ol className="grid gap-1 text-sm"><li>1. Contrôle de l’inscription ou de l’agrément {existing ? '✓' : '· À faire'}</li><li>2. Convention signée et activation</li><li>3. Publication d’une prestation par le partenaire</li></ol>
    {existing && <p className="flex items-center gap-2 text-sm"><BadgeCheck size={16} />Contrôle enregistré le {existing.checkedOn} · {existing.issuer}<br />{existing.source}</p>}
    {app.status !== 'APPROVED' && <form className="grid gap-3" onSubmit={async e => {
      e.preventDefault(); setSaving(true); setError('');
      try { await request(`/v2/admin/partners/${app.id}/verify`, { method: 'POST', body: JSON.stringify({ issuer, source, checkedOn, note, confirmed }) }); setConfirmed(false); onSaved(); }
      catch (failure) { setError(failure instanceof Error ? failure.message : 'Vérification non enregistrée.'); }
      finally { setSaving(false); }
    }}>
      <p className="text-sm">{registrationHintFor(app.profession, 'CI', true, 'XOF')} : {app.registration_number}</p>
      <label className="grid gap-1 text-sm">Organisme ou registre consulté<input className="c5-input" required minLength={2} maxLength={160} value={issuer} onChange={e => setIssuer(e.target.value)} /></label>
      <label className="grid gap-1 text-sm">Source du contrôle : lien ou référence du justificatif<input className="c5-input" required minLength={5} maxLength={500} value={source} onChange={e => setSource(e.target.value)} /></label>
      <label className="grid gap-1 text-sm">Date du contrôle<input className="c5-input" type="date" required value={checkedOn} onChange={e => setCheckedOn(e.target.value)} /></label>
      <label className="grid gap-1 text-sm">Résultat du contrôle<textarea className="c5-input" required minLength={5} maxLength={1000} rows={2} value={note} onChange={e => setNote(e.target.value)} /></label>
      <label className="flex gap-2 text-sm"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} />J’ai vérifié l’inscription ou l’agrément auprès de la source indiquée.</label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" variant="outline" size="sm" disabled={busy || saving || !confirmed}><ClipboardCheck size={15} />{saving ? 'Enregistrement…' : 'Enregistrer le contrôle'}</Button>
    </form>}
  </section>;
}