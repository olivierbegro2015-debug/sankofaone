// Server-only: remembers the devices and countries of each account and alerts the user (in-app, WhatsApp when
// allowed, e-mail) on a sign-in from a new device or a new country. Checked once per session; never blocks a request.
import type { SupabaseClient } from '@supabase/supabase-js';
import { COUNTRIES } from './countries';
import { deviceFingerprint, deviceLabel, loginAlertNeeded, type KnownDevice } from './loginAlert';
import { notifyUsers } from './notify.server';

type Db = SupabaseClient<any>;
const sha = async (s: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const seen = new Set<string>(); // per worker isolate: one check per session

export async function checkLogin(db: Db, userId: string, sessionId: string | undefined, ua: string, rawCountry: string | null) {
  if (!sessionId || seen.has(sessionId)) return;
  seen.add(sessionId);
  if (seen.size > 5000) seen.clear();
  try {
    const country = rawCountry && /^[A-Z]{2}$/.test(rawCountry) && rawCountry !== 'XX' && rawCountry !== 'T1' ? rawCountry : null;
    const hash = await sha(`${userId}:${deviceFingerprint(ua)}`);
    const { data, error } = await db.from('login_devices').select('device_hash, country').eq('user_id', userId).limit(200);
    if (error) throw new Error(error.code);
    const verdict = loginAlertNeeded((data ?? []) as KnownDevice[], hash, country);
    const label = deviceLabel(ua);
    const at = new Date().toISOString();
    await db.from('login_devices').upsert({ user_id: userId, device_hash: hash, country, label, last_seen: at }, { onConflict: 'user_id,device_hash' });
    if (verdict === 'NONE') return;
    const place = country ? (COUNTRIES.find(c => c.code === country)?.name ?? country) : 'pays inconnu';
    const key = `login:${hash}:${country ?? 'xx'}`;
    const fresh = await notifyUsers(db, [userId], { title: 'Nouvelle connexion à ton compte', body: `Connexion depuis ${label} (${place}). Si ce n’est pas toi, change ton mot de passe tout de suite.`, dedupeKey: key, alert: { type: 'security_alert', params: [label, place], key } });
    if (fresh.length) {
      const { sendActivityEmail } = await import('./email/activityEmails.server');
      const when = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'UTC' }).format(new Date()) + ' UTC';
      await sendActivityEmail(db, { userId, businessId: null, country: country ?? 'CI', kind: 'security_alert', key: `${key}:${userId}`.slice(0, 200), vars: { device: label, place, when } });
    }
  } catch (e) {
    console.error('login alert', (e as Error).message);
  }
}
