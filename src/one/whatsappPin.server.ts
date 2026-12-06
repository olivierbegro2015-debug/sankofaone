import type { SupabaseClient } from '@supabase/supabase-js';
import { pinError, pinLockAfterFailure } from './whatsappPin';

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function derive(pin: string, salt: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100_000 }, key, 256));
}
function same(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }

export async function pinConfigured(db: SupabaseClient<any>, userId: string): Promise<boolean> {
  const { data, error } = await db.from('whatsapp_pins').select('user_id').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('pin read failed'); return Boolean(data);
}
export async function setWaPin(db: SupabaseClient<any>, userId: string, pin: string): Promise<string | null> {
  const err = pinError(pin); if (err) return err;
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  const { error } = await db.from('whatsapp_pins').upsert({ user_id: userId, salt, pin_hash: await derive(pin, salt), failed_count: 0, locked_until: null, updated_at: new Date().toISOString() });
  if (error) throw new Error('pin write failed'); return null;
}
export type PinCheck = 'ok' | 'wrong' | 'locked' | 'none';
export async function verifyWaPin(db: SupabaseClient<any>, userId: string, pin: string, now = Date.now()): Promise<PinCheck> {
  const { data, error } = await db.from('whatsapp_pins').select('pin_hash,salt,failed_count,locked_until').eq('user_id', userId).maybeSingle();
  if (error) throw new Error('pin read failed');
  if (!data) return 'none';
  if (data.locked_until && new Date(data.locked_until).getTime() > now) return 'locked';
  const ok = same(await derive(pin, data.salt), data.pin_hash);
  const failed = ok ? 0 : (data.locked_until ? 0 : data.failed_count) + 1;
  const { error: upErr } = await db.from('whatsapp_pins').update({ failed_count: failed, locked_until: ok ? null : pinLockAfterFailure(failed, now) }).eq('user_id', userId);
  if (upErr) throw new Error('pin write failed');
  return ok ? 'ok' : failed >= 5 ? 'locked' : 'wrong';
}
