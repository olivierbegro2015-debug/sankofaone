// Browser-safe rules for WhatsApp files in the back-office centre (inbound references, outbound limits).
export type MediaKind = 'image' | 'document' | 'audio' | 'video' | 'sticker';
export type InboundMediaRef = { kind: MediaKind; mediaId: string; mime: string | null; filename: string | null; caption: string | null };

const KINDS: MediaKind[] = ['image', 'document', 'audio', 'video', 'sticker'];
const str = (v: unknown, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null);

export function inboundMediaRef(m: Record<string, unknown>): InboundMediaRef | null {
  const kind = m['type'];
  if (typeof kind !== 'string' || !KINDS.includes(kind as MediaKind)) return null;
  const o = m[kind] as Record<string, unknown> | undefined;
  const mediaId = str(o?.['id'], 200);
  if (!mediaId) return null;
  return { kind: kind as MediaKind, mediaId, mime: str(o?.['mime_type'], 80)?.split(';')[0]?.trim() ?? null, filename: str(o?.['filename'], 200), caption: str(o?.['caption'], 1000) };
}

export function mediaLabel(kind: string): string {
  return kind === 'image' ? '[photo]' : kind === 'document' ? '[document]' : kind === 'audio' ? '[message vocal]' : kind === 'video' ? '[vidéo]' : kind === 'sticker' ? '[autocollant]' : '[fichier]';
}

/** Meta Cloud API limits for what the advisor may send. */
export const OUT_RULES = {
  image: { max: 5 * 1024 * 1024, mimes: ['image/jpeg', 'image/png'] },
  audio: { max: 16 * 1024 * 1024, mimes: ['audio/ogg', 'audio/mpeg', 'audio/mp4', 'audio/aac', 'audio/amr'] },
  document: { max: 16 * 1024 * 1024, mimes: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain'] },
} as const;
export type OutKind = keyof typeof OUT_RULES;
/** Server-function payloads travel as base64; keep them well under the worker request limit. */
export const OUT_MAX_BYTES = 8 * 1024 * 1024;

export function outboundKind(mime: string): OutKind | null {
  const base = mime.split(';')[0]!.trim().toLowerCase();
  for (const k of Object.keys(OUT_RULES) as OutKind[]) if ((OUT_RULES[k].mimes as readonly string[]).includes(base)) return k;
  return null;
}

export function checkOutbound(mime: string, size: number): { ok: true; kind: OutKind } | { ok: false; reason: string } {
  const kind = outboundKind(mime);
  if (!kind) return { ok: false, reason: 'Type de fichier non accepté par WhatsApp (photo JPG/PNG, PDF, Word, Excel, texte ou audio OGG/MP3/M4A/AAC/AMR).' };
  if (size <= 0) return { ok: false, reason: 'Fichier vide.' };
  if (size > Math.min(OUT_RULES[kind].max, OUT_MAX_BYTES)) return { ok: false, reason: kind === 'image' ? 'Photo trop lourde (5 Mo au maximum).' : 'Fichier trop lourd (8 Mo au maximum).' };
  return { ok: true, kind };
}

export function safeFilename(name: string): string {
  const n = name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().slice(0, 120);
  return n || 'fichier';
}

/** Antivirus outcome for a received file. Only "clean" opens without a warning; "malicious" never opens. */
export type AvStatus = 'clean' | 'malicious' | 'suspicious' | 'unknown' | 'unavailable';
export function avVerdict(stats: { malicious?: number; suspicious?: number; harmless?: number; undetected?: number } | null): AvStatus {
  if (!stats) return 'unknown';
  if ((stats.malicious ?? 0) > 0) return 'malicious';
  if ((stats.suspicious ?? 0) > 0) return 'suspicious';
  return (stats.harmless ?? 0) + (stats.undetected ?? 0) > 0 ? 'clean' : 'unknown';
}
export const AV_WARNING: Record<Exclude<AvStatus, 'clean'>, string> = {
  malicious: 'Fichier dangereux détecté par l’antivirus : ouverture bloquée.',
  suspicious: 'L’antivirus juge ce fichier suspect. Ne l’ouvre que si tu fais confiance à l’expéditeur.',
  unknown: 'L’antivirus ne connaît pas ce fichier : il n’a pas pu être confirmé sain. Ouvre-le avec prudence.',
  unavailable: 'Contrôle antivirus indisponible : ce fichier n’a pas été analysé. Ouvre-le avec prudence.',
};
