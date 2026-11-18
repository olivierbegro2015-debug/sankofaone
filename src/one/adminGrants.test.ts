import { describe, expect, it } from 'vitest';
import { parseGrant, revokeError } from './adminGrants';

describe('country admins', () => {
  it('names a country admin for a platform country only', () => {
    expect(parseGrant({ email: ' Awa@Exemple.ci ', country: 'sn' })).toEqual({ ok: true, grant: { email: 'awa@exemple.ci', country: 'SN' } });
    expect(parseGrant({ email: 'awa@exemple.ci', country: 'FR' }).ok).toBe(false);
    expect(parseGrant({ email: 'pas-un-mail', country: 'CI' }).ok).toBe(false);
  });
  it('never grants or removes the super admin access through this tool', () => {
    expect(parseGrant({ email: 'awa@exemple.ci', country: 'ALL' }).ok).toBe(false);
    expect(revokeError('ALL', 'u2', 'u1')).not.toBeNull();
  });
  it('lets a super admin remove someone else’s country access, never their own', () => {
    expect(revokeError('CI', 'u2', 'u1')).toBeNull();
    expect(revokeError('CI', 'u1', 'u1')).not.toBeNull();
  });
});
