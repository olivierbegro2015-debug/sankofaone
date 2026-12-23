import { useEffect, useState } from 'react';
import { Trash2, UserPlus, Wallet } from 'lucide-react';
import { request } from './api';
import { reportLoadError } from './loadError';
import { L } from './appI18n';
import { Button } from '@/components/ui/button';
import './cashierTerms';

type Cashier = { userId: string; name: string; email: string };

/** Côté dirigeant : nommer ou retirer un caissier, qui n'ouvre que le carnet (règles dans cashier.ts, appliquées par le serveur). */
export function CashierAccess({ businessId }: { businessId: string }) {
  const [list, setList] = useState<Cashier[]>([]);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const base = `/v2/businesses/${businessId}/cashiers`;
  useEffect(() => { request<Cashier[]>(base).then(setList).catch(e => { reportLoadError(e); setList([]); }); }, [base]);
  async function run(p: Promise<Cashier[]>) { setBusy(true); setError(''); try { setList(await p); setEmail(''); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible.')); } finally { setBusy(false); } }
  return <div className="aux-panel aux-padded" data-testid="cashier-access">
    <div className="aux-section-title"><Wallet size={20} /><h3>{L('Mon caissier')}</h3></div>
    <p className="aux-small-copy">{L('Le caissier note dans ton carnet les ventes, les dépenses, les règlements des clients et la clôture de la caisse du jour. Il ne voit ni tes dossiers, ni tes documents, ni ta banque, et il ne peut ni annuler une opération ni rouvrir une clôture.')}</p>
    {list.length > 0 && <ul className="aux-business-list">{list.map(c => <li key={c.userId} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}><span><strong>{c.name || c.email}</strong><br /><small>{c.email}</small></span><Button size="sm" variant="outline" disabled={busy} aria-label={`${L('Retirer l’accès de')} ${c.email}`} onClick={() => { if (confirm(`${L('Retirer l’accès de')} ${c.email} ?`)) void run(request<Cashier[]>(`${base}/${c.userId}`, { method: 'DELETE' })); }}><Trash2 size={15} />{L('Retirer')}</Button></li>)}</ul>}
    <form className="aux-form" onSubmit={e => { e.preventDefault(); void run(request<Cashier[]>(base, { method: 'POST', body: JSON.stringify({ email }) })); }}>
      <label>{L('E-mail du compte SANKOFA ONE du caissier')}<input type="email" required maxLength={200} value={email} onChange={e => setEmail(e.target.value)} placeholder="caissier@exemple.ci" /></label>
      {error && <p role="alert" className="pv-error">{error}</p>}
      <Button type="submit" disabled={busy}><UserPlus size={16} />{L('Donner l’accès au carnet')}</Button>
    </form>
  </div>;
}
