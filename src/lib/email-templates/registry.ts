import type { ComponentType } from 'react'
import { template as dossierReceived } from './dossier-received'
import { template as appointmentReminder } from './appointment-reminder'
import { template as actionReminder } from './action-reminder'
import { template as securityAlert } from './security-alert'
import { template as staffAlert } from './staff-alert'

export interface TemplateEntry {
  component: ComponentType<any>
  subject: string | ((data: Record<string, any>) => string)
  displayName?: string
  previewData?: Record<string, any>
  /** Fixed recipient — overrides caller-provided recipientEmail when set. */
  to?: string
}

/**
 * Template registry — maps template names to their React Email components.
 * Import and register new templates here after creating them in this directory.
 *
 * Example:
 *   import { template as welcomeTemplate } from './welcome'
 *   // then add to TEMPLATES: 'welcome': welcomeTemplate
 */
export const TEMPLATES: Record<string, TemplateEntry> = {
  'dossier-received': dossierReceived,
  'appointment-reminder': appointmentReminder,
  'action-reminder': actionReminder,
  'security-alert': securityAlert,
  'staff-alert': staffAlert,
}
