import { createFileRoute, Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useState } from 'react';
import { LegalPage } from '@/one/LegalPage';
import { COMPANY } from '@/one/legal';
import { HONEYPOT_FIELD } from '@/one/antiSpam';
import { requestDataDeletion } from '@/one/dataDeletion.functions';

const TITLE = 'Suppression des données personnelles · Data deletion · Sankofa One';
const DESC = 'Demander la suppression de tes données Sankofa One, WhatsApp et Djeli. / Request deletion of your Sankofa One, WhatsApp and Djeli data.';

export const Route = createFileRoute('/data-deletion')({
  head: () => ({ meta: [
    { title: TITLE }, { name: 'description', content: DESC },
    { property: 'og:title', content: TITLE }, { property: 'og:description', content: DESC },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: DataDeletion,
});

type Lang = 'fr' | 'en';
const T = {
  fr: {
    title: 'Suppression des données personnelles', who: 'Responsable du traitement',
    law: 'Cette page applique la loi ivoirienne n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel (contrôle de l’ARTCI) et les exigences de Meta pour WhatsApp.',
    h1: '1. Le plus rapide : depuis ton compte', s1: 'Connecte-toi, puis ouvre Paramètres → Mes données → Supprimer mon compte. La suppression démarre tout de suite.',
    h2: '2. WhatsApp et Djeli', s2: 'Envoie STOP au +225 07 01 96 99 65 pour ne plus recevoir de messages. Pour effacer aussi tes conversations, ton numéro lié et tes questions à Djeli, utilise le formulaire ci-dessous.',
    h3: '3. Formulaire de demande', name: 'Nom et prénom', email: 'E-mail du compte', wa: 'Numéro WhatsApp (avec indicatif)', need: 'Indique au moins un e-mail ou un numéro WhatsApp.',
    scope: 'Données à supprimer', ch: { account: 'Compte Sankofa One', whatsapp: 'Conversations et numéro WhatsApp', djeli: 'Questions posées à Djeli', newsletter: 'Lettre d’information' },
    details: 'Précisions (facultatif)', send: 'Envoyer ma demande', sending: 'Envoi…',
    ok: 'Demande enregistrée. Ta référence :', okNext: 'Garde-la. Nous te contacterons sur le canal indiqué pour confirmer ton identité avant toute suppression.',
    err: 'La demande n’a pas pu être enregistrée. Réessaie ou écris à', rate: 'Trop de demandes depuis cette connexion. Réessaie dans une heure ou écris à',
    h4: '4. Vérification de ton identité', s4: 'Pour éviter qu’une autre personne efface tes données, nous t’envoyons un message sur l’e-mail ou le numéro WhatsApp du compte. Tu confirmes depuis ce canal. Si nécessaire, nous pouvons demander une pièce d’identité, qui n’est pas conservée après la vérification.',
    h5: '5. Délais et suivi', s5: 'Chaque demande reçoit une référence et est enregistrée avec sa date. Nous répondons dans un délai maximal d’un mois après la vérification de ton identité.',
    h6: '6. Ce qui doit être conservé', s6: 'Certaines pièces doivent être gardées par obligation légale : pièces comptables et paiements 10 ans (Acte uniforme OHADA relatif au droit comptable, art. 24), documents signés, dossiers de formalisation et journal d’actions non modifiable. Elles sont archivées, sans accès depuis ton compte, puis effacées à la fin du délai.',
    h7: '7. Recours', s7: 'En cas de désaccord, tu peux saisir l’ARTCI (Autorité de Régulation des Télécommunications/TIC de Côte d’Ivoire).', more: 'Voir aussi la', privacy: 'politique de confidentialité',
  },
  en: {
    title: 'Personal data deletion', who: 'Data controller',
    law: 'This page applies Ivorian Law No. 2013-450 of 19 June 2013 on the protection of personal data (supervised by ARTCI) and Meta’s requirements for WhatsApp.',
    h1: '1. Fastest: from your account', s1: 'Sign in, then open Settings → My data → Delete my account. Deletion starts immediately.',
    h2: '2. WhatsApp and Djeli', s2: 'Send STOP to +225 07 01 96 99 65 to stop receiving messages. To also erase your conversations, linked number and questions to Djeli, use the form below.',
    h3: '3. Request form', name: 'Full name', email: 'Account e-mail', wa: 'WhatsApp number (with country code)', need: 'Give at least an e-mail or a WhatsApp number.',
    scope: 'Data to delete', ch: { account: 'Sankofa One account', whatsapp: 'WhatsApp conversations and number', djeli: 'Questions asked to Djeli', newsletter: 'Newsletter' },
    details: 'Details (optional)', send: 'Send my request', sending: 'Sending…',
    ok: 'Request recorded. Your reference:', okNext: 'Keep it. We will contact you on the channel given to confirm your identity before deleting anything.',
    err: 'The request could not be recorded. Try again or write to', rate: 'Too many requests from this connection. Try again in an hour or write to',
    h4: '4. Identity check', s4: 'To stop someone else from erasing your data, we send a message to the account’s e-mail or WhatsApp number. You confirm from that channel. If needed we may ask for an ID document, which is not kept after the check.',
    h5: '5. Timing and tracking', s5: 'Every request gets a reference and is logged with its date. We answer within one month at most after your identity is confirmed.',
    h6: '6. What must be kept', s6: 'Some records must be kept by law: accounting records and payments for 10 years (OHADA Uniform Act on accounting law, art. 24), signed documents, formalisation files and the tamper-proof activity log. They are archived with no access from your account, then erased when the period ends.',
    h7: '7. Complaints', s7: 'If you disagree, you can contact ARTCI, the Ivorian data protection authority.', more: 'See also the', privacy: 'privacy policy',
  },
} as const;
type Ch = keyof typeof T.fr.ch;

function DataDeletion() {
  const [lang, setLang] = useState<Lang>('fr');
  useEffect(() => { if (!navigator.language.toLowerCase().startsWith('fr')) setLang('en'); }, []);
  const t = T[lang];
  const send = useServerFn(requestDataDeletion);
  const [startedAt] = useState(() => Date.now());
  const [f, setF] = useState({ fullName: '', email: '', whatsapp: '', details: '', hp: '' });
  const [chs, setChs] = useState<Ch[]>(['account', 'whatsapp', 'djeli']);
  const [state, setState] = useState<{ k: 'idle' | 'busy' | 'need' | 'err' | 'rate' } | { k: 'ok'; ref: string }>({ k: 'idle' });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!f.email.trim() && !f.whatsapp.trim()) return setState({ k: 'need' });
    setState({ k: 'busy' });
    try {
      const r = await send({ data: { ...f, channels: chs.length ? chs : ['account'], lang, elapsedMs: Date.now() - startedAt } });
      setState(r.ok ? { k: 'ok', ref: r.reference } : { k: r.reason === 'rate' ? 'rate' : 'err' });
    } catch { setState({ k: 'err' }); }
  }
  const mail = <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>;

  return <LegalPage title={t.title} updated="26 novembre 2026">
    <p role="group" aria-label="Langue / Language">
      <button type="button" className="c5-btn" aria-pressed={lang === 'fr'} onClick={() => setLang('fr')}>Français</button>{' '}
      <button type="button" className="c5-btn" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
    </p>
    <p lang={lang}><b>{t.who}</b> : {COMPANY.name}, RCCM {COMPANY.rccm}, {COMPANY.seat} · {mail} · {COMPANY.phone}</p>
    <p>{t.law}</p>
    <h2>{t.h1}</h2><p>{t.s1}</p>
    <h2>{t.h2}</h2><p>{t.s2}</p>
    <h2>{t.h3}</h2>
    {state.k === 'ok' ? <p role="status"><b>{t.ok} {state.ref}</b><br />{t.okNext}</p> :
    <form onSubmit={submit} style={{ display: 'grid', gap: '0.75rem', maxWidth: 520 }}>
      <label>{t.name}<input className="c5-input" required minLength={2} maxLength={120} value={f.fullName} onChange={e => setF({ ...f, fullName: e.target.value })} /></label>
      <label>{t.email}<input className="c5-input" type="email" maxLength={255} value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></label>
      <label>{t.wa}<input className="c5-input" type="tel" inputMode="tel" pattern="\+?[0-9 ]{8,20}" value={f.whatsapp} onChange={e => setF({ ...f, whatsapp: e.target.value })} /></label>
      <fieldset><legend>{t.scope}</legend>
        {(Object.keys(t.ch) as Ch[]).map(c => <label key={c} style={{ display: 'block' }}>
          <input type="checkbox" checked={chs.includes(c)} onChange={e => setChs(e.target.checked ? [...chs, c] : chs.filter(x => x !== c))} /> {t.ch[c]}</label>)}
      </fieldset>
      <label>{t.details}<textarea className="c5-input" maxLength={1000} rows={3} value={f.details} onChange={e => setF({ ...f, details: e.target.value })} /></label>
      <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} value={f.hp} onChange={e => setF({ ...f, hp: e.target.value })} />
      {state.k === 'need' && <p role="alert">{t.need}</p>}
      {state.k === 'err' && <p role="alert">{t.err} {mail}.</p>}
      {state.k === 'rate' && <p role="alert">{t.rate} {mail}.</p>}
      <button className="c5-btn c5-btn-primary" type="submit" disabled={state.k === 'busy'}>{state.k === 'busy' ? t.sending : t.send}</button>
    </form>}
    <h2>{t.h4}</h2><p>{t.s4}</p>
    <h2>{t.h5}</h2><p>{t.s5}</p>
    <h2>{t.h6}</h2><p>{t.s6}</p>
    <h2>{t.h7}</h2><p>{t.s7} {t.more} <Link to="/confidentialite">{t.privacy}</Link>.</p>
  </LegalPage>;
}
