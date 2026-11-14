import { ActivityEmail, type ActivityEmailProps } from './activity-email'
import { EMAIL_COPY, asLang, fill } from '@/one/email/activityEmails'
import type { TemplateEntry } from './registry'

const SecurityAlertEmail = (p: Omit<ActivityEmailProps, 'kind'>) => ActivityEmail({ ...p, kind: 'security_alert' })

export const template = {
  component: SecurityAlertEmail,
  subject: (d: Record<string, any>) => fill(EMAIL_COPY.security_alert[asLang(d['lang'])].subject, d),
  displayName: 'Alerte de connexion',
  previewData: { lang: 'fr', device: 'Chrome sur Android', place: 'Côte d’Ivoire', when: 'samedi 14 novembre 2026 à 23:10 UTC', url: 'https://www.sankofaone.com/' },
} satisfies TemplateEntry
