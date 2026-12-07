// SANKOFA ONE API — shared rules: scopes, key format, webhook address checks, event mapping, signature, service states.
import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { eventForAction, parseApiKey, retryDelayMs, sanitizeScopes, signWebhook, webhookUrlError } from './apiAccess';
import { INTEGRATIONS, integrationState } from './integrations';
import { openApiDocument } from './apiSpec';

describe('API SANKOFA ONE — règles partagées', () => {
  it('ne garde que les autorisations connues, et seulement celles permises', () => {
    expect(sanitizeScopes(['documents:read', 'admin:all', 'catalog:read', 'catalog:read'])).toEqual(['catalog:read', 'documents:read']);
    expect(sanitizeScopes(['documents:read', 'dossiers:read'], ['dossiers:read'])).toEqual(['dossiers:read']);
    expect(sanitizeScopes('catalog:read')).toEqual([]);
  });
  it('reconnaît le format de clé sk1_<préfixe>_<secret>', () => {
    expect(parseApiKey('sk1_abcd1234_' + 'x'.repeat(48))).toEqual({ prefix: 'abcd1234' });
    expect(parseApiKey('sk1_ABCD1234_' + 'x'.repeat(48))).toBeNull();
    expect(parseApiKey('Bearer abc')).toBeNull();
  });
  it('refuse les adresses d’alerte non HTTPS, internes ou en IP', () => {
    expect(webhookUrlError('https://hooks.banque-exemple.ci/sankofa')).toBe('');
    expect(webhookUrlError('http://hooks.example.com')).not.toBe('');
    expect(webhookUrlError('https://localhost/x')).not.toBe('');
    expect(webhookUrlError('https://169.254.169.254/latest')).not.toBe('');
    expect(webhookUrlError('https://[::1]/x')).not.toBe('');
    expect(webhookUrlError('https://api.service.internal/x')).not.toBe('');
    expect(webhookUrlError('https://user:pw@example.com/x')).not.toBe('');
    expect(webhookUrlError('https://example.com:8443/x')).not.toBe('');
  });
  it('transforme le journal en événements sans données personnelles', () => {
    expect(eventForAction('records_UPDATE_COMMITTED')).toBe('dossier.updated');
    expect(eventForAction('documents_INSERT_COMMITTED')).toBe('document.created');
    expect(eventForAction('ENTREPRENANT_REDIRECTED')).toBe('formalization.event');
    expect(eventForAction('API_GRANT_REVOKED')).toBe('grant.revoked');
    expect(eventForAction('DOCUMENT_DOWNLOADED')).toBeNull();
  });
  it('signe les alertes en HMAC-SHA256 sur « horodatage.corps »', async () => {
    const body = '{"event":"dossier.updated"}';
    expect(await signWebhook('secret-de-test', '1700000000', body)).toBe('v1=' + createHmac('sha256', 'secret-de-test').update(`1700000000.${body}`).digest('hex'));
    expect([1, 2, 3, 4, 5].map(retryDelayMs)).toEqual([60_000, 300_000, 1_800_000, 7_200_000, 43_200_000]);
  });
  it('un service n’est « Branché » qu’avec tous ses identifiants ; une administration reste en lien officiel', () => {
    const joona = INTEGRATIONS.find(i => i.id === 'JOONAPAY')!;
    expect(integrationState(joona, () => false)).toBe('READY');
    expect(integrationState(joona, n => n !== 'JOONAPAY_WEBHOOK_SECRET')).toBe('READY');
    expect(integrationState(joona, () => true)).toBe('ACTIVE');
    expect(integrationState(INTEGRATIONS.find(i => i.id === 'CI_PME')!, () => false)).toBe('READY');
    expect(integrationState(INTEGRATIONS.find(i => i.id === 'SN_DESK')!, () => false)).toBe('READY');
    expect(integrationState(INTEGRATIONS.find(i => i.id === 'SN_DESK')!, () => true)).toBe('ACTIVE');
    expect(INTEGRATIONS.filter(i => i.family === 'ADMINISTRATION').length).toBeGreaterThanOrEqual(54);
    expect(new Set(INTEGRATIONS.map(i => i.id)).size).toBe(INTEGRATIONS.length);
  });
  it('publie une description OpenAPI cohérente', () => {
    const doc = openApiDocument('https://sankofaone.lovable.app');
    expect(doc.servers[0]!.url).toBe('https://sankofaone.lovable.app/api/public/v1');
    expect(Object.keys(doc.paths)).toContain('/businesses/{id}/documents');
  });
});

describe('CinetPay dans le catalogue (audit 27 nov.)', () => {
  it('reste « en test », jamais « branché », même avec tous ses identifiants', () => {
    const c = INTEGRATIONS.find(i => i.id === 'CINETPAY')!;
    expect(integrationState(c, () => true)).toBe('TEST');
    expect(integrationState(c, () => false)).toBe('READY');
  });
});
