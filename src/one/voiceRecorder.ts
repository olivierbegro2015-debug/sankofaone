// Enregistrement au micro (téléphone ou ordinateur) converti en WAV mono 22 kHz : format d'archive des corpus vocaux.
// Navigateur uniquement : appelé depuis des gestes de l'utilisateur, jamais au rendu serveur.
export const WAV_RATE = 22050;

export function pcmToWav(samples: Float32Array, rate = WAV_RATE): Uint8Array {
  const out = new Uint8Array(44 + samples.length * 2);
  const v = new DataView(out.buffer);
  const w = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + samples.length * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36, 'data'); v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) { const x = Math.max(-1, Math.min(1, samples[i] ?? 0)); v.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true); }
  return out;
}

export async function blobToWav(blob: Blob, rate = WAV_RATE): Promise<{ bytes: Uint8Array; durationMs: number }> {
  const W = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  const AC = W.AudioContext ?? W.webkitAudioContext;
  if (!AC) throw new Error('Audio indisponible dans ce navigateur.');
  const ctx = new AC();
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  void ctx.close();
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
  const src = off.createBufferSource(); src.buffer = decoded; src.connect(off.destination); src.start();
  const rendered = await off.startRendering();
  return { bytes: pcmToWav(rendered.getChannelData(0), rate), durationMs: Math.round(decoded.duration * 1000) };
}

export const toBase64 = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

/** Démarre le micro ; `stop()` rend l'enregistrement en WAV. */
export async function startRecording(maxMs = 60_000): Promise<{ stop: () => Promise<{ bytes: Uint8Array; durationMs: number }>; cancel: () => void }> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('L’enregistrement n’est pas disponible dans ce navigateur. Importe plutôt un fichier WAV ou MP3.');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false } });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<Blob>(res => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); res(new Blob(chunks, { type: rec.mimeType })); }; });
  rec.start();
  const timer = setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, maxMs);
  return {
    stop: async () => { clearTimeout(timer); if (rec.state === 'recording') rec.stop(); return blobToWav(await done); },
    cancel: () => { clearTimeout(timer); if (rec.state === 'recording') rec.stop(); },
  };
}
