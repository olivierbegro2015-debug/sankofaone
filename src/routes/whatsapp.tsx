import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { C5Head, C5Shell, publicNav } from '@/one/v5/Shell';
import { useUiLang } from '@/one/useUiLang';
import { SiteFooter } from '@/one/SiteFooter';
import { COMPANY } from '@/one/legal';
import { COUNTRIES } from '@/one/countries';
import { L } from '@/one/appI18n';
import { whatsappChannelStatus } from '@/one/whatsapp.functions';
import { useUrlCountry } from '@/one/useUrlCountry';
import { useVisitorPrefs } from '@/one/visitorPrefs';
import { WhatsAppMenuPreview } from '@/one/WhatsAppMenuPreview';
import { transactionMenu } from '@/one/whatsappTransaction';
import { loginHref } from '@/one/loginLink';

const TITLE = 'SANKOFA ONE sur WhatsApp Business';
const DESCRIPTION = 'SANKOFA ONE sur WhatsApp Business : retrouve les menus Créer, Sécuriser, Gérer et Développer, les outils de gestion et les accès au site sécurisé.';

export const Route = createFileRoute('/whatsapp')({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: 'description', content: DESCRIPTION },
      { property: 'og:title', content: TITLE },
      { property: 'og:description', content: DESCRIPTION },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: WhatsAppPreview,
});

// Real wa.me entry only when Meta confirms the number is live on the Cloud API; otherwise honest preview + fallback.
function WhatsAppPreview() {
  // Pays de l'adresse lu dès le rendu serveur, sinon dernier pays consulté : jamais de passage par la Côte d'Ivoire.
  const urlCountry = useUrlCountry();
  const visitor = useVisitorPrefs();
  const [country, setCountry] = useState(urlCountry ?? visitor.country ?? 'CI');
  const [storedCountry, setStoredCountry] = useState<string | undefined>(visitor.country);
  const [live, setLive] = useState<{ operational: boolean; number: string } | null>(null);
  useEffect(() => { if (urlCountry) return; try { const s = sessionStorage.getItem('sankofa.country'); if (s && COUNTRIES.some(c => c.code === s)) { setCountry(s); setStoredCountry(s); } } catch { /* ignore */ } }, []);
  // Pays connu (adresse ou dernier pays consulté) : sa langue officielle, sauf choix fait pour ce pays.
  const { lang, setLang } = useUiLang(undefined, urlCountry ?? storedCountry);
  useEffect(() => { void whatsappChannelStatus().then(setLive).catch(() => setLive({ operational: false, number: '' })); }, []);
  if (live?.operational && live.number) {
    const href = `https://wa.me/${live.number}?text=${encodeURIComponent('Bonjour')}`;
    return <C5Shell active="djeli" country={country} onNav={id => publicNav(id, country)} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
      <C5Head eyebrow="WhatsApp Business" title={L('SANKOFA ONE sur WhatsApp')} sub={L('Écris « bonjour » et réponds avec un chiffre.')} />
      <div className="c5-chat" aria-label={L('Conversation WhatsApp')}>
        <div className="c5-bubble">{L('Bonjour')}</div>
        <div className="c5-bubble me whitespace-pre-wrap">{transactionMenu(lang)}</div>
      </div>
      <section className="c5-panel">
        <div className="c5-actions"><a className="c5-btn" href={href} target="_blank" rel="noopener noreferrer">{L('Ouvrir WhatsApp')} ↗</a><a className="c5-btn secondary" href={loginHref(country)}>{L('Reprendre mon dossier en ligne')}</a></div>
        <p className="c5-note">{L('Pour suivre ton dossier sur WhatsApp, relie d’abord ton numéro dans Paramètres → WhatsApp.')}</p>
      </section>
      <WhatsAppMenuPreview key={`${country}:${lang}`} country={country} lang={lang} />
    </C5Shell>;
  }
  return <C5Shell active="djeli" country={country} onNav={id => publicNav(id, country)} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    <C5Head eyebrow="WhatsApp Business" title={L('Reprends ton dossier depuis WhatsApp')} sub={L('Aperçu du futur parcours. Le canal officiel sera activé seulement après validation du compte WhatsApp Business.')} />
    <WhatsAppMenuPreview key={`${country}:${lang}`} country={country} lang={lang} />
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('En attendant')}</h2>
      <p className="c5-note">{L('Tu peux déjà écrire à l’équipe Legalis Africa sur son numéro WhatsApp habituel, ou reprendre ton dossier en ligne.')}</p>
      <div className="c5-actions"><a className="c5-btn" href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer">{L('Écrire à un conseiller')} ↗</a><a className="c5-btn secondary" href={loginHref(country)}>{L('Reprendre mon dossier en ligne')}</a></div>
    </section>
  </C5Shell>;
}
