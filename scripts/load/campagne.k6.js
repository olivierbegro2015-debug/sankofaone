// Essai de charge « campagne » (palier 1) — à lancer seulement sur une copie séparée, jamais sur le site en ligne.
// Rythme visé (Olivier, 26 nov.) : 1 000 personnes en même temps, ~1 000 requêtes/s. Pages publiques en lecture seule :
// aucune inscription, aucun paiement, aucune écriture.
// Lancement : TARGET=https://<copie-de-test> k6 run scripts/load/campagne.k6.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const TARGET = __ENV.TARGET || '';
const FORBIDDEN = ['sankofaone.com', 'www.sankofaone.com', 'sankofaone.lovable.app'];
const host = TARGET.replace(/^https?:\/\//, '').split('/')[0];
if (!/^https:\/\//.test(TARGET) || FORBIDDEN.includes(host)) throw new Error('TARGET doit être l’adresse HTTPS d’une copie de test, pas le site en ligne.');

export const options = {
  scenarios: { campagne: { executor: 'ramping-vus', stages: [
    { duration: '2m', target: 200 }, { duration: '3m', target: 1000 }, { duration: '5m', target: 1000 }, { duration: '1m', target: 0 },
  ] } },
  thresholds: { http_req_failed: ['rate<0.01'], http_req_duration: ['p(95)<2000'] },
};

const PAGES = ['/pays/ci', '/simulateur', '/entreprenant?pays=CI', '/pays/sn', '/boussole'];
export default function () {
  const r = http.get(TARGET + PAGES[Math.floor(Math.random() * PAGES.length)], { tags: { name: 'page' } });
  check(r, { 'réponse 200': x => x.status === 200 });
  sleep(1);
}
