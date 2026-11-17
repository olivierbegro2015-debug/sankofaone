// États financiers lot 2 : l'aperçu avant import et l'envoi (moteur simulé).
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const request = vi.fn();
vi.mock('@/one/api', () => ({ request: (...a: unknown[]) => request(...a) }));
vi.mock('../api', () => ({ request: (...a: unknown[]) => request(...a) }));

import { EfCaseSources } from '@/one/EfCaseSources';

const detail = { case: { id: 'case1', fiscalYear: 2025, revision: 1, firstFiscalYear: false }, sources: [], open: true,
  checks: [{ code: 'C01', title: 'Balance équilibrée', status: 'BLOQUANT', message: 'Importe la balance de l’exercice.' }], summary: { blocking: 1, alerts: 0, later: 0, ready: false } };
const file = (rows: string[]) => {
  const text = rows.join('\n'); const f = new File([text], 'balance.csv', { type: 'text/csv' });
  Object.defineProperty(f, 'arrayBuffer', { value: () => Promise.resolve(new TextEncoder().encode(text).buffer) }); // jsdom
  return f;
};

describe('Mes fichiers comptables', () => {
  beforeEach(() => { request.mockReset(); request.mockImplementation((path: string, opts?: { method?: string }) => Promise.resolve(opts?.method === 'POST' ? { id: 's1' } : detail)); });

  it('shows a preview, then sends the file with the chosen columns and a request id', async () => {
    const { container } = render(<EfCaseSources businessId="b1" caseId="case1" isOwner />);
    await screen.findByText('Mes fichiers comptables');
    const input = container.querySelector('input[type=file]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [file(['Compte;Intitulé;Solde débit;Solde crédit', '521000;Banque;1 000;', '101000;Capital;;1 000'])] } });
    await screen.findByText('Aperçu avant import', { selector: 'strong' });
    expect(screen.getByText('521000')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Importer ce fichier' }));
    await waitFor(() => expect(request.mock.calls.some(c => String(c[0]).endsWith('/sources'))).toBe(true));
    const call = request.mock.calls.find(c => String(c[0]).endsWith('/sources'))!;
    const body = JSON.parse(call[1].body);
    expect(body).toMatchObject({ kind: 'BALANCE_N', fileName: 'balance.csv', mapping: { headerRow: 0, columns: { account: 0, label: 1, closeD: 2, closeC: 3 } } });
    expect(body.clientRequestId).toMatch(/^[0-9a-f-]{36}$/);
    expect(atob(body.contentBase64)).toContain('521000');
  });

  it('an unreadable row blocks the import button: nothing is sent', async () => {
    const { container } = render(<EfCaseSources businessId="b1" caseId="case1" isOwner />);
    await screen.findByText('Mes fichiers comptables');
    fireEvent.change(container.querySelector('input[type=file]') as HTMLInputElement, { target: { files: [file(['Compte;Solde débit;Solde crédit', '521000;mille;'])] } });
    await screen.findByText('Aperçu avant import', { selector: 'strong' });
    expect((screen.getByRole('button', { name: 'Importer ce fichier' }) as HTMLButtonElement).disabled).toBe(true);
    expect(request.mock.calls.some(c => String(c[0]).endsWith('/sources'))).toBe(false);
  });
});
