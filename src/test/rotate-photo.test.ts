import { afterEach, describe, expect, it, vi } from 'vitest';
import { rotatePhoto } from '@/one/rotatePhoto';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe('rotation avant envoi du justificatif', () => {
  function setup(blob: Blob | null) {
    const bitmap = { width: 120, height: 80, close: vi.fn() };
    vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue(bitmap));
    const draw = vi.fn();
    const canvas = { width: 0, height: 0, getContext: () => ({ translate: vi.fn(), rotate: vi.fn(), drawImage: draw }), toBlob: (done: (v: Blob | null) => void) => done(blob) };
    vi.spyOn(document, 'createElement').mockReturnValue(canvas as unknown as HTMLCanvasElement);
    return { bitmap, canvas, draw };
  }
  it('échange largeur et hauteur et renvoie les nouveaux octets', async () => {
    const { bitmap, canvas, draw } = setup(new Blob(['turned'], { type: 'image/png' }));
    expect(await rotatePhoto(btoa('original'), 'image/png', 100)).toBe(btoa('turned'));
    expect(canvas).toMatchObject({ width: 80, height: 120 });
    expect(draw).toHaveBeenCalledWith(bitmap, -60, -40);
    expect(bitmap.close).toHaveBeenCalledOnce();
  });
  it('refuse une image tournée dépassant la limite sans produire de fichier', async () => {
    const { bitmap } = setup(new Blob(['too big']));
    await expect(rotatePhoto(btoa('original'), 'image/png', 2)).rejects.toThrow('Photo trop lourde après rotation');
    expect(bitmap.close).toHaveBeenCalledOnce();
  });
});
