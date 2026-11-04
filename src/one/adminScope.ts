/** Global scopes: Legalis Africa super admin (ALL) and the Côte d’Ivoire admin (CI). Other codes restrict to that country. */
export const GLOBAL_ADMIN_SCOPES = ['ALL', 'CI'];
export function adminScope(scopes: string[]) {
  const global = scopes.some(s => GLOBAL_ADMIN_SCOPES.includes(s));
  return { global, countries: global ? [] : [...new Set(scopes.filter(s => /^[A-Z]{2}$/.test(s)))] };
}
