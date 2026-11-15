import { useEffect, useState } from 'react';
import { reportLoadError } from './loadError';
import { Briefcase, Trash2, UserPlus } from 'lucide-react';
import { request } from './api';
import { Button } from '@/components/ui/button';

type Advisor = { userId: string; name: string; email: string; profession: string | null; organization: string | null };
type Client = { id: string; name: string; legalForm: string; country: string; city: string; openObligations: number; invoicesInReview: number; draftEntries: number; entriesInReview: number };

/** Côté dirigeant : donner ou retirer l'accès de préparation à un expert-comptable partenaire. */
export function AdvisorAccess({ businessId }: { businessId: string }) {
  const [list, setList] = useState<Advisor[]>([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { request<Advisor[]>(`/v2/businesses/${businessId}/advisors`).then(setList).catch(e => { reportLoadError(e); setList([]); }); }, [businessId]);
  async function run(p: Promise<Advisor[]>) { setBusy(true); setError(''); try { setList(await p); setEmail(''); } catch (e) { setError(e instanceof Error ? e.message : 'Action impossible.'); } finally { setBusy(false); } }
  return <div className="aux-panel aux-padded">
    <div className="aux-section-title"><Briefcase size={20} /><h3>Mon expert-comptable partenaire</h3></div>
    <p className="aux-small-copy">Donne à ton expert-comptable ou cabinet de gestion agréé un accès pour préparer ta comptabilité et tes dossiers. Il ne peut ni valider, ni signer, ni payer à ta place.</p>
    {list.length > 0 && <ul className="aux-business-list">{list.map(a => <li key={a.userId} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}><span><strong>{a.organization || a.name}</strong><br /><small>{a.email}</small></span><Button size="sm" variant="outline" disabled={busy} aria-label={`Retirer l’accès de ${a.email}`} onClick={() => { if (confirm(`Retirer l’accès de ${a.email} ?`)) void run(request<Advisor[]>(`/v2/businesses/${businessId}/advisors/${a.userId}`, { method: 'DELETE' })); }}><Trash2 size={15} />Retirer</Button></li>)}</ul>}
    <form className="aux-form" onSubmit={e => { e.preventDefault(); void run(request<Advisor[]>(`/v2/businesses/${businessId}/advisors`, { method: 'POST', body: JSON.stringify({ email }) })); }}>
      <label>E-mail du partenaire<input type="email" required maxLength={200} value={email} onChange={e => setEmail(e.target.value)} placeholder="cabinet@exemple.ci" /></label>
      {error && <p role="alert" className="pv-error">{error}</p>}
      <Button type="submit" disabled={busy}><UserPlus size={16} />Donner l’accès</Button>
    </form>
  </div>;
}

/** Côté partenaire : portefeuille de clients avec les éléments à traiter. */
export function PartnerPortfolio({ onOpen }: { onOpen: (id: string) => void }) {
  const [clients, setClients] = useState<Client[] | null>(null);
  useEffect(() => { request<Client[]>('/v2/partner/portfolio').then(setClients).catch(e => { reportLoadError(e); setClients([]); }); }, []);
  if (!clients) return null;
  return <section className="one-panel pv-box">
    <h3>Mes clients ({clients.length})</h3>
    {!clients.length ? <p>Aucun client ne t’a encore donné accès. Ton client peut t’inviter depuis « Mon compte › Entreprises » avec ton e-mail.</p> :
      <div style={{ overflowX: 'auto' }}><table className="pv-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead><tr><th align="left">Entreprise</th><th>Obligations ouvertes</th><th>Factures en revue</th><th>Écritures brouillon</th><th>Écritures en revue</th><th /></tr></thead>
        <tbody>{clients.map(c => <tr key={c.id}><td><strong>{c.name}</strong><br /><small>{c.legalForm} · {c.city}</small></td><td align="center">{c.openObligations}</td><td align="center">{c.invoicesInReview}</td><td align="center">{c.draftEntries}</td><td align="center">{c.entriesInReview}</td><td><Button size="sm" onClick={() => onOpen(c.id)}>Ouvrir</Button></td></tr>)}</tbody>
      </table></div>}
  </section>;
}
