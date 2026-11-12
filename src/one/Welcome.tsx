import { PasswordInput } from '@/one/PasswordInput';
import { WaLogin } from './WaLogin';
import { serviceLevel } from './serviceLevel';
import { useEffect, useState, type ComponentType, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowRight, Check, MessageCircle, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import './one.css';
import './africa.css';
import './welcome.css';
import logoImage from '@/assets/sankofa-one-logo-bright.png';
import { COUNTRIES, NATIONAL_FORMALIZATION } from './countries';
import { flagBand } from './flags';
import { countryLocal, WORDS } from './countryLocal';
import { countryOffer } from './countryOffer';
import { PLANS } from './payments';
import { SiteFooter } from './SiteFooter';
import { UI_LANGS, isUiLang, officialUiLang } from './i18n';
import { useUiLang } from './useUiLang';
import { rememberReferralFromUrl } from './ReferralCard';
import { signupSchema } from './signup';
import { CountrySelect } from './CountrySelect';
import { COUNTRY_LANGUAGES, languageName } from './simulator';
import { currencyName, FIXED_PEGS_PER_EUR, localTariff, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';
import * as Flags from 'country-flag-icons/react/3x2';
import { NationalRequirements } from './NationalRequirements';
import { LayoutGrid } from 'lucide-react';
import { C5Head, C5Shell, CountryFlag, publicNav, type C5Nav } from './v5/Shell';
import { getVisitorCountry } from './geo.functions';
import { AudienceBand, AwardBanner, CtaLink, HeroV31, JourneyPath, PlatformsPanel, ReceivePanel, SpaceTiles } from './v5/V31';
import { L, localCountryName, setAppLang } from './appI18n';
import { useCountryTranslation } from './useCountryTranslation';
import { track } from './funnelTrack';
import { INTENTS } from './intake';


type Mode = 'signin' | 'signup' | 'reset' | 'otp';
const SAFE_NEXT = ['/partenaires', '/osc'];

const PLAN_FEATURES: Record<string, [string[], string[]]> = {
  en: [['Compliant, auto-numbered invoices and quotes', 'Cash book and income / expense tracking', 'Automatic tax calendar with deadline reminders', 'Document vault and e-signature', 'Djeli, the AI assistant, in your language'], ['Everything in the TPE plan', 'Automated contracts, OHADA and Ivorian law', 'Tracking of permits, licences and legal deadlines', 'Financing files and business opportunities', 'Legalis Africa review of submitted contracts']],
  pt: [['Faturas e orçamentos conformes, numerados automaticamente', 'Livro de caixa e acompanhamento de receitas / despesas', 'Calendário fiscal automático com lembretes de prazos', 'Cofre de documentos e assinatura eletrónica', 'Djeli, o assistente de IA, na sua língua'], ['Tudo o que inclui a oferta TPE', 'Contratos automatizados, OHADA e direito marfinense', 'Acompanhamento de autorizações, licenças e prazos jurídicos', 'Dossiês de financiamento e oportunidades de negócio', 'Revisão pela equipa Legalis Africa dos contratos submetidos']],
  es: [['Facturas y presupuestos conformes, numerados automáticamente', 'Libro de caja y seguimiento de ingresos / gastos', 'Calendario fiscal automático con recordatorios', 'Caja fuerte de documentos y firma electrónica', 'Djeli, el asistente de IA, en su idioma'], ['Todo lo incluido en la oferta TPE', 'Contratos automatizados, OHADA y derecho marfileño', 'Seguimiento de autorizaciones, licencias y plazos jurídicos', 'Expedientes de financiación y oportunidades de negocio', 'Revisión por el equipo Legalis Africa de los contratos enviados']],
  ar: [['فواتير وعروض أسعار مطابقة ومرقمة تلقائيًا', 'دفتر الصندوق ومتابعة الإيرادات والمصروفات', 'تقويم ضريبي تلقائي مع تذكير بالمواعيد', 'خزنة المستندات والتوقيع الإلكتروني', 'جيلي، المساعد الذكي، بلغتك'], ['كل ما يشمله عرض TPE', 'عقود آلية وفق أوهادا والقانون الإيفواري', 'متابعة التراخيص والرخص والمواعيد القانونية', 'ملفات التمويل وفرص الأعمال', 'مراجعة فريق Legalis Africa للعقود المقدمة']],
};
const planFeatures = (lang: string, i: 0 | 1): readonly string[] => PLAN_FEATURES[lang]?.[i] ?? PLANS[i].features;

export function Welcome({ country }: { country?: string } = {}) {
  useEffect(() => { rememberReferralFromUrl(); }, []);
  useEffect(() => { if (country) try { sessionStorage.setItem('sankofa.country', country); } catch { /* ignore */ } }, [country]);
  const c = country ? COUNTRIES.find(x => x.code === country) : undefined;
  const pack = c ? NATIONAL_FORMALIZATION[c.code] : undefined;
  const [mode, setMode] = useState<Mode>('signin');
  const [view, setView] = useState<'home' | 'login'>('home');
  const [storedCountry, setStoredCountry] = useState<string | undefined>(undefined);
  useEffect(() => { try { const s = sessionStorage.getItem('sankofa.country'); if (s && COUNTRIES.some(x => x.code === s)) setStoredCountry(s); } catch { /* ignore */ } }, []);
  useEffect(() => { const sync = () => setView(window.location.hash === '#acces' ? 'login' : 'home'); sync(); window.addEventListener('hashchange', sync); return () => window.removeEventListener('hashchange', sync); }, []);
  const { lang, setLang, t } = useUiLang(undefined, c?.code);
  setAppLang(lang); // avant tout texte : langue choisie par le visiteur, sinon langue officielle du pays
  useCountryTranslation(c?.code, lang);
  const cName = c ? localCountryName(c.code, c.name) : '';
  const navigate = useNavigate();
  const w = WORDS[lang];
  const local = c ? countryLocal(c.code, lang) : undefined;
  const selectedCountry = c?.code ?? 'CI';
  const shellCountry = c?.code ?? storedCountry ?? 'CI';
  const [rates, setRates] = useState<Rates | null>(null);
  useEffect(() => { if (c && !FIXED_PEGS_PER_EUR[c.currency]) void getRates().then(setRates).catch(() => {}); }, [c?.code]);
  const ivorian = selectedCountry === 'CI';
  const simHref = `/simulateur?country=${selectedCountry}`;
  useEffect(() => { if (view === 'home') track('landing_viewed', { country: selectedCountry }); }, [view, selectedCountry]);
  // « / » after choosing another country: show that country's page instead of Ivorian content under its flag.
  useEffect(() => {
    if (country || !storedCountry || storedCountry === 'CI' || window.location.hash === '#acces' || new URLSearchParams(window.location.search).get('mode')) return;
    void navigate({ to: '/pays/$code', params: { code: storedCountry.toLowerCase() }, replace: true });
  }, [storedCountry]);
  // Arrivée depuis le simulateur : /?mode=signup ou /?mode=otp ouvre directement le bon formulaire.
  useEffect(() => { const m = new URLSearchParams(window.location.search).get('mode'); if (m === 'signup' || m === 'otp' || m === 'signin') { setMode(m); setView('login'); } }, []);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [phoneEnabled, setPhoneEnabled] = useState(false);
  const [phoneVerification, setPhoneVerification] = useState(false);
  useEffect(() => {
    void fetch(`${import.meta.env['VITE_SUPABASE_URL']}/auth/v1/settings`, { headers: { apikey: import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'] } }).then(r => r.ok ? r.json() : null).then(s => setPhoneEnabled(s?.external?.phone === true)).catch(() => setPhoneEnabled(false));
  }, []);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  /** Retour vers une page publique d'origine (parcours partenaire, OSC) après connexion. Liste fermée : pas de redirection ouverte. */
  function goNext() {
    const n = new URLSearchParams(window.location.search).get('next');
    if (n && (SAFE_NEXT.includes(n) || /^\/(lot|reprise)\/[A-Za-z0-9_-]{20,80}$/.test(n))) window.location.href = n;
  }

  function switchMode(next: Mode) {
    setMode(next); setError(''); setInfo(''); setOtpSent(false); setPhoneVerification(false); setCode('');
  }

  async function sendOtp() {
    const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
    if (error) throw new Error(frenchAuthError(error.message));
    setOtpSent(true);
    setInfo('E-mail envoyé : clique sur le lien de connexion qu’il contient, ou saisis ici le code s’il y figure (pense aux spams).');
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setInfo('');
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(frenchAuthError(error.message));
        goNext();
      } else if (mode === 'signup') {
        const parsed = signupSchema.safeParse({ firstName, lastName, email: email.trim(), phone: phone.trim(), password });
        if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? 'Vérifie tes informations.');
        const values = parsed.data;
        if (!values.email && !phoneEnabled) throw new Error('L’inscription par téléphone nécessite l’activation du service SMS. Tu peux déjà t’inscrire par e-mail et ajouter ton téléphone.');
        if (phoneVerification) {
          if (!/^\d{6}$/.test(code)) throw new Error('Indique le code SMS à 6 chiffres.');
          const { error } = await supabase.auth.verifyOtp({ phone: values.phone, token: code, type: 'sms' });
          if (error) throw new Error('Code incorrect ou expiré.');
          return;
        }
        const credentials = values.email ? { email: values.email } : { phone: values.phone };
        const { data, error } = await supabase.auth.signUp({ ...credentials, password: values.password, options: { data: { name: `${values.firstName} ${values.lastName}`, first_name: values.firstName, last_name: values.lastName, contact_phone: values.phone }, emailRedirectTo: window.location.origin } });
        if (error) throw new Error(frenchAuthError(error.message));
        track('one_id_created', { country: selectedCountry });
        if (data.session) goNext();
        if (!data.session && values.email) setInfo('Un e-mail de confirmation vient de partir : clique sur le lien qu’il contient (pense aux spams), puis connecte-toi.');
        if (!data.session && !values.email) { setPhoneVerification(true); setInfo('Saisis le code envoyé par SMS pour confirmer ton compte.'); }
      } else if (mode === 'otp') {
        if (!otpSent) {
          await sendOtp();
        } else {
          const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
          if (error) throw new Error('Code incorrect ou expiré. Demande un nouveau code.');
          goNext();
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw new Error(frenchAuthError(error.message));
        setInfo('Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.');
      }
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }

  const subheading = mode === 'signup' ? w.subSignup
    : mode === 'reset' ? w.subReset
    : mode === 'otp' ? w.subOtp
    : w.subSignin;
  const submitLabel = busy ? w.wait
    : mode === 'signup' ? w.bSignup
    : mode === 'reset' ? w.bReset
    : mode === 'otp' ? (otpSent ? w.bVerify : w.bCode)
    : w.bSignin;

  const tabs: { id: Mode; label: string }[] = [{ id: 'signin', label: w.signin }, { id: 'signup', label: w.signup }, { id: 'otp', label: w.otp }];

  const formTitle = mode === 'signup' ? w.hSignup : mode === 'reset' ? w.hReset : mode === 'otp' ? w.hOtp : w.hSignin;
  const openLogin = (m?: Mode) => { if (m) switchMode(m); setView('login'); try { history.replaceState(null, '', `${window.location.pathname}${window.location.search}#acces`); } catch { /* ignore */ } window.scrollTo({ top: 0 }); };
  const closeLogin = () => { setView('home'); try { history.replaceState(null, '', window.location.pathname); } catch { /* ignore */ } };
  const nav = (id: C5Nav) => {
    // Logo / Accueil: stay on the current country's page (its official language unless the visitor chose another one for it).
    if (id === 'home') { closeLogin(); if (c) window.scrollTo({ top: 0, behavior: 'smooth' }); else openCountryHome(); return; }
    if (['manage', 'secure', 'grow', 'dossiers', 'settings', 'backoffice'].includes(id)) { openLogin('signin'); return; }
    publicNav(id, shellCountry);
  };
  // Home page without a country: open the page of the country the visitor connects from (Côte d’Ivoire when unknown).
  const openCountryHome = () => {
    void getVisitorCountry().catch(() => null).then(geo => {
      let last: string | null = null;
      try { last = sessionStorage.getItem('sankofa.country'); } catch { /* ignore */ }
      const code = geo ?? (last && COUNTRIES.some(x => x.code === last) ? last : 'CI');
      void navigate({ to: '/pays/$code', params: { code: code.toLowerCase() }, replace: true });
    });
  };
  useEffect(() => {
    if (c) return;
    const q = new URLSearchParams(window.location.search);
    if (window.location.hash || q.has('mode') || q.has('offre') || q.has('ref')) return;
    openCountryHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [c?.code]);
  const offer = ivorian ? null : countryOffer(selectedCountry, lang);
  const plans = [
    { amount: 20000, title: offer ? offer.feeTitle : t.feeF, items: offer ? offer.fee : t.feeItems.split('|').map(x => x.replace('{m}', w.month)), cta: w.simC, href: simHref, month: false },
    { amount: 5000, title: t.tpe, items: offer ? offer.tpe : planFeatures(lang, 0), cta: w.sub, href: '/?offre=TPE&mode=signup#acces', month: true, mode: 'signup' as Mode },
    { amount: 15000, title: t.pme, items: offer ? offer.pme : planFeatures(lang, 1), cta: w.sub, href: '/?offre=PME&mode=signup#acces', month: true, mode: 'signup' as Mode },
  ];
  const geItems = offer ? offer.ge : t.geItems.split('|');

  return <C5Shell active="home" country={shellCountry} onNav={nav} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    {view === 'login' ? <>
      <C5Head eyebrow={L('ONE ID · Connexion')} title={L('Un seul compte pour toutes tes activités')} sub={L('Crée ou retrouve ton compte pour conserver ton dossier sur tous tes appareils.')} />
      <section className="c5-panel c5-auth" id="acces">
        <div className="c5-auth-tabs" role="tablist">{tabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={mode === t.id} className={mode === t.id ? 'on' : ''} onClick={() => switchMode(t.id)}>{t.label}</button>)}</div>
        {(mode === 'signin' || mode === 'signup') && <WaLogin country={selectedCountry} />}
        <form onSubmit={submit} className="c5-auth-form">
          <h2>{formTitle}</h2>
          <p className="c5-sub">{subheading}</p>
          {mode === 'signup' && <div className="c5-form"><label className="c5-field">{({fr:'Prénom',en:'First name',pt:'Nome',es:'Nombre',ar:'الاسم'})[lang]}<input id="w-first" value={firstName} onChange={e => setFirstName(e.target.value)} required maxLength={60} autoComplete="given-name" /></label><label className="c5-field">{({fr:'Nom',en:'Last name',pt:'Apelido',es:'Apellido',ar:'اللقب'})[lang]}<input id="w-last" value={lastName} onChange={e => setLastName(e.target.value)} required maxLength={60} autoComplete="family-name" /></label></div>}
          <div className="c5-form">
            <label className="c5-field">{w.email}<input id="w-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required={mode !== 'signup'} maxLength={254} autoComplete="email" disabled={phoneVerification || mode === 'otp' && otpSent} placeholder="tu@exemple.ci" /></label>
            {mode === 'signup' && <label className="c5-field">{({fr:'Téléphone (si disponible)',en:'Phone (if available)',pt:'Telefone (se disponível)',es:'Teléfono (si disponible)',ar:'الهاتف (إن توفر)'})[lang]}<input id="w-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={30} autoComplete="tel" placeholder="+225…" disabled={phoneVerification} /></label>}
            {(mode === 'signin' || mode === 'signup') && <label className="c5-field">{w.pass}<PasswordInput id="w-pass" value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === 'signup' ? 8 : 1} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>}
          </div>
          {mode === 'signup' && phoneVerification && <label className="c5-field">Code reçu par SMS<input id="w-sms-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} pattern="\d{6}" required inputMode="numeric" autoComplete="one-time-code" /></label>}
          {mode === 'otp' && otpSent && <label className="c5-field">{w.codeLbl}<div className="wl-otp"><input id="w-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" className="wl-otp-input" /><div className="wl-otp-boxes" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <span key={i} className={i === Math.min(code.length, 5) ? 'is-current' : ''}>{code[i] ?? ''}</span>)}</div></div></label>}
          <p className="c5-note">{mode === 'signup' ? (phoneEnabled ? t.contactOn : t.contactOff) : w.sms}</p>
          {error && <div className="one-error" role="alert">{error}</div>}
          {info && <p className="c5-note ok" role="status"><Check size={15} /> {info}</p>}
          <div className="c5-actions">
            <button className="c5-btn" type="submit" disabled={busy}>{submitLabel} <ArrowRight size={17} /></button>
            <button className="c5-btn secondary" type="button" onClick={closeLogin}>{L('Retour')} →</button>
            {mode === 'signin' && <button className="c5-link-inline" type="button" onClick={() => switchMode('reset')}>{w.forgot}</button>}
            {mode === 'otp' && otpSent && <button className="c5-link-inline" type="button" onClick={() => { setError(''); setInfo(''); void sendOtp().catch(e => setError((e as Error).message)); }}>{w.resend}</button>}
            {mode === 'reset' && <button className="c5-link-inline" type="button" onClick={() => switchMode('signin')}>{w.backSignin}</button>}
          </div>
        </form>
      </section>
    </> : <>
      <HeroV31
        eyebrow={c ? `Sankofa One · ${cName}` : L('Sankofa One · Formalisation africaine')}
        title={<>{L('Formalise ton activité')}<br />{L('en')} <em>{L('5 minutes')}</em></>}
        tagline={L('Simple · Rapide · Depuis ton téléphone')}
        actions={<><CtaLink href={simHref}>{L('Je formalise mon activité')}</CtaLink><CtaLink secondary onClick={() => openLogin('signup')}>{L('Créer mon compte')}</CtaLink></>}
      />

      <section className="v31-intents" aria-label={L('Aujourd’hui, tu veux…')}>
        <h2>{L('Aujourd’hui, tu veux…')}</h2>
        <div className="v31-intent-grid">{INTENTS.map((i, k) => <a key={i.id} className={`v31-intent ${k === 0 ? 'main' : ''}`} href={`${simHref}&intention=${['exerce', 'creer', 'enregistree'][k]}`}><strong>{L(i.title)}</strong><span>{L(i.text)}</span><ArrowRight size={18} aria-hidden /></a>)}</div>
      </section>

      <AwardBanner />

      <JourneyPath country={selectedCountry} />
      <ReceivePanel country={selectedCountry} wide />

      <div className="v31-section-head"><span className="v31-block-icon"><LayoutGrid size={18} /></span><h2>{L('Un espace, de la création à la croissance')}</h2></div>
      <SpaceTiles onCreate={() => { window.location.href = simHref; }} onManage={() => openLogin('signin')} onSecure={() => openLogin('signin')} onGrow={() => openLogin('signin')} />

      <PlatformsPanel />

      {c && <section className="c5-panel" aria-label={cName}>
        <div className="c5-country-head"><CountryFlag code={c.code} className="c5-flag-lg" /><div><p className="c5-eyebrow">Sankofa One</p><h2>{cName}</h2></div><span className="c5-badge">{c.ohada ? t.ohada : t.notOhada}</span></div>
        <div className="c5-rows">
          <div className="c5-row"><span>{t.authority}<small>{pack?.source && <a href={pack.source} target="_blank" rel="noreferrer">{new URL(pack.source).hostname} ↗</a>}</small></span><span className="c5-badge warm">{pack?.authority ? L(pack.authority) : '—'}{!pack?.confirmed && ` · ${t.toConfirm}`}</span></div>
          <div className="c5-row"><span>{t.currency}</span><span className="c5-badge">{currencyName(c.currency, lang)} · {c.currency}</span></div>
          <div className="c5-row"><span>Sankofa<small>{(() => { const R = ({ fr: ['Taux fixe officiel', 'Taux indicatif du', 'Chargement du taux…'], en: ['Official fixed rate', 'Indicative rate of', 'Loading rate…'], pt: ['Taxa fixa oficial', 'Taxa indicativa de', 'A carregar a taxa…'], es: ['Tipo fijo oficial', 'Tipo indicativo del', 'Cargando el tipo…'], ar: ['سعر صرف ثابت رسمي', 'سعر استرشادي بتاريخ', 'جارٍ تحميل السعر…'] } as Record<string, string[]>)[lang] ?? []; return FIXED_PEGS_PER_EUR[c.currency] ? R[0] : rates ? `${R[1]} ${new Date(rates.date).toLocaleDateString(lang)}` : R[2]; })()}</small></span><span className="c5-badge warm">{localTariff(c.code, 20000, lang, rates).split(' · ')[0]}</span></div>
        </div>
        {(() => { const sl = serviceLevel(c.code); return <div className={`c5-service-level tier-${sl.tier.toLowerCase()}`}>
          <div className="c5-row"><span>{L('Niveau de service')}</span><span className="c5-badge">{L(sl.label)}</span></div>
          <p className="c5-note">{L(sl.summary)}</p>
          <ul className="c5-sl-list">{sl.does.map(x => <li key={x} className="yes">✓ {L(x)}</li>)}{sl.doesNot.map(x => <li key={x} className="no">— {L(x)}</li>)}</ul>
        </div>; })()}
        {local && <div className="c5-country-body">
          <div><h3>{w.forms}</h3><ul className="c5-chips">{local.forms.map(f => <li key={f}>{L(f)}</li>)}</ul></div>
          <div><h3>{w.steps}</h3><ol className="c5-timeline">{local.steps.map((f, k) => <li key={f}><b>{k + 1}</b><div><strong>{L(f)}</strong></div></li>)}</ol></div>
          <NationalRequirements country={c.code} lang={lang} />
        </div>}
      </section>}

      <h2 className="c5-section-title" id="offres">{L('Formalisation et abonnements')}</h2>
      <div className="c5-cards">
        {plans.map(p => <article key={p.amount} className="c5-card c5-plan"><h3>{localTariff(selectedCountry, p.amount, lang, rates)}{p.month ? ` ${w.month}` : ''}</h3><p className="c5-plan-title">{p.title}</p><ul>{p.items.map(f => <li key={f}><Check size={14} />{f}</li>)}</ul><div className="c5-card-foot">{p.mode ? <button className="c5-btn small" onClick={() => openLogin(p.mode)}>{p.cta}</button> : <a className="c5-btn small" href={p.href}>{p.cta}</a>}</div></article>)}
        <article className="c5-card c5-plan"><h3>{t.quote}</h3><p className="c5-plan-title">{t.ge}</p><ul>{geItems.map(f => <li key={f}><Check size={14} />{f}</li>)}</ul><div className="c5-card-foot"><button className="c5-btn small secondary" onClick={() => openLogin('signup')}>{w.devis}</button></div></article>
      </div>
      <AudienceBand />
    </>}
  </C5Shell>;
}

function frenchAuthError(m: string): string {
  const wait = m.match(/after (\d+) seconds?/i);
  if (wait) return `Par sécurité, patiente ${wait[1]} secondes avant de redemander un code.`;
  if (/rate limit|too many/i.test(m)) return 'Trop de demandes. Réessaie dans quelques minutes.';
  if (/signups not allowed|user not found/i.test(m)) return 'Aucun compte ne correspond à cette adresse. Crée d’abord ton compte.';
  if (/invalid login credentials/i.test(m)) return 'Adresse e-mail ou mot de passe incorrect.';
  if (/email not confirmed/i.test(m)) return 'Confirme d’abord ton adresse e-mail via le lien reçu.';
  if (/already registered|already exists/i.test(m)) return 'Un compte existe déjà avec cette adresse. Connecte-toi.';
  if (/password/i.test(m) && /(weak|pwned|leaked|short)/i.test(m)) return 'Mot de passe trop faible ou déjà compromis. Choisis-en un autre.';
  if (/could not be delivered|suppress|bounce/i.test(m)) return 'Les e-mails vers cette adresse ne sont pas distribuables. Vérifie l’adresse ou utilise-en une autre.';
  if (/invalid.*email|email.*invalid/i.test(m)) return 'Adresse e-mail invalide.';
  return m;
}
