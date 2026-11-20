// Cahier IA lot 2 : mesure des minutes de voix (règles pures, sans réseau). Mode observation : on mesure, on ne bloque pas.
// Seules les voix payantes comptent : lecture à voix haute par le moteur de synthèse et transcription par un moteur autorisé.
// Gratuit : la dictée du navigateur (faite par le téléphone) et les phrases natives déjà enregistrées.

export type VoiceMeasure = 'MEASURED' | 'ESTIMATED';
/** Débit de lecture retenu pour estimer une durée quand le fichier audio est illisible (≈ 15 caractères par seconde). */
export const SPEECH_CHARS_PER_SECOND = 15;

const tag = (b: Uint8Array, o: number, s: string) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
const u32 = (b: Uint8Array, o: number) => (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;

/** Durée d'un WAV (RIFF/WAVE) : taille des données ÷ octets par seconde. null si l'en-tête est illisible. */
export function wavSeconds(b: Uint8Array): number | null {
  if (b.length < 44 || !tag(b, 0, 'RIFF') || !tag(b, 8, 'WAVE')) return null;
  let byteRate = 0;
  for (let o = 12; o + 8 <= b.length;) {
    const size = u32(b, o + 4);
    if (tag(b, o, 'fmt ') && o + 20 <= b.length) byteRate = u32(b, o + 16);
    if (tag(b, o, 'data')) {
      if (!byteRate) return null;
      const data = Math.min(size, b.length - (o + 8)); // en-tête parfois « illimité » : on garde les octets réellement reçus
      return data / byteRate;
    }
    o += 8 + size + (size % 2);
  }
  return null;
}

const MP3_KBPS: Record<'v1' | 'v2', number[]> = {
  v1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0],
  v2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0],
};
/** Durée d'un MP3 (couche III) à débit constant, lue sur la première trame. null si aucune trame valide. */
export function mp3Seconds(b: Uint8Array): number | null {
  let o = 0;
  if (b.length > 10 && tag(b, 0, 'ID3')) o = 10 + (((b[6]! & 0x7f) << 21) | ((b[7]! & 0x7f) << 14) | ((b[8]! & 0x7f) << 7) | (b[9]! & 0x7f));
  for (const end = Math.min(b.length - 4, o + 4096); o < end; o++) {
    if (b[o] !== 0xff || (b[o + 1]! & 0xe0) !== 0xe0) continue;
    const version = (b[o + 1]! >> 3) & 3, layer = (b[o + 1]! >> 1) & 3;
    if (version === 1 || layer !== 1) continue; // réservé, ou pas la couche III
    const kbps = MP3_KBPS[version === 3 ? 'v1' : 'v2'][(b[o + 2]! >> 4) & 15]!;
    if (!kbps) continue;
    return ((b.length - o) * 8) / (kbps * 1000);
  }
  return null;
}

/** Durée d'un fichier audio selon son type ; null si elle ne peut pas être lue. */
export function audioSeconds(b: Uint8Array, mime: string): number | null {
  const m = mime.toLowerCase();
  const s = /wav/.test(m) ? wavSeconds(b) : /mpeg|mp3/.test(m) ? mp3Seconds(b) : wavSeconds(b) ?? mp3Seconds(b);
  return s !== null && Number.isFinite(s) && s >= 0 ? s : null;
}

/** Secondes comptées : durée lue dans l'audio si possible, sinon estimée sur le texte lu ; toujours arrondie à la seconde supérieure, au moins 1. */
export function voiceUsage(bytes: Uint8Array, mime: string, spokenText = ''): { seconds: number; measure: VoiceMeasure } {
  const read = audioSeconds(bytes, mime);
  if (read !== null && read > 0) return { seconds: Math.max(1, Math.ceil(read)), measure: 'MEASURED' };
  return { seconds: Math.max(1, Math.ceil(spokenText.length / SPEECH_CHARS_PER_SECOND)), measure: 'ESTIMATED' };
}

/** Les quotas de voix sont exprimés en minutes ; le journal compte en secondes. */
export const voiceQuotaSeconds = (minutes: number) => Math.max(0, Math.round(minutes * 60));
