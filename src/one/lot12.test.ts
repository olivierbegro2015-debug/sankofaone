import { describe, expect, it } from 'vitest';
import { ALERT_TYPES, WA_ALERTS, alertParams, canReceive, cleanParam, moduleEnabled, moduleInUse, renderAlert, templateDefinitions } from './whatsappAlerts';
import { OHADA_STATES, structureOffered, structureView } from './legalStructures';
import { canMove, eventStatus, inboundSchema, requestError } from './etribcom';
import { resolveUiLang } from './useUiLang';
import { reminderStep } from './fiscal.server';

describe('alertes WhatsApp par module', () => {
  it('chaque alerte existe dans les 5 langues avec le bon nombre de paramètres', () => {
    for (const t of ALERT_TYPES) for (const l of ['fr', 'en', 'pt', 'es', 'ar'] as const) {
      const n = (WA_ALERTS[t].body[l].match(/\{\{\d\}\}/g) ?? []).length;
      expect(new Set(WA_ALERTS[t].body[l].match(/\{\{\d\}\}/g)).size, `${t}/${l}`).toBe(WA_ALERTS[t].params);
      expect(n).toBeGreaterThan(0);
    }
    expect(templateDefinitions().length).toBe(ALERT_TYPES.length * 5);
  });
  it('Créer est toujours actif ; Gérer seulement après la preuve officielle et un abonnement', () => {
    expect(moduleInUse('CREATE', false, null)).toBe(true);
    expect(moduleInUse('MANAGE', false, 'TPE')).toBe(false);
    expect(moduleInUse('MANAGE', true, null)).toBe(false);
    expect(moduleInUse('MANAGE', true, 'TPE')).toBe(true);
    expect(moduleInUse('SECURE', true, 'TPE')).toBe(false);
    expect(moduleInUse('SECURE', true, 'PME')).toBe(true);
    expect(moduleEnabled('MANAGE', { MANAGE: false }, true, 'PME')).toBe(false);
    expect(moduleEnabled('GROW', {}, true, 'PME')).toBe(true);
  });
  it('aucune alerte sans numéro relié, après STOP ou sans consentement', () => {
    expect(canReceive({ linked: true, optedOut: false, consent: null })).toBe(false);
    expect(canReceive({ linked: true, optedOut: false, consent: false })).toBe(false);
    expect(canReceive({ linked: true, optedOut: false, consent: true })).toBe(true);
    expect(canReceive({ linked: false, optedOut: false, consent: true })).toBe(false);
    expect(canReceive({ linked: true, optedOut: true, consent: true })).toBe(false);
    expect(canReceive({ linked: true, optedOut: false, consent: false })).toBe(false);
  });
  it('les paramètres sont nettoyés (pas de retour à la ligne, jamais vides)', () => {
    expect(cleanParam('a\nb')).toBe('a b');
    expect(cleanParam('')).toBe('—');
    expect(alertParams('tax_deadline', ['TVA'])).toHaveLength(WA_ALERTS.tax_deadline.params);
    expect(renderAlert('tax_deadline', 'en', alertParams('tax_deadline', ['VAT', '2026-12-15', 'X']))).not.toMatch(/\{\{/);
  });
});

describe('SCI, GIE, succursale, bureau de représentation', () => {
  it('proposés en Côte d’Ivoire et dans les 16 autres pays OHADA, pas ailleurs', () => {
    expect(OHADA_STATES).toHaveLength(17);
    expect(structureOffered('GIE', 'SN')).toBe(true);
    expect(structureOffered('SCI', 'GH')).toBe(false);
    expect(structureView('BUREAU_REP', 'FR')).toBeNull();
  });
  it('les listes et tarifs CEPICI ne sont jamais montrés hors Côte d’Ivoire', () => {
    const sn = structureView('SUCCURSALE', 'SN')!;
    expect(JSON.stringify(sn.pieces.concat(sn.fees, sn.notes))).not.toMatch(/CEPICI/);
    expect(sn.status).toBe('TO_CONFIRM');
    expect(structureView('SCI', 'SN')!.legalBasis).toMatch(/national/);
    expect(structureView('GIE', 'CI')!.sources.length).toBeGreaterThan(0);
  });
});

describe('e-TribCom (greffe d’Abidjan)', () => {
  const entry = { entryType: 'AMENDMENT', amendmentType: 'SIEGE' };
  it('réservé à la Côte d’Ivoire, à une modification enregistrée et avec mandat', () => {
    expect(requestError('SN', entry, true)).not.toBeNull();
    expect(requestError('CI', entry, false)).not.toBeNull();
    expect(requestError('CI', { entryType: 'ASSOCIATE' }, true)).not.toBeNull();
    expect(requestError('CI', entry, true)).toBeNull();
  });
  it('un événement du greffe ne vaut jamais vérification', () => {
    expect(eventStatus('REGISTERED')).toBe('REGISTRY_REPORTED');
    expect(canMove('SENT', 'VERIFIED')).toBe(false);
    expect(canMove('REGISTRY_REPORTED', 'VERIFIED')).toBe(true);
    expect(canMove('VERIFIED', 'REJECTED')).toBe(false);
    expect(inboundSchema.safeParse({ reference: 'SNK-ETC-ABCDEFGH12', event: 'VERIFIED', occurredAt: new Date().toISOString() }).success).toBe(false);
  });
});

describe('langue de l’interface par pays', () => {
  it('une page ou un espace lié à un pays s’ouvre dans la langue officielle du pays', () => {
    expect(resolveUiLang('CI', 'en', {})).toBe('fr');
    expect(resolveUiLang('BW', 'fr', {})).toBe('en');
    expect(resolveUiLang('AO', 'fr', {})).toBe('pt');
    expect(resolveUiLang('EG', null, null)).toBe('ar');
  });
  it('la langue choisie pour un pays est gardée pour ce pays seulement', () => {
    expect(resolveUiLang('BW', 'en', { BW: 'fr' })).toBe('fr');
    expect(resolveUiLang('AO', 'fr', { AO: 'ar' })).toBe('ar');
    expect(resolveUiLang('NG', 'fr', { BW: 'fr' })).toBe('en');
  });
  it('sans pays : dernier choix, sinon français', () => {
    expect(resolveUiLang(undefined, 'es', null)).toBe('es');
    expect(resolveUiLang(undefined, null, null)).toBe('fr');
  });
});

describe('rappels fiscaux', () => {
  it('rappel à 15, 7 puis 1 jour, jamais après l’échéance', () => {
    expect(reminderStep(16)).toBeUndefined();
    expect(reminderStep(15)).toBe(15);
    expect(reminderStep(10)).toBe(15);
    expect(reminderStep(7)).toBe(7);
    expect(reminderStep(3)).toBe(7);
    expect(reminderStep(1)).toBe(1);
    expect(reminderStep(0)).toBe(1);
    expect(reminderStep(-1)).toBeUndefined();
  });
});
