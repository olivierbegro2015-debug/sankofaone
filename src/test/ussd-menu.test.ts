import { describe, expect, it } from 'vitest';
import { USSD_ENABLED, ussdMenu } from '../one/ussd';

describe('menu USSD préparé', () => {
  it('reste désactivé', () => expect(USSD_ENABLED).toBe(false));
  it('affiche le menu principal', () => expect(ussdMenu('')).toMatchObject({ kind: 'CON' }));
  it('demande puis transmet la référence du dossier', () => {
    expect(ussdMenu('1')).toMatchObject({ kind: 'CON' });
    expect(ussdMenu('1*snk-1234')).toEqual({ kind: 'LOOKUP_DOSSIER', reference: 'SNK-1234' });
  });
  it('refuse une référence ou un choix invalide', () => {
    expect(ussdMenu('1*a b')).toMatchObject({ kind: 'END', text: 'Référence invalide. Réessaie.' });
    expect(ussdMenu('9')).toMatchObject({ kind: 'END', text: 'Choix invalide.' });
  });
});
