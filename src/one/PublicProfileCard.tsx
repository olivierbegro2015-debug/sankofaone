import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Globe } from 'lucide-react';
import { request } from './api';
import type { Business } from './types';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';

/** Owner-only opt-in to show the company in the public directory with a QR-code profile page. */
export function PublicProfileCard({ business }: { business: Business }) {
  const [on, setOn] = useState(Boolean(business.publicProfile));
  const [desc, setDesc] = useState(business.publicDescription ?? '');
  const [phone, setPhone] = useState(business.publicPhone ?? '');
  const [msg, setMsg] = useState('');
  if (business.role !== 'OWNER') return null;
  const save = async (next: boolean) => {
    setMsg('');
    try { const b = await request<Business>(`/businesses/${business.id}/public`, { method: 'PATCH', body: JSON.stringify({ publicProfile: next, publicDescription: desc, publicPhone: phone }) }); setOn(Boolean(b.publicProfile)); setMsg(next ? L('Profil publié dans l’annuaire.') : L('Profil retiré de l’annuaire.')); }
    catch (e) { setMsg(e instanceof Error ? e.message : L('Enregistrement impossible.')); }
  };
  return <section className="aux-panel aux-padded one-settings-card">
    <h3 style={{ display: 'flex', gap: 8, alignItems: 'center' }}><Globe size={18} /> {L('Profil public et QR code')}</h3>
    <p>{L('Rends ton entreprise visible dans l’annuaire Sankofa One. Sont publiés : le nom, la forme, le pays, la ville, l’activité, la date de création, le badge de vérification, tes produits actifs (avec prix) et les informations ci-dessous.')}</p>
    <label style={{ display: 'block', marginTop: 8 }}>{L('Présentation courte')}<textarea maxLength={600} rows={3} style={{ width: '100%' }} value={desc} onChange={e => setDesc(e.target.value)} /></label>
    <label style={{ display: 'block', marginTop: 8 }}>{L('Téléphone public (facultatif)')}<input style={{ width: '100%' }} value={phone} onChange={e => setPhone(e.target.value)} /></label>
    <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap', alignItems: 'center' }}>
      <Button type="button" onClick={() => save(true)}>{on ? L('Mettre à jour') : L('Publier mon profil')}</Button>
      {on && <Button type="button" variant="outline" onClick={() => save(false)}>{L('Retirer de l’annuaire')}</Button>}
      {on && <Link to="/entreprise/$id" params={{ id: business.id }} target="_blank">{L('Voir ma page et mon QR code')}</Link>}
    </div>
    {msg && <p role="status">{msg}</p>}
  </section>;
}
