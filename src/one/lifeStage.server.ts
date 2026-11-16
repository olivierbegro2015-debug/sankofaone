// Étape de vie de chaque entreprise (active, en fermeture, fermée), lue seulement dans les modifications
// inscrites après preuve vérifiée (fermeture puis fin de la fermeture). Une lecture impossible lève une erreur :
// une entreprise n'est jamais présentée comme active ou fermée par défaut.
import type { SupabaseClient } from '@supabase/supabase-js';
import { lifeStage, type LifeStage } from './corporateChange';

export async function lifeStages(db: SupabaseClient, ids: readonly string[]): Promise<Map<string, LifeStage>> {
  const out = new Map<string, LifeStage>();
  if (!ids.length) return out;
  const { data, error } = await db.from('corporate_change_requests').select('business_id, change_type, status').in('business_id', [...ids]).in('change_type', ['DISSOLUTION', 'CLOTURE']).eq('status', 'APPLIED');
  if (error) throw new Error(`life stage ${error.code}`);
  for (const id of ids) out.set(id, lifeStage((data ?? []).filter(r => r.business_id === id).map(r => ({ type: r.change_type as string, status: r.status as string, answers: null }))));
  return out;
}
