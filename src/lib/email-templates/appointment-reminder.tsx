import { ActivityEmail, type ActivityEmailProps } from './activity-email'
import { EMAIL_COPY, asLang, fill } from '@/one/email/activityEmails'
import type { TemplateEntry } from './registry'

const AppointmentReminderEmail = (p: Omit<ActivityEmailProps, 'kind'>) => ActivityEmail({ ...p, kind: 'appointment_reminder' })

export const template = {
  component: AppointmentReminderEmail,
  subject: (d: Record<string, any>) => fill(EMAIL_COPY.appointment_reminder[asLang(d['lang'])].subject, d),
  displayName: 'Rappel de rendez-vous',
  previewData: { lang: 'fr', company: 'Awa Services SARLU', when: 'jeudi 19 novembre 2026 à 10:00 UTC', mode: 'Visioconférence', topic: 'Rédaction des statuts', url: 'https://sankofaone.com/espace-client' },
} satisfies TemplateEntry
