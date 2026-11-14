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

const TITLE = 'Sankofa One sur WhatsApp Business';
const DESCRIPTION = 'Sankofa One sur WhatsApp Business : formaliser ton activité, suivre ton dossier et parler à un conseiller depuis ton téléphone.';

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
      <C5Head eyebrow="WhatsApp Business" title={L('Sankofa One sur WhatsApp')} sub={L('Écris « bonjour » et réponds avec un chiffre.')} />
      <div className="c5-chat" aria-label={L('Conversation WhatsApp')}>
        <div className="c5-bubble">{L('Bonjour')}</div>
        <div className="c5-bubble me">{L('Réponds avec un chiffre :')}<br />1 · {L('Formaliser mon activité')}<br />2 · {L('Suivre mon dossier')}<br />3 · {L('Parler à un conseiller')}<br /><small>{L('Écris STOP pour ne plus recevoir de messages.')}</small></div>
      </div>
      <section className="c5-panel">
        <div className="c5-actions"><a className="c5-btn" href={href} target="_blank" rel="noopener noreferrer">{L('Ouvrir WhatsApp')} ↗</a><a className="c5-btn secondary" href="/?mode=signin#acces">{L('Reprendre mon dossier en ligne')}</a></div>
        <p className="c5-note">{L('Pour suivre ton dossier sur WhatsApp, relie d’abord ton numéro dans Paramètres → WhatsApp.')}</p>
      </section>
    </C5Shell>;
  }
  return <C5Shell active="djeli" country={country} onNav={id => publicNav(id, country)} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    <C5Head eyebrow="WhatsApp Business" title={L('Reprends ton dossier depuis WhatsApp')} sub={L('Aperçu du futur parcours. Le canal officiel sera activé seulement après validation du compte WhatsApp Business.')} />
    <div className="c5-chat" aria-label={L('Aperçu de conversation')}>
      <span className="c5-badge warm" style={{ justifySelf: 'center' }}>{L('Aperçu — aucun message n’est envoyé')}</span>
      <div className="c5-bubble">{L('Bonjour, je veux reprendre mon dossier.')}</div>
      <div className="c5-bubble me">{L('Bienvenue sur Sankofa One. Ton dossier est enregistré. Que souhaites-tu faire ?')}
        <button className="c5-btn secondary small" disabled>{L('Reprendre mon dossier')}</button>
        <button className="c5-btn secondary small" disabled>{L('Recevoir mes documents')}</button>
        <button className="c5-btn secondary small" disabled>{L('Parler à un conseiller')}</button>
      </div>
    </div>
    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('En attendant')}</h2>
      <p className="c5-note">{L('Tu peux déjà écrire à l’équipe Legalis Africa sur son numéro WhatsApp habituel, ou reprendre ton dossier en ligne.')}</p>
      <div className="c5-actions"><a className="c5-btn" href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer">{L('Écrire à un conseiller')} ↗</a><a className="c5-btn secondary" href="/?mode=signin#acces">{L('Reprendre mon dossier en ligne')}</a></div>
    </section>
  </C5Shell>;
}
