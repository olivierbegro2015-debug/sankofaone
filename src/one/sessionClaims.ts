// Session id carried in the signed-in user's token claims (pure helper shared by server functions).
export const sessionOf = (claims: unknown) => { const s = (claims as { session_id?: unknown } | undefined)?.session_id; return typeof s === 'string' ? s : undefined; };
