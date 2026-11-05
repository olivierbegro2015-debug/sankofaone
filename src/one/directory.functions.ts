import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

// Public directory: only companies whose owner chose to publish, with a fixed list of public fields.
// "Verified" means Legalis Africa recorded a humanly checked official proof for the company.
export type PublicBusiness = { id: string; name: string; legalForm: string; country: string; city: string; activity: string; description: string; phone: string; verified: boolean; since: string; products?: { name: string; description: string; price: number | null }[] };

type Row = { id: string; name: string; legal_form: string; country: string; city: string; activity: string; public_description: string; public_phone: string; created_at: string };
const COLS = 'id, name, legal_form, country, city, activity, public_description, public_phone, created_at';

async function verifiedIds(ids: string[]): Promise<Set<string>> {
  if (!ids.length) return new Set();
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const { data } = await supabaseAdmin.from('records').select('business_id').in('business_id', ids).eq('kind', 'formalizations').eq('status', 'OFFICIAL_PROOF_RECORDED');
  return new Set((data ?? []).map(r => r.business_id as string));
}
const map = (r: Row, v: Set<string>): PublicBusiness => ({ id: r.id, name: r.name, legalForm: r.legal_form, country: r.country, city: r.city, activity: r.activity, description: r.public_description, phone: r.public_phone, verified: v.has(r.id), since: r.created_at });

export const listDirectory = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => z.object({ q: z.string().trim().max(80).optional(), country: z.string().length(2).optional() }).parse(d ?? {}))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    let query = supabaseAdmin.from('businesses').select(COLS).eq('public_profile', true).order('name').limit(200);
    if (data.country) query = query.eq('country', data.country);
    const { data: rows, error } = await query;
    if (error) { console.error('directory', error); return []; }
    let list = (rows ?? []) as Row[];
    if (data.q) { const s = data.q.toLowerCase(); list = list.filter(r => `${r.name} ${r.activity} ${r.city}`.toLowerCase().includes(s)); }
    const v = await verifiedIds(list.map(r => r.id));
    return list.map(r => map(r, v));
  });

export const getPublicBusiness = createServerFn({ method: 'GET' })
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const { data: row } = await supabaseAdmin.from('businesses').select(COLS).eq('id', data.id).eq('public_profile', true).maybeSingle();
    if (!row) return null;
    const { data: products } = await supabaseAdmin.from('business_products').select('name, description, price_fcfa').eq('business_id', data.id).eq('active', true).order('created_at').limit(30);
    return { ...map(row as Row, await verifiedIds([data.id])), products: (products ?? []).map(p => ({ name: p.name, description: p.description ?? '', price: p.price_fcfa })) };
  });
