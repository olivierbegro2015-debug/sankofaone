// Server-only: country admins named by a super admin. Every change is written to the append-only admin_scope_events.
import type { SupabaseClient } from '@supabase/supabase-js';
import { parseGrant, revokeError } from './adminGrants';

type Db = SupabaseClient<any>;
export class GrantError extends Error { constructor(public status: number, message: string) { super(message); } }
const must = <T,>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };

export async function listAdmins(db: Db) {
  const scopes = must(await db.from('admin_scopes').select('user_id, scope, created_at').order('created_at')) as { user_id: string; scope: string; created_at: string }[];
  const ids = [...new Set(scopes.map(s => s.user_id))];
  const profiles = ids.length ? must(await db.from('profiles').select('id, name, email').in('id', ids)) as { id: string; name: string | null; email: string | null }[] : [];
  const pending = must(await db.from('pending_admin_grants').select('email, scope, created_at').order('created_at')) as { email: string; scope: string; created_at: string }[];
  const admins = ids.map(id => {
    const p = profiles.find(x => x.id === id);
    const own = scopes.filter(s => s.user_id === id).map(s => s.scope);
    return { userId: id, name: p?.name ?? '', email: p?.email ?? '', superAdmin: own.includes('ALL'), countries: own.filter(s => s !== 'ALL') };
  });
  // Pending = address without an account yet (granted automatically when it confirms its account).
  const known = new Set(admins.map(a => a.email.toLowerCase()));
  return { admins, pending: pending.filter(p => !known.has(p.email.toLowerCase())).map(p => ({ email: p.email, country: p.scope, createdAt: p.created_at })) };
}

export async function grantCountryAdmin(db: Db, actorId: string, body: unknown) {
  const parsed = parseGrant(body);
  if (!parsed.ok) throw new GrantError(400, parsed.error);
  const { email, country } = parsed.grant;
  const userId = must(await db.rpc('auth_user_id_by_email', { p_email: email })) as string | null;
  if (userId) {
    must(await db.from('user_roles').upsert({ user_id: userId, role: 'admin' }, { onConflict: 'user_id,role', ignoreDuplicates: true }));
    must(await db.from('admin_scopes').upsert({ user_id: userId, scope: country }, { onConflict: 'user_id,scope', ignoreDuplicates: true }));
  } else {
    // No account yet: the access opens automatically once this address confirms its account (apply_pending_admin_grants).
    must(await db.from('pending_admin_grants').upsert({ email, scope: country }, { onConflict: 'email,scope', ignoreDuplicates: true }));
  }
  must(await db.from('admin_scope_events').insert({ action: userId ? 'GRANTED' : 'PENDING', email, user_id: userId, scope: country, actor_id: actorId }));
  return { email, country, active: Boolean(userId) };
}

export async function revokeCountryAdmin(db: Db, actorId: string, body: unknown) {
  const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
  const email = typeof o['email'] === 'string' ? o['email'].trim().toLowerCase() : '';
  const country = typeof o['country'] === 'string' ? o['country'].trim().toUpperCase() : '';
  if (!email) throw new GrantError(400, 'Adresse e-mail manquante.');
  const userId = must(await db.rpc('auth_user_id_by_email', { p_email: email })) as string | null;
  const err = revokeError(country, userId, actorId);
  if (err) throw new GrantError(400, err);
  must(await db.from('pending_admin_grants').delete().eq('email', email).eq('scope', country));
  if (userId) {
    must(await db.from('admin_scopes').delete().eq('user_id', userId).eq('scope', country));
    const left = must(await db.from('admin_scopes').select('scope').eq('user_id', userId)) as { scope: string }[];
    // No country left: the admin role is removed too, so the back-office closes for this account.
    if (!left.length) must(await db.from('user_roles').delete().eq('user_id', userId).eq('role', 'admin'));
  }
  must(await db.from('admin_scope_events').insert({ action: userId ? 'REVOKED' : 'PENDING_CANCELLED', email, user_id: userId, scope: country, actor_id: actorId }));
  return { email, country };
}
