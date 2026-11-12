import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { COUNTRIES } from './countries';

/** Country the visitor connects from (edge network header), limited to Sankofa One countries; null when unknown. Returns no personal data. */
export const getVisitorCountry = createServerFn({ method: 'GET' }).handler(async (): Promise<string | null> => {
  const req = getRequest() as (Request & { cf?: { country?: string } }) | undefined;
  const raw = (req?.headers.get('cf-ipcountry') || req?.cf?.country || '').toUpperCase();
  return COUNTRIES.some(c => c.code === raw) ? raw : null;
});
