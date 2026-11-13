/**
 * Admin country scope. Only `ALL` (Legalis Africa super admin, expressly granted) is global.
 * Any two-letter code — `CI` included — restricts the admin to that single country.
 */
export const GLOBAL_ADMIN_SCOPES = ['ALL'];
export function adminScope(scopes: string[]) {
  const global = scopes.some(s => GLOBAL_ADMIN_SCOPES.includes(s));
  return { global, countries: global ? [] : [...new Set(scopes.filter(s => /^[A-Z]{2}$/.test(s)))] };
}

type ScopeReader = { from: (t: 'admin_scopes') => { select: (c: 'scope') => { eq: (col: 'user_id', v: string) => PromiseLike<{ data: { scope: string }[] | null; error: unknown }> } } };

/** Platform-wide settings (WhatsApp, integrations, auth channels) are reserved to global admins. Read as the caller. */
export async function assertGlobalAdmin(client: ScopeReader, userId: string) {
  const { data, error } = await client.from('admin_scopes').select('scope').eq('user_id', userId);
  if (error || !adminScope((data ?? []).map(r => String(r.scope))).global) throw new Error('Réservé à l’administration globale.');
}
