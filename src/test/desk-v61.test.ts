// Guichet numérique V6.1 (cahier GUDE-PME) : rôles et périmètres, recensement, orientation, doublons,
// 16 étapes, frais (4 modes, pas de double paiement) et concordance des chiffres du tableau de bord.
import { describe, expect, it } from 'vitest';
import { canReceive, deskCan, inScope, placeFromUnit, roleUnitError, scopeFor } from '@/one/desk/roles';
import { censusError, duplicateReasons, nameKey, orientationError, orientationFor, phoneKey, proposeSituation, textKey } from '@/one/desk/census';
import { flowActionAllowed, flowStatus, withMilestone, type FlowFacts } from '@/one/desk/flow';
import { chargesFor, defaultTariff, entrepreneurDue, tariffError } from '@/one/desk/tariff';
import { deskIndicators, type StatRow } from '@/one/desk/stats';

const base: FlowFacts = { diagnosedAt: null, orientationValidatedAt: null, dossierOpened: false, record: null, signedScan: false, entrepreneurDue: 0, instructionAt: null, complementOpen: false, refusalAt: null, delivered: false, followupStartedAt: null };
const okCensus = { usualName: 'Maman Awa', city: 'Abidjan', commune: 'Adjamé', language: 'Dioula', channel: 'DESK', trade: 'Vente de pagnes', sector: 'COMMERCE', existing: true, workers: 2, partners: 'ALONE', hasRccm: false, hasDfe: false, needsLicense: false, need: 'FORMALIZATION', infoGiven: true };

describe('rôles et périmètres', () => {
  it('seul le contrôleur juridique peut valider un dossier', () => {
    expect(deskCan('LEGAL_REVIEWER', 'legal.review')).toBe(true);
    expect(deskCan('NATIONAL_ADMIN', 'legal.review')).toBe(false);
    expect(deskCan('INTAKE_AGENT', 'legal.review')).toBe(false);
  });
  it('un agent de recensement n’enregistre pas de paiement ; l’agent financier oui', () => {
    expect(deskCan('INTAKE_AGENT', 'payment.record')).toBe(false);
    expect(deskCan('FINANCE_OFFICER', 'payment.record')).toBe(true);
  });
  it('l’auditeur lit et exporte sans recenser ni suivre de dossier', () => {
    expect(deskCan('AUDITOR', 'export')).toBe(true);
    expect(deskCan('AUDITOR', 'census.create')).toBe(false);
    expect(deskCan('AUDITOR', 'dossier.hold')).toBe(false);
  });
  it('a manager or supervisor without region or site sees only their own dossiers', () => {
    for (const role of ['REGIONAL_MANAGER', 'SITE_MANAGER', 'FIELD_SUPERVISOR'] as const) expect(scopeFor({ role, userId: 'u1', unit: null })).toEqual({ kind: 'OWN', userId: 'u1' });
    expect(scopeFor({ role: 'AUDITOR', userId: 'u1', unit: null })).toEqual({ kind: 'ALL' });
  });
  it('un responsable régional voit seulement sa région', () => {
    const s = scopeFor({ role: 'REGIONAL_MANAGER', userId: 'u1', unit: { id: 'r1', kind: 'REGION' } });
    expect(inScope(s, { regionId: 'r1', siteId: null, agentUserId: 'x' })).toBe(true);
    expect(inScope(s, { regionId: 'r2', siteId: null, agentUserId: 'x' })).toBe(false);
  });
  it('un agent de recensement voit seulement ses propres dossiers', () => {
    const s = scopeFor({ role: 'INTAKE_AGENT', userId: 'u1', unit: { id: 'r1', kind: 'REGION' } });
    expect(inScope(s, { regionId: 'r1', siteId: null, agentUserId: 'u2' })).toBe(false);
    expect(inScope(s, { regionId: 'r9', siteId: null, agentUserId: 'u1' })).toBe(true);
  });
  it('un responsable de site doit être rattaché à un site', () => {
    expect(roleUnitError('SITE_MANAGER', null)).not.toBe('');
    expect(roleUnitError('SITE_MANAGER', { kind: 'REGION', active: true })).not.toBe('');
    expect(roleUnitError('SITE_MANAGER', { kind: 'SITE', active: true })).toBe('');
  });
  it('un site hérite de sa région', () => expect(placeFromUnit({ id: 's1', kind: 'SITE', parentId: 'r1' })).toEqual({ regionId: 'r1', siteId: 's1' }));
  it('on ne confie pas un dossier à quelqu’un hors de son périmètre ou qui ne suit pas de dossiers', () => {
    expect(canReceive({ role: 'INTAKE_AGENT', unit: { id: 's1', kind: 'SITE' } }, { regionId: 'r1', siteId: 's2' })).toBe(false);
    expect(canReceive({ role: 'LEGAL_REVIEWER', unit: null }, { regionId: null, siteId: null })).toBe(false);
    expect(canReceive({ role: 'INTAKE_AGENT', unit: { id: 's1', kind: 'SITE' } }, { regionId: 'r1', siteId: 's1' })).toBe(true);
  });
});

describe('recensement', () => {
  it('un entrepreneur se recense sans RCCM ni paiement, avec seulement son nom d’usage', () => expect(censusError(okCensus, '2026-11-15')).toBe(''));
  it('l’information de l’entrepreneur est obligatoire', () => expect(censusError({ ...okCensus, infoGiven: false }, '2026-11-15')).not.toBe(''));
  it('pas de date de début dans le futur', () => expect(censusError({ ...okCensus, startedOn: '2027-01' }, '2026-11-15')).not.toBe(''));
});

describe('orientation (5 situations)', () => {
  it('avec un RCCM, l’entreprise existe déjà', () => expect(proposeSituation({ ...okCensus, hasRccm: true }, true)).toBe('REGISTERED'));
  it('une pharmacie demande un agrément', () => expect(proposeSituation({ ...okCensus, trade: 'Pharmacie de quartier' }, true)).toBe('LICENSED'));
  it('un projet qui n’a pas commencé reste un projet', () => expect(proposeSituation({ ...okCensus, existing: false }, true)).toBe('PROJECT'));
  it('seul, 5 personnes au plus, très petit chiffre, pays OHADA : entreprenant', () => expect(proposeSituation({ ...okCensus, revenueBand: 'VERY_SMALL' }, true)).toBe('ENTREPRENANT'));
  it('hors OHADA, jamais le statut d’entreprenant', () => expect(proposeSituation(okCensus, false)).toBe('INFORMAL'));
  it('en Côte d’Ivoire, l’entreprenant passe par e-Entreprenant ; ailleurs par le registre du pays', () => {
    expect(orientationFor('ENTREPRENANT', okCensus, { code: 'CI', ohada: true, authority: 'X' }).steps.join(' ')).toContain('e-Entreprenant');
    expect(orientationFor('ENTREPRENANT', okCensus, { code: 'SN', ohada: true, authority: 'X' }).steps.join(' ')).not.toContain('e-Entreprenant');
  });
  it('l’orientation n’invente aucun montant', () => expect(/\d/.test(orientationFor('INFORMAL', okCensus, { code: 'CI', ohada: true, authority: 'X' }).cost)).toBe(false));
  it('créer l’entreprise demande une forme ; une entreprise déjà immatriculée se rattache seulement', () => {
    expect(orientationError('INFORMAL', 'FORMALIZE', '')).not.toBe('');
    expect(orientationError('INFORMAL', 'FORMALIZE', 'SARLU')).toBe('');
    expect(orientationError('REGISTERED', 'FORMALIZE', 'SARLU')).not.toBe('');
  });
});

describe('doublons', () => {
  it('même téléphone (indicatif différent) = doublon possible', () => expect(phoneKey('+225 07 01 02 03 04')).toBe(phoneKey('0701020304')));
  it('même nom à une lettre près dans la même commune = doublon possible', () => {
    const a = { phoneKey: null, nameKey: nameKey({ firstName: 'Awa', lastName: 'Koné' }), communeKey: textKey('Adjamé') };
    const b = { phoneKey: null, nameKey: nameKey({ firstName: 'Awa', lastName: 'Kone' }), communeKey: textKey('adjame') };
    expect(duplicateReasons(a, b)).toEqual(['NAME']);
  });
  it('même nom dans une autre commune ≠ doublon', () => {
    const k = nameKey({ firstName: 'Awa', lastName: 'Koné' });
    expect(duplicateReasons({ phoneKey: null, nameKey: k, communeKey: 'adjame' }, { phoneKey: null, nameKey: k, communeKey: 'yopougon' })).toEqual([]);
  });
});

describe('16 étapes', () => {
  it('« immatriculé » seulement après la preuve officielle', () => {
    expect(flowStatus({ ...base, dossierOpened: true, record: { status: 'DEPOSIT_REPORTED', complete: true }, instructionAt: '2026-11-01' }).status).toBe('EN_INSTRUCTION');
    expect(flowStatus({ ...base, dossierOpened: true, record: { status: 'OFFICIAL_PROOF_RECORDED', complete: true } }).status).toBe('IMMATRICULATION_CONFIRMEE');
  });
  it('pas de dépôt sans actes signés ni paiement de la part de l’entrepreneur', () => {
    const r = flowStatus({ ...base, dossierOpened: true, record: { status: 'APPROVED', complete: true }, entrepreneurDue: 20_000 });
    expect(r.status).toBe('ACTES_A_SIGNER');
    expect(r.blockers).toEqual(['SIGNATURE', 'PAYMENT']);
    expect(flowStatus({ ...base, dossierOpened: true, record: { status: 'APPROVED', complete: true }, signedScan: true }).status).toBe('PRET_A_DEPOT');
  });
  it('un refus officiel est une étape à part', () => expect(flowStatus({ ...base, record: { status: 'DEPOSIT_REPORTED', complete: true }, refusalAt: '2026-11-02' }).status).toBe('REFUS_OFFICIEL'));
  it('la première date de chaque étape ne bouge plus', () => expect(withMilestone({ DIAGNOSTIC: '2026-11-01' }, 'DIAGNOSTIC', '2026-11-09')).toEqual({ DIAGNOSTIC: '2026-11-01' }));
  it('on ouvre un dossier de création seulement sur le parcours « créer l’entreprise »', () => {
    expect(flowActionAllowed('open', 'ORIENTATION_VALIDEE', false, 'PREPARE')).toBe(false);
    expect(flowActionAllowed('open', 'ORIENTATION_VALIDEE', false, 'FORMALIZE')).toBe(true);
  });
  it('les documents se remettent seulement après l’immatriculation confirmée', () => {
    expect(flowActionAllowed('delivered', 'EN_INSTRUCTION', false)).toBe(false);
    expect(flowActionAllowed('delivered', 'IMMATRICULATION_CONFIRMEE', false)).toBe(true);
  });
  it('un dossier arrêté ne bouge plus jusqu’à sa reprise', () => {
    expect(flowActionAllowed('diagnose', 'RECENSE', true)).toBe(false);
    expect(flowActionAllowed('resume', 'RECENSE', true)).toBe(true);
  });
});

describe('frais du guichet', () => {
  it('sans convention validée, l’entrepreneur paie 20 000 FCFA', () => expect(chargesFor(defaultTariff())).toEqual([{ type: 'SERVICE', payer: 'ENTREPRENEUR', amount: 20_000, status: 'DUE' }]));
  it('quand l’agence paie, l’entrepreneur ne doit rien', () => {
    const c = chargesFor({ mode: 'AGENCY', lines: [{ type: 'SERVICE', amount: 20_000, agency: 20_000, waived: 0 }] });
    expect(entrepreneurDue(c.map(x => ({ ...x })))).toBe(0);
    expect(c).toEqual([{ type: 'SERVICE', payer: 'AGENCY', amount: 20_000, status: 'DUE' }]);
  });
  it('financement mixte : chacun paie sa part', () => expect(chargesFor({ mode: 'MIXED', lines: [{ type: 'SERVICE', amount: 20_000, agency: 15_000, waived: 0 }] }).map(c => [c.payer, c.amount])).toEqual([['ENTREPRENEUR', 5_000], ['AGENCY', 15_000]]));
  it('une grille sans honoraires SANKOFA ONE est refusée', () => expect(tariffError({ mode: 'ENTREPRENEUR', lines: [{ type: 'DOCUMENTS', amount: 5_000, agency: 0, waived: 0 }] })).not.toBe(''));
  it('la part de l’agence ne dépasse jamais le montant', () => expect(tariffError({ mode: 'MIXED', lines: [{ type: 'SERVICE', amount: 20_000, agency: 25_000, waived: 0 }] })).not.toBe(''));
  it('seule la gratuité exonère, et en entier', () => {
    expect(tariffError({ mode: 'ENTREPRENEUR', lines: [{ type: 'SERVICE', amount: 20_000, agency: 0, waived: 20_000 }] })).not.toBe('');
    expect(tariffError({ mode: 'FREE', lines: [{ type: 'SERVICE', amount: 20_000, agency: 0, waived: 10_000 }] })).not.toBe('');
    expect(tariffError({ mode: 'FREE', lines: [{ type: 'SERVICE', amount: 20_000, agency: 0, waived: 20_000 }] })).toBe('');
  });
  it('un frais payé ne compte plus comme dû (pas de double paiement)', () => expect(entrepreneurDue([{ payer: 'ENTREPRENEUR', amount: 20_000, status: 'PAID' }])).toBe(0));
});

describe('tableau de bord', () => {
  const row = (p: Partial<StatRow>): StatRow => ({ status: 'RECENSE', statusAt: '2026-11-10T00:00:00Z', createdAt: '2026-11-01T00:00:00Z', regionId: 'r1', siteId: null, campaignId: null, sector: 'COMMERCE', agentUserId: 'a', abandonedAt: null, abandonReason: null, duplicateOf: null, duplicateSuspects: 0, situation: null, proposedSituation: 'INFORMAL', path: null, milestones: {}, followupStartedAt: null, ...p });
  const rows = [row({}), row({ status: 'TRANSMIS', regionId: 'r2' }), row({ status: 'IMMATRICULATION_CONFIRMEE' }), row({ status: 'RECENSE', duplicateOf: 'x' })];
  const k = deskIndicators(rows, [{ payer: 'AGENCY', amount: 20_000, status: 'DUE' }, { payer: 'ENTREPRENEUR', amount: 5_000, status: 'PAID' }], Date.parse('2026-11-11T00:00:00Z'));
  it('les doublons ne comptent pas dans les recensés', () => { expect(k.census).toBe(3); expect(k.anomalies.duplicates).toBe(1); });
  it('les totaux par région et par étape concordent avec le total', () => {
    expect(k.byRegion.reduce((s, g) => s + g.census, 0)).toBe(k.census);
    expect(Object.values(k.byStatus).reduce((s, n) => s + n, 0)).toBe(k.census);
  });
  it('un dossier immatriculé compte aussi comme déposé et ouvert', () => { expect(k.registered).toBe(1); expect(k.transmitted).toBe(2); expect(k.opened).toBe(2); });
  it('montants : part de l’agence à régler et payé par les entrepreneurs', () => { expect(k.amounts.agencyEngaged).toBe(20_000); expect(k.amounts.entrepreneurPaid).toBe(5_000); });
});

import { addCalendarMonths, followupCheckError, followupPlan, riskAlerts, type RiskRow } from '@/one/desk/followup';
describe('accompagnement 12 mois et alertes', () => {
  const start = '2026-01-01T00:00:00Z';
  const at = (d: string) => Date.parse(d);
  it('5 rendez-vous de J+7 au mois 12', () => expect(followupPlan(start, {}, at(start)).map(p => p.dueAt.slice(0, 10))).toEqual(['2026-01-08', '2026-02-01', '2026-04-01', '2026-07-01', '2027-01-01']));
  it('compte en mois du calendrier : une formalisation du 31 janvier donne un mois 3 au 30 avril', () => {
    const plan = followupPlan('2027-01-31T09:00:00Z', {}, at('2027-01-31T09:00:00Z'));
    expect(plan.map(p => p.dueAt.slice(0, 10))).toEqual(['2027-02-07', '2027-02-28', '2027-04-30', '2027-07-31', '2028-01-31']);
    expect(new Date(addCalendarMonths(at('2028-02-29T00:00:00Z'), 12)).toISOString().slice(0, 10)).toBe('2029-02-28');
  });
  it('un rendez-vous est en retard 14 jours après sa date', () => {
    expect(followupPlan(start, {}, at('2026-01-21T00:00:00Z'))[0]!.state).toBe('DUE');
    expect(followupPlan(start, {}, at('2026-01-23T00:00:00Z'))[0]!.state).toBe('LATE');
  });
  it('un rendez-vous se note une seule fois et pas avant son heure', () => {
    const plan = followupPlan(start, { D7: '2026-01-08T00:00:00Z' }, at('2026-01-10T00:00:00Z'));
    expect(followupCheckError('D7', plan, at('2026-01-10T00:00:00Z'))).not.toBe('');
    expect(followupCheckError('M3', plan, at('2026-01-10T00:00:00Z'))).not.toBe('');
    expect(followupCheckError('D30', followupPlan(start, {}, at('2026-01-30T00:00:00Z')), at('2026-01-30T00:00:00Z'))).toBe('');
  });
  const r = (p: Partial<RiskRow>): RiskRow => ({ status: 'RECENSE', statusAt: '2026-01-01T00:00:00Z', createdAt: '2026-01-01T00:00:00Z', abandonedAt: null, phone: '0701020304', complementRequestedAt: null, entrepreneurDue: 0, path: null, followupLate: 0, ...p });
  it('sans téléphone et pas commencé après 7 jours : risque de perdre le contact', () => expect(riskAlerts(r({ phone: null }), at('2026-01-09T00:00:00Z'))).toContain('NO_CONTACT'));
  it('pièces manquantes depuis plus de 14 jours', () => expect(riskAlerts(r({ status: 'PIECES_MANQUANTES' }), at('2026-01-16T00:00:00Z'))).toContain('MISSING_PIECES'));
  it('actes prêts mais non payés depuis plus de 7 jours', () => expect(riskAlerts(r({ status: 'ACTES_A_SIGNER', entrepreneurDue: 20_000 }), at('2026-01-09T00:00:00Z'))).toContain('UNPAID'));
  it('un dossier arrêté ne déclenche aucune alerte', () => expect(riskAlerts(r({ phone: null, abandonedAt: '2026-01-02T00:00:00Z' }), at('2026-03-01T00:00:00Z'))).toEqual([]));
});

import { parseCsv, planImport } from '@/one/desk/importFile';
describe('import de fichier', () => {
  const head = 'prénom;nom;téléphone;ville;commune;activité;secteur\n';
  it('lit le point-virgule, les guillemets et le BOM', () => expect(parseCsv('\uFEFFa;"b;c";"d ""e"""\n1;2;3')).toEqual([['a', 'b;c', 'd "e"'], ['1', '2', '3']]));
  it('chaque ligne fausse est signalée avec son numéro, aucune n’est perdue', () => {
    const p = planImport(parseCsv(head + 'Awa;Koné;;Abidjan;Adjamé;Pagnes;COMMERCE\nPaul;;;Abidjan;Cocody;Taxi;TRANSPORT\nMoussa;Traoré;;Bouaké;Dar es Salam;Couture;XYZ'), '2026-11-15');
    expect(p.lines.map(l => l.line)).toEqual([2]);
    expect(p.issues.map(i => i.line)).toEqual([3, 4]);
    expect(p.lines.length + p.issues.length).toBe(3);
  });
  it('sans colonne commune, rien n’est importé', () => expect(planImport(parseCsv('prénom;nom;ville;activité;secteur\nA;B;C;D;COMMERCE'), '2026-11-15').missing).toContain('commune'));
  it('plus de 10 000 lignes : signalé', () => {
    const rows = [['prenom', 'nom', 'ville', 'commune', 'activite', 'secteur'], ...Array.from({ length: 10_001 }, () => ['A', 'B', 'Abidjan', 'Adjamé', 'Vente', 'COMMERCE'])];
    const p = planImport(rows, '2026-11-15');
    expect(p.lines.length).toBe(10_000);
    expect(p.issues.length).toBe(1);
  });
});
