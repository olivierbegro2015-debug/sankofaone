import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

// Public directory: only companies whose owner chose to publish, with a fixed list of public fields.
// "Verified" means Legalis Africa recorded a humanly checked official proof for the company.
export type PublicBusiness = { id: string; name: string; legalForm: string; country: string; city: string; activity: string; description: string; phone: string; verified: boolean; since: string; /** Fermeture inscrite (DISSOLVED) ou radiation inscrite (CLOSED), après preuve vérifiée. */ stage?: 'DISSOLVED' | 'CLOSED'; products?: { name: string; description: string; price: number | null }[] };

type Row = { id: string; name: string; legal_form: string; country: string; city: string; activity: string; public_description: string; public_phone: string; created_at: string };
const COLS = 'id, name, legal_form, country, city, activity, public_description, public_phone, created_at';

async function verifiedIds(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data, error } = await supabaseAdmin.from('records').select('business_id').in('business_id', ids).eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED');
  // Never show verified companies as unverified because of a failed lookup.
  if (error) { console.error('directory verified', error.code); throw new Error(UNAVAILABLE); }
  return new Set((data ?? []).map(r => r.business_id as string));
}
const UNAVAILABLE = 'L’annuaire est momentanément indisponible. Réessaie dans un instant.';
// Search is done in the database so every published company can be found, not only the first page.
const likeTerm = (q: string) => `%${q.replace(/[\\%_,()*]/g, ' ').trim()}%`;
type Stages = Map<string, 'ACTIVE' | 'DISSOLVED' | 'CLOSED'>;
const map = (r: Row, v: Set<string>, st: Stages): PublicBusiness => { const stage = st.get(r.id); return { id: r.id, name: r.name, legalForm: r.legal_form, country: r.country, city: r.city, activity: r.activity, description: r.public_description, phone: r.public_phone, verified: v.has(r.id), since: r.created_at, ...(stage && stage !== 'ACTIVE' ? { stage } : {}) }; };
// A company struck off the register is never shown as active because of a failed lookup.
async function stagesFor(ids: string[]): Promise<Stages> {
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  try { return await (await import('./lifeStage.server')).lifeStages(supabaseAdmin as never, ids); } catch { console.error('directory stage'); throw new Error(UNAVAILABLE); }
}

export const listDirectory = createServerFn({ method: 'GET' })
  .validator((d: unknown) => z.object({ q: z.string().trim().max(80).optional(), country: z.string().length(2).optional() }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    let query = supabaseAdmin.from('businesses').select(COLS).eq('public_profile', true).order('name').limit(200);
    if (data.country) query = query.eq('country', data.country);
    if (data.q && likeTerm(data.q) !== '%%') { const t = likeTerm(data.q); query = query.or(`name.ilike.${t},activity.ilike.${t},city.ilike.${t}`); }
    const { data: rows, error } = await query;
    if (error) { console.error('directory', error.code); throw new Error(UNAVAILABLE); }
    const list = (rows ?? []) as Row[];
    const [v, st] = await Promise.all([verifiedIds(list.map(r => r.id)), stagesFor(list.map(r => r.id))]);
    return list.map(r => map(r, v, st));
  });

export const getPublicBusiness = createServerFn({ method: 'GET' })
  .validator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: row, error } = await supabaseAdmin.from('businesses').select(COLS).eq('id', data.id).eq('public_profile', true).maybeSingle();
    if (error) { console.error('directory business', error.code); throw new Error(UNAVAILABLE); }
    if (!row) return null;
    const { data: products, error: pErr } = await supabaseAdmin.from('business_products').select('name, description, price_fcfa').eq('business_id', data.id).eq('active', true).order('created_at').limit(30);
    if (pErr) { console.error('directory products', pErr.code); throw new Error(UNAVAILABLE); }
    return { ...map(row as Row, await verifiedIds([data.id]), await stagesFor([data.id])), products: (products ?? []).map(p => ({ name: p.name, description: p.description ?? '', price: p.price_fcfa })) };
  });
