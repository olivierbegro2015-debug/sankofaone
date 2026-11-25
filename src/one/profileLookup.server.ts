// Finds the account behind an invitation e-mail. The profile row is only an index: the match is confirmed
// against the sign-in account's own confirmed address, and LIKE wildcards in the typed address are escaped.
type Db = { from: (t: string) => any; auth: { admin: { getUserById: (id: string) => Promise<{ data: { user: { email?: string | null; email_confirmed_at?: string | null } | null } | null; error?: unknown }> } } };

export const escapeLike = (v: string) => v.replace(/[\\%_]/g, m => '\\' + m);

/** Returns the profile only when the sign-in account carries this exact, confirmed e-mail. */
export async function confirmedProfileByEmail(db: Db, rawEmail: string): Promise<{ id: string; name: string; email: string } | null> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return null;
  const { data, error } = await db.from('profiles').select('id, name, email').ilike('email', escapeLike(email)).limit(2);
  if (error) throw new Error('profile lookup failed');
  for (const p of (data ?? []) as { id: string; name: string | null; email: string | null }[]) {
    const { data: auth, error: authErr } = await db.auth.admin.getUserById(p.id);
    // A failed read must never look like « no account for this e-mail ».
    if (authErr) throw new Error('account lookup failed');
    const u = auth?.user;
    if (u?.email_confirmed_at && String(u.email ?? '').trim().toLowerCase() === email) return { id: p.id, name: p.name ?? '', email };
  }
  return null;
}
