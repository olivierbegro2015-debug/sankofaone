import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Check, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { startPayment } from './payments.functions';
import { PLANS, SUBSCRIPTION_DAYS } from './payments';
import { L, appLocale } from './appI18n';

type Pay = { product: string; status: string; created_at: string };

export function Subscriptions() {
  const pay = useServerFn(startPayment);
  const [history, setHistory] = useState<Pay[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { void supabase.from('payments').select('product,status,created_at').in('product', ['TPE', 'PME']).order('created_at', { ascending: false }).then(({ data }) => setHistory(data ?? [])); }, []);
  const active = history.find(p => p.status === 'PAID' && Date.now() - new Date(p.created_at).getTime() < SUBSCRIPTION_DAYS * 864e5);
  const until = active && new Date(new Date(active.created_at).getTime() + SUBSCRIPTION_DAYS * 864e5).toLocaleDateString(appLocale());

  async function subscribe(product: 'TPE' | 'PME') {
    setBusy(product); setMsg('');
    try { const r = await pay({ data: { product } }); if (r.ok) window.location.href = r.url; else setMsg(r.message); }
    catch { setMsg('Paiement impossible pour le moment. Réessayez.'); }
    finally { setBusy(null); }
  }

  return <section className="one-plans" id="abonnement" aria-labelledby="plans-title">
    <h2 id="plans-title">{L("Mon abonnement")}</h2>
    <p>{active ? `Abonnement ${active.product} actif jusqu’au ${until}.` : L("Choisissez votre offre. Paiement par Mobile Money ou carte, sans engagement, renouvelable chaque mois.")}</p>
    <div className="one-plans-grid">{PLANS.map(p => <article key={p.id} className={active?.product === p.id ? 'on' : ''}>
      <header><strong>{p.name}</strong><span>{p.amount.toLocaleString(appLocale())} FCFA<small> {L("/ mois")}</small></span></header>
      <em>{p.spaces}</em><p>{p.audience}</p>
      <ul>{p.features.map(f => <li key={f}><Check size={15} />{f}</li>)}</ul>
      <button className="one-button primary" disabled={!!busy} onClick={() => void subscribe(p.id)}>{busy === p.id ? <Loader2 size={16} className="spin" /> : null}{active?.product === p.id ? L("Renouveler") : `Souscrire à l’offre ${p.name}`}</button>
    </article>)}</div>
    {msg && <div className="one-error" role="alert">{msg}</div>}
  </section>;
}
