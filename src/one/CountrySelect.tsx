import { CountrySearchSelect } from './CountrySearchSelect';

/** Legacy entry point (lower-case values kept for existing callers): now the searchable picker. */
export function CountrySelect({ value, label, onChange }: { value: string; label: string; onChange: (code: string) => void }) {
  return <CountrySearchSelect kind="registration" value={value} label={label} onChange={onChange} valueCase="lower" className="mx-auto w-full max-w-sm" />;
}
