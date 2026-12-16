import { describe, expect, it } from 'vitest';
import { INSTITUTIONS, connectionLevel, filterInstitutions, openReminders, operationError, paidTotal, type Operation, type OperationInput } from '@/one/institutions';

describe('accès institutionnels du back-office (CI)', () => {
  it('30 accès répartis 10 / 8 / 7 / 5 dans les quatre modules', () => {
    expect(INSTITUTIONS).toHaveLength(30);
    expect(['CREATE', 'MANAGE', 'SECURE', 'GROW'].map(m => filterInstitutions(m as 'CREATE').length)).toEqual([10, 8, 7, 5]);
    expect(new Set(INSTITUTIONS.map(x => x.id)).size).toBe(30);
  });
  it('les 12 accès du lancement, dans l’ordre du document', () => {
    expect(filterInstitutions('LAUNCH').map(x => x.button)).toEqual(['225Invest', 'RCCM', 'DGI', 'e-Impôts', 'FNE', 'e-CNPS', 'Déclaration d’établissement', 'Accompagnement et financement', 'PNRI', 'Bénéficiaires effectifs', 'e-Licences', 'SIGOMAP']);
  });
  it('e-Impôts et FNE restent deux accès séparés', () => {
    expect(filterInstitutions('MANAGE').filter(x => x.institution === 'DGI').map(x => x.button)).toEqual(['e-Impôts', 'FNE', 'États financiers']);
  });
  it('un portail non vérifié n’a pas de lien : procédure interne', () => {
    for (const id of ['pnri', 'rbe', 'inspection', 'etats', 'jo', 'interieur']) expect(connectionLevel(INSTITUTIONS.find(x => x.id === id)!)).toBe('INTERNAL');
    expect(connectionLevel(INSTITUTIONS.find(x => x.id === 'eimpots')!)).toBe('REDIRECT');
    for (const x of INSTITUTIONS) if (x.url) expect(x.url).toMatch(/^https:\/\//);
  });
  it('le PNRI ouvre le parcours interne, pas un portail', () => {
    expect(INSTITUTIONS.find(x => x.id === 'pnri')).toMatchObject({ url: null, tool: { href: '/transition' } });
  });
  it('recherche sans accents', () => expect(filterInstitutions('ALL', 'impots').map(x => x.id)).toContain('eimpots'));
  it('adresses officielles ajoutées le 16 déc. : DGI, FNE, TrésorPay, OIPI, Chambre de métiers', () => {
    const url = (id: string) => INSTITUTIONS.find(x => x.id === id)!.url;
    expect([url('dgi-dfe'), url('fne'), url('tresor'), url('marques'), url('cnmci')]).toEqual(['https://www.dgi.gouv.ci', 'https://fne.dgi.gouv.ci', 'https://pay.tresor.gouv.ci', 'https://oipi.ci', 'https://cnmci.ci']);
    expect(INSTITUTIONS.find(x => x.id === 'marques')!.more).toEqual({ label: 'OAPI', url: 'https://oapi.int' });
    // Une adresse confirmée par la direction sans réponse à notre contrôle reste marquée comme telle.
    expect(INSTITUTIONS.filter(x => x.confirmed === 'OWNER').map(x => x.id)).toEqual(['dgi-dfe', 'cnmci', 'fne']);
  });
});

describe('fiche d’une administration : journal des opérations', () => {
  const base: OperationInput = { action: 'TRANSMIT', subject: 'Boutique Awa', reference: '', note: '', amountFcfa: null, dueOn: null };
  const op = (o: Partial<Operation>): Operation => ({ id: 'a', institutionId: 'cepici', action: 'TRACK', subject: 'Boutique Awa', reference: '', note: '', amountFcfa: null, dueOn: null, closes: null, by: '', at: '2026-12-16T10:00:00Z', ...o });
  it('une opération nomme toujours l’entreprise ou le dossier', () => {
    expect(operationError(base, '2026-12-16')).toBeNull();
    expect(operationError({ ...base, subject: ' ' }, '2026-12-16')).toBe('Indique l’entreprise ou le dossier concerné.');
  });
  it('un paiement exige un montant entier en FCFA et la référence du reçu ; pas de montant ailleurs', () => {
    expect(operationError({ ...base, action: 'PAYMENT', amountFcfa: 15000, reference: 'REC-12' }, '2026-12-16')).toBeNull();
    expect(operationError({ ...base, action: 'PAYMENT', amountFcfa: null, reference: 'REC-12' }, '2026-12-16')).toBe('Indique le montant payé en FCFA.');
    expect(operationError({ ...base, action: 'PAYMENT', amountFcfa: 0, reference: 'REC-12' }, '2026-12-16')).toBe('Indique le montant payé en FCFA.');
    expect(operationError({ ...base, action: 'PAYMENT', amountFcfa: 15000 }, '2026-12-16')).toBe('Indique la référence du reçu.');
    expect(operationError({ ...base, amountFcfa: 15000 }, '2026-12-16')).toBe('Un montant ne se note que pour un paiement.');
  });
  it('une relance exige une date à partir d’aujourd’hui', () => {
    expect(operationError({ ...base, action: 'REMINDER', dueOn: '2026-12-16' }, '2026-12-16')).toBeNull();
    expect(operationError({ ...base, action: 'REMINDER', dueOn: '2026-12-15' }, '2026-12-16')).toBe('Choisis une date de relance à partir d’aujourd’hui.');
    expect(operationError({ ...base, action: 'REMINDER' }, '2026-12-16')).toBe('Choisis une date de relance à partir d’aujourd’hui.');
    expect(operationError({ ...base, dueOn: '2026-12-20' }, '2026-12-16')).toBe('Une date ne se note que pour une relance.');
  });
  it('relances ouvertes : la plus proche d’abord, en retard signalée, une relance faite disparaît', () => {
    const ops = [op({ id: 'r1', action: 'REMINDER', dueOn: '2026-12-20' }), op({ id: 'r2', action: 'REMINDER', dueOn: '2026-12-10' }), op({ id: 'r3', action: 'REMINDER', dueOn: '2026-12-12' }), op({ id: 'd', action: 'REMINDER_DONE', closes: 'r3' })];
    expect(openReminders(ops, '2026-12-16').map(r => [r.id, r.late])).toEqual([['r2', true], ['r1', false]]);
  });
  it('total des frais notés', () => expect(paidTotal([op({ action: 'PAYMENT', amountFcfa: 15000 }), op({ action: 'PAYMENT', amountFcfa: 5000 }), op({})])).toBe(20000));
});
