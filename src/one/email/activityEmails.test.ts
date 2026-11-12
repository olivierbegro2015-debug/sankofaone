import { describe, expect, it } from 'vitest';
import { EMAIL_COPY, EMAIL_KINDS, deliverableEmail, emailEnabled, fill, formatWhen, reminderDue, reminderKey } from './activityEmails';
import { render } from '@react-email/render';
import * as React from 'react';
import { template as received } from '@/lib/email-templates/dossier-received';
import { template as reminder } from '@/lib/email-templates/appointment-reminder';

const NOW = Date.parse('2026-11-12T10:00:00Z');
const at = (h: number) => new Date(NOW + h * 3600_000).toISOString();

describe('E-mails d’activité', () => {
  it('sont actifs par défaut et le choix du client prime', () => {
    expect(emailEnabled({}, 'dossier_received')).toBe(true);
    expect(emailEnabled({ appointment_reminder: false }, 'appointment_reminder')).toBe(false);
    expect(emailEnabled({ appointment_reminder: false }, 'dossier_received')).toBe(true);
  });
  it('le rappel part dans les 24 h avant un rendez-vous confirmé, jamais à moins d’1 h', () => {
    expect(reminderDue({ status: 'CONFIRMED', scheduled_at: at(23) }, NOW)).toBe(true);
    expect(reminderDue({ status: 'CONFIRMED', scheduled_at: at(24) }, NOW)).toBe(true);
    expect(reminderDue({ status: 'CONFIRMED', scheduled_at: at(25) }, NOW)).toBe(false);
    expect(reminderDue({ status: 'CONFIRMED', scheduled_at: at(0.5) }, NOW)).toBe(false);
    expect(reminderDue({ status: 'REQUESTED', scheduled_at: at(5) }, NOW)).toBe(false);
    expect(reminderDue({ status: 'CANCELLED', scheduled_at: at(5) }, NOW)).toBe(false);
  });
  it('un rendez-vous déplacé donne un nouveau rappel', () => {
    expect(reminderKey('a', at(5))).not.toBe(reminderKey('a', at(6)));
  });
  it('n’écrit jamais aux adresses réservées des comptes WhatsApp', () => {
    expect(deliverableEmail('wa-2250700@whatsapp.sankofa-one.invalid', 'whatsapp.sankofa-one.invalid')).toBe(false);
    expect(deliverableEmail('', 'x.invalid')).toBe(false);
    expect(deliverableEmail('awa@example.com', 'whatsapp.sankofa-one.invalid')).toBe(true);
  });
  it('chaque e-mail existe dans les 5 langues sans jamais annoncer une validation officielle', () => {
    for (const k of EMAIL_KINDS) for (const l of ['fr', 'en', 'pt', 'es', 'ar'] as const) {
      const c = EMAIL_COPY[k][l];
      expect(c.subject && c.heading && c.cta && c.lines.length).toBeTruthy();
    }
    expect(EMAIL_COPY.dossier_received.fr.lines.join(' ')).toMatch(/ni une validation, ni un dépôt/);
    expect(fill('« {dossier} » de {company}', { dossier: 'X' })).toBe('« X » de —');
  });
  it('l’heure du rendez-vous est écrite avec son fuseau', () => {
    expect(formatWhen('2026-11-19T10:00:00Z', 'fr')).toMatch(/10:00.*UTC/);
  });
  it('les modèles s’affichent dans la langue demandée', async () => {
    const html = await render(React.createElement(received.component, { lang: 'pt', company: 'Awa', dossier: 'Criação', url: 'https://sankofaone.com/' }));
    expect(html).toContain('Recebemos o processo');
    expect(received.subject({ lang: 'en', dossier: 'Creation' })).toBe('Your file “Creation” has been received');
    const ar = await render(React.createElement(reminder.component, { lang: 'ar', company: 'Awa', when: 'x', mode: 'y', topic: 'z' }));
    expect(ar).toContain('dir="rtl"');
  });
});
