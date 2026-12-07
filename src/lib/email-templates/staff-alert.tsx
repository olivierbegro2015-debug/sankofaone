import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import type { TemplateEntry } from './registry'

interface Props { title?: string; body?: string; high?: boolean; url?: string }

// Back-office alert for the Legalis Africa team (French only, no client personal data beyond the company name).
const StaffAlertEmail = ({ title, body, high, url }: Props) => (
  <Html lang="fr" dir="ltr">
    <Head />
    <Preview>{title ?? 'Nouvelle alerte back-office'}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Text style={brand}>SANKOFA ONE · BACK-OFFICE</Text>
        {high ? <Text style={badge}>À traiter en priorité</Text> : null}
        <Heading style={h1}>{title ?? 'Nouvelle alerte back-office'}</Heading>
        <Text style={text}>{body ?? ''}</Text>
        <Text style={text}>Ouvre le back-office pour voir le détail et agir.</Text>
        {url ? <Section style={{ margin: '8px 0 22px' }}><Button href={url} style={button}>Ouvrir le back-office</Button></Section> : null}
        <Text style={footer}>Alerte automatique envoyée à l’équipe Legalis Africa autorisée pour ce pays.</Text>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: StaffAlertEmail,
  subject: (d: Record<string, any>) => `${d['high'] ? '[Priorité] ' : ''}${String(d['title'] ?? 'Alerte back-office')} · SANKOFA ONE`,
  displayName: 'Alerte back-office',
  previewData: { title: 'Dossier de création déposé : à vérifier', body: 'Boutique Awa · CI', high: true, url: 'https://www.sankofaone.com/?espace=1#admin' },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px 25px', maxWidth: '560px' }
const brand = { fontSize: '12px', fontWeight: 'bold' as const, letterSpacing: '3px', color: '#8a6d12', margin: '0 0 12px' }
const badge = { display: 'inline-block', fontSize: '12px', fontWeight: 'bold' as const, color: '#0b1f3a', backgroundColor: '#f5d77a', borderRadius: '6px', padding: '4px 10px', margin: '0 0 12px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: '#0b1f3a', margin: '0 0 18px' }
const text = { fontSize: '14px', color: '#55575d', lineHeight: '1.55', margin: '0 0 14px' }
const button = { backgroundColor: '#0b1f3a', color: '#f5d77a', border: '1px solid #c9a227', borderRadius: '8px', fontSize: '14px', fontWeight: 'bold' as const, padding: '12px 20px', textDecoration: 'none' }
const footer = { fontSize: '12px', color: '#888888', margin: '26px 0 0', lineHeight: '1.5' }
