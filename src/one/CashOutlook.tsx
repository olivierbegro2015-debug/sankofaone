// Cahier du 17 déc. 2026, COP-04 : prévision de caisse à 7 et 30 jours, avec les échéances datées de l'entreprise.
// Nothing is saved or sent: the extra spending is typed by the owner and stays on this screen.
import { useId, useState } from 'react';
import { L, appLocale, wholeNumber } from './appI18n';
import { HIDDEN_AMOUNT } from './amountPrivacy';
import { OUTLOOK_DAYS, cashOutlook } from './carnet';
import { dueWithin, type CashDue } from './cashDue';
import './lotBTerms';
import './carnetTerms';
import { wholeAmount } from './wholeAmount';

export function CashOutlook({ available, undatedIn, due, today, unit, hide }: { available: number; undatedIn: number; due: readonly CashDue[]; today: string; unit: string; hide: boolean }) {
  const [days, setDays] = useState<number>(OUTLOOK_DAYS[0]);
  const [extra, setExtra] = useState('');
  const [refused, setRefused] = useState(false);
  const id = useId();
  const w = dueWithin(due, today, days);
  const o = cashOutlook(available, w.out + (Number(extra) || 0), w.in);
  const all = o.withExpected + undatedIn;
  const show = (n: number) => `${hide ? HIDDEN_AMOUNT : wholeNumber(Math.abs(n))} ${unit}`;
  const left = (n: number) => n < 0 ? `${L('il me manquera')} ${show(n)}` : `${L('il me restera')} ${show(n)}`;
  const day = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short' });
  return <div className="cn-outlook" data-testid="cash-outlook">
    <h3 className="cn-sub" id={id}>{L('Prévoir ma caisse')}</h3>
    <div className="c5-chips-row" role="group" aria-label={L('Sur combien de jours ?')}>{OUTLOOK_DAYS.map(d => <button key={d} type="button" className="c5-opt c5-chip" aria-pressed={days === d} onClick={() => setDays(d)}>{d} {L('jours')}</button>)}</div>
    {w.list.length === 0 ? <p className="cn-hint">{L('Aucune échéance datée sur cette période.')}</p> : <ul className="cn-list cn-due-list" aria-label={L('Mes échéances de caisse')}>{w.list.map(i => <li key={i.dir + i.id}>
      <span><b>{i.label}</b> · {i.dir === 'OUT' ? L('à payer') : L('à recevoir')} {show(i.amount)}<small>{day(i.date)}{i.late ? ` · ${L('en retard')}` : ''}</small></span>
    </li>)}</ul>}
    <div className="cn-reminder"><label>{L('Autre chose à payer d’ici là')} ({unit})<input inputMode="numeric" autoComplete="off" value={extra} onChange={e => { const v = wholeAmount(e.target.value); setRefused(v === null); if (v !== null) setExtra(v); }} /></label>
      {refused && <p className="one-r-error" role="alert">{L('Écris le montant en chiffres, sans virgule.')}</p>}</div>
    <p className="cn-hint" role="status" aria-labelledby={id}>
      <b>{L('Dans')} {days} {L('jours')}, {L('après ce que je dois payer')} : {left(o.prudent)}.</b><br />
      {w.in > 0 && <>{L('Avec ce qu’on doit me payer d’ici là')} ({show(w.in)}) : {left(o.withExpected)}.<br /></>}
      {undatedIn > 0 && <>{L('Si mes autres clients du carnet me paient aussi')} ({show(undatedIn)}, {L('sans date')}) : {left(all)}.<br /></>}
      {L('Les échéances viennent de tes achats fournisseurs, de tes factures et de tes ventes à crédit datées. Rien n’est enregistré ici.')}
    </p>
  </div>;
}
