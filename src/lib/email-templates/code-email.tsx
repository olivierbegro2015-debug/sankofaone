import * as React from 'react'
import { Body, Button, Container, Head, Heading, Html, Link, Preview, Text } from '@react-email/components'

interface CodeEmailProps {
  siteName: string
  title: string
  intro: string
  /** 6-digit code to type in the app; without it the e-mail shows only the confirmation button. */
  token?: string
  confirmationUrl?: string
}

// Auth email showing the 6-digit code to type in the app, or a confirmation button when there is no code.
export const CodeEmail = ({ siteName, title, intro, token, confirmationUrl }: CodeEmailProps) => (
  <Html lang="fr" dir="ltr">
    <Head />
    <Preview>{token ? `Ton code ${siteName} : ${token}` : title}</Preview>
    <Body style={main}>
      <Container style={container}>
        <Heading style={h1}>{title}</Heading>
        <Text style={text}>{intro}</Text>
        {token ? (
          <>
            <Text style={code}>{token}</Text>
            <Text style={text}>Ce code expire dans 10 minutes. Ne le partage avec personne.</Text>
          </>
        ) : confirmationUrl ? (
          <Button href={confirmationUrl} style={button}>Activer mon compte</Button>
        ) : null}
        {token && confirmationUrl ? (
          <Text style={small}>
            Tu peux aussi <Link href={confirmationUrl} style={link}>cliquer ici</Link> depuis cet appareil.
          </Text>
        ) : null}
        <Text style={footer}>Si tu n’as rien demandé, ignore simplement ce message. — {siteName}</Text>
      </Container>
    </Body>
  </Html>
)

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, sans-serif' }
const container = { padding: '24px 25px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: '#0b1f3a', margin: '0 0 18px' }
const text = { fontSize: '14px', color: '#55575d', lineHeight: '1.5', margin: '0 0 18px' }
const code = { fontSize: '32px', fontWeight: 'bold' as const, letterSpacing: '8px', color: '#0b1f3a', backgroundColor: '#fbf3d9', border: '1px solid #c9a227', borderRadius: '8px', padding: '14px 0', textAlign: 'center' as const, margin: '0 0 18px' }
const button = { backgroundColor: '#0b1f3a', color: '#ffffff', fontSize: '15px', fontWeight: 'bold' as const, borderRadius: '8px', padding: '14px 22px', textDecoration: 'none', display: 'inline-block', margin: '0 0 18px' }
const small = { fontSize: '12px', color: '#777777', margin: '0 0 12px' }
const link = { color: '#8a6d12' }
const footer = { fontSize: '12px', color: '#999999', margin: '24px 0 0' }
