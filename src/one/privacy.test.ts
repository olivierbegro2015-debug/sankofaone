import { describe, expect, it } from 'vitest';
import { CONSENTS, DATA_REGISTER, isConsentPurpose, redactExport } from './privacy';

describe('privacy rules', () => {
  it('offers only the four optional consents', () => {
    expect(CONSENTS.map(c => c.id)).toEqual(['marketing_email', 'whatsapp_updates', 'product_research', 'personalization']);
    expect(isConsentPurpose('analytics')).toBe(false);
  });
  it('keeps accounting records 10 years (OHADA AUDCIF art. 24) and the security journal 12 months', () => {
    expect(DATA_REGISTER.find(r => r.data === 'Paiements')?.retention).toContain('10 ans');
    expect(DATA_REGISTER.find(r => r.data.startsWith('Journal de sécurité'))?.retention).toBe('12 mois');
  });
  it('removes hashes, tokens and storage paths from exports, at any depth', () => {
    const out = redactExport({ a: 1, token_hash: 'x', nested: [{ code_hash: 'y', storage_path: 'p', ip_hash: 'z', name: 'ok', provider_payload: {} }] });
    expect(out).toEqual({ a: 1, nested: [{ name: 'ok' }] });
  });
});
