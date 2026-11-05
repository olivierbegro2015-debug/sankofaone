import { useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { Linkedin, Mail, MessageCircle, Phone } from 'lucide-react';
import { COMPANY, SOCIALS } from './legal';
import { subscribeNewsletter } from './newsletter.functions';
import './footer.css';

export function SiteFooter() {
  const subscribe = useServerFn(subscribeNewsletter);
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [msg, setMsg] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setMsg('');
    try { const r = await subscribe({ data: { email, consent: true } }); setMsg(r.ok ? 'Merci ! Tu es inscrit(e) à la newsletter.' : 'Inscription impossible pour le moment.'); if (r.ok) setEmail(''); }
    catch { setMsg('Adresse e-mail invalide.'); }
  }
  return <footer className="sf">
    <p className="sf-award" role="note">✦ LEGALIS AFRICA et SANKOFA, parmi les 10 startups primées au PAES 2026 de CDC CAPITAL</p>
    <div className="sf-grid">
      <section><h3>Contact</h3>
        <a href={COMPANY.phoneHref}><Phone size={16} /><span>Téléphone et WhatsApp<br /><b>{COMPANY.phone}</b></span></a>
        <a href={COMPANY.whatsapp} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} />Écrire sur WhatsApp</a>
        <a href={`mailto:${COMPANY.email}`}><Mail size={16} />{COMPANY.email}</a>
        <p>{COMPANY.seat}</p>
      </section>
      <section><h3>Suis Sankofa One</h3>
        <div className="sf-social">{SOCIALS.map(s => <a key={s.href} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label} title={s.label}>{s.id === 'linkedin' ? <Linkedin size={20} /> : <MessageCircle size={20} />}</a>)}</div>
      </section>
      <section><h3>Newsletter</h3>
        <form onSubmit={submit}>
          <input type="email" required maxLength={254} value={email} onChange={e => setEmail(e.target.value)} placeholder="tu@exemple.ci" aria-label="Adresse e-mail" />
          <label className="sf-consent"><input type="checkbox" required checked={consent} onChange={e => setConsent(e.target.checked)} />J’accepte de recevoir les actualités de Sankofa One.</label>
          <button type="submit">S’inscrire</button>
        </form>
        {msg && <p role="status">{msg}</p>}
      </section>
      <section><h3>Informations</h3>
        <Link to="/mentions-legales">Mentions légales</Link>
        <Link to="/annuaire">Annuaire des entreprises</Link>
        <Link to="/osc">Créer une association, ONG ou fondation</Link>
        <Link to="/partenaires">Devenir partenaire</Link>
        <Link to="/olivier-begro">Le fondateur, Olivier BEGRO</Link>
        <Link to="/cgu">Conditions générales d’utilisation</Link>
        <Link to="/cgv">Conditions générales de vente</Link>
      </section>
    </div>
    <p className="sf-bottom">SANKOFA ONE · {COMPANY.name} · © {new Date().getFullYear()}</p>
  </footer>;
}
