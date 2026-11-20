import { describe, expect, it } from 'vitest';
import { audioSeconds, mp3Seconds, voiceQuotaSeconds, voiceUsage, wavSeconds } from '@/one/aiVoice';
import { AI_QUOTAS, FEATURE_CATEGORY, quotaUnits, unitOf } from '@/one/aiEntitlements';

function wav(seconds: number, rate = 24000): Uint8Array {
  const data = Math.round(seconds * rate * 2);
  const b = new Uint8Array(44 + data); const v = new DataView(b.buffer);
  const w = (o: number, s: string) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0));
  w(0, 'RIFF'); v.setUint32(4, 36 + data, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, data, true);
  return b;
}
function mp3(seconds: number, kbps = 128): Uint8Array {
  const b = new Uint8Array(Math.round((seconds * kbps * 1000) / 8));
  b[0] = 0xff; b[1] = 0xfb; b[2] = 0x90; // MPEG-1 couche III, 128 kb/s
  return b;
}

describe('Cahier IA lot 2 : minutes de voix', () => {
  it('lit la durée exacte d’un WAV (2,5 s → 3 s comptées)', () => {
    expect(wavSeconds(wav(2.5))).toBeCloseTo(2.5, 5);
    expect(voiceUsage(wav(2.5), 'audio/wav')).toEqual({ seconds: 3, measure: 'MEASURED' });
  });
  it('lit la durée d’un MP3 à débit constant (10 s à 128 kb/s)', () => {
    expect(mp3Seconds(mp3(10))).toBeCloseTo(10, 1);
    expect(audioSeconds(mp3(10), 'audio/mpeg')).toBeCloseTo(10, 1);
  });
  it('audio illisible : durée estimée sur le texte lu (150 caractères → 10 s), marquée estimée', () => {
    expect(voiceUsage(new Uint8Array(20), 'audio/wav', 'a'.repeat(150))).toEqual({ seconds: 10, measure: 'ESTIMATED' });
  });
  it('compte toujours au moins 1 seconde', () => {
    expect(voiceUsage(wav(0.2), 'audio/wav').seconds).toBe(1);
  });
  it('quotas de voix en minutes convertis en secondes : dossier 5 min = 300 s, TPE 10 min = 600 s, PME 30 min = 1 800 s', () => {
    expect(quotaUnits('voice', AI_QUOTAS.DOSSIER.voice)).toBe(300);
    expect(quotaUnits('voice', AI_QUOTAS.TPE.voice)).toBe(600);
    expect(quotaUnits('voice', AI_QUOTAS.PME.voice)).toBe(1800);
    expect(voiceQuotaSeconds(5)).toBe(300);
  });
  it('lecture à voix haute et transcription vont dans la voix (secondes), pas dans les questions', () => {
    expect(FEATURE_CATEGORY['voice_tts']).toBe('voice');
    expect(FEATURE_CATEGORY['voice_asr']).toBe('voice');
    expect(unitOf('voice')).toBe('second');
    expect(unitOf('text')).toBe('call');
    expect(quotaUnits('text', 25)).toBe(25);
  });
});
