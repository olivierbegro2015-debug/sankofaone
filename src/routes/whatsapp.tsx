import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { C5Head, C5Shell, publicNav } from '@/one/v5/Shell';
import { useUiLang } from '@/one/useUiLang';
import { SiteFooter } from '@/one/SiteFooter';
import { COMPANY } from '@/one/legal';
import { COUNTRIES } from '@/one/countries';
import { L } from '@/one/appI18n';

const TITLE = 'Sankofa One sur WhatsApp Business — bientôt';
const DESCRIPTION = 'Aperçu du futur parcours WhatsApp Business de Sankofa One : reprendre ton dossier et retrouver tes documents depuis ton téléphone.';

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

// P19 — static preview only: no message is sent and no WhatsApp Business API is connected.
function WhatsAppPreview() {
  const { lang, setLang } = useUiLang();
  const [country, setCountry] = useState('CI');
  useEffect(() => { try { const s = sessionStorage.getItem('sankofa.country'); if (s && COUNTRIES.some(c => c.code === s)) setCountry(s); } catch { /* ignore */ } }, []);
  return <C5Shell active="djeli" country={country} onNav={id => publicNav(id, country)} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    <C5Head eyebrow={`WhatsApp Business · ${L('Bientôt')}`} title={L('Reprends ton dossier depuis WhatsApp')} sub={L('Aperçu du futur parcours. Le canal officiel sera activé seulement après validation du compte WhatsApp Business.')} />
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
