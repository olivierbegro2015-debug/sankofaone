import { useState } from 'react';
import { FlaskConical, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cinetpaySandboxFiveTests } from './cinetpaySandbox.functions';

const outcomes: Record<string, string> = {
  HOSTED_CHECKOUT_INITIATED_NOT_PAID: 'Page d’essai créée · non payé',
  MISSING: 'Accès d’essai manquants', NETWORK: 'Service inaccessible',
  REFUSED: 'Demande refusée', INVALID_RESPONSE: 'Réponse non reconnue', INVALID_INPUT: 'Informations à corriger',
};

export function CinetpaySandboxPanel() {
  const [customer, setCustomer] = useState({ firstName: '', lastName: '', email: '' });
  const [confirmed, setConfirmed] = useState(false);
  const [batchId, setBatchId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [tests, setTests] = useState<{ method: string; reference: string; outcome: string }[]>([]);
  async function run() {
    if (!confirmed || busy) return;
    const batch = batchId || crypto.randomUUID();
    setBatchId(batch);
    setBusy(true); setError('');
    try {
      const result = await cinetpaySandboxFiveTests({ data: { confirmedSandbox: true, batchId: batch, customer } });
      setTests(result.tests);
      if (result.reason === 'MISSING_SANDBOX_CONFIGURATION') setError('Les accès sandbox ou la clé du relais manquent.');
      else if (result.reason === 'MISSING_PUBLIC_URL') setError('L’adresse de retour manque.');
      else if (!result.ok && !result.tests.length) setError(outcomes[result.reason] ?? 'Les essais n’ont pas pu démarrer.');
    } catch { setError('Les essais n’ont pas pu démarrer. Vérifie ton accès administrateur.'); }
    finally { setBusy(false); }
  }
  return <section className="c5-panel">
    <div className="aux-section-title"><FlaskConical size={20} /><h3>CinetPay · Sandbox</h3></div>
    <form onSubmit={event => { event.preventDefault(); void run(); }}>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="c5-field">Prénom de test<input required maxLength={100} value={customer.firstName} disabled={busy || Boolean(batchId)} onChange={event => setCustomer({ ...customer, firstName: event.target.value })} /></label>
        <label className="c5-field">Nom de test<input required maxLength={100} value={customer.lastName} disabled={busy || Boolean(batchId)} onChange={event => setCustomer({ ...customer, lastName: event.target.value })} /></label>
        <label className="c5-field">E-mail de test<input required type="email" maxLength={254} value={customer.email} disabled={busy || Boolean(batchId)} onChange={event => setCustomer({ ...customer, email: event.target.value })} /></label>
      </div>
      <label className="flex items-center gap-2 my-3"><input type="checkbox" required checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)} />Je confirme : sandbox uniquement, sans encaissement réel.</label>
      <Button type="submit" disabled={busy || !confirmed} className="c5-btn secondary"><Play size={16} />{busy ? 'Essais en cours…' : batchId ? 'Reprendre les 5 essais' : 'Préparer les 5 essais'}</Button>
    </form>
    {error && <p className="one-error" role="alert">{error}</p>}
    {tests.length > 0 && <div className="overflow-x-auto"><table className="c5-usage"><thead><tr><th>Essai</th><th>Référence</th><th>Résultat</th></tr></thead><tbody>{tests.map(test => <tr key={test.reference}><td>{test.method}</td><td>{test.reference}</td><td>{outcomes[test.outcome] ?? (test.outcome.startsWith('EXISTING_') ? `Déjà créé · ${test.outcome.slice(9)}` : 'À vérifier')}</td></tr>)}</tbody></table></div>}
  </section>;
}