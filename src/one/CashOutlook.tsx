// Cahier du 17 déc. 2026, COP-04 : prévision de caisse à 7 et 30 jours, scénario prudent puis avec les entrées attendues.
// Nothing is saved or sent: the planned spending is typed by the owner and stays on this screen.
import { useId, useState } from 'react';
import { L, wholeNumber } from './appI18n';
import { HIDDEN_AMOUNT } from './amountPrivacy';
import { OUTLOOK_DAYS, cashOutlook } from './carnet';
import './lotBTerms';

export function CashOutlook({ available, expectedIn, unit, hide }: { available: number; expectedIn: number; unit: string; hide: boolean }) {
  const [open, setOpen] = useState(false);
  const [days, setDays] = useState<number>(OUTLOOK_DAYS[0]);
  const [planned, setPlanned] = useState('');
  const id = useId();
  const o = cashOutlook(available, Number(planned) || 0, expectedIn);
  const show = (n: number) => `${hide ? HIDDEN_AMOUNT : wholeNumber(Math.abs(n))} ${unit}`;
  return <div className="cn-outlook" data-testid="cash-outlook">
    <button type="button" className="c5-btn secondary small" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>{L('Prévoir ma caisse')}</button>
    {open && <div id={id} className="cn-reminder">
      <div className="c5-chips-row" role="group" aria-label={L('Sur combien de jours ?')}>{OUTLOOK_DAYS.map(d => <button key={d} type="button" className="c5-opt c5-chip" aria-pressed={days === d} onClick={() => setDays(d)}>{d} {L('jours')}</button>)}</div>
      <label>{L('Ce que je dois payer d’ici là')} ({unit})<input inputMode="numeric" autoComplete="off" value={planned} onChange={e => setPlanned(e.target.value.replace(/\D/g, '').slice(0, 13))} /></label>
      <p className="cn-hint" role="status">
        <b>{L('Dans')} {days} {L('jours')}, {L('sans compter ce qu’on me doit')} : {o.need > 0 ? `${L('il me manquera')} ${show(o.need)}` : `${L('il me restera')} ${show(o.prudent)}`}.</b><br />
        {expectedIn > 0 && <>{L('Si mes clients me paient tout')} ({show(expectedIn)}) : {o.withExpected < 0 ? `${L('il me manquera')} ${show(o.withExpected)}` : `${L('il me restera')} ${show(o.withExpected)}`}.<br /></>}
        {L('Estimation faite avec ce que tu as écrit ici. Rien n’est enregistré.')}
      </p>
    </div>}
  </div>;
}
