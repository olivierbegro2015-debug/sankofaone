import './documentPhotoTerms';
import { clearRememberedNext, isSafeNext, rememberNext } from './nextPath';
import { countryLoginRedirect, loginHref } from './loginLink';
import { PasswordInput } from '@/one/PasswordInput';
import { GUIDE_ONLY_MESSAGE, serviceLevel } from './serviceLevel';
import { DIGITAL_LABEL, SANKOFA_ROLE, digitalDesk } from './digitalDesk';
import './v5/digitalTerms';
import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { OFFERS_2027, annualPrice } from './pricing2027';
import { captureOfferChoice } from './offerChoice';
import { AnnualDeal } from './AnnualDeal';
import { COMPANY } from './legal';
import { isPnriCountry } from './pnriCi';
import { PATH_STEPS } from './informalPath';
import './informalPathTerms';
import { ArrowRight, Building2, Check, FlaskConical, FolderClosed, LogIn, MessageCircle, Rocket, Store, UserPlus } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import './one.css';
import './africa.css';
import './welcome.css';
import { HONEYPOT_FIELD, looksAutomated, MIN_FILL_MS, waitForMinimumFillTime } from './antiSpam';
import './siteTools.css';
import { COUNTRIES, NATIONAL_FORMALIZATION } from './countries';
import { flagBand } from './flags';
import { countryLocal, WORDS } from './countryLocal';
import { countryOffer } from './countryOffer';
import { addWithRegistration } from './registrationDoc';
import { PAYABLE, PLANS } from './payments';
import { SiteFooter } from './SiteFooter';
import { UI_LANGS, isUiLang, officialUiLang } from './i18n';
import { useUiLang } from './useUiLang';
import { rememberReferralFromUrl } from './referralArrival';
import { isTestAddress, isTestSignupUrl, signupSchema, TEST_ADDRESS_ONLY, TEST_NO_REAL_SIGNUP, TEST_SIGNUP } from './signup';
import { request } from './api';
import './testModeTerms';
import { CountrySelect } from './CountrySelect';
import { countryHeadline } from './countrySeo';
import { COUNTRY_LANGUAGES, languageName, officialLang } from './simulator';
import { currencyName, FIXED_PEGS_PER_EUR, RATES_UNAVAILABLE, localTariff, payableTariff, type Rates } from './countryPresentation';
import { getRates } from './exchange.functions';
import { waveLine } from './waveCountries';
import { NationalRequirements } from './NationalRequirements';
import { LayoutGrid } from 'lucide-react';
import { C5Head, C5Shell, CountryFlag, isPrivateNav, publicNav, rememberSection, SECTION_KEY, signedInNav, type C5Nav } from './v5/Shell';
import { getVisitorCountry } from './geo.functions';
import { arrivalCountry, chosenCountry } from './countryChoice';
import { emailLoginStart, emailLoginVerify } from './emailLogin.functions';
import { CtaLink, HeroV31, JourneyPath, ReceivePanel, SpaceTiles } from './v5/V31';
import { L, localCountryName, setAppLang } from './appI18n';
import { useCountryTranslation } from './useCountryTranslation';
import { track } from './funnelTrack';
import { userErrorText } from './userError';
import { useResendGuard } from './cooldown';
import './uxLotETerms';
import { AssistanceBand, CountryServices, HomeFooterLinks, TrackingStrip, homeFaq } from './v5/HomeSections';
import { aiLabel } from './djeliPersona';
import { useVisitorPrefs } from './visitorPrefs';

const AUTH_FALLBACK = 'Connexion impossible pour le moment. Réessaie.';
// Optional sign-in methods do not belong in the public home page's initial download.
const PasskeyLogin = lazy(() => import('./Passkey').then(m => ({ default: m.PasskeyLogin })));
const WaLogin = lazy(() => import('./WaLogin').then(m => ({ default: m.WaLogin })));


type Mode = 'signin' | 'signup' | 'reset' | 'otp';
const SIGNUP_SENT = 'Si cette adresse n’a pas encore de compte, un e-mail de confirmation vient de partir : clique sur le lien qu’il contient (pense aux spams). Si tu as déjà un compte, connecte-toi ou utilise « Mot de passe oublié ».';

const PLAN_FEATURES: Record<string, [string[], string[]]> = {
  en: [['Compliant, auto-numbered invoices and quotes', 'Cash book and income / expense tracking', 'Automatic tax calendar with deadline reminders', 'Document vault and e-signature', 'Djeli, the AI assistant, in your language'], ['Everything in the TPE plan', 'Automated contracts, OHADA and Ivorian law', 'Tracking of permits, licences and legal deadlines', 'Financing files and business opportunities', 'Legalis Africa review of submitted contracts']],
  pt: [['Faturas e orçamentos conformes, numerados automaticamente', 'Livro de caixa e acompanhamento de receitas / despesas', 'Calendário fiscal automático com lembretes de prazos', 'Cofre de documentos e assinatura eletrónica', 'Djeli, o assistente de IA, na sua língua'], ['Tudo o que inclui a oferta TPE', 'Contratos automatizados, OHADA e direito marfinense', 'Acompanhamento de autorizações, licenças e prazos jurídicos', 'Dossiês de financiamento e oportunidades de negócio', 'Revisão pela equipa Legalis Africa dos contratos submetidos']],
  es: [['Facturas y presupuestos conformes, numerados automáticamente', 'Libro de caja y seguimiento de ingresos / gastos', 'Calendario fiscal automático con recordatorios', 'Caja fuerte de documentos y firma electrónica', 'Djeli, el asistente de IA, en su idioma'], ['Todo lo incluido en la oferta TPE', 'Contratos automatizados, OHADA y derecho marfileño', 'Seguimiento de autorizaciones, licencias y plazos jurídicos', 'Expedientes de financiación y oportunidades de negocio', 'Revisión por el equipo Legalis Africa de los contratos enviados']],
  ar: [['فواتير وعروض أسعار مطابقة ومرقمة تلقائيًا', 'دفتر الصندوق ومتابعة الإيرادات والمصروفات', 'تقويم ضريبي تلقائي مع تذكير بالمواعيد', 'خزنة المستندات والتوقيع الإلكتروني', 'جيلي، المساعد الذكي، بلغتك'], ['كل ما يشمله عرض TPE', 'عقود آلية وفق أوهادا والقانون الإيفواري', 'متابعة التراخيص والرخص والمواعيد القانونية', 'ملفات التمويل وفرص الأعمال', 'مراجعة فريق Legalis Africa للعقود المقدمة']],
};
const HOME_UI: Record<string, { q: string; h1: string; h2: string; h3: string; acc: string; sp: string }> = {
  fr: { q: 'Que veux-tu faire ?', h1: 'Pas encore décidé ? Simulateur gratuit, sans compte', h2: 'Je l’ajoute à mon compte avec son RCCM', h3: 'Je régularise mon activité', acc: 'Mon compte', sp: 'Mes dossiers, mes documents et mes outils' },
  en: { q: 'What do you want to do?', h1: 'Not decided yet? Free simulator, no account', h2: 'I add it to my account with its registration number', h3: 'I make my activity official', acc: 'My account', sp: 'My files, documents and tools' },
  pt: { q: 'O que queres fazer?', h1: 'Ainda não decidiste? Simulador gratuito, sem conta', h2: 'Adiciono-a à minha conta com o seu registo', h3: 'Regularizo a minha atividade', acc: 'A minha conta', sp: 'Os meus processos, documentos e ferramentas' },
  es: { q: '¿Qué quieres hacer?', h1: '¿Aún no lo decides? Simulador gratuito, sin cuenta', h2: 'La añado a mi cuenta con su registro', h3: 'Regularizo mi actividad', acc: 'Mi cuenta', sp: 'Mis expedientes, documentos y herramientas' },
  ar: { q: 'ماذا تريد أن تفعل؟', h1: 'لم تقرر بعد؟ محاكٍ مجاني دون حساب', h2: 'أضيفها إلى حسابي مع رقم سجلها', h3: 'أسوّي وضع نشاطي', acc: 'حسابي', sp: 'ملفاتي ووثائقي وأدواتي' },
};
const planFeatures = (lang: string, i: 0 | 1): readonly string[] => PLAN_FEATURES[lang]?.[i] ?? PLANS[i].features;

/** Legal form or offer chosen before sign-in → client-space address keeping it ('' when nothing was chosen). */
function createQuery(q: URLSearchParams): string {
  const keep = new URLSearchParams();
  const st = q.get('structure'); if (st && /^[A-Z_-]{2,20}$/.test(st)) keep.set('structure', st);
  const of = q.get('offre'); if (of && /^[A-Z]{2,5}$/.test(of)) keep.set('offre', of);
  const per = q.get('periode'); if (keep.has('offre') && (per === 'an' || per === 'mois')) keep.set('periode', per);
  const s = keep.toString(); return s ? `/?${s}${keep.has('offre') ? '#settings' : '#create'}` : '';
}

export function Welcome({ country }: { country?: string } = {}) {
  useEffect(() => { rememberReferralFromUrl(); captureOfferChoice(window.location.search); }, []);
  useEffect(() => { if (country) try { sessionStorage.setItem('sankofa.country', country); } catch { /* ignore */ } }, [country]);
  const c = country ? COUNTRIES.find(x => x.code === country) : undefined;
  const pack = c ? NATIONAL_FORMALIZATION[c.code] : undefined;
  // ?mode=… is known during server rendering (unlike #acces): the sign-in form shows at once, without the country page first.
  const searchStr = useLocation({ select: l => l.searchStr });
  const askedMode = (() => { const m = new URLSearchParams(searchStr).get('mode'); return m === 'signup' || m === 'otp' || m === 'signin' ? m as Mode : undefined; })();
  // Account-creation test mode is read from the address from the first render (server included), never set later,
  // so no click can ever reach a real sign-up while the page is in test mode.
  const testMode = isTestSignupUrl(searchStr);
  const [mode, setMode] = useState<Mode>(testMode ? 'signup' : askedMode ?? 'signin');
  const [view, setView] = useState<'home' | 'login'>(askedMode || testMode ? 'login' : 'home');
  const visitor = useVisitorPrefs();
  // Compte : « Je m'inscris » / « Je me connecte » restent toujours affichés (règle d'Olivier) ; la session ne sert qu'au lien « Accéder à mes espaces ».
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setHasSession(Boolean(session));
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active) setHasSession(Boolean(data.session));
    }).catch(() => { if (active) setHasSession(false); });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);
  const [storedCountry, setStoredCountry] = useState<string | undefined>(country ? undefined : visitor.country);
  useEffect(() => { try { const s = sessionStorage.getItem('sankofa.country'); if (s && COUNTRIES.some(x => x.code === s)) setStoredCountry(s); } catch { /* ignore */ } }, []);
  useEffect(() => { const sync = () => setView(window.location.hash === '#acces' || (askedMode && !window.location.hash) ? 'login' : 'home'); sync(); window.addEventListener('hashchange', sync); return () => window.removeEventListener('hashchange', sync); }, []);
  const waLang = new URLSearchParams(searchStr).get('wa_lang');
  const { lang, setLang, t } = useUiLang(undefined, c?.code, isUiLang(waLang) ? waLang : undefined);
  setAppLang(lang); // avant tout texte : langue choisie par le visiteur, sinon langue officielle du pays
  useCountryTranslation(c?.code, lang);
  const cName = c ? localCountryName(c.code, c.name) : '';
  const U = HOME_UI[lang] ?? HOME_UI['fr']!;
  const navigate = useNavigate();
  const w = WORDS[lang];
  const local = c ? countryLocal(c.code, lang) : undefined;
  const selectedCountry = c?.code ?? 'CI';
  const shellCountry = c?.code ?? storedCountry ?? 'CI';
  const [rates, setRates] = useState<Rates | null>(null);
  useEffect(() => { if (c && !FIXED_PEGS_PER_EUR[c.currency]) void getRates().then(r => setRates(r ?? RATES_UNAVAILABLE)).catch(() => setRates(RATES_UNAVAILABLE)); }, [c?.code]);
  const ivorian = selectedCountry === 'CI';
  // The tab's last shown country page, read by public pages (offers, simulator) to follow the same country.
  useEffect(() => { if (c) try { sessionStorage.setItem('sankofa.country', c.code); } catch { /* storage unavailable */ } }, [c?.code]);
  const simHref = `/simulateur?country=${selectedCountry}`;
  useEffect(() => { if (view === 'home') track('landing_viewed', { country: selectedCountry }); }, [view, selectedCountry]);
  // « / » after choosing another country: show that country's page instead of Ivorian content under its flag.
  useEffect(() => {
    if (country || !storedCountry || storedCountry === 'CI') return;
    // Sign-in asked on « / »: open it on the chosen country's own page, like the Côte d'Ivoire one.
    const login = countryLoginRedirect(window.location.pathname, window.location.search, window.location.hash, storedCountry);
    if (login) { window.location.replace(login); return; }
    if (window.location.hash === '#acces' || new URLSearchParams(window.location.search).get('mode')) return;
    void navigate({ to: '/pays/$code', params: { code: storedCountry.toLowerCase() }, replace: true });
  }, [storedCountry]);
  // Arrivée depuis le simulateur : /?mode=signup ou /?mode=otp ouvre directement le bon formulaire.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search); const m = q.get('mode');
    if (m !== 'signup' && m !== 'otp' && m !== 'signin') return;
    setMode(m); setView('login');
    // Account-creation test mode (team only, checked by the server): the signed-in tester stays on the form.
    if (isTestSignupUrl(window.location.search)) return;
    rememberNext(q.get('next'));
    // Already signed in (e.g. a legal form chosen in Créer): straight to the Créer space, never back to the country page.
    void supabase.auth.getSession().then(({ data }) => { if (data.session) window.location.href = (isSafeNext(q.get('next')) ? q.get('next') : '') || createQuery(q) || (sessionStorage.getItem(SECTION_KEY) ? '/?espace=1' : '/?espace=1#create'); });
  }, []);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [signupSent, setSignupSent] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [challenge, setChallenge] = useState<{ id: string; nonce: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [trap, setTrap] = useState('');
  const formStartedAt = useRef<number | null>(null);
  useEffect(() => {
    formStartedAt.current = view === 'login' ? Date.now() : null;
  }, [view, mode]);
  useEffect(() => {
    if (view !== 'login' || hasSession !== false) return;
    // A same-country link can preserve the home page's scroll position while
    // the session check is pending; reveal the requested form when it mounts.
    const frame = requestAnimationFrame(() => document.getElementById('acces')?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(frame);
  }, [view, hasSession]);
  // Renvois : bloqués pendant l'envoi puis 30 secondes, pour éviter les clics répétés.
  const confirmResend = useResendGuard();
  const otpResend = useResendGuard();
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [testRun, setTestRun] = useState<{ profile: { name: string; email: string } } | null>(null);
  /** Where the confirmation link would lead, with the test mode carried on (the journey's own test, e.g. the agency one). */
  function testContinueUrl() {
    const n = new URLSearchParams(window.location.search).get('next');
    return isSafeNext(n) ? `${n}${n.includes('?') ? '&' : '?'}test=1&compte=1` : '/';
  }

  /** Retour vers une page publique d'origine (parcours partenaire, OSC) après connexion. Liste fermée : pas de redirection ouverte. */
  function goNext() {
    const n = new URLSearchParams(window.location.search).get('next');
    if (isSafeNext(n)) { clearRememberedNext(); window.location.href = n; return; }
    // Page pays autonome : l'espace client vit sur « / » (sans rechargement, le module est déjà préchargé).
    if (country) { const q = createQuery(new URLSearchParams(window.location.search)); window.location.href = q || '/?espace=1'; }
  }
  // Dès que le formulaire de connexion s'affiche, l'espace client se télécharge en arrière-plan.
  useEffect(() => { if (view === 'login' && country) void import('./OneApp').catch(() => {}); }, [view, country]);

  /** Sign-up confirmation link: back to the journey that asked for the account (falls back to the site address). */
  function confirmUrl() {
    const n = new URLSearchParams(window.location.search).get('next');
    return isSafeNext(n) ? `${window.location.origin}${n}` : window.location.origin;
  }

  function switchMode(next: Mode) {
    if (isTestSignupUrl(window.location.search) && next !== 'signup') return; // test mode: sign-up form only
    setMode(next); setError(''); setInfo(''); setOtpSent(false); setSignupSent(false); setCode(''); setChallenge(null);
  }

  async function resendConfirmation() {
    setError(''); setInfo('');
    if (isTestSignupUrl(window.location.search)) throw new Error(L(TEST_NO_REAL_SIGNUP));
    const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: confirmUrl() } });
    if (error) throw new Error(frenchAuthError(error.message));
    setInfo(L(SIGNUP_SENT));
  }

  async function sendOtp() {
    await waitForMinimumFillTime(formStartedAt.current);
    const res = await emailLoginStart({ data: { email: email.trim(), hp: trap, elapsedMs: formStartedAt.current === null ? MIN_FILL_MS : Date.now() - formStartedAt.current } });
    if (!res.ok) throw new Error(L(res.message));
    setChallenge({ id: res.challengeId, nonce: res.nonce });
    setCode('');
    setOtpSent(true);
    otpResend.start();
    setInfo(L('E-mail envoyé : saisis ici le code à 6 chiffres qu’il contient (pense aux spams).'));
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setInfo('');
    try {
      // Keep the trap and minimum delay, but never discard a legitimate autofilled submission.
      if (mode !== 'signin' && !(mode === 'otp' && otpSent)) {
        if (looksAutomated({ honeypot: trap, elapsedMs: MIN_FILL_MS })) {
          if (mode === 'signup') { setSignupSent(true); setInfo(L(SIGNUP_SENT)); }
          else if (mode === 'reset') setInfo(L('Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.'));
          else setInfo(L('E-mail envoyé : saisis ici le code à 6 chiffres qu’il contient (pense aux spams).'));
          return;
        }
        await waitForMinimumFillTime(formStartedAt.current);
      }
      // Test mode: only the sign-up test may run; sign-in, code, reset and real sign-up calls are all refused here.
      const testPage = testMode || isTestSignupUrl(window.location.search);
      if (testPage && mode !== 'signup') throw new Error(L(TEST_NO_REAL_SIGNUP));
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw new Error(frenchAuthError(error.message));
        goNext();
      } else if (mode === 'signup') {
        const parsed = signupSchema.safeParse({ firstName, lastName, email: email.trim(), password });
        if (!parsed.success) throw new Error(L(parsed.error.issues[0]?.message ?? 'Vérifie tes informations.'));
        const values = parsed.data;
        if (testPage) {
          if (!isTestAddress(values.email)) throw new Error(L(TEST_ADDRESS_ONLY));
          const { data: auth } = await supabase.auth.getSession();
          if (!auth.session) throw new Error(L('Le mode test est réservé à l’équipe Legalis Africa : connecte-toi d’abord avec ton compte de l’équipe.'));
          // Same checks, no account and no e-mail: the server only previews the profile (the password stays here).
          setTestRun(await request<{ profile: { name: string; email: string } }>('/v2/test/signup', { method: 'POST', body: JSON.stringify({ firstName: values.firstName, lastName: values.lastName, email: values.email }) }));
          setSignupSent(true);
          setInfo(L(SIGNUP_SENT));
          return;
        }
        if (testPage || isTestSignupUrl(window.location.search)) throw new Error(L(TEST_NO_REAL_SIGNUP)); // second lock
        const { data, error } = await supabase.auth.signUp({ email: values.email, password: values.password, options: { data: { name: `${values.firstName} ${values.lastName}`, first_name: values.firstName, last_name: values.lastName }, emailRedirectTo: confirmUrl() } });
        if (error) throw new Error(frenchAuthError(error.message));
        track('one_id_created', { country: selectedCountry });
        if (data.session) { goNext(); return; }
        // Même message que l'adresse ait déjà un compte ou non : on ne révèle pas quels e-mails sont inscrits.
        setSignupSent(true);
        setInfo(L(SIGNUP_SENT));
      } else if (mode === 'otp') {
        if (!otpSent) {
          await sendOtp();
        } else {
          if (!challenge) throw new Error(L('Code expiré. Demande un nouveau code.'));
          const res = await emailLoginVerify({ data: { challengeId: challenge.id, nonce: challenge.nonce, code: code.trim() } });
          if (!res.ok) throw new Error(L(res.message));
          const { error } = await supabase.auth.verifyOtp({ token_hash: res.tokenHash, type: 'email' });
          if (error) throw new Error(L('Code incorrect ou expiré. Demande un nouveau code.'));
          goNext();
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw new Error(frenchAuthError(error.message));
        setInfo(L('Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.'));
      }
    } catch (e) { setError(userErrorText(e, L(AUTH_FALLBACK))); }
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
  // Les boutons TPE / PME gardent l'offre choisie jusqu'après l'inscription (lue par createQuery).
  const openSignupWithOffer = (offre: 'TPE' | 'PME') => { try { const q = new URLSearchParams(window.location.search); q.set('mode', 'signup'); q.set('offre', offre); captureOfferChoice(`?${q.toString()}`); history.replaceState(null, '', `${window.location.pathname}?${q.toString()}`); } catch { /* ignore */ } openLogin('signup'); };
  const closeLogin = () => { setView('home'); try { history.replaceState(null, '', window.location.pathname); } catch { /* ignore */ } };
  const nav = (id: C5Nav) => {
    // Logo / Accueil: stay on the current country's page (its official language unless the visitor chose another one for it).
    if (id === 'home') { closeLogin(); if (c) window.scrollTo({ top: 0, behavior: 'smooth' }); else openCountryHome(); return; }
    if (id === 'countries' || id === 'partner') { publicNav(id, shellCountry, href => { void navigate({ href }); }); return; }
    // Signed in (country page): straight to the chosen section; signed out: sign in here, then that section opens.
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) { signedInNav(id, shellCountry, href => { void navigate({ href }); }); return; }
      if (isPrivateNav(id)) { rememberSection(id); openLogin('signin'); return; }
      publicNav(id, shellCountry);
    });
  };
  // Home page without a country: open the page of the country the visitor connects from (Côte d’Ivoire when unknown).
  const openCountryHome = () => {
    void getVisitorCountry().catch(() => null).then(geo => {
      let last: string | null = null;
      try { last = sessionStorage.getItem('sankofa.country'); } catch { /* ignore */ }
      // Pays choisi dans le menu > pays détecté > dernier pays visité > Côte d'Ivoire.
      const code = arrivalCountry({ chosen: chosenCountry(), detected: geo, last }, x => COUNTRIES.some(k => k.code === x));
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
    ...(serviceLevel(selectedCountry).tier === 'INFORMATION' ? [] : [{ amount: PAYABLE.FORMALISATION.amount, title: offer ? offer.feeTitle : t.feeF, items: offer ? offer.fee : t.feeItems.split('|').map(x => x.replace('{m}', w.month)), cta: w.simC, href: simHref, month: false, offre: undefined as 'TPE' | 'PME' | undefined }]),
    { amount: PAYABLE.TPE.amount, title: t.tpe, items: offer ? offer.tpe : planFeatures(lang, 0), cta: w.sub, href: loginHref(shellCountry, 'signup', { offre: 'TPE' }), month: true, offre: 'TPE' as const },
    { amount: PAYABLE.PME.amount, title: t.pme, items: offer ? offer.pme : planFeatures(lang, 1), cta: w.sub, href: loginHref(shellCountry, 'signup', { offre: 'PME' }), month: true, offre: 'PME' as const },
  ];
  const geItems = offer ? offer.ge : t.geItems.split('|');
  // Exigence multipays : là où Sankofa informe seulement, l'accueil ne promet ni préparation ni dépôt.
  const guideOnly = serviceLevel(selectedCountry).tier === 'INFORMATION';

  return <C5Shell active="home" country={shellCountry} onNav={nav} lang={lang} setLang={setLang} footer={<div className="c5-footer-wrap">{view !== 'login' && <HomeFooterLinks faq={homeFaq({ lang, guideOnly: serviceLevel(selectedCountry).tier === 'INFORMATION', ivorian, formalization: payableTariff(selectedCountry, PAYABLE.FORMALISATION.amount, lang, rates), tpe: `${payableTariff(selectedCountry, PAYABLE.TPE.amount, lang, rates)} ${w.month}`, pme: `${payableTariff(selectedCountry, PAYABLE.PME.amount, lang, rates)} ${w.month}` })} />}<SiteFooter /></div>}>
    {view === 'login' && askedMode && !testMode && hasSession !== false ? <div className="c5-loading" role="status" aria-label={L('Chargement…')} aria-busy="true" /> : view === 'login' ? <>
      <C5Head eyebrow={L('ONE ID · Connexion')} title={L('Un seul compte pour toutes tes activités')} sub={L('Crée ou retrouve ton compte pour conserver ton dossier sur tous tes appareils.')} />
      <section className="c5-panel c5-auth" id="acces">
        {testMode && <p className="pg-test" role="status"><FlaskConical size={18} aria-hidden /><span><strong>{L('Mode test')}</strong> · {L('Aucun compte n’est créé et aucun e-mail n’est envoyé. Le mot de passe reste sur cet appareil.')}</span></p>}
        {!testMode && <div className="c5-auth-tabs" role="tablist">{tabs.map(t => <button key={t.id} type="button" role="tab" aria-selected={mode === t.id} className={mode === t.id ? 'on' : ''} onClick={() => switchMode(t.id)}>{t.label}</button>)}</div>}
        {!testMode && mode === 'signin' && <Suspense fallback={null}><PasskeyLogin onSignedIn={goNext} /></Suspense>}
        {!testMode && (mode === 'signin' || mode === 'signup') && <Suspense fallback={null}><WaLogin country={selectedCountry} onSignedIn={goNext} /></Suspense>}
        <form onSubmit={submit} className="c5-auth-form">
          <div className="sk-hp" aria-hidden="true"><label>Fax<input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" value={trap} onChange={e => setTrap(e.target.value)} /></label></div>
          <h2>{formTitle}</h2>
          <p className="c5-sub">{subheading}</p>
          {testMode && !testRun && <p><button type="button" className="c5-link-inline" onClick={() => { setFirstName(TEST_SIGNUP.firstName); setLastName(TEST_SIGNUP.lastName); setEmail(TEST_SIGNUP.email); setPassword(TEST_SIGNUP.password); setError(''); }}>{L('Remplir avec des données d’essai')}</button></p>}
          {mode === 'signup' && <div className="c5-form"><label className="c5-field">{({fr:'Prénom',en:'First name',pt:'Nome',es:'Nombre',ar:'الاسم'})[lang]}<input id="w-first" value={firstName} onChange={e => setFirstName(e.target.value)} required maxLength={60} autoComplete="given-name" /></label><label className="c5-field">{({fr:'Nom',en:'Last name',pt:'Apelido',es:'Apellido',ar:'اللقب'})[lang]}<input id="w-last" value={lastName} onChange={e => setLastName(e.target.value)} required maxLength={60} autoComplete="family-name" /></label></div>}
          <div className="c5-form">
            <label className="c5-field">{w.email}<input id="w-email" type="email" value={email} onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="email" disabled={mode === 'otp' && otpSent} placeholder={`tu@exemple.${selectedCountry.toLowerCase()}`} /></label>
            {(mode === 'signin' || mode === 'signup') && <label className="c5-field">{w.pass}<PasswordInput id="w-pass" value={password} onChange={e => setPassword(e.target.value)} required minLength={mode === 'signup' ? 8 : 1} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} /></label>}
          </div>
          {mode === 'otp' && otpSent && <label className="c5-field c5-code-field">{w.codeLbl}<input id="w-code" className="c5-code-input" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="one-time-code" placeholder="000000" aria-describedby="w-code-help" /><small id="w-code-help">{L('Code à 6 chiffres reçu par e-mail')}</small></label>}
          {error && <div className="one-error" role="alert">{error}</div>}
          {info && <p className="c5-note ok" role="status"><Check size={15} /> {info}</p>}
          {testRun && <div className="pg-test-result">
            <p className="pg-check ok"><strong>{L('Test réussi : le compte serait créé')}</strong></p>
            <ul className="pg-list">
              <li className="pg-check ok"><Check size={16} />{L('Toutes les vérifications passent, sur cet appareil et sur le serveur')}</li>
              <li className="pg-check ok"><Check size={16} />{L('Profil qui serait créé')} : {testRun.profile.name} · {testRun.profile.email}</li>
              <li className="pg-check ok"><Check size={16} />{L('Le message affiché est le même, que l’adresse ait déjà un compte ou non')}</li>
              <li className="pg-check ok"><Check size={16} />{L('Aucun compte créé, aucun e-mail envoyé')}</li>
            </ul>
            <div className="c5-actions"><a className="c5-btn" href={testContinueUrl()}>{L('Simuler le clic sur le lien de l’e-mail')} <ArrowRight size={17} /></a><button type="button" className="c5-btn secondary" onClick={() => { setTestRun(null); setSignupSent(false); setInfo(''); setFirstName(''); setLastName(''); setEmail(''); setPassword(''); }}>{L('Refaire le test')}</button></div>
          </div>}
          <div className="c5-actions">
            {!testRun && <button className="c5-btn" type="submit" disabled={busy}>{testMode && !busy ? L('Tester la création du compte') : submitLabel} <ArrowRight size={17} /></button>}
            <button className="c5-btn secondary" type="button" onClick={closeLogin}>{L('Retour')} →</button>
            {mode === 'signin' && <button className="c5-link-inline" type="button" onClick={() => switchMode('reset')}>{w.forgot}</button>}
            {!testMode && mode === 'signup' && signupSent && <button className="c5-link-inline" type="button" disabled={confirmResend.blocked} onClick={() => { void confirmResend.run(resendConfirmation).catch(e => setError(userErrorText(e, L(AUTH_FALLBACK)))); }}>{L('Renvoyer l’e-mail de confirmation')}{confirmResend.left > 0 ? ` (${confirmResend.left} s)` : ''}</button>}
            {!testMode && mode === 'signup' && signupSent && <button className="c5-link-inline" type="button" onClick={() => switchMode('signin')}>{L('J’ai déjà un compte : me connecter')}</button>}
            {mode === 'otp' && otpSent && <button className="c5-link-inline" type="button" disabled={otpResend.blocked || busy} onClick={() => { setError(''); setInfo(''); void otpResend.run(sendOtp).catch(e => setError(userErrorText(e, L(AUTH_FALLBACK)))); }}>{w.resend}{otpResend.left > 0 ? ` (${otpResend.left} s)` : ''}</button>}
            {mode === 'reset' && <button className="c5-link-inline" type="button" onClick={() => switchMode('signin')}>{w.backSignin}</button>}
          </div>
        </form>
      </section>
    </> : <>
      {/* Accueil en 6 blocs (exigence multipays, 20 nov. 2026). 1. En-tête : C5Shell. */}
      {/* 2. Bannière */}
      <HeroV31
        country={selectedCountry}
        eyebrow={c ? `SANKOFA ONE · ${cName}` : L('SANKOFA ONE · Ton entreprise en Afrique')}
        title={<>{c ? countryHeadline(c.code, cName, lang) : L('Crée et gère ton entreprise')}<br /><em>{L('facilement et rapidement')}</em></>}
        tagline={L('Simple · Rapide · Depuis ton téléphone')}
      />
      {/* Les trois choix, sous la photo (demande d'Olivier, 20 nov.) ; chacun garde son intention, le pays et la langue. */}
      {/* Under the photo: 1) what do you want to do (3 choices, each with a hint), 2) my account. Same targets as before. */}
      <section className="home-account" aria-labelledby="home-account-title" aria-busy={hasSession === null}>
        <h2 id="home-account-title" className="home-block-title">{U.acc}</h2>
        <a className="c5-btn home-spaces" href={hasSession === false ? loginHref(shellCountry, 'signin', { next: '/?espace=1' }) : '/?espace=1'}><LayoutGrid size={20} aria-hidden /><span>{L('Accéder à mes espaces')}<small>{U.sp}</small></span><ArrowRight size={18} aria-hidden /></a>
        <a className="c5-btn secondary" href={hasSession !== true ? loginHref(shellCountry, 'signin', { next: '/?espace=1#documents' }) : '/?espace=1#documents'}><FolderClosed size={18} aria-hidden />{L('Suivre ma demande')}</a>
        {/* Always shown, signed in or not (owner rule), and from the first paint so nothing pops in. */}
        <div className="home-account-row">
          <Link className="c5-btn secondary" to="/pays/$code" params={{ code: shellCountry.toLowerCase() }} search={{ mode: 'signup' }} hash="acces"><UserPlus size={18} aria-hidden /><span>{L('Je m’inscris')}</span></Link>
          <Link className="c5-btn secondary" to="/pays/$code" params={{ code: shellCountry.toLowerCase() }} search={{ mode: 'signin' }} hash="acces"><LogIn size={18} aria-hidden /><span>{L('Je me connecte')}</span></Link>
        </div>
      </section>
      {isPnriCountry(selectedCountry) && <section className="home-path" aria-labelledby="home-pnri-title">
        <h2 id="home-pnri-title" className="home-block-title">{U.q}</h2>
        <p className="home-path-lead">{L('Choisis ta situation. SANKOFA ONE t’accompagne à ton rythme.')}</p>
        <div className="home-path-grid" onPointerDown={e => { if (e.pointerType === 'mouse') return; const c = (e.target as HTMLElement).closest('.home-path-card'); e.currentTarget.querySelectorAll('.is-pressed').forEach(n => { if (n !== c) n.classList.remove('is-pressed'); }); c?.classList.add('is-pressed'); }} onPointerCancel={e => e.currentTarget.querySelectorAll('.is-pressed').forEach(n => n.classList.remove('is-pressed'))}>
          <div className="home-path-card informal">
            <span className="home-path-badge"><Store size={22} aria-hidden /></span>
            <span className="home-path-text"><strong>{L('Je travaille déjà sans être enregistré')}</strong>
            <small>{L('J’officialise mon activité à mon rythme, en 7 étapes simples. Une question à la fois.')}</small>
            <a className="home-path-go" href="/transition">{L('Je commence mon parcours')} <ArrowRight size={16} aria-hidden /></a>
            <a className="home-path-go" href="/outils-informel?etape=1#pnri-census-title">{L('Je recense mon activité')} <ArrowRight size={16} aria-hidden /></a></span>
            <details className="home-path-steps">
              <summary>{L('Voir les 7 étapes')}</summary>
              <ol>{PATH_STEPS.map(([t, h], i) => <li key={t}><a href={i ? `/transition?etape=${i + 1}` : '/transition?etape=1'}><b>{i + 1}</b><span><strong>{L(t)}</strong><small>{L(h)}</small></span></a></li>)}</ol>
            </details>
          </div>
          <Link className="home-path-card create" to="/simulateur" search={{ country: selectedCountry, intention: 'creer' }}>
            <span className="home-path-badge"><Rocket size={22} aria-hidden /></span>
            <span className="home-path-text"><strong>{L('Je veux créer une entreprise')}</strong>
            <small>{U.h1}</small>
            <span className="home-path-go">{L('Crée ton entreprise')} <ArrowRight size={16} aria-hidden /></span></span>
          </Link>
          <Link className="home-path-card" to="/simulateur" search={{ country: selectedCountry, intention: 'enregistree' }}>
            <span className="home-path-badge"><Building2 size={22} aria-hidden /></span>
            <span className="home-path-text"><strong>{L('Mon entreprise est enregistrée')}</strong>
            <small>{L('Ajoute ou retrouve ton entreprise avant de choisir tes outils.')}</small>
            <span className="home-path-go">{L('Ajouter ou retrouver mon entreprise')} <ArrowRight size={16} aria-hidden /></span></span>
          </Link>
        </div>
        <div className="home-path-help">
          <a className="home-help-btn djeli" href="/djeli"><MessageCircle size={20} aria-hidden /><span>{L('Parler à Djeli')}<small>{L('Pose ta question, même à l’oral')}</small></span></a>
          <a className="home-help-btn wa" href={COMPANY.whatsapp} target="_blank" rel="noopener"><MessageCircle size={20} aria-hidden /><span>WhatsApp<small>{L('Écris-nous directement')}</small></span></a>
        </div>
      </section>}
      {!isPnriCountry(selectedCountry) && <section className="home-choose" aria-labelledby="home-choose-title">
        <h2 id="home-choose-title" className="home-block-title">{U.q}</h2>
        <nav className="home-actions" aria-label={U.q}>
          <CtaLink simulator={{ country: selectedCountry, intention: 'creer' }}><span className="home-action-icon"><Rocket size={21} aria-hidden /></span><span className="home-action-label">{L('Je crée mon entreprise')}<small>{U.h1}</small></span></CtaLink>
          <CtaLink secondary simulator={{ country: selectedCountry, intention: 'enregistree' }}><span className="home-action-icon"><Building2 size={21} aria-hidden /></span><span className="home-action-label">{L('J’ai déjà une entreprise')}<small>{addWithRegistration(selectedCountry, lang)}</small></span></CtaLink>
          <CtaLink secondary simulator={{ country: selectedCountry, intention: 'exerce' }}><span className="home-action-icon"><Store size={21} aria-hidden /></span><span className="home-action-label">{L('Je travaille déjà et je veux des papiers officiels')}<small>{U.h3}</small></span></CtaLink>
        </nav>
      </section>}


      {/* 3. Les 4 étapes, selon le niveau de service du pays ; suivi et documents reçus repliés */}
      {/* These synchronous sections hydrate together before translation effects can alter their text. */}
      <JourneyPath country={selectedCountry} home guideOnly={guideOnly}>
        <details className="home-more"><summary>{L('Suivre mon dossier et ce que je reçois à la fin')}</summary>
          <TrackingStrip />
          <ReceivePanel country={selectedCountry} wide />
        </details>
      </JourneyPath>

      {/* 4. Services dans le pays affiché */}
      <CountryServices country={selectedCountry}>
        <SpaceTiles onCreate={() => { window.location.href = `${simHref}&intention=creer`; }} onManage={() => nav('manage')} onSecure={() => nav('secure')} onGrow={() => nav('grow')} />
        <details className="home-more" id="offres"><summary>{L('Combien ça coûte ?')} <span className="annual-deal-badge">{L('À l’année : 2 mois offerts')}</span></summary>
        {waveLine(selectedCountry, lang) && <p className="c5-note">{waveLine(selectedCountry, lang)}</p>}
        <div className="c5-cards">
          {plans.map(p => <article key={p.amount} className="c5-card c5-plan"><h3>{payableTariff(selectedCountry, p.amount, lang, rates)}{p.month ? ` ${w.month}` : ''}</h3><p className="c5-plan-title">{p.title}</p>{p.offre && <AnnualDeal price={payableTariff(selectedCountry, annualPrice(p.amount), lang, rates)} usual={payableTariff(selectedCountry, p.amount * 12, lang, rates)} />}<ul>{p.items.map(f => <li key={f}><Check size={14} />{f}</li>)}</ul><div className="c5-card-foot">{p.offre ? <button className="c5-btn small" onClick={() => { if (p.offre) openSignupWithOffer(p.offre); }}>{p.cta}</button> : <a className="c5-btn small" href={p.href}>{p.cta}</a>}</div></article>)}
          {(['BUSINESS_PRO', 'ENTERPRISE', 'INSTITUTION'] as const).map(k => { const o = OFFERS_2027[k]; return <article key={k} className="c5-card c5-plan"><h3>{o.monthly === null ? t.quote : `${o.from ? `${L('Dès')} ` : ''}${payableTariff(selectedCountry, o.monthly, lang, rates)} ${w.month}`}</h3><p className="c5-plan-title">{L(o.name)}</p><ul>{(k === 'INSTITUTION' ? geItems : [L(o.target)]).map(f => <li key={f}><Check size={14} />{f}</li>)}</ul><div className="c5-card-foot"><a className="c5-btn small secondary" href={`${COMPANY.whatsapp}?text=${encodeURIComponent(`Bonjour, je souhaite l’offre ${L(o.name)} de SANKOFA ONE.`)}`} target="_blank" rel="noopener">{L('Je le demande')}</a></div></article>; })}
        </div>
        <p className="home-rate"><Link to="/offres">{L('Voir toutes les offres')}</Link></p>
        {c && <p className="home-rate">{c.currency} · {(() => { const R = ({ fr: ['Taux fixe officiel', 'Taux indicatif du', 'Chargement du taux…', 'Taux du jour indisponible'], en: ['Official fixed rate', 'Indicative rate of', 'Loading rate…', 'Daily rate unavailable'], pt: ['Taxa fixa oficial', 'Taxa indicativa de', 'A carregar a taxa…', 'Taxa do dia indisponível'], es: ['Tipo fijo oficial', 'Tipo indicativo del', 'Cargando el tipo…', 'Tipo del día no disponible'], ar: ['سعر صرف ثابت رسمي', 'سعر استرشادي بتاريخ', 'جارٍ تحميل السعر…', 'سعر اليوم غير متاح'] } as Record<string, string[]>)[lang] ?? []; return FIXED_PEGS_PER_EUR[c.currency] ? R[0] : rates && !rates.perEur[c.currency] ? R[3] : rates ? `${R[1]} ${new Date(rates.date).toLocaleDateString(lang)}` : R[2]; })()}</p>}
        </details>
        {c && <details className="home-more"><summary>{L('Pièces, formes juridiques et organisme du pays')}</summary>
          {c && <section className="c5-panel" aria-label={cName}>
            <div className="c5-country-head"><CountryFlag code={c.code} className="c5-flag-lg" /><div><p className="c5-eyebrow">SANKOFA ONE</p><h2>{cName}</h2></div><span className="c5-badge">{c.ohada ? t.ohada : t.notOhada}</span></div>
            <div className="c5-rows">
              <div className="c5-row"><span>{t.authority}<small>{pack?.source && <a href={pack.source} target="_blank" rel="noreferrer">{new URL(pack.source).hostname} ↗</a>}</small></span><span className="c5-badge warm">{pack?.authority ? L(pack.authority) : '—'}{!pack?.confirmed && ` · ${t.toConfirm}`}</span></div>
              <div className="c5-row"><span>{t.currency}</span><span className="c5-badge">{currencyName(c.currency, lang)} · {c.currency}</span></div>
            </div>
            {(() => { const dd = digitalDesk(c.code); return dd ? <div className="c5-digital">
              <div className="c5-row"><span>{L('Création en ligne')}<small><a href={dd.url} target="_blank" rel="noopener noreferrer">{new URL(dd.url).hostname} ↗</a></small></span><span className={`c5-badge${dd.level === 'online' ? '' : ' warm'}`}>{L(DIGITAL_LABEL[dd.level])}</span></div>
              <p className="c5-digital-line">{L(guideOnly ? GUIDE_ONLY_MESSAGE : SANKOFA_ROLE[dd.level])}</p>
            </div> : null; })()}
            {(() => { const sl = serviceLevel(c.code); return <div className={`c5-service-level tier-${sl.tier.toLowerCase()}`}>
              <div className="c5-row"><span>{L('Niveau de service')}</span><span className="c5-badge">{L(sl.label)}</span></div>
              <p className="c5-note">{L(sl.summary)}</p>
              <ul className="c5-sl-list">{sl.does.map(x => <li key={x} className="yes">✓ {L(x)}</li>)}{sl.doesNot.map(x => <li key={x} className="no">— {L(x)}</li>)}</ul>
            </div>; })()}
            {local && <div className="c5-country-body">
              <div><h3>{w.forms}</h3><ul className="c5-chips">{local.forms.map(f => <li key={f}>{L(f)}</li>)}</ul></div>
              <div><h3>{w.steps}</h3><ol className="c5-timeline">{local.steps.map((f, k) => <li key={f}><b>{k + 1}</b><div><strong>{L(f)}</strong></div></li>)}</ol></div>
              <NationalRequirements country={c.code} lang={lang} showFees={false} />
            </div>}
          </section>}
        </details>}
      </CountryServices>

      {/* 5. Assistant du pays, avec ses langues */}
      <AssistanceBand djeliName={aiLabel(selectedCountry)} onDjeli={() => nav('djeli')} languages={{ official: officialLangLabel(officialLang(selectedCountry), lang), traditional: (COUNTRY_LANGUAGES[selectedCountry] ?? []).map(languageName) }} />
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

/** Official language name written in the page language (e.g. « Anglais » in French, « الإنجليزية » in Arabic). */
function officialLangLabel(code: string, ui: string): string {
  try {
    const n = new Intl.DisplayNames([ui], { type: 'language' }).of(code);
    if (n && n !== code) return n.charAt(0).toLocaleUpperCase(ui) + n.slice(1);
  } catch { /* Intl unavailable: fall back to the catalogue name */ }
  return languageName(code);
}
