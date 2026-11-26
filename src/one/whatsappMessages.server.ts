// Conversation history for the back-office WhatsApp Business Center (server only, service-role table).
// Logging never blocks a reply: a failed write is reported in the logs only.
import type { SupabaseClient } from '@supabase/supabase-js';

type Row = { wa_id: string; direction: 'in' | 'out'; author: 'client' | 'djeli' | 'advisor' | 'system'; kind?: string; body: string; meta_message_id?: string | null; status?: string; author_user_id?: string | null; media_id?: string | null; mime?: string | null; filename?: string | null; storage_path?: string | null; size_bytes?: number | null };

export async function logWhatsAppMessage(db: SupabaseClient<any>, row: Row): Promise<void> {
  const { error } = await db.from('whatsapp_messages').upsert({ ...row, body: row.body.slice(0, 4000) }, { onConflict: 'meta_message_id', ignoreDuplicates: true });
  if (error) console.error('whatsapp history write failed', error.code);
}
