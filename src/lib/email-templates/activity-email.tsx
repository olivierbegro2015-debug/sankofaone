import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Preview, Section, Text } from '@react-email/components'
import { EMAIL_COPY, asLang, fill, type EmailKind, type EmailVars } from '@/one/email/activityEmails'

export interface ActivityEmailProps extends EmailVars { kind: EmailKind; lang?: string; url?: string }

// Shared layout of the activity e-mails (navy and gold, white body), wording from the browser-safe copy table.
export const ActivityEmail = ({ kind, lang, url, ...vars }: ActivityEmailProps) => {
  const l = asLang(lang)
  const c = EMAIL_COPY[kind][l]
  const rtl = l === 'ar'
  return (
    <Html lang={l} dir={rtl ? 'rtl' : 'ltr'}>
      <Head />
      <Preview>{fill(c.preview, vars)}</Preview>
      <Body style={main}>
        <Container style={{ ...container, textAlign: rtl ? 'right' : 'left' }}>
          <Text style={brand}>SANKOFA ONE</Text>
          <Heading style={h1}>{c.heading}</Heading>
          {c.lines.map((line, i) => <Text key={i} style={text}>{fill(line, vars)}</Text>)}
          {url ? <Section style={{ margin: '8px 0 22px' }}><Button href={url} style={button}>{c.cta}</Button></Section> : null}
          <Text style={footer}>{c.footer}</Text>
        </Container>
      </Body>
    </Html>
  )
}

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px 25px', maxWidth: '560px' }
const brand = { fontSize: '12px', fontWeight: 'bold' as const, letterSpacing: '3px', color: '#8a6d12', margin: '0 0 12px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: '#0b1f3a', margin: '0 0 18px' }
const text = { fontSize: '14px', color: '#55575d', lineHeight: '1.55', margin: '0 0 14px' }
const button = { backgroundColor: '#0b1f3a', color: '#f5d77a', border: '1px solid #c9a227', borderRadius: '8px', fontSize: '14px', fontWeight: 'bold' as const, padding: '12px 20px', textDecoration: 'none' }
const footer = { fontSize: '12px', color: '#888888', margin: '26px 0 0', lineHeight: '1.5' }
