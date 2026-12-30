import { useEffect, useState, type InputHTMLAttributes } from 'react';
import { parseDecimal } from './decimal';

const shown = (n: number) => (n ? String(n).replace('.', ',') : '');

/** Case à chiffre à virgule : le texte tapé est gardé (« 7, » puis « 7,5 »), le calcul reçoit le nombre. */
export function DecimalInput({ value, onValue, ...rest }: { value: number; onValue: (n: number) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [text, setText] = useState(() => shown(value));
  // Valeur changée ailleurs (calculs enregistrés rechargés) : on la réaffiche.
  useEffect(() => { setText(t => (parseDecimal(t) === value ? t : shown(value))); }, [value]);
  return <input {...rest} inputMode="decimal" value={text} onChange={e => {
    const raw = e.target.value.replace(/[^\d.,\s]/g, '');
    setText(raw);
    onValue(parseDecimal(raw));
  }} />;
}
