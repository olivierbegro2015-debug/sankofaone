import { PasswordInput } from '@/one/PasswordInput';
import { useEffect, useState, type ComponentType, type FormEvent } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowRight, BriefcaseBusiness, Check, CirclePlus, MessageCircle, ShieldCheck, Sparkles, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import './one.css';
import './africa.css';
import './welcome.css';
import './noir.css';
import atelierImage from '@/assets/entrepreneurs-afrique.jpg';
import logoImage from '@/assets/sankofa-one-logo-bright.png';
import { COUNTRIES, NATIONAL_FORMALIZATION } from './countries';
import { flagBand } from './flags';
import { countryLocal, currencyLabel, WORDS } from './countryLocal';
import { PLANS } from './payments';
import { SiteFooter } from './SiteFooter';
import { UI_LANGS, isUiLang, officialUiLang } from './i18n';
import { useUiLang } from './useUiLang';
import { rememberReferralFromUrl } from './ReferralCard';
import { signupSchema } from './signup';
import { CountrySelect } from './CountrySelect';
import { COUNTRY_LANGUAGES, languageName } from './simulator';
import { FIXED_PEGS_PER_EUR, localTariff, NATIONAL_WORDS, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';
import * as Flags from 'country-flag-icons/react/3x2';
import { NationalRequirements } from './NationalRequirements';
import heroImage from '@/assets/v5-hero-entrepreneure.jpg';
import { ModulesGrid, ReceiveCard, StepsBand } from './V5Home';
import { v5Copy } from './v5Copy';
import { Building, Globe2, HandHeart, Monitor, Settings2, Smartphone, Store, Users, Zap } from 'lucide-react';
import './v5.css';

const spaces = [
  { id: 'create', icon: CirclePlus }, { id: 'manage', icon: BriefcaseBusiness }, { id: 'secure', icon: ShieldCheck }, { id: 'grow', icon: TrendingUp },
] as const;

const PRINCIPLE_ICONS = [Zap, Settings2, Smartphone, Users, ShieldCheck];
const PLATFORM_ICONS = [Monitor, Smartphone, MessageCircle];
const AUDIENCE_ICONS = [Store, Building, HandHeart, Globe2];


type Mode = 'signin' | 'signup' | 'reset' | 'otp';

const PLAN_FEATURES: Record<string, [string[], string[]]> = {
  en: [['Compliant, auto-numbered invoices and quotes', 'Cash book and income / expense tracking', 'Automatic tax calendar with deadline reminders', 'Document vault and e-signature', 'Djeli, the AI assistant, in your language'], ['Everything in the TPE plan', 'Automated contracts (OHADA and Ivorian law)', 'Tracking of permits, licences and legal deadlines', 'Financing files and business opportunities', 'Legalis Africa review of submitted contracts']],
  pt: [['Faturas e orçamentos conformes, numerados automaticamente', 'Livro de caixa e acompanhamento de receitas / despesas', 'Calendário fiscal automático com lembretes de prazos', 'Cofre de documentos e assinatura eletrónica', 'Djeli, o assistente de IA, na sua língua'], ['Tudo o que inclui a oferta TPE', 'Contratos automatizados (OHADA e direito marfinense)', 'Acompanhamento de autorizações, licenças e prazos jurídicos', 'Dossiês de financiamento e oportunidades de negócio', 'Revisão pela equipa Legalis Africa dos contratos submetidos']],
  es: [['Facturas y presupuestos conformes, numerados automáticamente', 'Libro de caja y seguimiento de ingresos / gastos', 'Calendario fiscal automático con recordatorios', 'Caja fuerte de documentos y firma electrónica', 'Djeli, el asistente de IA, en su idioma'], ['Todo lo incluido en la oferta TPE', 'Contratos automatizados (OHADA y derecho marfileño)', 'Seguimiento de autorizaciones, licencias y plazos jurídicos', 'Expedientes de financiación y oportunidades de negocio', 'Revisión por el equipo Legalis Africa de los contratos enviados']],
  ar: [['فواتير وعروض أسعار مطابقة ومرقمة تلقائيًا', 'دفتر الصندوق ومتابعة الإيرادات والمصروفات', 'تقويم ضريبي تلقائي مع تذكير بالمواعيد', 'خزنة المستندات والتوقيع الإلكتروني', 'جيلي، المساعد الذكي، بلغتك'], ['كل ما يشمله عرض TPE', 'عقود آلية (أوهادا والقانون الإيفواري)', 'متابعة التراخيص والرخص والمواعيد القانونية', 'ملفات التمويل وفرص الأعمال', 'مراجعة فريق Legalis Africa للعقود المقدمة']],
};
const planFeatures = (lang: string, i: 0 | 1): readonly string[] => PLAN_FEATURES[lang]?.[i] ?? PLANS[i].features;

export function Welcome({ country }: { country?: string } = {}) {
  useEffect(() => { rememberReferralFromUrl(); }, []);
  useEffect(() => { if (country) try { sessionStorage.setItem('sankofa.country', country); } catch { /* ignore */ } }, [country]);
  const c = country ? COUNTRIES.find(x => x.code === country) : undefined;
  const pack = c ? NATIONAL_FORMALIZATION[c.code] : undefined;
  const [mode, setMode] = useState<Mode>('signin');
  const { lang, setLang, t } = useUiLang(c ? officialUiLang(c.code) : undefined);
  const navigate = useNavigate();
  const w = WORDS[lang];
  const v = v5Copy(lang);
  const local = c ? countryLocal(c.code, lang) : undefined;
  const national = NATIONAL_WORDS[lang];
  const selectedCountry = c?.code ?? 'CI';
  const [rates, setRates] = useState<Rates | null>(null);
  useEffect(() => { if (c && !FIXED_PEGS_PER_EUR[c.currency]) void getRates().then(setRates).catch(() => {}); }, [c?.code]);
  const ivorian = selectedCountry === 'CI';
  const simHref = `/simulateur?country=${selectedCountry}`;
  // Arrivée depuis le simulateur : /?mode=signup ou /?mode=otp ouvre directement le bon formulaire.
  useEffect(() => { const m = new URLSearchParams(window.location.search).get('mode'); if (m === 'signup' || m === 'otp' || m === 'signin') setMode(m); if (m || window.location.hash === '#acces') setTimeout(() => document.getElementById('acces')?.scrollIntoView({ block: 'start' }), 400); }, []);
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
        if (!data.session && values.email) setInfo('Un e-mail de confirmation vient de partir : clique sur le lien qu’il contient (pense aux spams), puis connecte-toi.');
        if (!data.session && !values.email) { setPhoneVerification(true); setInfo('Saisis le code envoyé par SMS pour confirmer ton compte.'); }
      } else if (mode === 'otp') {
        if (!otpSent) {
          await sendOtp();
        } else {
          const { error } = await supabase.auth.verifyOtp({ email, token: code.trim(), type: 'email' });
          if (error) throw new Error('Code incorrect ou expiré. Demande un nouveau code.');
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

  return <div className="one-welcome wl" style={c ? { ['--one-kente' as string]: flagBand(c.code) } : undefined}>
    <header className="wl-top">
      <Link to="/"><img className="wl-logo" src={logoImage} alt="Sankofa One, par Legalis Africa" width={1146} height={226} /></Link>
      <nav className="wl-nav">
        <a href="#acces" className="wl-nav-login">{v.ctaLogin}</a>
        <a href={c ? `/djeli?country=${c.code}` : '/djeli'} className="wl-nav-cta wl-djeli-top"><MessageCircle size={16} />{t.djeliTop}</a>
        {!c && <div className="wl-top-country"><CountrySelect label={t.countriesSub} value="" onChange={code => { void navigate({ to: '/pays/$code', params: { code } }); }} /></div>}
        <select className="wl-lang" aria-label="Langue / Language" value={lang} onChange={e => { if (isUiLang(e.target.value)) setLang(e.target.value); }}>{UI_LANGS.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
      </nav>
    </header>
    <div className="wl-kente" aria-hidden />

    <section className="v5p-hero" aria-label={v.heroA}>
      <div className="v5-hero">
        <img src={heroImage} alt="" width={1536} height={864} />
        <div className="v5-hero-copy">
          <span className="wl-chip">{c ? `${c.flag} ${c.name}` : `🇨🇮 ${t.chip}`}</span>
          <h1 className="v5-visually-h1">{v.heroA} <em>{v.heroB}</em></h1>
          <p>{v.heroTag}</p>
          <div className="v5p-actions"><a href={simHref} className="v5-cta">{v.cta}<ArrowRight size={20} /></a><a href={simHref} className="wl-btn wl-btn-gold"><Sparkles size={18} />{t.ctaSim}</a><a href="#acces" className="v5-ghost">{v.ctaLogin}</a></div>
        </div>
      </div>
    </section>
    <section className="v5p-band">
      <StepsBand lang={lang} />
      <h2 className="v5p-title">{v.journeyTitle} <small>({v.journeySub})</small></h2>
      <div className="v5p-grid">
        <div className="v5p-principles"><h3>{v.principlesTitle}</h3><ul>{v.principles.map(([p1, p2], i) => { const I = PRINCIPLE_ICONS[i]!; return <li key={p1}><span><I size={20} /></span><div><strong>{p1}</strong><small>{p2}</small></div></li>; })}</ul></div>
        <ModulesGrid lang={lang} onOpen={() => document.getElementById('offres')?.scrollIntoView({ behavior: 'smooth', block: 'start' })} />
      </div>
      <div className="v5p-back">
        <div className="v5p-card"><h3>{v.backTitle}</h3><ul>{v.back.map(x => <li key={x}><Check size={17} />{x}</li>)}</ul></div>
        <div className="v5p-card"><h3>{v.platformsTitle}</h3><div className="v5p-platforms">{v.platforms.map(([p1, p2], i) => { const I = PLATFORM_ICONS[i]!; return <div key={p1}><span><I size={30} /></span><strong>{p1}</strong><small>{p2}</small>{i === 2 && <em>{v.soon}</em>}</div>; })}</div></div>
      </div>
    </section>

    <main className="wl-hero">
      <section className="wl-pitch">
        <h2 className="wl-pitch-title">{t.h1}</h2>
        <p className="wl-lead">{t.lead}</p>
        <GuidedTour steps={[t.s1, t.s3, t.s2]} />
        <ReceiveCard lang={lang} country={selectedCountry} />
        <div className="wl-photo"><img src={atelierImage} alt="Entrepreneurs d’Afrique du Nord, de l’Est, de l’Ouest, du Centre et du Sud réunis" width={1536} height={1024} loading="lazy" /></div>
      </section>

      <section className="wl-card" id="acces">
        <div className="wl-tabs" role="tablist">{tabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={mode === t.id} className={mode === t.id ? 'on' : ''} onClick={() => switchMode(t.id)}>{t.label}</button>)}</div>
        <form onSubmit={submit} className="wl-form">
          <h2>{mode === 'signup' ? w.hSignup : mode === 'reset' ? w.hReset : mode === 'otp' ? w.hOtp : w.hSignin}</h2>
          <p className="wl-sub">{subheading}</p>
          {mode === 'signup' && <div className="wl-name-row"><div><label htmlFor="w-first">{({fr:'Prénom',en:'First name',pt:'Nome',es:'Nombre',ar:'الاسم'})[lang]}</label><input id="w-first" value={firstName} onChange={e => setFirstName(e.target.value)} required maxLength={60} autoComplete="given-name" /></div><div><label htmlFor="w-last">{({fr:'Nom',en:'Last name',pt:'Apelido',es:'Apellido',ar:'اللقب'})[lang]}</label><input id="w-last" value={lastName} onChange={e => setLastName(e.target.value)} required maxLength={60} autoComplete="family-name" /></div></div>}
          <label htmlFor="w-email">{w.email}</label><input id="w-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required={mode !== 'signup'} maxLength={254} autoComplete="email" disabled={phoneVerification || mode === 'otp' && otpSent} placeholder="tu@exemple.ci" />
          {mode === 'signup' && <><label htmlFor="w-phone">{({fr:'Numéro de téléphone',en:'Phone number',pt:'Número de telefone',es:'Número de teléfono',ar:'رقم الهاتف'})[lang]}</label><input id="w-phone" type="tel" value={phone} onChange={e => setPhone(e.target.value)} maxLength={30} autoComplete="tel" placeholder="+225 07 00 00 00 00" disabled={phoneVerification} /><p className="wl-contact-note">{phoneEnabled ? t.contactOn : t.contactOff}</p></>}
          {mode === 'signup' && phoneVerification && <><label htmlFor="w-sms-code">Code reçu par SMS</label><input id="w-sms-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} pattern="\d{6}" required inputMode="numeric" autoComplete="one-time-code" /></>}
          {(mode === 'signin' || mode === 'signup') && <><label htmlFor="w-pass">{w.pass}</label><PasswordInput id="w-pass" value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === 'signup' ? 8 : 1} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></>}
          {mode === 'otp' && otpSent && <><label htmlFor="w-code">{w.codeLbl}</label><div className="wl-otp"><input id="w-code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" className="wl-otp-input" /><div className="wl-otp-boxes" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <span key={i} className={i === Math.min(code.length, 5) ? 'is-current' : ''}>{code[i] ?? ''}</span>)}</div></div></>}
          {error && <div className="one-error" role="alert">{error}</div>}
          {info && <div className="wl-info" role="status"><Check size={16} />{info}</div>}
          <button className="wl-btn wl-btn-navy wl-submit" type="submit" disabled={busy}>{submitLabel}<ArrowRight size={18} /></button>
          <div className="wl-links">
            {mode === 'signin' && <button type="button" onClick={() => switchMode('reset')}>{w.forgot}</button>}
            {mode === 'otp' && otpSent && <button type="button" onClick={() => { setError(''); setInfo(''); void sendOtp().catch(e => setError((e as Error).message)); }}>{w.resend}</button>}
            {mode === 'reset' && <button type="button" onClick={() => switchMode('signin')}>{w.backSignin}</button>}
            <span className="wl-sms">{w.sms}</span>
          </div>
        </form>
      </section>
    </main>

    <section className="wl-spaces">
      {spaces.map(s => <article key={s.id}><span className="wl-ico"><s.icon size={22} /></span><h3>{t[s.id]}</h3><p>{!ivorian && s.id === 'create' ? national.create : !ivorian && s.id === 'secure' ? national.secure : t[`${s.id}T`]}</p>{s.id === 'create' ? <a href={simHref} className="wl-space-btn">{lang === 'fr' ? 'Simule gratuitement' : t.ctaSim} <ArrowRight size={16} /></a> : <a href="#offres" className="wl-space-btn">{({ fr: 'Voir les abonnements', en: 'See the plans', pt: 'Ver as assinaturas', es: 'Ver las suscripciones', ar: 'عرض الاشتراكات' } as Record<string, string>)[lang] ?? 'Voir les abonnements'} <ArrowRight size={16} /></a>}</article>)}
    </section>


    {c && <section className="cpx" aria-label={c.name}>
      <header className="cpx-head">
        <span className="cpx-flag">{(() => { const F = (Flags as Record<string, ComponentType<{ title?: string }>>)[c.code]; return F ? <F title={c.name} /> : c.flag; })()}</span>
        <div><span className="cpx-eyebrow">Sankofa One</span><h2>{c.name}</h2><span className={`cpx-badge ${c.ohada ? 'ok' : ''}`}>{c.ohada ? t.ohada : t.notOhada}</span></div>
      </header>
      <div className="cpx-cards">
        <article><small>{t.authority}</small><strong>{pack?.authority ?? '—'}</strong>{!pack?.confirmed && <em>{t.toConfirm}</em>}{pack?.source && <a href={pack.source} target="_blank" rel="noreferrer">{new URL(pack.source).hostname} ↗</a>}</article>
        <article><small>{t.currency}</small><strong>{currencyLabel(c.currency)}</strong><em>{c.currency}</em></article>
        <article><small>Sankofa</small><strong>{localTariff(c.code, 20000, lang, rates).split(' · ')[0]}</strong><em>{(() => { const R = ({ fr: ['Taux fixe officiel', 'Taux indicatif du', 'Chargement du taux…'], en: ['Official fixed rate', 'Indicative rate of', 'Loading rate…'], pt: ['Taxa fixa oficial', 'Taxa indicativa de', 'A carregar a taxa…'], es: ['Tipo fijo oficial', 'Tipo indicativo del', 'Cargando el tipo…'], ar: ['سعر صرف ثابت رسمي', 'سعر استرشادي بتاريخ', 'جارٍ تحميل السعر…'] } as Record<string, string[]>)[lang] ?? []; return FIXED_PEGS_PER_EUR[c.currency] ? R[0] : rates ? `${R[1]} ${new Date(rates.date).toLocaleDateString(lang)}` : R[2]; })()}</em></article>
      </div>
      {local && <div className="cpx-body">
        <div><h3>{w.forms}</h3><ul className="cpx-chips">{local.forms.map(f => <li key={f}>{f}</li>)}</ul></div>
        <div><h3>{w.steps}</h3><ol className="cpx-steps">{local.steps.map((f, k) => <li key={f}><b>{k + 1}</b><span>{f}</span></li>)}</ol></div>
        <NationalRequirements country={c.code} lang={lang} />
      </div>}
    </section>}


    <section className="wl-price" id="offres">
      <a href={simHref}><strong>{localTariff(selectedCountry, 20000, lang, rates)}</strong><span>{ivorian ? t.feeF : national.fees}</span><ul>{(ivorian ? t.feeItems.split('|').map(x => x.replace('{m}', w.month)) : [national.create, national.pending]).map(f => <li key={f}>{f}</li>)}</ul><em>{w.simC}</em></a>
      <a href="/?offre=TPE&mode=signup#acces" onClick={() => switchMode('signup')}><strong>{localTariff(selectedCountry, 5000, lang, rates)} {w.month}</strong><span>{t.tpe}</span><ul>{(ivorian ? planFeatures(lang, 0) : [national.create]).map(f => <li key={f}>{f}</li>)}</ul><em>{w.sub}</em></a>
      <a href="/?offre=PME&mode=signup#acces" onClick={() => switchMode('signup')}><strong>{localTariff(selectedCountry, 15000, lang, rates)} {w.month}</strong><span>{t.pme}</span><ul>{(ivorian ? planFeatures(lang, 1) : [national.secure]).map(f => <li key={f}>{f}</li>)}</ul><em>{w.sub}</em></a>
      <a href="#acces" onClick={() => switchMode('signup')}><strong>{t.quote}</strong><span>{t.ge}</span><ul>{t.geItems.split('|').map(f => <li key={f}>✓ {f}</li>)}</ul><em>{w.devis}</em></a>
    </section>

    <section className="v5p-audiences" aria-label="Sankofa One"><div><img src={logoImage} alt="Sankofa One, par Legalis Africa" width={1146} height={226} loading="lazy" /><ul>{v.audiences.map((x, i) => { const I = AUDIENCE_ICONS[i]!; const href = [simHref, '#offres', '/osc', `/pays/${selectedCountry}`][i]!; return <li key={x}><a href={href}><I size={17} />{x}</a></li>; })}</ul></div></section>
    <SiteFooter />
  </div>;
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

/** Animated 3-step tour: each step lights up in turn (about 30 seconds per loop); clicking a step pauses on it. */
function GuidedTour({ steps }: { steps: string[] }) {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => setActive(a => (a + 1) % steps.length), 10000);
    return () => window.clearInterval(id);
  }, [paused, steps.length]);
  return <ol className="wl-steps wl-tour" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
    {steps.map((label, i) => <li key={i} className={i === active ? 'on' : ''}>
      <button type="button" onClick={() => { setActive(i); setPaused(true); }} aria-current={i === active ? 'step' : undefined}>
        <b>{i + 1}</b><span>{label}</span>
        {i === active && !paused && <i className="wl-tour-bar" key={active} />}
      </button>
    </li>)}
  </ol>;
}
