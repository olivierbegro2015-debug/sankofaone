// Cahiers du 19 décembre 2026, suite : rafale de téléchargements (C11.02), escalade au suppléant (C11.03),
// second code obligatoire pour le back-office et les guichets (C01.01), relances du suivi (GUDE-PME SV-02).
import { describe, expect, it } from 'vitest';
import { burstAlertKey, burstReached, burstWindowStart, DOWNLOAD_BURST_MAX, DOWNLOAD_BURST_WINDOW_MS } from '../one/downloadBurst';
import { assignmentAcked, opsEscalations, opsItems, securityAnomalies, type OpsAssignment } from '../one/opsQueue';
import { staffPath } from '../one/staffSecondCode';
import { SWITCHES } from '../one/switches';
import { followupAttempt, followupReminderKey } from '../one/desk/followup';
import { capLevel } from '../one/authOtp';
import { LINK_CODE_TTL_MS } from '../one/whatsappBot';

const DAY = 86_400_000;
describe('C11.02 — 20 téléchargements en 5 minutes', () => {
  it('le 20e passe, le 21e est refusé', () => {
    expect([DOWNLOAD_BURST_MAX, DOWNLOAD_BURST_WINDOW_MS]).toEqual([20, 300_000]);
    expect(burstReached(19)).toBe(false);
    expect(burstReached(20)).toBe(true);
  });
  it('fenêtre glissante de 5 minutes et une alerte par tranche', () => {
    const now = Date.parse('2026-12-20T10:07:00Z');
    expect(burstWindowStart(now)).toBe('2026-12-20T10:02:00.000Z');
    expect(burstAlertKey('u', now)).toBe(burstAlertKey('u', now + 60_000));
    expect(burstAlertKey('u', now)).not.toBe(burstAlertKey('u', now + 5 * 60_000));
  });
  it('une rafale est une anomalie à elle seule, sans compter comme échec de connexion', () => {
    const at = '2026-12-20T10:00:00Z';
    const r = securityAnomalies([{ userId: 'a', result: 'refused', createdAt: at, event: 'download_burst' }, { userId: 'b', result: 'failed', createdAt: at, event: 'login' }]);
    expect(r.map(x => [x.userId, x.burst, x.failures])).toEqual([['a', true, 0]]);
  });
});

describe('C11.03 — suppléant prévenu après 10 minutes sans accusé', () => {
  const t0 = Date.parse('2026-12-20T10:00:00Z');
  const row = (o: Partial<OpsAssignment>): OpsAssignment => ({ itemKey: 'k', assignee: 'resp', backup: 'supp', dueAt: '2026-12-21T10:00:00Z', note: 'Dossier', createdBy: 'chef', createdAt: new Date(t0).toISOString(), ...o });
  it('rien à 9 minutes, le suppléant à 10 minutes', () => {
    expect(opsEscalations([row({})], t0 + 9 * 60_000)).toEqual([]);
    expect(opsEscalations([row({})], t0 + 10 * 60_000).map(a => a.backup)).toEqual(['supp']);
  });
  it('« J’ai vu » du responsable, tâche prise soi-même ou absence de suppléant : pas d’alerte', () => {
    const ack = row({ createdBy: 'resp', createdAt: new Date(t0 + 60_000).toISOString() });
    expect(assignmentAcked(ack)).toBe(true);
    expect(opsEscalations([row({}), ack], t0 + 30 * 60_000)).toEqual([]);
    expect(opsEscalations([row({ createdBy: 'resp' })], t0 + 30 * 60_000)).toEqual([]);
    expect(opsEscalations([row({ backup: null })], t0 + 30 * 60_000)).toEqual([]);
    expect(opsEscalations([row({})], t0 + 25 * 3600_000)).toEqual([]);
  });
  it('la file dit si le responsable a vu', () => {
    const src = [{ key: 'k', kind: 'dossier' as const, country: 'CI', title: 't', reason: 'r', since: new Date(t0).toISOString() }];
    expect(opsItems(src, [row({})], t0)[0]!.acked).toBe(false);
    expect(opsItems(src, [row({}), row({ createdBy: 'resp', createdAt: new Date(t0 + 1000).toISOString() })], t0)[0]!.acked).toBe(true);
  });
});

describe('C01.01 — second code obligatoire, back-office et guichets seulement', () => {
  it('chemins concernés', () => {
    expect(staffPath('/v2/admin/switches')).toBe(true);
    expect(staffPath('/v2/desk/census')).toBe(true);
    expect(staffPath('/v2/businesses/abc/documents')).toBe(false);
    expect(staffPath('/v2/administration')).toBe(false);
  });
  it('fermé par défaut : personne n’est bloqué sans décision', () => {
    expect(SWITCHES.staff_second_code_required.default).toBe(false);
  });
});

describe('GUDE-PME SV-02 — relances à l’échéance, J+7, J+14 puis référent à J+21', () => {
  const due = Date.parse('2026-04-30T00:00:00Z');
  const item = { dueAt: new Date(due).toISOString(), doneAt: null };
  it('une seule relance à la fois', () => {
    expect([-1, 0, 6, 7, 13, 14, 20, 21, 60].map(d => followupAttempt(item, due + d * DAY))).toEqual([null, 'R0', 'R0', 'R7', 'R7', 'R14', 'R14', 'REFERENT', 'REFERENT']);
  });
  it('rendez-vous noté : plus de relance', () => {
    expect(followupAttempt({ ...item, doneAt: '2026-05-02T00:00:00Z' }, due + 30 * DAY)).toBeNull();
  });
  it('clé sans doublon par dossier, jalon et tentative', () => {
    expect(followupReminderKey('c1', 'M3', 'R0')).toBe('desk-followup:c1:M3');
    expect(followupReminderKey('c1', 'M3', 'R14')).toBe('desk-followup:c1:M3:R14');
  });
});

describe('C06.03 et C08.01 — plafond de messages et code de liaison', () => {
  it('alerte à 80 % puis au plafond', () => {
    expect([capLevel(1599, 2000), capLevel(1600, 2000), capLevel(2000, 2000), capLevel(0, 0)]).toEqual(['OK', 'ALERT_80', 'ALERT_100', 'ALERT_100']);
  });
  it('le code de liaison WhatsApp vaut 5 minutes', () => {
    expect(LINK_CODE_TTL_MS).toBe(300_000);
  });
});

import { isLate as deskLate, workingDaysElapsed } from '@/one/desk/flow';
import { associatesError as assocError, capitalGapText } from '@/one/associates';

describe('BO-02 première revue en jours ouvrés, compteur suspendu', () => {
  const row = (status: string, statusAt: string) => ({ status, statusAt, abandonedAt: null, path: 'FORMALIZE' });
  it('un recensement du vendredi n’est pas en retard le lundi', () => {
    // vendredi 18 déc. 2026 10:00 → lundi 21 déc. 2026 09:00 : moins d’un jour ouvré
    expect(workingDaysElapsed(Date.parse('2026-12-18T10:00:00Z'), Date.parse('2026-12-21T09:00:00Z'))).toBeLessThan(1);
    expect(deskLate(row('RECENSE', '2026-12-18T10:00:00Z'), Date.parse('2026-12-21T09:00:00Z'))).toBe(false);
  });
  it('au-delà de 2 jours ouvrés, la première revue est en retard', () => {
    expect(deskLate(row('RECENSE', '2026-12-18T10:00:00Z'), Date.parse('2026-12-22T10:00:01Z'))).toBe(true);
    expect(deskLate(row('DIAGNOSTIC', '2026-12-14T08:00:00Z'), Date.parse('2026-12-16T07:59:00Z'))).toBe(false);
  });
  it('le compteur du guichet est suspendu quand on attend l’entrepreneur', () => {
    const later = Date.parse('2027-03-01T00:00:00Z');
    expect(deskLate(row('PIECES_MANQUANTES', '2026-12-01T00:00:00Z'), later)).toBe(false);
    expect(deskLate(row('COMPLEMENT_DEMANDE', '2026-12-01T00:00:00Z'), later)).toBe(false);
    expect(deskLate(row('DOSSIER_COMPLET', '2026-12-01T00:00:00Z'), later)).toBe(true);
  });
});

describe('PF04.01 écart chiffré entre apports et capital', () => {
  it('dit combien il manque ou combien il y a en trop', () => {
    expect(capitalGapText(800_000, 1_000_000)).toMatch(/^Il manque 200.000 FCFA\.$/);
    expect(capitalGapText(1_250_000, 1_000_000)).toMatch(/^Il y a 250.000 FCFA en trop\.$/);
    expect(capitalGapText(1_000_000, 1_000_000)).toBe('');
  });
  it('le message du dossier porte l’écart et ne corrige rien', () => {
    const list = [{ name: 'Awa', contribution: 500_000 }, { name: 'Koffi', contribution: 300_000 }];
    expect(assocError(list as never, 1_000_000, 10_000, 'SARL')).toMatch(/Il manque 200.000 FCFA\.$/);
  });
});

import { DATA_REGISTER, PRIVACY_VERSION, PROCESSORS, REGISTER_RECIPIENTS, REGISTER_TERRITORIES, registerRecipients } from '@/one/privacy';

describe('C03.01 / SEC-04 registre des données complet', () => {
  it('chaque ligne dit la donnée, la finalité, la base et la durée', () => {
    expect(DATA_REGISTER.length).toBeGreaterThan(0);
    for (const line of DATA_REGISTER) {
      for (const key of ['data', 'purpose', 'basis', 'retention'] as const) {
        expect(line[key].trim().length, `${line.data} : ${key}`).toBeGreaterThanOrEqual(5);
      }
    }
  });
  it('chaque ligne dit qui la reçoit et où', () => {
    for (const line of DATA_REGISTER) {
      expect(line.recipients.length, line.data).toBeGreaterThan(0);
      for (const r of line.recipients) expect(REGISTER_RECIPIENTS[r], line.data).toBeTruthy();
      expect(REGISTER_TERRITORIES[line.territory], line.data).toBeTruthy();
      expect(registerRecipients(line).length).toBeGreaterThan(5);
      // ce qui reste sur l’appareil n’a pas d’autre destinataire, et inversement
      expect(line.recipients.includes('DEVICE')).toBe(line.territory === 'DEVICE');
      if (line.recipients.includes('DEVICE')) expect(line.recipients).toEqual(['DEVICE']);
    }
  });
  it('les destinataires nommés sont les prestataires publiés', () => {
    const names = PROCESSORS.map(p => p.name).join(' | ');
    for (const n of ['Lovable Cloud', 'Lovable AI Gateway', 'Meta', 'JoonaPay', 'CinetPay']) {
      expect(names).toContain(n);
      expect(Object.values(REGISTER_RECIPIENTS).join(' | ')).toContain(n);
    }
  });
  it('les paiements vont au prestataire de paiement, les questions à l’IA au fournisseur d’IA', () => {
    expect(DATA_REGISTER.find(r => r.data === 'Paiements')?.recipients).toContain('PAY');
    expect(DATA_REGISTER.find(r => r.data.startsWith('Questions posées'))?.recipients).toEqual(['AI']);
  });
  it('aucune donnée n’apparaît deux fois', () => {
    expect(new Set(DATA_REGISTER.map(l => l.data)).size).toBe(DATA_REGISTER.length);
  });
  it('la notice porte une version datée, rattachée à chaque choix', () => {
    expect(PRIVACY_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

import { parsePiecesLater, piecesLaterError, togglePieceLater } from '@/one/v5/express';
import { validateData } from '@/one/engineBase.server';

describe('UX-06 « Je ne l’ai pas encore » par papier', () => {
  it('ajoute puis retire un papier', () => {
    const one = togglePieceLater('', 'residenceDocumentId');
    expect(parsePiecesLater(one)).toEqual(['residenceDocumentId']);
    const two = togglePieceLater(one, 'identityDocumentId');
    expect(parsePiecesLater(two)).toEqual(['residenceDocumentId', 'identityDocumentId']);
    expect(togglePieceLater(two, 'residenceDocumentId')).toBe('identityDocumentId');
  });
  it('refuse autre chose qu’une liste de papiers', () => {
    expect(piecesLaterError('identityDocumentId,seatDocumentId')).toBeNull();
    expect(piecesLaterError('')).toBeNull();
    expect(piecesLaterError('status')).not.toBeNull();
    expect(piecesLaterError('identityDocumentId,identityDocumentId')).not.toBeNull();
    expect(piecesLaterError(['identityDocumentId'])).not.toBeNull();
  });
  it('le serveur accepte le choix et refuse une valeur fabriquée', () => {
    expect(validateData('formalizations', { piecesLater: 'residenceDocumentId' }, {}, 'CI')['piecesLater']).toBe('residenceDocumentId');
    expect(() => validateData('formalizations', { piecesLater: 'DROP,x' }, {}, 'CI')).toThrow();
  });
});

import { pieceChanged } from '@/one/compliance';
import { compileDict, translateWith } from '@/one/domTranslate';
import uiEn from '@/one/i18n/ui.en.json';
import uiAr from '@/one/i18n/ui.ar.json';
import { L, setAppLang } from '@/one/appI18n';
import '@/one/lotBTerms';

describe('PF05.03 nouvelle confirmation après un papier ajouté', () => {
  it('un papier ajouté ou remplacé compte, le reste non', () => {
    expect(pieceChanged({ identityDocumentId: 'a' }, { seatDocumentId: 'b' })).toBe(true);
    expect(pieceChanged({ identityDocumentId: 'a' }, { identityDocumentId: 'c' })).toBe(true);
    expect(pieceChanged({ identityDocumentId: 'a' }, { identityDocumentId: 'a', companyName: 'X' })).toBe(false);
    expect(pieceChanged({}, { companyName: 'X', piecesLater: 'seatDocumentId' })).toBe(false);
  });
});

describe('traductions des textes du 21 décembre', () => {
  it('écart du capital traduit avec ses nombres', () => {
    const msg = assocError([{ name: 'Awa', contribution: 500_000 }, { name: 'Koffi', contribution: 300_000 }] as never, 1_000_000, 10_000, 'SARL')!;
    const en = translateWith(compileDict(uiEn as never), msg);
    expect(en).toMatch(/^Contributions \(800.000 FCFA\) must equal the capital \(1.000.000 FCFA\)\. 200.000 FCFA is missing\.$/);
    expect(translateWith(compileDict(uiAr as never), msg)).toContain('200');
  });
  it('registre et papiers traduits', () => {
    setAppLang('en');
    try {
      expect(L('Qui la reçoit')).toBe('Who receives it');
      expect(L(REGISTER_TERRITORIES.EU)).toBe('European Union (Ireland)');
      for (const v of [...Object.values(REGISTER_RECIPIENTS), ...Object.values(REGISTER_TERRITORIES)]) expect(L(v), v).not.toBe('');
      expect(L('Je ne l’ai pas encore')).toBe('I don’t have it yet');
    } finally { setAppLang('fr'); }
  });
});
