import { ActivityEmail, type ActivityEmailProps } from './activity-email'
import { EMAIL_COPY, asLang, fill } from '@/one/email/activityEmails'
import type { TemplateEntry } from './registry'

const DossierReceivedEmail = (p: Omit<ActivityEmailProps, 'kind'>) => ActivityEmail({ ...p, kind: 'dossier_received' })

export const template = {
  component: DossierReceivedEmail,
  subject: (d: Record<string, any>) => fill(EMAIL_COPY.dossier_received[asLang(d['lang'])].subject, d),
  displayName: 'Dossier reçu',
  previewData: { lang: 'fr', company: 'Awa Services SARLU', dossier: 'Création · Awa Services', url: 'https://sankofaone.com/espace-client' },
} satisfies TemplateEntry
