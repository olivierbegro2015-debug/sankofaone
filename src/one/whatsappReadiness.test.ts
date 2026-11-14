import { describe, expect, it } from 'vitest';
import { WA_SECRET_NAMES, insideServiceWindow, waChecklist, waConnected, waMeDigits, type WaFacts } from './whatsappReadiness';

const all = Object.fromEntries(WA_SECRET_NAMES.map(n => [n, true])) as WaFacts['secrets'];
const livePhone = { ok: true as const, displayNumber: '+225 07 01 96 99 65', verifiedName: 'Sankofa One', platformType: 'CLOUD_API', status: 'CONNECTED', codeVerification: 'VERIFIED', quality: 'GREEN', nameStatus: 'APPROVED' };
const facts = (over: Partial<WaFacts> = {}): WaFacts => ({ mode: 'meta', secrets: all, phone: livePhone, subscribedApps: { ok: true, count: 1 }, templates: { ok: true, list: [] }, webhookChallenge: { ok: true, code: 'OK' }, lastDeliveryAt: null, lastReplyAt: null, authTemplateName: 'sankofa_code', alertTemplateNames: ['sankofa_a_v1'], ...over });

describe('WhatsApp readiness', () => {
  it('is never "connected" from configuration values alone', () => {
    expect(waConnected({ mode: 'meta', secrets: all, phone: null })).toBe(false);
    expect(waConnected({ mode: 'meta', secrets: all, phone: { ok: false, code: 'HTTP_401_190' } })).toBe(false);
  });
  it('requires the number to be live on the Cloud API', () => {
    expect(waConnected({ mode: 'meta', secrets: all, phone: livePhone })).toBe(true);
    expect(waConnected({ mode: 'meta', secrets: all, phone: { ...livePhone, platformType: 'ON_PREMISE' } })).toBe(false);
    expect(waConnected({ mode: 'meta', secrets: all, phone: { ...livePhone, status: 'PENDING' } })).toBe(false);
    expect(waConnected({ mode: 'meta', secrets: { ...all, WHATSAPP_APP_SECRET: false }, phone: livePhone })).toBe(false);
  });
  it('Lovable connection: connected only when the number answers through it', () => {
    const gw = { ...Object.fromEntries(WA_SECRET_NAMES.map(n => [n, false])), WHATSAPP_API_KEY: true } as WaFacts['secrets'];
    expect(waConnected({ mode: 'gateway', secrets: gw, phone: null })).toBe(false);
    expect(waConnected({ mode: 'gateway', secrets: gw, phone: { ok: false, code: 'HTTP_401' } })).toBe(false);
    expect(waConnected({ mode: 'gateway', secrets: gw, phone: livePhone })).toBe(true);
    // Number kept on the WhatsApp Business phone app (coexistence)
    expect(waConnected({ mode: 'gateway', secrets: gw, phone: { ...livePhone, platformType: '', onBusinessApp: true } })).toBe(true);
    expect(waConnected({ mode: 'gateway', secrets: gw, phone: { ...livePhone, platformType: '' } })).toBe(false);
    expect(waConnected({ mode: null, secrets: gw, phone: livePhone })).toBe(false);
  });
  it('Lovable connection: no Meta key is asked for', () => {
    const gw = { ...Object.fromEntries(WA_SECRET_NAMES.map(n => [n, false])), WHATSAPP_API_KEY: true } as WaFacts['secrets'];
    const c = waChecklist(facts({ mode: 'gateway', secrets: gw, subscribedApps: null, webhookChallenge: null }));
    expect(c.find(x => x.id === 'secrets')?.state).toBe('ok');
    expect(c.some(x => x.id === 'subscription' || x.id === 'webhook')).toBe(false);
    expect(JSON.stringify(c)).not.toContain('WHATSAPP_ACCESS_TOKEN');
  });
  it('lists the missing secrets by name', () => {
    const none = Object.fromEntries(WA_SECRET_NAMES.map(n => [n, false])) as WaFacts['secrets'];
    const c = waChecklist(facts({ secrets: none, phone: null, subscribedApps: null, templates: null, webhookChallenge: null }));
    expect(c.find(x => x.id === 'secrets')?.state).toBe('missing');
    expect(c.find(x => x.id === 'secrets')?.detail).toContain('WHATSAPP_ACCESS_TOKEN');
    expect(c.find(x => x.id === 'token')?.state).toBe('waiting');
  });
  it('marks templates approved only when Meta says APPROVED', () => {
    const pending = waChecklist(facts({ templates: { ok: true, list: [{ name: 'sankofa_code', status: 'PENDING', language: 'fr' }] } }));
    expect(pending.find(x => x.id === 'tpl_auth')?.state).toBe('waiting');
    const ok = waChecklist(facts({ templates: { ok: true, list: [{ name: 'sankofa_code', status: 'APPROVED', language: 'fr' }] } }));
    expect(ok.find(x => x.id === 'tpl_auth')?.state).toBe('ok');
  });
  it('opens free-form sending only within 24 hours of the last customer message', () => {
    const now = Date.parse('2026-11-13T12:00:00Z');
    expect(insideServiceWindow('2026-11-13T00:00:01Z', now)).toBe(true);
    expect(insideServiceWindow('2026-11-12T11:59:59Z', now)).toBe(false);
    expect(insideServiceWindow(null, now)).toBe(false);
  });
  it('builds wa.me digits without the plus sign', () => {
    expect(waMeDigits('+225 07 01 96 99 65')).toBe('2250701969965');
    expect(waMeDigits('abc')).toBe('');
  });
});
