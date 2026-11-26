// Antivirus check of received WhatsApp files through VirusTotal, by SHA-256 fingerprint only:
// client files are never uploaded to VirusTotal (uploads are shared with its community).
import { avVerdict, type AvStatus } from './whatsappMedia';

export async function sha256Hex(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function scanByHash(sha256: string): Promise<AvStatus> {
  const key = process.env['VIRUSTOTAL_API_KEY'];
  if (!key) return 'unavailable';
  try {
    const res = await fetch(`https://www.virustotal.com/api/v3/files/${sha256}`, { headers: { 'x-apikey': key }, signal: AbortSignal.timeout(8000) });
    if (res.status === 404) return 'unknown';
    if (!res.ok) { console.error(`virustotal lookup failed [${res.status}]`); return 'unavailable'; }
    const j = await res.json() as { data?: { attributes?: { last_analysis_stats?: Record<string, number> } } };
    return avVerdict(j.data?.attributes?.last_analysis_stats ?? null);
  } catch { return 'unavailable'; }
}
