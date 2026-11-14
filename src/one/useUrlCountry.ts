import { useLocation } from '@tanstack/react-router';
import { COUNTRIES } from './countries';

/** Platform country named in the address (?pays= or ?country=), read identically on the server and in the browser. */
export function useUrlCountry(): string | undefined {
  const raw: unknown = useLocation({ select: l => { const q = l.search as Record<string, unknown>; return q['pays'] ?? q['country']; } });
  const code = typeof raw === 'string' ? raw.toUpperCase() : '';
  return COUNTRIES.some(c => c.code === code) ? code : undefined;
}
