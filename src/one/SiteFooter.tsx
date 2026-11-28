import { useRef, useState, type FormEvent } from 'react';
import '@/one/v5/aiTerms';
import '@/one/v5/homeSectionsTerms'; // footer terms (« Téléphone »…) must be present on every page at hydration
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Linkedin, Mail, MessageCircle, Phone } from 'lucide-react';
import { COMPANY, SOCIALS } from './legal';
import { subscribeNewsletter } from './newsletter.functions';
import './footer.css';
import { L } from './appI18n';
import { DataSaverToggle } from './DataSaverToggle';
import { openCookieSettings } from './CookieConsent';
import { HONEYPOT_FIELD, waitForMinimumFillTime } from './antiSpam';
import './siteToolsTerms';
import './tutorialTerms';

export function SiteFooter() {
  const subscribe = useServerFn(subscribeNewsletter);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState('');
  // Anti-spam: wait out a quick submission before sending the elapsed time to the server.
  const [trap, setTrap] = useState('');
  const startedAt = useRef<number | null>(null);
  const sending = useRef(false);
  const [busy, setBusy] = useState(false);
  const touch = () => { startedAt.current ??= Date.now(); };
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (sending.current) return;
    sending.current = true; setBusy(true); setMsg('');
    startedAt.current ??= Date.now();
    const start = startedAt.current;
    try {
      await waitForMinimumFillTime(start);
      const elapsedMs = Date.now() - start;
      const r = await subscribe({ data: { email, consent: true, hp: trap, elapsedMs } });
      setMsg(r.ok ? L('Merci ! Tu es inscrit(e) à la newsletter.') : L('Inscription impossible pour le moment.'));
      if (r.ok) setEmail('');
    }
    catch { setMsg(L('Adresse e-mail invalide.')); }
    finally { sending.current = false; setBusy(false); }
  }
  return <footer className="sf">
    <div className="sf-grid">
      <section><h3>{L('Contact')}</h3>
        <p className="sf-note">{L('Équipe Sankofa One, joignable depuis tous les pays')}</p>
        <a href={COMPANY.phoneHref}><Phone size={16} /><span>{L('Téléphone')}<br /><b>{COMPANY.phone}</b></span></a>
        <a href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} /><span>{L('WhatsApp Business')}<br /><b>{COMPANY.whatsappNumber}</b></span></a>
        <a href={`mailto:${COMPANY.email}`}><Mail size={16} />{COMPANY.email}</a>
        <p>{L(COMPANY.seat)}</p>
      </section>
      <section><h3>{L('Suis Sankofa One')}</h3>
        <div className="sf-social">{SOCIALS.map(s => <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label}>{s.id === 'linkedin' ? <Linkedin size={20} /> : <MessageCircle size={20} />}</a>)}</div>
      </section>
      <section><h3>{L('Newsletter')}</h3>
        <form onSubmit={submit} onFocus={touch} onPointerDown={touch}>
          <div className="sk-hp" aria-hidden="true"><label>Fax<input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></label></div>
          <input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@exemple.ci" aria-label={L('Adresse e-mail')} />
          <label className="sf-consent"><input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} />{L('J’accepte de recevoir les actualités de Sankofa One.')}</label>
          <button type="submit" disabled={busy}>{busy ? L('Un instant…') : L('S’inscrire')}</button>
        </form>
        {msg && <p role="status">{msg}</p>}
      </section>
      <section><h3>{L('Informations')}</h3>
        <Link to="/tutoriels">{L('Tutoriels')}</Link>
        <Link to="/mentions-legales">{L('Mentions légales')}</Link>
        <Link to="/annuaire">{L('Annuaire des entreprises')}</Link>
        <Link to="/cgu">{L('Conditions générales d’utilisation')}</Link>
        <Link to="/cgv">{L('Conditions générales de vente')}</Link>
        <Link to="/confidentialite">{L('Politique de confidentialité')}</Link>
        <Link to="/assistant-ia">{L('Ce que fait l’IA')}</Link>
        <button type="button" className="sf-cookie-btn" onClick={openCookieSettings}>{L('Paramètres des cookies')}</button>
      </section>
    </div>
    <div className="sf-lite"><DataSaverToggle compact /></div>
    <p className="sf-bottom">SANKOFA ONE · {COMPANY.name} · © {new Date().getFullYear()}</p>
  </footer>;
}
