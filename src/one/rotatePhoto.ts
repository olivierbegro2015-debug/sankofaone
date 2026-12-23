import { quarterTurn } from './v5/pieceUpload';

/** Browser event helper: rotate the actual bytes before upload, never a stored original. */
export async function rotatePhoto(b64: string, mime: string, maxBytes: number): Promise<string> {
  const bytes = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes], { type: mime }));
  try {
    const canvas = document.createElement('canvas');
    const size = quarterTurn(bitmap.width, bitmap.height);
    canvas.width = size.width; canvas.height = size.height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Rotation impossible sur ce téléphone. Tu peux envoyer la photo telle quelle.');
    context.translate(size.width / 2, size.height / 2);
    context.rotate(Math.PI / 2);
    context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, mime, 0.92));
    if (!blob || blob.size > maxBytes) throw new Error('Photo trop lourde après rotation. Envoie-la telle quelle ou reprends-la.');
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
      reader.onerror = () => reject(new Error('Rotation impossible sur ce téléphone. Tu peux envoyer la photo telle quelle.'));
      reader.readAsDataURL(blob);
    });
  } finally { bitmap.close(); }
}