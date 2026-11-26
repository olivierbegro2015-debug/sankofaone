// Cookie banner (Lovable cookie-consent skill): one purpose, "analytics" (Lovable's visitor measurement — no other
// tracker runs on the site). Answers are read and written only through src/lib/consent.ts.
import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { needsAnswer, onConsentChange, readChoice, saveChoices, type Purpose } from '@/lib/consent';
import { L } from './appI18n';
import './siteToolsTerms';
import './siteTools.css';

const PURPOSES: Purpose[] = ['analytics'];
/** Fired by the permanent « Paramètres des cookies » link (footer). */
export const OPEN_COOKIE_SETTINGS = 'sk-open-cookie-settings';
export function openCookieSettings() { window.dispatchEvent(new Event(OPEN_COOKIE_SETTINGS)); }

const gpcOn = () => (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

export function CookieConsent() {
  const [open, setOpen] = useState(false);
  const [settings, setSettings] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [gpc, setGpc] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);
  // Re-render when the page language settles (stored choice applied after first render), so the banner follows it.
  const [, setLangTick] = useState('');
  useEffect(() => {
    const el = document.documentElement;
    const mo = new MutationObserver(() => setLangTick(el.lang));
    mo.observe(el, { attributes: true, attributeFilter: ['lang'] });
    const on = () => setLangTick(`${el.lang}:${Date.now()}`);
    addEventListener('sankofa-lang-change', on);
    return () => { mo.disconnect(); removeEventListener('sankofa-lang-change', on); };
  }, []);

  useEffect(() => {
    setGpc(gpcOn());
    let alive = true;
    void needsAnswer(PURPOSES).then(n => { if (alive && n) setOpen(true); });
    const sync = () => setAnalytics(readChoice('analytics') === 'granted');
    sync();
    const stop = onConsentChange(sync);
    const show = () => { sync(); setSettings(true); setOpen(true); };
    window.addEventListener(OPEN_COOKIE_SETTINGS, show);
    return () => { alive = false; stop(); window.removeEventListener(OPEN_COOKIE_SETTINGS, show); };
  }, []);
  useEffect(() => { if (open) title.current?.focus(); }, [open, settings]);

  if (!open) return null;
  const close = () => { setOpen(false); setSettings(false); };
  const all = (choice: 'granted' | 'denied') => { saveChoices(Object.fromEntries(PURPOSES.map(p => [p, choice]))); close(); };

  return <section className="sk-cookie" role="region" aria-labelledby="sk-cookie-title">
    <h2 id="sk-cookie-title" ref={title} tabIndex={-1}>{settings ? L('Paramètres des cookies') : L('Tes choix sur ce site')}</h2>
    {!settings ? <>
      <p>{L('Nous comptons les visites sans cookies. Si tu acceptes, nous mesurons aussi les clics.')} <Link to="/confidentialite">{L('Politique de confidentialité')}</Link></p>
      <div className="sk-cookie-actions">
        <button type="button" className="sk-cookie-main" onClick={() => all('granted')}>{L('Tout accepter')}</button>
        <button type="button" className="sk-cookie-main" onClick={() => all('denied')}>{L('Tout refuser')}</button>
      </div>
      <button type="button" className="sk-cookie-link" onClick={() => setSettings(true)}>{L('Paramètres des cookies')}</button>
    </> : <>
      {gpc && <p>{L('Ton navigateur demande de ne pas être suivi : ce choix s’applique.')}</p>}
      <div className="sk-cookie-row"><div><b>{L('Nécessaires')}</b><small>{L('Toujours actifs : connexion, sécurité, pays et langue du site.')}</small></div></div>
      <label className="sk-cookie-row">
        <div><b>{L('Mesure d’audience, fournie par Lovable')}</b><small>{L('Clics sur les boutons et les liens, sans cookie et sans savoir qui tu es.')}</small></div>
        <input type="checkbox" role="switch" checked={!gpc && analytics} disabled={gpc} onChange={e => setAnalytics(e.target.checked)} />
      </label>
      <div className="sk-cookie-actions">
        <button type="button" className="sk-cookie-main" onClick={() => { saveChoices({ analytics: analytics ? 'granted' : 'denied' }); close(); }}>{L('Enregistrer mes choix')}</button>
        <button type="button" className="sk-cookie-ghost" onClick={close}>{L('Fermer')}</button>
      </div>
      <p><Link to="/confidentialite">{L('Politique de confidentialité')}</Link></p>
    </>}
  </section>;
}
