// Cahier du 17 déc. 2026, STO-01 : compter un article en cartons. 2 cartons de 12 moins 7 pièces sorties = 17.
// Only fills the quantity field; nothing else is stored. Without the number of pieces per carton the count is refused.
import { useId, useState } from 'react';
import { L } from './appI18n';
import { packQuantity } from './businessTools';
import './lotBTerms';

export function StockPackHelper({ disabled, onQuantity }: { disabled?: boolean; onQuantity: (qty: number) => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ packs: '', perPack: '', loose: '', out: '' });
  const [err, setErr] = useState('');
  const id = useId();
  const field = (k: keyof typeof v, label: string) => <label className="one-r-field"><span>{L(label)}</span><input inputMode="numeric" value={v[k]} disabled={disabled} onChange={e => { setErr(''); setV({ ...v, [k]: e.target.value.replace(/\D/g, '').slice(0, 9) }); }} /></label>;
  const apply = () => {
    const r = packQuantity({ packs: Number(v.packs) || 0, perPack: v.perPack === '' ? null : Number(v.perPack), loose: Number(v.loose) || 0, out: Number(v.out) || 0 });
    if ('error' in r) { setErr(r.error); return; }
    onQuantity(r.qty); setOpen(false);
  };
  return <div className="one-r-full" data-testid="stock-packs">
    <button type="button" className="one-r-btn one-r-small" aria-expanded={open} aria-controls={id} disabled={disabled} onClick={() => setOpen(!open)}>{L('Compter en cartons')}</button>
    {open && <div id={id} className="one-r-packs">
      {field('packs', 'Nombre de cartons')}{field('perPack', 'Pièces par carton')}{field('loose', 'Pièces seules en plus')}{field('out', 'Pièces déjà sorties')}
      {err && <p className="one-r-help" role="alert">{L(err)}</p>}
      <button type="button" className="one-r-btn one-r-small" disabled={disabled} onClick={apply}>{L('Mettre ce total dans la quantité')}</button>
    </div>}
  </div>;
}
