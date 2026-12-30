import { createServerFn } from '@tanstack/react-start';
import type { Rates } from './countryPresentation';

export const getRates = createServerFn({ method: 'GET' }).handler(async (): Promise<Rates | null> => (await import('./exchange.server')).fetchRates());
