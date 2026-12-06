import { describe, it, expect } from 'vitest';
import { chargeNotice } from '@/one/countryPresentation';

describe('montant réellement demandé hors zone FCFA', () => {
  it('aucun avertissement en zone FCFA', () => {
    expect(chargeNotice('CI', 5000, 'fr', null)).toBeNull();
  });
  it('hors zone FCFA, annonce le montant et la devise réellement prélevés', () => {
    const n = chargeNotice('GH', 5000, 'fr', null)!;
    expect(n).toContain('XOF');
    expect(n).toMatch(/5\s000/);
  });
});

import { chargeNoticeLocalOnly } from '@/one/countryPresentation';
describe('WhatsApp hors zone FCFA', () => {
  it('ne mentionne jamais le FCFA', () => {
    const n = chargeNoticeLocalOnly('GH', 5000, 'fr', null)!;
    expect(n).not.toMatch(/FCFA|XOF/);
  });
});
