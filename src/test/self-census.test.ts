import { describe, expect, it } from 'vitest';
import { normalizeSelfCensus, orientSelfCensus, reminderDue, selfCensusError, waCensusAnswer, censusDemographics, type WaCensus } from '@/one/selfCensus';

const base = { firstName: 'Awa', activity: 'vente de pagnes', commune: 'Abobo', since: 'Y1_3', income: 'LT50', helpers: 0, hasIdCard: true, consentInfo: true };
describe('auto-recensement PNRI', () => {
  it('refuse sans accord d’information', () => { expect(selfCensusError(normalizeSelfCensus({ ...base, consentInfo: false }))).toMatch(/accepte/); });
  it('petite activité → entreprenant proposé en premier', () => { expect(orientSelfCensus(normalizeSelfCensus(base)).paths[0]).toBe('ENTREPRENANT'); });
  it('métier réglementé → autorité en premier', () => { expect(orientSelfCensus(normalizeSelfCensus({ ...base, activity: 'pharmacie', income: 'GT500' })).paths[0]).toBe('AUTHORITY'); });
  it('activité plus grande → création au guichet', () => { expect(orientSelfCensus(normalizeSelfCensus({ ...base, income: 'GT500', helpers: 5 })).paths[0]).toBe('FORMALIZE'); });
  it('rappels : seulement avec un oui, 3 au plus, à J7', () => {
    const r = { consentReminders: true, status: 'SELF_DECLARED', createdAt: '2026-12-01T00:00:00Z', remindersSent: 0 };
    expect(reminderDue(r, new Date('2026-12-07T00:00:00Z'))).toBe(false);
    expect(reminderDue(r, new Date('2026-12-08T00:00:00Z'))).toBe(true);
    expect(reminderDue({ ...r, consentReminders: false }, new Date('2027-01-08T00:00:00Z'))).toBe(false);
    expect(reminderDue({ ...r, remindersSent: 3 }, new Date('2027-06-01T00:00:00Z'))).toBe(false);
  });
  it('WhatsApp : parcours complet et refus d’accord', () => {
    let c: WaCensus | null = { i: 0, values: { firstName: 'Awa', activity: 'couture', commune: 'Yopougon' } };
    let last;
    for (const a of ['2', '1', '0', '1', '1', '2', '1', '2', '2']) { if (!c) throw new Error('Parcours terminé trop tôt'); last = waCensusAnswer(c, a); c = last.census; }
    expect(last?.done?.consentShare).toBe(true);
    let d: WaCensus | null = { i: 4, values: {} };
    const no = waCensusAnswer(d, '2'); d = no.census;
    expect(d).toBeNull(); expect(no.done).toBeUndefined();
  });
});

describe('questions démographiques facultatives', () => {
  it('recense sans réponse ni accord démographique', () => {
    const v = normalizeSelfCensus(base);
    expect(selfCensusError(v)).toBe('');
    expect(v.consentDemographics).toBe(false);
    expect(v.sex).toBe(''); expect(v.ageBand).toBe('');
  });
  it('efface sexe et âge sans oui explicite, même si la fiche est partagée', () => {
    for (const consentDemographics of [false, undefined, 'true', 1]) {
      const v = normalizeSelfCensus({ ...base, consentShare: true, consentDemographics, sex: 'FEMALE', ageBand: 'A25_34' });
      expect(v.sex).toBe(''); expect(v.ageBand).toBe('');
    }
  });
  it('accepte une seule réponse ou aucune après accord', () => {
    for (const answers of [{}, { sex: 'FEMALE' }, { ageBand: 'A25_34' }]) {
      expect(selfCensusError(normalizeSelfCensus({ ...base, ...answers, consentDemographics: true }))).toBe('');
    }
  });
  it('rejette les catégories inventées et les dates de naissance', () => {
    expect(selfCensusError(normalizeSelfCensus({ ...base, consentDemographics: true, sex: 'inventé' }))).not.toBe('');
    expect(selfCensusError(normalizeSelfCensus({ ...base, consentDemographics: true, ageBand: '1990-12-01' }))).not.toBe('');
  });
  it('les réponses ne changent jamais l’orientation', () => {
    expect(orientSelfCensus(normalizeSelfCensus({ ...base, consentDemographics: true, sex: 'FEMALE', ageBand: 'LT18' })))
      .toEqual(orientSelfCensus(normalizeSelfCensus(base)));
  });
  it('compte seulement les réponses consenties, sans identité ni croisement', () => {
    const stats = censusDemographics([
      { consent_demographics: true, sex: 'FEMALE', age_band: 'A25_34' },
      { consent_demographics: true, sex: 'MALE', age_band: null },
      { consent_demographics: false, sex: 'FEMALE', age_band: 'A25_34' },
      { consent_demographics: true, sex: null, age_band: 'A18_24' },
    ]);
    expect(stats.consented).toBe(3);
    expect(stats.bySex).toEqual([['Femme', 1], ['Homme', 1], ['Autre', 0]]);
    expect(stats.byAge.find(([name]) => name === '25 à 34 ans')?.[1]).toBe(1);
    expect(stats.sexUnanswered).toBe(2); expect(stats.ageUnanswered).toBe(2);
    expect(Object.keys(stats).sort()).toEqual(['ageUnanswered', 'byAge', 'bySex', 'consented', 'sexUnanswered']);
  });
  it('WhatsApp : oui, deux réponses puis enregistrement', () => {
    let c: WaCensus | null = { i: 7, values: { ...base, consentShare: false } };
    let result;
    for (const answer of ['1', '1', '3']) {
      if (!c) throw new Error('Fin prématurée'); result = waCensusAnswer(c, answer); c = result.census;
    }
    expect(result?.done?.sex).toBe('FEMALE'); expect(result?.done?.ageBand).toBe('A25_34');
    expect(result?.done?.consentDemographics).toBe(true); expect(c).toBeNull();
  });
  it('WhatsApp : refuser l’accord saute les deux questions et efface les réponses précédentes', () => {
    const result = waCensusAnswer({ i: 7, values: { ...base, sex: 'FEMALE', ageBand: 'A25_34' } }, '2');
    expect(result.census).toBeNull(); expect(result.done?.sex).toBe(''); expect(result.done?.ageBand).toBe('');
    expect(result.done?.consentDemographics).toBe(false);
  });
  it('WhatsApp : préférer ne pas répondre reste possible pour chaque question', () => {
    const sex = waCensusAnswer({ i: 8, values: { ...base, consentDemographics: true } }, '4');
    if (!sex.census) throw new Error('Question âge absente');
    const age = waCensusAnswer(sex.census, '7');
    expect(age.done?.sex).toBe(''); expect(age.done?.ageBand).toBe('');
  });
});

import { INCOME_BANDS as BANDS, SINCE_CHOICES as SINCE, UNKNOWN_NOTE, waCensusAnswer as wa, selfCensusError as censusErr } from '@/one/selfCensus';
describe('« Je ne sais pas » au recensement (GUDE UX-03, PF02.02)', () => {
  it('est proposé pour l’ancienneté et le revenu, et accepté', () => {
    expect(SINCE.at(-1)).toEqual({ id: 'UNKNOWN', label: 'Je ne sais pas' });
    expect(BANDS.at(-1)).toEqual({ id: 'UNKNOWN', label: 'Je ne sais pas' });
    expect(censusErr(normalizeSelfCensus({ ...base, since: 'UNKNOWN', income: 'UNKNOWN' }))).toBe('');
  });
  it('ne devine rien : pas de statut d’entreprenant d’office, réponse à préciser', () => {
    const o = orientSelfCensus(normalizeSelfCensus({ ...base, income: 'UNKNOWN' }));
    expect(o.toClarify).toBe(true);
    expect(o.paths[0]).not.toBe('ENTREPRENANT');
    expect(orientSelfCensus(normalizeSelfCensus(base)).toClarify).toBe(false);
  });
  it('WhatsApp : 4 puis 5 valent « Je ne sais pas » et la réponse finale le dit', () => {
    let c = { i: 0, values: { firstName: 'Awa', activity: 'vente de pagnes', commune: 'Abobo' } as Record<string, unknown> };
    let last = '';
    for (const a of ['4', '5', '0', '1', '1', '2', '2', '2']) { const r = wa(c, a); last = r.reply; if (r.census) c = r.census; if (r.done) { expect(r.done.since).toBe('UNKNOWN'); expect(r.done.income).toBe('UNKNOWN'); } }
    expect(last).toContain(UNKNOWN_NOTE);
  });
});

describe('réponses inconnues : aides et CNI', () => {
  it('accepte les aides inconnues sans les confondre avec zéro ni proposer entreprenant d’office', () => {
    const v = normalizeSelfCensus({ ...base, helpers: 'UNKNOWN' });
    expect(v.helpers).toBe('UNKNOWN');
    expect(censusErr(v)).toBe('');
    expect(orientSelfCensus(v).paths).not.toContain('ENTREPRENANT');
    expect(orientSelfCensus(v).toClarify).toBe(true);
  });
  it('accepte la CNI inconnue sans la transformer en oui ou non', () => {
    const v = normalizeSelfCensus({ ...base, hasIdCard: 'UNKNOWN' });
    expect(v.hasIdCard).toBe('UNKNOWN');
    expect(censusErr(v)).toBe('');
    expect(orientSelfCensus(v).toClarify).toBe(true);
    expect(orientSelfCensus(v).note).not.toContain('Prépare ta CNI');
    expect(normalizeSelfCensus({ ...base, hasIdCard: false }).hasIdCard).toBe(false);
    expect(normalizeSelfCensus(base).hasIdCard).toBe(true);
  });
  it('WhatsApp conserve les deux réponses et ne change pas les accords', () => {
    let c: WaCensus | null = { i: 0, values: { firstName: 'Awa', activity: 'vente de pagnes', commune: 'Abobo' } };
    let last;
    for (const a of ['2', '1', 'Je ne sais pas', '3', '1', '2', '2', '2']) {
      if (!c) throw new Error('Fin prématurée');
      last = wa(c, a); c = last.census;
    }
    expect(last?.done?.helpers).toBe('UNKNOWN');
    expect(last?.done?.hasIdCard).toBe('UNKNOWN');
    expect(last?.done?.consentReminders).toBe(false);
    expect(last?.reply).toContain(UNKNOWN_NOTE);
    expect(wa({ i: 4, values: {} }, 'Je ne sais pas').census?.i).toBe(4);
    expect(wa({ i: 3, values: {} }, 'Je ne sais pas').census?.values['hasIdCard']).toBe('UNKNOWN');
  });
  it('WhatsApp garde 3 comme nombre d’aides et refuse un nombre négatif ou ambigu', () => {
    expect(wa({ i: 2, values: {} }, '3').census?.values['helpers']).toBe(3);
    for (const a of ['-1', '1.5', '501', 'environ 2']) expect(wa({ i: 2, values: {} }, a).census?.i).toBe(2);
  });
});

import { callbackTask, CALLBACK_SHARE_HINT } from '@/one/selfCensus';
import { markCensusCallback } from '@/one/selfCensus.server';
describe('tâche de rappel du guichet après « Je ne sais pas »', () => {
  const row = { answers: { since: 'UNKNOWN', income: 'LT50', helpers: 0, hasIdCard: 'UNKNOWN' }, orientation: { toClarify: true }, consentShare: true, status: 'SELF_DECLARED' };
  it('crée la tâche avec les questions à préciser, seulement si la personne a accepté le partage', () => {
    expect(callbackTask(row)).toEqual(['Depuis quand', 'Carte d’identité']);
    expect(callbackTask({ ...row, consentShare: false })).toBeNull();
  });
  it('aucune tâche sans réponse inconnue, une fois le rappel noté, ou quand la fiche a avancé', () => {
    expect(callbackTask({ ...row, answers: { since: 'Y1_3', income: 'LT50', helpers: 0, hasIdCard: true } })).toBeNull();
    expect(callbackTask({ ...row, orientation: { toClarify: true, callbackDoneAt: '2026-12-21T07:00:00Z' } })).toBeNull();
    expect(callbackTask({ ...row, status: 'DESK_CONFIRMED' })).toBeNull();
  });
  it('sur WhatsApp, sans accord de partage, la personne lit comment être rappelée', () => {
    const run = (share: string) => { let c: WaCensus | null = { i: 0, values: { firstName: 'Awa', activity: 'vente de pagnes', commune: 'Abobo' } }; let last = '';
      for (const a of ['4', '1', '0', '1', '1', '2', share, '2']) { if (!c) throw new Error('Fin prématurée'); const r = wa(c, a); c = r.census; last = r.reply; }
      return last; };
    const last = run('2');
    expect(run('1')).not.toContain(CALLBACK_SHARE_HINT);
    expect(last).toContain(CALLBACK_SHARE_HINT);
  });
  const db = (data: unknown, updated = 1) => { const calls: unknown[] = []; const chain: any = { select: () => chain, eq: () => chain, maybeSingle: async () => ({ data, error: null }), update: (r: unknown) => { calls.push(r); return chain; }, then: (ok: (v: unknown) => void) => ok({ data: Array(updated).fill({ id: 'x' }), error: null }) }; return { db: { from: () => chain } as any, calls }; };
  const stored = { id: 'x', answers: row.answers, orientation: { toClarify: true, labels: ['A'] }, consent_share: true, status: 'SELF_DECLARED', updated_at: 't' };
  it('note le rappel avec la date et le conseiller, sans toucher au reste', async () => {
    const f = db(stored);
    expect(await markCensusCallback(f.db, 'x', 'agent', new Date('2026-12-21T07:00:00Z'))).toBe('OK');
    expect(f.calls).toEqual([{ orientation: { toClarify: true, labels: ['A'], callbackDoneAt: '2026-12-21T07:00:00.000Z', callbackBy: 'agent' } }]);
  });
  it('refuse une fiche non partagée, absente, ou modifiée entre-temps', async () => {
    const closed = db({ ...stored, consent_share: false });
    expect(await markCensusCallback(closed.db, 'x', 'agent')).toBe('NO_TASK'); expect(closed.calls).toEqual([]);
    expect(await markCensusCallback(db(null).db, 'x', 'agent')).toBe('NOT_FOUND');
    expect(await markCensusCallback(db(stored, 0).db, 'x', 'agent')).toBe('CHANGED');
  });
});

import { callbackContact, CALLBACK_PHONE_ERROR } from '@/one/selfCensus';
import { saveSelfCensus as save } from '@/one/selfCensus.server';
describe('accord séparé pour être rappelé', () => {
  it('sans accord de partage, l’accord de rappel et le numéro sont écartés', () => {
    const v = normalizeSelfCensus({ ...base, consentShare: false, consentCallback: true, callbackPhone: '+225 07 00 00 00 00' });
    expect(v.consentCallback).toBe(false); expect(v.callbackPhone).toBe('');
  });
  it('le contact n’existe qu’avec le oui : numéro écrit, ou numéro WhatsApp de la conversation', () => {
    const yes = normalizeSelfCensus({ ...base, consentShare: true, consentCallback: true, callbackPhone: '+225 07 00 00 00 00' });
    expect(callbackContact(yes, null)).toBe('+2250700000000');
    expect(callbackContact({ consentCallback: true, callbackPhone: '' }, '2250700000000')).toBe('+2250700000000');
    expect(callbackContact({ consentCallback: false, callbackPhone: '' }, '2250700000000')).toBeNull();
    expect(callbackContact({ consentCallback: true, callbackPhone: '' }, null)).toBeNull();
    expect(censusErr(normalizeSelfCensus({ ...base, consentShare: true, consentCallback: true, callbackPhone: '123' }))).toBe(CALLBACK_PHONE_ERROR);
  });
  const db = () => { let stored: any = {}; const chain: any = { select: () => chain, eq: () => chain, is: () => chain, maybeSingle: async () => ({ data: null, error: null }), insert: async (r: unknown) => { stored = r; return { error: null }; } }; return { db: { from: () => chain } as any, row: () => stored }; };
  it('le numéro est gardé avec la date du oui, et jamais sans le oui', async () => {
    const a = db(); await save(a.db, { userId: 'u', waId: null }, normalizeSelfCensus({ ...base, consentShare: true, consentCallback: true, callbackPhone: '0700000000' }), 'WEB');
    expect(a.row().answers).toMatchObject({ consentCallback: true, callbackPhone: '0700000000' }); expect(Number.isFinite(Date.parse(a.row().answers.callbackConsentAt))).toBe(true);
    const b = db(); await save(b.db, { userId: 'u', waId: null }, normalizeSelfCensus({ ...base, consentShare: true }), 'WEB');
    expect(b.row().answers).not.toHaveProperty('callbackPhone'); expect(b.row().answers).not.toHaveProperty('consentCallback');
    const c = db(); await save(c.db, { userId: null, waId: '2250700000000' }, normalizeSelfCensus({ ...base, consentShare: true, consentCallback: true }), 'WHATSAPP');
    expect(c.row().answers.callbackPhone).toBe('+2250700000000');
    const linked = db(); await save(linked.db, { userId: 'u', waId: '2250700000000' }, normalizeSelfCensus({ ...base, consentShare: true, consentCallback: true }), 'WHATSAPP');
    expect(linked.row().answers.callbackPhone).toBe('+2250700000000');
    await expect(save(db().db, { userId: 'u', waId: null }, normalizeSelfCensus({ ...base, consentShare: true, consentCallback: true }), 'WEB')).rejects.toThrow(CALLBACK_PHONE_ERROR);
  });
  it('WhatsApp pose la question du rappel seulement après un oui au partage', () => {
    const run = (share: string, extra: string[]) => { let c: WaCensus | null = { i: 0, values: { firstName: 'Awa', activity: 'vente de pagnes', commune: 'Abobo' } }; let r: ReturnType<typeof wa> | undefined;
      for (const a of ['4', '1', '0', '1', '1', '2', share, '2', ...extra]) { if (!c) throw new Error('Fin prématurée'); r = wa(c, a); c = r.census; } return r; };
    expect(run('2', [])?.done?.consentCallback).toBe(false);
    expect(run('1', [])?.done).toBeUndefined();
    expect(run('1', [])?.reply).toContain('rappelé sur ce numéro WhatsApp');
    expect(run('1', ['1'])?.done?.consentCallback).toBe(true);
    expect(run('1', ['2'])?.done?.consentCallback).toBe(false);
  });
});
