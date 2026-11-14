import { ActivityEmail, type ActivityEmailProps } from './activity-email'
import { EMAIL_COPY, asLang, fill } from '@/one/email/activityEmails'
import type { TemplateEntry } from './registry'

const ActionReminderEmail = (p: Omit<ActivityEmailProps, 'kind'>) => ActivityEmail({ ...p, kind: 'action_reminder' })

export const template = {
  component: ActionReminderEmail,
  subject: (d: Record<string, any>) => fill(EMAIL_COPY.action_reminder[asLang(d['lang'])].subject, d),
  displayName: 'Relance d’action',
  previewData: { lang: 'fr', company: 'Awa Services SARLU', title: 'Ajoute ton certificat', body: 'Dès que tu reçois le certificat de ton entreprise, ajoute-le dans « Mon suivi ».', url: 'https://www.sankofaone.com/' },
} satisfies TemplateEntry
