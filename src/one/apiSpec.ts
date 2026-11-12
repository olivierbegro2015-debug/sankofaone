// Browser-safe description of the Sankofa One public API (shared by /developpeurs and /api/public/v1/openapi.json).
import { API_BASE_PATH, API_SCOPES, API_VERSION, WEBHOOK_EVENTS, type ApiScope } from './apiAccess';

export type Endpoint = { method: 'GET' | 'POST' | 'DELETE'; path: string; scope: ApiScope | null; grant: boolean; summary: string; body?: string };
export const ENDPOINTS: Endpoint[] = [
  { method: 'GET', path: '/health', scope: null, grant: false, summary: 'État du service et version de l’API' },
  { method: 'GET', path: '/openapi.json', scope: null, grant: false, summary: 'Description OpenAPI 3.1 de l’API' },
  { method: 'GET', path: '/countries', scope: 'catalog:read', grant: false, summary: 'Les 54 pays : OHADA, monnaie, niveau de service, guichet officiel' },
  { method: 'GET', path: '/countries/{code}', scope: 'catalog:read', grant: false, summary: 'Détail d’un pays : étapes officielles, documents reçus, statut d’entreprenant' },
  { method: 'GET', path: '/prices', scope: 'catalog:read', grant: false, summary: 'Tarifs Sankofa (FCFA), hors frais officiels' },
  { method: 'POST', path: '/simulate', scope: 'catalog:read', grant: false, summary: 'Simulateur juridique déterministe et versionné (pré-diagnostic non opposable)', body: '{ activity, team, budget, goal, country }' },
  { method: 'POST', path: '/entreprenant/qualify', scope: 'catalog:read', grant: false, summary: 'Orientation statut d’entreprenant en 5 réponses (indicative)', body: '{ country, activity, solo, revenue, regulated }' },
  { method: 'GET', path: '/businesses', scope: 'dossiers:read', grant: true, summary: 'Entreprises dont le dirigeant a autorisé ton application' },
  { method: 'GET', path: '/businesses/{id}', scope: 'dossiers:read', grant: true, summary: 'Entreprise et état de ses démarches (statut Sankofa et preuve officielle séparés)' },
  { method: 'GET', path: '/businesses/{id}/documents', scope: 'documents:read', grant: true, summary: 'Liste des documents et leur statut juridique, sans leur contenu' },
  { method: 'POST', path: '/submissions', scope: 'leads:write', grant: false, summary: 'Envoyer un prospect (kind LEAD, autorisation leads:write) ou un dossier à préparer (kind DOSSIER, autorisation dossiers:write) avec la preuve du consentement de la personne ; renvoie un lien claimUrl à lui transmettre. Rien n’est créé avant son accord, rien n’est déposé automatiquement.', body: '{ kind, externalRef, country, person{firstName,lastName,phone|email}, activity, city, intent?, dossier?{companyName,legalForm,capital?,address?}, consent{given:true,textVersion,collectedAt,method,evidenceRef} }' },
  { method: 'GET', path: '/submissions', scope: 'leads:write', grant: false, summary: 'Tes 100 derniers envois et leur statut (sans données personnelles)' },
  { method: 'GET', path: '/submissions/{id}', scope: 'leads:write', grant: false, summary: 'Statut d’un envoi : en attente, accepté, refusé, retiré ou expiré' },
  { method: 'DELETE', path: '/submissions/{id}', scope: 'leads:write', grant: false, summary: 'Retirer un envoi encore en attente (les données sont effacées)' },
  { method: 'GET', path: '/webhooks', scope: 'webhooks:manage', grant: false, summary: 'Tes adresses de réception d’alertes' },
  { method: 'POST', path: '/webhooks', scope: 'webhooks:manage', grant: false, summary: 'Ajouter une adresse HTTPS ; le secret de signature est renvoyé une seule fois', body: '{ url, events[] }' },
  { method: 'DELETE', path: '/webhooks/{id}', scope: 'webhooks:manage', grant: false, summary: 'Désactiver une adresse' },
];

export function openApiDocument(serverUrl: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const e of ENDPOINTS) {
    const params = [...e.path.matchAll(/\{(\w+)\}/g)].map(m => ({ name: m[1], in: 'path', required: true, schema: { type: 'string' } }));
    (paths[e.path] ??= {})[e.method.toLowerCase()] = {
      summary: e.summary, ...(params.length ? { parameters: params } : {}),
      ...(e.scope ? { security: [{ apiKey: [] }], 'x-sankofa-scope': e.scope, 'x-sankofa-owner-grant': e.grant } : { security: [] }),
      ...(e.body ? { requestBody: { required: true, content: { 'application/json': { schema: { type: 'object', description: e.body } } } } } : {}),
      responses: { 200: { description: 'OK' }, 401: { description: 'Clé absente ou invalide' }, 403: { description: 'Autorisation ou accord du client manquant' }, 404: { description: 'Introuvable' }, ...(e.path.startsWith('/submissions') ? { 409: { description: 'Référence déjà utilisée ou envoi déjà traité' }, 422: { description: 'Données invalides ou interdites (pièces, fichiers, décisions de dépôt)' }, 429: { description: 'Limite d’envois par 24 heures atteinte' } } : {}) },
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Sankofa One API', version: API_VERSION, description: 'API des applications partenaires. Les données d’une entreprise ne sont lisibles qu’avec l’accord de son dirigeant. Aucune réponse ne constitue un acte officiel.' },
    servers: [{ url: serverUrl + API_BASE_PATH }],
    components: { securitySchemes: { apiKey: { type: 'http', scheme: 'bearer', description: `Clé sk1_… émise par l’équipe Sankofa One. Autorisations : ${API_SCOPES.map(s => s.id).join(', ')}.` } } },
    paths,
    'x-webhooks': { signature: 'X-Sankofa-Signature: v1=HMAC-SHA256(secret, "<X-Sankofa-Timestamp>.<corps brut>")', events: WEBHOOK_EVENTS.map(e => e.id) },
  };
}
