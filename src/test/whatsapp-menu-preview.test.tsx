import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WhatsAppMenuPreview } from '@/one/WhatsAppMenuPreview';

describe('aperçu local WhatsApp', () => {
  it('permet de suivre le lien stock depuis un parcours PNRI sans envoyer ni enregistrer une démarche', () => {
    render(<WhatsAppMenuPreview country="CI" lang="fr" />);
    const send = (message: string) => {
      fireEvent.change(screen.getByLabelText('Message de test WhatsApp'), { target: { value: message } });
      fireEvent.click(screen.getByRole('button', { name: 'Tester' }));
    };
    send('PNRI');
    send('OUVRIR stock');
    const url = 'https://www.sankofaone.com/outils-gestion?country=CI&wa_lang=fr#stock';
    expect(screen.getByRole('link', { name: url }).getAttribute('href')).toBe(url);
    send('CONTINUER');
    expect(screen.queryByRole('link', { name: url })).toBeNull();
  });
  it('garde SN lors du choix EN et ne reconnaît Djeli que sur demande explicite', () => {
    render(<WhatsAppMenuPreview country="SN" lang="fr" />);
    const send = (message: string) => {
      fireEvent.change(screen.getByLabelText('Message de test WhatsApp'), { target: { value: message } });
      fireEvent.click(screen.getByRole('button', { name: 'Tester' }));
    };
    send('LANGUE EN');
    expect(screen.getByLabelText('Pays et langue de la conversation').textContent).toBe('SN · EN · Sans IA');
    send('Question libre');
    expect(screen.getByLabelText('Pays et langue de la conversation').textContent).toBe('SN · EN · Sans IA');
    send('DJELI');
    expect(screen.getByLabelText('Pays et langue de la conversation').textContent).toBe('SN · EN · Djeli demandé');
    send('STOP IA');
    expect(screen.getByLabelText('Pays et langue de la conversation').textContent).toBe('SN · EN · Sans IA');
  });
});