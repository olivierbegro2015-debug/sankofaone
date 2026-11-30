import type { EngineContext } from './engineContext.server';
import { fail, type Row } from './engineBase.server';

/** Server-owned WhatsApp IDs only; called after the normal access checks, never from a request body. */
export async function whatsappExisting(ctx: EngineContext, table: string, businessId: string, id?: string): Promise<Row | null> {
  if (!id) return null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) fail(400, 'INVALID_INPUT', 'Identifiant de saisie invalide.');
  const row = await ctx.q(ctx.db.from(table).select('*').eq('id', id).maybeSingle()) as Row | null;
  if (row && row.business_id !== businessId) fail(409, 'INVALID_INPUT', 'Cette saisie appartient à une autre entreprise.');
  return row;
}