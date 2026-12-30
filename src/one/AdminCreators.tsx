// Back-office : programme créateurs, préparation seulement (aucun code accepté au paiement pour le moment).
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { L } from './appI18n';
import { addCampaign, addCreator, listCreators, setCampaignStatus } from './creators.functions';
import { simulateCampaign } from './creators';
import { PAYABLE } from './payments';

type Data = Awaited<ReturnType<typeof listCreators>>;
const STATUS: Record<string, string> = { DRAFT: 'Brouillon', APPROVED: 'Approuvée (pas encore active)', SUSPENDED: 'Suspendue', CLOSED: 'Clôturée' };

export function AdminCreators() {
  const list = useServerFn(listCreators);
  const create = useServerFn(addCreator);
  const campaign = useServerFn(addCampaign);
  const status = useServerFn(setCampaignStatus);
  const [data, setData] = useState<Data | null>(null);
  const [msg, setMsg] = useState('');
  const load = useCallback(() => list().then(setData).catch(e => setMsg((e as Error).message)), [list]);
  useEffect(() => { void load(); }, [load]);
  const run = async (action: Promise<{ ok: boolean; message?: string }>, form?: HTMLFormElement) => {
    setMsg('');
    try { const r = await action; if (r.ok) { form?.reset(); await load(); } else setMsg(r.message ?? 'Erreur.'); }
    catch (e) { setMsg((e as Error).message); }
  };
  const values = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); return (k: string) => String(f.get(k) ?? '').trim(); };
  const num = (s: string) => Math.max(0, Math.floor(Number(s) || 0));
  const field = (name: string, label: string, props: Record<string, unknown> = {}) => <label className="cc-field">{L(label)}<input name={name} {...props} /></label>;
  // Country administrators do not see the programme: it is a platform-wide setting.
  if (!data && /globale/.test(msg)) return null;
  const benefit = (name: string, label: string) => <label className="cc-field">{L(label)}<select name={name} defaultValue="PERCENT"><option value="NONE">{L('Aucune')}</option><option value="PERCENT">{L('Pourcentage')}</option><option value="FIXED">{L('Montant en FCFA')}</option></select></label>;
  return <section className="c5-panel">
    <h2 className="c5-panel-title">{L('Programme créateurs')}</h2>
    <p className="c5-note">{L('Préparation seulement : aucun code n’est encore accepté au paiement et aucune campagne ne peut être activée.')}</p>
    {msg && <p className="one-r-error" role="alert">{msg}</p>}
    <details><summary>{L('Ajouter un créateur')}</summary>
      <form className="cc-step" onSubmit={e => { const v = values(e); void run(create({ data: { name: v('name'), contact: v('contact'), channels: v('channels') } }), e.currentTarget); }}>
        {field('name', 'Nom', { required: true, minLength: 2 })}{field('contact', 'Contact')}{field('channels', 'Réseaux (TikTok, Facebook…)')}
        <button type="submit" className="c5-btn small">{L('Enregistrer')}</button>
      </form>
    </details>
    {data && data.creators.length > 0 && <details><summary>{L('Préparer une campagne')}</summary>
      <form className="cc-step" onSubmit={e => { const v = values(e); void run(campaign({ data: {
        creatorId: v('creatorId'), code: v('code'), name: v('name'), product: v('product') as 'TPE', startsOn: v('startsOn'), endsOn: v('endsOn'),
        discountType: v('discountType') as 'NONE', discountValue: num(v('discountValue')), maxDiscount: num(v('maxDiscount')),
        commissionType: v('commissionType') as 'NONE', commissionValue: num(v('commissionValue')),
        maxUses: num(v('maxUses')), discountBudget: num(v('discountBudget')), commissionBudget: num(v('commissionBudget')),
      } }), e.currentTarget); }}>
        <label className="cc-field">{L('Créateur')}<select name="creatorId" required>{data.creators.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        {field('name', 'Nom de la campagne', { required: true })}{field('code', 'Code (ex. AWA10)', { required: true, maxLength: 20 })}
        <label className="cc-field">{L('Offre')}<select name="product">{['TPE', 'PME', 'TPE_AN', 'PME_AN', 'FORMALISATION'].map(p => <option key={p} value={p}>{p}</option>)}</select></label>
        {field('startsOn', 'Début', { type: 'date', required: true })}{field('endsOn', 'Fin', { type: 'date', required: true })}
        {benefit('discountType', 'Remise client')}{field('discountValue', 'Valeur de la remise', { inputMode: 'numeric' })}{field('maxDiscount', 'Remise maximum (FCFA, 0 = sans)', { inputMode: 'numeric' })}
        {benefit('commissionType', 'Commission créateur')}{field('commissionValue', 'Valeur de la commission', { inputMode: 'numeric' })}
        {field('maxUses', 'Utilisations maximum', { inputMode: 'numeric', required: true })}{field('discountBudget', 'Budget remises (FCFA)', { inputMode: 'numeric' })}{field('commissionBudget', 'Budget commissions (FCFA)', { inputMode: 'numeric' })}
        <button type="submit" className="c5-btn small">{L('Enregistrer le brouillon')}</button>
      </form>
    </details>}
    {data?.campaigns.map(c => {
      const price = c.product === 'FORMALISATION' ? PAYABLE.FORMALISATION.amount : PAYABLE[c.product as 'TPE'].amount;
      const s = simulateCampaign(c, price);
      return <article key={c.id} className="cc-card">
        <div className="c5-row"><span><b>{c.code}</b> · {c.name}<small>{data.creators.find(x => x.id === c.creatorId)?.name} · {c.product} · {c.startsOn} → {c.endsOn} · {L(STATUS[c.status] ?? c.status)}</small></span></div>
        <p className="c5-note">{L('Simulation')} : {price} FCFA − {s.discount} = {s.toPay} FCFA · {L('commission')} {s.commission} · {L('reste')} {s.left}</p>
        {c.status !== 'CLOSED' && <div className="c5-actions">
          {c.status !== 'APPROVED' && <button type="button" className="c5-btn small" onClick={() => void run(status({ data: { id: c.id, version: c.version, status: 'APPROVED' } }))}>{L('Approuver')}</button>}
          {c.status === 'APPROVED' && <button type="button" className="c5-btn small secondary" onClick={() => void run(status({ data: { id: c.id, version: c.version, status: 'SUSPENDED' } }))}>{L('Suspendre')}</button>}
          <button type="button" className="c5-btn small secondary" onClick={() => { if (window.confirm(L('Clôturer cette campagne ?'))) void run(status({ data: { id: c.id, version: c.version, status: 'CLOSED' } })); }}>{L('Clôturer')}</button>
        </div>}
      </article>;
    })}
  </section>;
}
