import { describe, expect, it } from 'vitest';
import { isPrivateNav } from './navAccess';

describe('menus réservés aux clients connectés', () => {
  it.each(['create', 'manage', 'secure', 'grow', 'djeli', 'dossiers', 'settings', 'backoffice'] as const)('%s demande une connexion', id => {
    expect(isPrivateNav(id)).toBe(true);
  });
  it.each(['home', 'countries', 'partner'] as const)('%s reste ouvert', id => {
    expect(isPrivateNav(id)).toBe(false);
  });
});
