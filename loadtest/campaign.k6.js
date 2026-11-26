// Essai de charge Sankofa One (7 déc. 2026) — à lancer UNIQUEMENT contre la copie séparée.
// Usage : k6 run -e BASE_URL=https://<copie>.lovable.app -e PEAK=1000 loadtest/campaign.k6.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || '';
const PEAK = Number(__ENV.PEAK || 1000); // clics par seconde visés
// Garde-fou : jamais le site en ligne ni l'aperçu du projet principal.
const FORBIDDEN = ['sankofaone.com', 'sankofaone.lovable.app', 'id-preview--72e23f07'];
if (!BASE.startsWith('https://') || FORBIDDEN.some(h => BASE.includes(h))) {
  throw new Error('BASE_URL doit être la copie séparée (https), jamais le site en ligne.');
}

export const options = {
  scenarios: {
    campagne: {
      executor: 'ramping-arrival-rate', startRate: 10, timeUnit: '1s',
      preAllocatedVUs: 500, maxVUs: 3000,
      stages: [
        { target: 100, duration: '5m' }, { target: 100, duration: '5m' },
        { target: 500, duration: '5m' }, { target: 500, duration: '10m' },
        { target: PEAK, duration: '5m' }, { target: PEAK, duration: '15m' },
        { target: 0, duration: '2m' },
      ],
    },
  },
  thresholds: {
    http_req_failed: [{ threshold: 'rate<0.01', abortOnFail: true }], // arrêt immédiat au-delà de 1 % d'erreurs
    http_req_duration: ['p(95)<2000'],
  },
};

// Parcours d'un visiteur de campagne : pages publiques, sans IA, sans e-mail ni WhatsApp envoyés.
const PAGES = ['/pays/ci', '/simulateur', '/boussole', '/partenaires', '/entreprenant', '/osc'];
export default function () {
  const path = PAGES[Math.floor(Math.random() * PAGES.length)];
  const r = http.get(`${BASE}${path}`, { tags: { page: path } });
  check(r, { 'page OK': x => x.status === 200 });
  sleep(Math.random());
}
