import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { signPdf } from '../one/documents.server';

describe('signature électronique', () => {
  it('ajoute une page de certificat et stocke un nouveau document signé', async () => {
    const src = await PDFDocument.create(); src.addPage(); const original = new Uint8Array(await src.save());
    const blank = await PDFDocument.create(); blank.addPage([10, 10]);
    const pngB64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
    const png = Uint8Array.from(atob(pngB64), c => c.charCodeAt(0));
    let stored: Uint8Array | null = null; let inserted: any = null;
    const db: any = { storage: { from: () => ({ upload: async (_p: string, c: Uint8Array) => { stored = c; return { error: null }; } }) }, from: () => ({ insert: async (row: any) => { inserted = row; return { error: null }; } }) };
    const r = await signPdf(db, { id: 'b', name: 'Test SARL', legalForm: 'SARL', country: 'CI', activity: '', city: 'Abidjan', status: '', role: 'OWNER' } as any, { original, originalName: 'Statuts.pdf', originalChecksum: 'a'.repeat(64), signaturePng: png, signerName: 'Awa Koné', signerEmail: 'awa@example.ci', signerId: '12345678-0000', ip: '' });
    const out = await PDFDocument.load(stored!);
    expect(out.getPageCount()).toBe(2);
    expect(inserted.category).toBe('Signés');
    expect(inserted.name).toContain('signé par Awa Koné');
    expect(r.checksum).toHaveLength(64);
  });
});
