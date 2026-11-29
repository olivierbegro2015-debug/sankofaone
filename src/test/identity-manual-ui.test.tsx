import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
const read = vi.hoisted(() => vi.fn());
const request = vi.hoisted(() => vi.fn(async (_path: string, _options: unknown) => ({ id: 'document-test' })));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => read }));
vi.mock('@/one/identity.functions', () => ({ readIdentityDocument: read }));
vi.mock('@/one/api', () => ({ request }));
vi.mock('@/one/fileBase64', () => ({ readFileBase64: async () => 'a'.repeat(120) }));
import { IdentityScan } from '@/one/IdentityScan';
describe('photo et identité saisies sans OCR', () => {
  it('confirme les valeurs saisies sans appel IA, par les mêmes endpoints autorisés', async () => {
    const done = vi.fn();
    const { container } = render(<IdentityScan businessId="test-business" recordId="test-record" onDone={done} />);
    const input = container.querySelector('input[type=file]');
    if (!input) throw new Error('Missing upload');
    fireEvent.change(input, { target: { files: [new File(['fake photo'], 'test.png', { type: 'image/png' })] } });
    await screen.findByLabelText('Nom');
    fireEvent.change(screen.getByLabelText('Type de pièce'), { target: { value: 'CNI' } });
    fireEvent.change(screen.getByLabelText('Nom'), { target: { value: 'TEST' } });
    fireEvent.change(screen.getByLabelText('Prénoms'), { target: { value: 'Essai' } });
    fireEvent.change(screen.getByLabelText('Numéro de la pièce'), { target: { value: 'FAKE-TEST' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer et rattacher au dossier' }));
    await waitFor(() => expect(done).toHaveBeenCalledWith({ surname: 'TEST', givenNames: 'Essai' }));
    expect(read).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(2);
    expect(request.mock.calls[1]?.[0]).toBe('/v2/businesses/test-business/formalizations/test-record');
  });
});