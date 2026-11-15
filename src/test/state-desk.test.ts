import { describe, expect, it } from 'vitest';
import { agentError, atStateDesk, availableActions, deskCounts, filingActionError, filingReference, filingSummary } from '@/one/stateDesk';

const base = { actorId: 'b', proposedBy: 'a', today: '2026-11-15' } as const;
const validate = { ...base, action: 'VALIDATE', role: 'VALIDATOR', status: 'PROPOSED', reference: 'CI-ABJ-2026-B-1234', date: '2026-11-14', hasPdf: true, confirmed: true } as const;

describe('guichet numérique : rôles', () => {
  it('un agent ne peut ni valider ni refuser', () => {
    expect(filingActionError({ ...validate, role: 'AGENT' })).toBe('Seul un validateur de l’administration peut prendre la décision finale.');
    expect(filingActionError({ ...base, action: 'REJECT', role: 'AGENT', status: 'PROPOSED', note: 'Pièce illisible ici' })).toBe('Seul un validateur de l’administration peut prendre la décision finale.');
  });
  it('l’équipe Sankofa ne peut que renvoyer un complément, jamais valider', () => {
    expect(filingActionError({ ...validate, role: 'STAFF' })).not.toBeNull();
    expect(filingActionError({ ...base, action: 'RESUBMIT', role: 'STAFF', status: 'NEEDS_INFO' })).toBeNull();
    expect(availableActions('STAFF', 'PROPOSED', 'x', 'a')).toEqual([]);
  });
});

describe('guichet numérique : quatre yeux', () => {
  it('celui qui a proposé ne peut pas décider', () => {
    expect(filingActionError({ ...validate, actorId: 'a' })).toBe('La décision finale doit être prise par une autre personne que celle qui a instruit le dossier.');
    expect(availableActions('VALIDATOR', 'PROPOSED', 'a', 'a')).toEqual(['REQUEST_INFO']);
  });
  it('un autre validateur peut valider ou refuser', () => {
    expect(filingActionError(validate)).toBeNull();
    expect(availableActions('VALIDATOR', 'PROPOSED', 'b', 'a')).toEqual(['REQUEST_INFO', 'VALIDATE', 'REJECT']);
  });
});

describe('guichet numérique : validation et délivrance', () => {
  it('exige le numéro, une date passée, le PDF officiel et la confirmation', () => {
    expect(filingActionError({ ...validate, reference: '' })).toBe('Écris le numéro délivré par l’administration (RCCM ou autre).');
    expect(filingActionError({ ...validate, date: '2026-11-16' })).toBe('Date de délivrance invalide ou future.');
    expect(filingActionError({ ...validate, hasPdf: false })).toBe('Joins le document officiel délivré par l’administration (PDF).');
    expect(filingActionError({ ...validate, confirmed: false })).toBe('Confirme que tu valides ce dossier au nom de ton administration.');
  });
  it('ne se fait qu’après une proposition', () => {
    expect(filingActionError({ ...validate, status: 'IN_PROGRESS' })).toBe('Ce dossier n’est plus à cette étape. Actualise la page.');
    expect(filingActionError({ ...validate, status: 'VALIDATED' })).toBe('Ce dossier n’est plus à cette étape. Actualise la page.');
  });
  it('une demande de complément ou un refus exige une note d’au moins 10 caractères', () => {
    expect(filingActionError({ ...base, action: 'REQUEST_INFO', role: 'AGENT', status: 'IN_PROGRESS', note: 'court' })).toBe('Écris ce qui manque (10 caractères au moins).');
    expect(filingActionError({ ...base, action: 'REJECT', role: 'VALIDATOR', status: 'PROPOSED', note: 'non' })).toBe('Écris le motif du refus (10 caractères au moins).');
  });
});

describe('guichet numérique : outils', () => {
  it('numéro court GN- sur 8 caractères', () => expect(filingReference('3f2a9c10-aaaa-bbbb-cccc-000000000000')).toBe('GN-3F2A9C10'));
  it('dossier bloqué pour l’équipe seulement quand il attend l’administration', () => {
    expect(atStateDesk('DEPOSIT_REPORTED', { stateFilingId: 'x' })).toBe(true);
    expect(atStateDesk('DEPOSIT_REPORTED', {})).toBe(false);
    expect(atStateDesk('DRAFT', { stateFilingId: 'x' })).toBe(false);
  });
  it('compte les dossiers par état', () => expect(deskCounts([{ status: 'RECEIVED' }, { status: 'RECEIVED' }, { status: 'PROPOSED' }]).RECEIVED).toBe(2));
  it('rôle d’agent obligatoire', () => expect(agentError({ email: 'agent@cepici.ci', role: 'ADMIN' })).toBe('Choisis le rôle : agent ou validateur.'));
  it('le résumé ne montre que les champs remplis', () => expect(filingSummary({ companyName: 'Démo SARL', capital: '', city: 'Abidjan' }).map(s => s.value)).toEqual(['Démo SARL', 'Abidjan']));
});
