import { describe, expect, it } from 'vitest';
import { canAskAgain, cardLast4, decisionError, effectiveStatus, normalizeYouthReading, youthDiscount, youthOcrOutcome } from '@/one/youthCard';
import { professionTabs } from '@/one/partnerAccess';
import { CI_ONLY_PROFESSIONS } from '@/one/partnerProfessions';

describe('Carte Jeunes CIV', () => {
  it('50 % sur tous les services payables, à chaque paiement (décision du 19 déc. 2026)', () => {
    expect(youthDiscount(20000, 'FORMALISATION')).toBe(10000);
    expect(youthDiscount(35000, 'FORMALISATION')).toBe(17500);
    expect(youthDiscount(5000, 'TPE')).toBe(2500);
    expect(youthDiscount(15000, 'PME')).toBe(7500);
    expect(youthDiscount(50000, 'TPE_AN')).toBe(25000);
    expect(youthDiscount(150000, 'PME_AN')).toBe(75000);
    expect(youthDiscount(20000, 'MODIFICATION')).toBe(10000);
  });
  it('un produit inconnu ou un montant nul ne donne aucune remise', () => { expect(youthDiscount(20000, 'AUTRE')).toBe(0); expect(youthDiscount(0, 'TPE')).toBe(0); });
  it('le calcul serveur applique 50 % sans limite de fois ni de mois', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const files = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql')).sort();
    const last = files.filter(f => /FUNCTION public\.prepare_sankofa_payment/.test(readFileSync(`drizzle/migrations/${f}`, 'utf8'))).pop()!;
    const sql = readFileSync(`drizzle/migrations/${last}`, 'utf8');
    expect(sql).toContain('IF youth_ok THEN youth_pct := 50; END IF;');
    expect(sql).not.toMatch(/youth_pct := (20|25)/);
    expect(sql).toContain("status = 'verified' AND (valid_until IS NULL OR valid_until >= current_date)");
  });
  const read = { readable: true, isYouthCard: true, cardNumber: 'CJ202600AB12', validUntil: '2027-12-31' };
  it('carte reconnue et même numéro : avantage ouvert, date de fin reprise de la carte', () => {
    expect(youthOcrOutcome(read, 'cj-2026-00ab12', '2026-12-19')).toEqual({ ok: true, validUntil: '2027-12-31' });
    expect(youthOcrOutcome({ ...read, validUntil: '' }, 'CJ202600AB12', '2026-12-19')).toEqual({ ok: true, validUntil: null });
  });
  it('photo illisible, autre carte, numéro différent ou carte expirée : refus', () => {
    expect(youthOcrOutcome({ ...read, readable: false }, 'CJ202600AB12', '2026-12-19').ok).toBe(false);
    expect(youthOcrOutcome({ ...read, isYouthCard: false }, 'CJ202600AB12', '2026-12-19').ok).toBe(false);
    expect(youthOcrOutcome(read, 'CJ202600AB13', '2026-12-19').ok).toBe(false);
    expect(youthOcrOutcome({ ...read, cardNumber: '' }, '', '2026-12-19').ok).toBe(false);
    expect(youthOcrOutcome({ ...read, validUntil: '2026-12-18' }, 'CJ202600AB12', '2026-12-19').ok).toBe(false);
  });
  it('une lecture mal formée n’ouvre rien', () => {
    expect(normalizeYouthReading({ readable: 'oui', isYouthCard: 1, cardNumber: 42, validUntil: '31/12/2027' })).toEqual({ readable: false, isYouthCard: false, cardNumber: '', validUntil: '' });
  });
  it('une carte est validée seulement après contrôle Business Pro et référence', () => {
    expect(decisionError('pending', { to: 'verified', verificationRef: 'BP-001' }, '2026-11-20')).not.toBeNull();
    expect(decisionError('pending', { to: 'verified', verificationRef: 'BP-001', checkedInBusinessPro: true }, '2026-11-20')).toBeNull();
  });
  it('un refus doit donner sa raison', () => expect(decisionError('pending', { to: 'rejected' }, '2026-11-20')).not.toBeNull());
  it('une carte refusée ne peut pas passer directement à vérifiée', () => expect(decisionError('rejected', { to: 'verified', verificationRef: 'BP-1', checkedInBusinessPro: true }, '2026-11-20')).not.toBeNull());
  it('une carte vérifiée dont la date est passée est expirée', () => expect(effectiveStatus('verified', '2026-11-19', '2026-11-20')).toBe('expired'));
  it('5 demandes au plus', () => { expect(canAskAgain('rejected', 4)).toBe(true); expect(canAskAgain('rejected', 5)).toBe(false); });
  it('seuls les 4 derniers caractères sont gardés', () => expect(cardLast4('cj-2026-00ab12')).toBe('AB12'));
  it('l’opérateur Carte Jeunes a son onglet et exerce en Côte d’Ivoire seulement', () => {
    expect(professionTabs('carte_jeunes')).toContain('carte_jeunes');
    expect(CI_ONLY_PROFESSIONS).toContain('carte_jeunes');
  });
});

describe('Carte Jeunes et parrainage', () => {
  it('remise Carte Jeunes au premier paiement du filleul : parrainage clos sans récompense pour le parrain', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const files = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql')).sort();
    const last = files.filter(f => /FUNCTION public\.finalize_sankofa_payment/.test(readFileSync(`drizzle/migrations/${f}`, 'utf8'))).pop()!;
    const sql = readFileSync(`drizzle/migrations/${last}`, 'utf8');
    const youth = sql.indexOf("IF FOUND AND pay.discount_source = 'youth_card' THEN");
    expect(youth).toBeGreaterThan(-1);
    const branch = sql.slice(youth, sql.indexOf('ELSIF FOUND THEN', youth));
    expect(branch).toContain("reward_kind='NONE'");
    expect(branch).not.toContain('FREE_MONTH');
    expect(sql.indexOf("reward_kind='FREE_MONTH'")).toBeGreaterThan(youth);
  });
  it('aucune commission partenaire sur un paiement remisé Carte Jeunes', async () => {
    const { readdirSync, readFileSync } = await import('node:fs');
    const files = readdirSync('drizzle/migrations').filter(f => f.endsWith('.sql')).sort();
    const last = files.filter(f => /FUNCTION public\.finalize_sankofa_payment/.test(readFileSync(`drizzle/migrations/${f}`, 'utf8'))).pop()!;
    const sql = readFileSync(`drizzle/migrations/${last}`, 'utf8');
    const guard = sql.indexOf("AND COALESCE(pay.discount_source,'') <> 'youth_card' THEN");
    expect(guard).toBeGreaterThan(-1);
    expect(guard).toBeLessThan(sql.indexOf('INSERT INTO public.partner_commissions'));
  });
});

// 20 nov. 2026 (Olivier) : un paiement Carte Jeunes en attente plus d'une heure est annulé ; confirmé plus tard = remboursement.
import { readFileSync as readMig } from 'node:fs';
describe('Carte Jeunes : paiement en attente plus d’une heure', () => {
  const sql = readMig('drizzle/migrations/0110_youth_card_cancel_stale_pending.sql', 'utf8');
  it('annule les paiements remisés en attente depuis 1 heure', () => {
    expect(sql).toMatch(/discount_source = 'youth_card' AND status = 'PENDING' AND created_at <= now\(\) - interval '1 hour'/);
    expect(sql).toMatch(/SET status = 'CANCELLED'/);
  });
  it('un paiement annulé confirmé ensuite ne débloque rien : remboursement à faire', () => {
    expect(sql).toMatch(/pay\.status IN \('CANCELLED','REFUND_DUE'\)[\s\S]*?status='REFUND_DUE'[\s\S]*?RETURN true;/);
  });
});

describe('Carte Jeunes · décision du 20 déc. 2026', () => {
  it('remise seulement sur création, abonnements et modification ; jamais sur les autres paiements', async () => {
    const { youthDiscount, YOUTH_PRODUCTS } = await import('@/one/youthCard');
    expect([...YOUTH_PRODUCTS].sort()).toEqual(['FORMALISATION', 'MODIFICATION', 'PME', 'PME_AN', 'TPE', 'TPE_AN']);
    expect(youthDiscount(20000, 'FORMALISATION')).toBe(10000);
    expect(youthDiscount(150000, 'PME_AN')).toBe(75000);
    for (const other of ['UPGRADE', 'EF_SMT', 'EF_SN', 'BOOKING', 'REGIONAL_P1']) expect(youthDiscount(75000, other)).toBe(0);
  });
});
