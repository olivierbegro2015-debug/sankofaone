import * as Flags from 'country-flag-icons/react/3x2';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { COUNTRIES } from './countries';

export function CountrySelect({ value, label, onChange }: { value: string; label: string; onChange: (code: string) => void }) {
  return <Select value={value} onValueChange={onChange}>
    <SelectTrigger aria-label={label} className="mx-auto h-12 w-full max-w-sm bg-background text-foreground"><SelectValue placeholder={label} /></SelectTrigger>
    <SelectContent className="max-h-80">
      {[...COUNTRIES].sort((a, b) => a.name.localeCompare(b.name, 'fr')).map(country => {
        const Flag = Flags[country.code as keyof typeof Flags];
        return <SelectItem key={country.code} value={country.code.toLowerCase()} textValue={country.name}>
          <span className="flex items-center gap-3">{Flag && <Flag aria-hidden="true" className="h-5 w-7 shrink-0 rounded-sm" />}<span>{country.name}</span></span>
        </SelectItem>;
      })}
    </SelectContent>
  </Select>;
}