import { describe, expect, it, vi } from 'vitest';
import { normalizeSelfCensus, maskDemographics } from '@/one/selfCensus';
import { saveSelfCensus } from '@/one/selfCensus.server';

const input = { firstName: 'TEST', activity: 'activité fictive', commune: 'TEST', since: 'Y1_3', income: 'LT50', helpers: 0, hasIdCard: false, consentInfo: true, consentShare: true, consentDemographics: false, sex: '', ageBand: '' };

describe('recensement : envoi simultané et petits groupes', () => {
  it('un second envoi simultané (site + WhatsApp) met à jour la même fiche au lieu d’échouer', async () => {
    const chain: any = {
      select: vi.fn(() => chain), eq: vi.fn(() => chain), is: vi.fn(() => chain),
      maybeSingle: vi.fn(async () => ({ data: null, error: null })),
      insert: vi.fn(async () => ({ error: { code: '23505' } })),
      update: vi.fn(() => chain),
      then: (resolve: (v: unknown) => void) => resolve({ error: null }),
    };
    const db: any = { from: vi.fn(() => chain) };
    await expect(saveSelfCensus(db, { userId: 'test', waId: null }, normalizeSelfCensus(input as never), 'WHATSAPP')).resolves.toBeUndefined();
    expect(chain.update).toHaveBeenCalledTimes(1);
    expect(chain.eq).toHaveBeenCalledWith('user_id', 'test');
  });
  it('les groupes sexe/âge de moins de 10 personnes ne sont jamais affichés seuls', () => {
    const d = maskDemographics({ consented: 27, bySex: [['Femme', 20], ['Homme', 7]], byAge: [['18 à 24 ans', 4], ['25 à 34 ans', 8], ['35 à 44 ans', 15]], sexUnanswered: 0, ageUnanswered: 0 });
    expect(d.bySex).toEqual([['Autres (petits groupes)', 27]]); // 27 accords affichés à côté : montrer 20 redonnerait 7
    expect(d.byAge).toEqual([['35 à 44 ans', 15], ['Autres (petits groupes)', 12]]);
  });
  it('« Non renseigné » ne permet pas de retrouver une seule personne', () => {
    const d = maskDemographics({ consented: 21, bySex: [['Femme', 20]], byAge: [['25 à 34 ans', 21]], sexUnanswered: 1, ageUnanswered: 0 });
    expect(d.bySex).toEqual([['Autres (petits groupes)', 21]]);
    expect(d.sexUnanswered).toBeNull();
    expect(d.byAge).toEqual([['25 à 34 ans', 21]]);
    expect(maskDemographics({ consented: 4, bySex: [['Femme', 4]], byAge: [], sexUnanswered: 0, ageUnanswered: 4 }).consented).toBeNull();
  });
});
