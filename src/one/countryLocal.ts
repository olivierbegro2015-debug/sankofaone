// Browser-safe per-country presentation: legal forms, creation steps and remaining UI words in the official language.
// Preparatory only: entries with confirmed=false must be validated by a local partner before any filing.
import type { UiLang } from './i18n';
import { COUNTRIES, NATIONAL_FORMALIZATION } from './countries';
import { NATIONAL_WORDS } from './countryPresentation';
import { FORMALITIES } from './countryFormalities';
import { nationalFormOptions } from './countryForms';

type Local = { forms: string[]; steps: string[]; confirmed: boolean };

const OHADA: Record<UiLang, string[]> = {
  en: ['Sole proprietorship', 'SARL / single-member SARL (limited liability company)', 'SAS / single-member SAS (simplified joint-stock company)', 'Public limited company (SA)', 'Economic interest group (GIE)', 'Cooperative society (SCOOPS)'],
  ar: ['مؤسسة فردية', 'شركة ذات مسؤولية محدودة / شركة الشخص الواحد (SARL / SARLU)', 'شركة مساهمة مبسطة (SAS / SASU)', 'شركة مساهمة (SA)', 'تجمع ذو منفعة اقتصادية (GIE)', 'شركة تعاونية (SCOOPS)'],
  fr: ['Entreprise individuelle', 'SARL / SARLU', 'SAS / SASU', 'SA', 'GIE', 'Société coopérative (SCOOPS)'],
  pt: ['Empresário em nome individual', 'SARL / SARL unipessoal', 'SAS / SAS unipessoal', 'Sociedade anónima (SA)', 'Agrupamento de interesse económico (AIE)', 'Sociedade cooperativa'],
  es: ['Empresa individual', 'SARL / SARL unipersonal', 'SAS / SAS unipersonal', 'Sociedad anónima (SA)', 'Agrupación de interés económico (AIE)', 'Sociedad cooperativa'],
};
const OHADA_STEPS: Record<UiLang, (a: string) => string[]> = {
  en: (a: string) => ['Manager’s ID document', 'Articles of association and lease (or registered address)', `Filing at the one-stop shop: ${a}`, 'RCCM registration and tax identifier', 'Notice of incorporation / legal publication'],
  ar: (a: string) => ['بطاقة هوية المسير', 'النظام الأساسي وعقد الإيجار (أو التوطين)', `الإيداع لدى الشباك الموحد: ${a}`, 'التسجيل في السجل التجاري (RCCM) والمعرّف الضريبي', 'إعلان التأسيس / النشر القانوني'],
  fr: (a: string) => ['Pièce d’identité du dirigeant', 'Statuts et contrat de bail (ou domiciliation)', `Dépôt au guichet unique : ${a}`, 'Immatriculation au RCCM et identifiant fiscal', 'Avis de constitution / publication légale'],
  pt: (a: string) => ['Documento de identidade do gerente', 'Estatutos e contrato de arrendamento', `Depósito no balcão único: ${a}`, 'Registo no RCCM e número fiscal', 'Publicação legal da constituição'],
  es: (a: string) => ['Documento de identidad del gerente', 'Estatutos y contrato de arrendamiento', `Depósito en la ventanilla única: ${a}`, 'Inscripción en el RCCM y número fiscal', 'Publicación legal de la constitución'],
};

const NATIONAL: Record<string, Local> = {
  NG: { forms: ['Business Name (sole proprietorship)', 'Private Company Limited by Shares (Ltd)', 'Public Limited Company (PLC)', 'Limited Liability Partnership (LLP)', 'Incorporated Trustees (NGO)'], steps: ['Name availability search (CAC)', 'Memorandum & Articles of Association', 'Registration on the CAC portal', 'Tax Identification Number (FIRS)', 'Certificate of Incorporation'], confirmed: false },
  GH: { forms: ['Sole Proprietorship', 'Company Limited by Shares', 'Partnership', 'Company Limited by Guarantee (NGO)'], steps: ['Ghana Card of directors', 'Company constitution', 'Registration with the Office of the Registrar of Companies (ORC)', 'Tax Identification Number (GRA)', 'Certificate of Incorporation'], confirmed: false },
  KE: { forms: ['Sole Proprietorship', 'Private Limited Company', 'Limited Liability Partnership', 'Company Limited by Guarantee'], steps: ['Name reservation on eCitizen (BRS)', 'Memorandum & Articles', 'Registration with the Business Registration Service', 'KRA PIN', 'Certificate of Incorporation'], confirmed: false },
  ZA: { forms: ['Sole Proprietor', 'Private Company (Pty) Ltd', 'Public Company (Ltd)', 'Non-Profit Company (NPC)'], steps: ['Name reservation (CIPC)', 'Memorandum of Incorporation', 'Registration with CIPC', 'Tax registration (SARS)', 'Registration certificate'], confirmed: false },
  EG: { forms: ['منشأة فردية', 'شركة ذات مسؤولية محدودة', 'شركة مساهمة', 'شركة الشخص الواحد'], steps: ['بطاقة هوية المؤسس', 'العقد التأسيسي', 'التسجيل لدى الهيئة العامة للاستثمار (GAFI)', 'البطاقة الضريبية', 'السجل التجاري'], confirmed: false },
  MA: { forms: ['Entreprise individuelle / Auto-entrepreneur', 'SARL / SARL AU', 'SA', 'SNC'], steps: ['Certificat négatif (OMPIC)', 'Statuts', 'Dépôt au Centre régional d’investissement (CRI)', 'Identifiant fiscal et ICE', 'Registre de commerce'], confirmed: false },
  TN: { forms: ['Entreprise individuelle', 'SARL / SUARL', 'SA'], steps: ['Réservation de dénomination', 'Statuts', 'Registre national des entreprises (RNE)', 'Matricule fiscal', 'Publication au JORT'], confirmed: false },
  DZ: { forms: ['Entreprise individuelle', 'SARL / EURL', 'SPA', 'SNC'], steps: ['Certificat de dénomination (CNRC)', 'Statuts notariés', 'Inscription au CNRC', 'Numéro d’identification fiscale', 'Publication au BOAL'], confirmed: false },
  AO: { forms: ['Empresário em nome individual', 'Sociedade por quotas (Lda)', 'Sociedade unipessoal', 'Sociedade anónima (SA)'], steps: ['Certificado de admissibilidade de firma', 'Estatutos', 'Guiché Único da Empresa (GUE)', 'Número de identificação fiscal (NIF)', 'Publicação no Diário da República'], confirmed: false },
  MZ: { forms: ['Empresário em nome individual', 'Sociedade por quotas (Lda)', 'Sociedade anónima (SA)'], steps: ['Reserva de nome', 'Estatutos', 'Balcão de Atendimento Único (BAÚ)', 'NUIT', 'Publicação no Boletim da República'], confirmed: false },
  CV: { forms: ['Empresário em nome individual', 'Sociedade por quotas (Lda)', 'Sociedade anónima (SA)'], steps: ['Certificado de nome', 'Estatutos', 'Casa do Cidadão – Empresa no Dia', 'NIF', 'Registo comercial'], confirmed: false },
};

const GENERIC: Record<UiLang, Local> = {
  fr: { forms: ['Entreprise individuelle', 'Société à responsabilité limitée', 'Société anonyme', 'Association / ONG'], steps: ['Pièce d’identité du dirigeant', 'Statuts', 'Dépôt au registre national', 'Identifiant fiscal', 'Certificat d’immatriculation'], confirmed: false },
  en: { forms: ['Sole Proprietorship', 'Private Limited Company', 'Public Limited Company', 'Non-profit / NGO'], steps: ['Director’s ID', 'Articles of Association', 'Filing with the national registry', 'Tax identification number', 'Certificate of incorporation'], confirmed: false },
  pt: { forms: ['Empresário em nome individual', 'Sociedade por quotas (Lda)', 'Sociedade anónima (SA)', 'Associação / ONG'], steps: ['Documento de identidade', 'Estatutos', 'Registo nacional', 'Número fiscal', 'Certidão de registo'], confirmed: false },
  es: { forms: ['Empresa individual', 'Sociedad de responsabilidad limitada', 'Sociedad anónima', 'Asociación / ONG'], steps: ['Documento de identidad', 'Estatutos', 'Registro nacional', 'Número fiscal', 'Certificado de inscripción'], confirmed: false },
  ar: { forms: ['منشأة فردية', 'شركة ذات مسؤولية محدودة', 'شركة مساهمة', 'جمعية / منظمة غير حكومية'], steps: ['بطاقة هوية المسير', 'النظام الأساسي', 'الإيداع في السجل الوطني', 'الرقم الضريبي', 'شهادة التسجيل'], confirmed: false },
};

/** Legal forms in the official language; creation steps are the verified national formalities (French source, translated by L()). */
export function countryLocal(code: string, lang: UiLang): Local {
  const base = countryLocalBase(code, lang);
  const f = FORMALITIES[code];
  // Official sources describe the steps; national document requirements stay « to be validated » (confirmed from the base).
  return f ? { ...base, steps: f.steps } : base;
}

function countryLocalBase(code: string, lang: UiLang): Local {
  const c = COUNTRIES.find(x => x.code === code);
  if (NATIONAL[code]) return { ...NATIONAL[code], steps: [NATIONAL_WORDS[lang].create, NATIONAL_WORDS[lang].pending] };
  if (c?.ohada) {
        const pack = NATIONAL_FORMALIZATION[code];
    return { forms: OHADA[lang] ?? OHADA.fr, steps: (OHADA_STEPS[lang] ?? OHADA_STEPS.fr)(pack?.authority ?? ''), confirmed: false };
  }
  // Hors OHADA sans fiche dédiée : les formes vérifiées du pays (GLOBAL_LAW), jamais SARLU / SAS / SASU.
  return { forms: (nationalFormOptions(code) ?? []).map(o => o.label), steps: [NATIONAL_WORDS[lang].unknown, NATIONAL_WORDS[lang].pending], confirmed: false };
}

const CURRENCY: Record<string, string> = { XOF: 'FCFA', XAF: 'FCFA' };
/** Local currency label; Sankofa One fees are always invoiced in FCFA. */
export const currencyLabel = (iso: string) => CURRENCY[iso] ?? iso;

const frW = { hSignup: 'Crée ton compte', hReset: 'Mot de passe oublié', hOtp: 'Connexion sans mot de passe', hSignin: 'Bon retour parmi nous', subSignup: 'Un compte, toutes tes entreprises.', subReset: 'Reçois un lien pour choisir un nouveau mot de passe.', subOtp: 'Reçois un code à usage unique par e-mail, sans mot de passe.', subSignin: 'Connecte-toi pour retrouver tes dossiers.', wait: 'Un instant…', bSignup: 'Créer mon compte', bReset: 'Envoyer le lien', bVerify: 'Vérifier le code', bCode: 'Recevoir mon code', bSignin: 'Se connecter', forgot: 'Mot de passe oublié ?', resend: 'Renvoyer un code', backSignin: 'Retour à la connexion', codeLbl: 'Code reçu par e-mail', forms: 'Types d’entreprise', steps: 'Étapes de création', invoiced: 'Honoraires Sankofa One facturés en FCFA', signin: 'Connexion', signup: 'Inscription', otp: 'Code e-mail', name: 'Nom complet', email: 'Adresse e-mail', pass: 'Mot de passe', go: 'Continuer', month: '/ mois', sub: 'Souscrire →', simC: 'Simuler ma création →', devis: 'Demander un devis →', pick: 'Choisis ton pays', unconfirmed: 'À valider avec un partenaire local' };
export const WORDS: Record<UiLang, typeof frW> = {
  fr: frW,
  en: { hSignup: 'Create your account', hReset: 'Forgot password', hOtp: 'Password-free sign-in', hSignin: 'Welcome back', subSignup: 'One account for all your businesses.', subReset: 'Get a link to choose a new password.', subOtp: 'Get a one-time code by email, no password needed.', subSignin: 'Sign in to find your files.', wait: 'One moment…', bSignup: 'Create my account', bReset: 'Send the link', bVerify: 'Verify the code', bCode: 'Get my code', bSignin: 'Sign in', forgot: 'Forgot password?', resend: 'Resend a code', backSignin: 'Back to sign in', codeLbl: 'Code received by email', forms: 'Business types', steps: 'Registration steps', invoiced: 'Sankofa One fees are invoiced in FCFA', signin: 'Sign in', signup: 'Sign up', otp: 'Email code', name: 'Full name', email: 'Email address', pass: 'Password', go: 'Continue', month: '/ month', sub: 'Subscribe →', simC: 'Simulate my company →', devis: 'Request a quote →', pick: 'Choose your country', unconfirmed: 'To be validated with a local partner' },
  pt: { hSignup: 'Crie a sua conta', hReset: 'Esqueceu a palavra-passe', hOtp: 'Entrar sem palavra-passe', hSignin: 'Bem-vindo de volta', subSignup: 'Uma conta para todas as suas empresas.', subReset: 'Receba um link para escolher uma nova palavra-passe.', subOtp: 'Receba um código único por e-mail, sem palavra-passe.', subSignin: 'Entre para encontrar os seus processos.', wait: 'Um momento…', bSignup: 'Criar a minha conta', bReset: 'Enviar o link', bVerify: 'Verificar o código', bCode: 'Receber o meu código', bSignin: 'Entrar', forgot: 'Esqueceu a palavra-passe?', resend: 'Reenviar código', backSignin: 'Voltar ao início de sessão', codeLbl: 'Código recebido por e-mail', forms: 'Tipos de empresa', steps: 'Etapas de criação', invoiced: 'Honorários Sankofa One faturados em FCFA', signin: 'Entrar', signup: 'Inscrição', otp: 'Código por e-mail', name: 'Nome completo', email: 'Endereço de e-mail', pass: 'Palavra-passe', go: 'Continuar', month: '/ mês', sub: 'Subscrever →', simC: 'Simular a minha empresa →', devis: 'Pedir orçamento →', pick: 'Escolha o seu país', unconfirmed: 'A validar com um parceiro local' },
  es: { hSignup: 'Cree su cuenta', hReset: 'Contraseña olvidada', hOtp: 'Acceso sin contraseña', hSignin: 'Bienvenido de nuevo', subSignup: 'Una cuenta para todas sus empresas.', subReset: 'Reciba un enlace para elegir una nueva contraseña.', subOtp: 'Reciba un código de un solo uso por correo, sin contraseña.', subSignin: 'Inicie sesión para encontrar sus expedientes.', wait: 'Un momento…', bSignup: 'Crear mi cuenta', bReset: 'Enviar el enlace', bVerify: 'Verificar el código', bCode: 'Recibir mi código', bSignin: 'Iniciar sesión', forgot: '¿Olvidó su contraseña?', resend: 'Reenviar un código', backSignin: 'Volver al inicio de sesión', codeLbl: 'Código recibido por correo', forms: 'Tipos de empresa', steps: 'Etapas de creación', invoiced: 'Honorarios Sankofa One facturados en FCFA', signin: 'Iniciar sesión', signup: 'Registro', otp: 'Código por correo', name: 'Nombre completo', email: 'Correo electrónico', pass: 'Contraseña', go: 'Continuar', month: '/ mes', sub: 'Suscribirse →', simC: 'Simular mi empresa →', devis: 'Pedir presupuesto →', pick: 'Elija su país', unconfirmed: 'Por validar con un socio local' },
  ar: { hSignup: 'أنشئ حسابك', hReset: 'نسيت كلمة المرور', hOtp: 'الدخول بدون كلمة مرور', hSignin: 'مرحبًا بعودتك', subSignup: 'حساب واحد لجميع شركاتك.', subReset: 'استلم رابطًا لاختيار كلمة مرور جديدة.', subOtp: 'استلم رمزًا لمرة واحدة عبر البريد، دون كلمة مرور.', subSignin: 'سجّل الدخول للعثور على ملفاتك.', wait: 'لحظة…', bSignup: 'إنشاء حسابي', bReset: 'إرسال الرابط', bVerify: 'تحقق من الرمز', bCode: 'استلام رمزي', bSignin: 'تسجيل الدخول', forgot: 'نسيت كلمة المرور؟', resend: 'إعادة إرسال الرمز', backSignin: 'العودة إلى تسجيل الدخول', codeLbl: 'الرمز المستلم عبر البريد', forms: 'أنواع الشركات', steps: 'مراحل التأسيس', invoiced: 'تُفوتر أتعاب سانكوفا وان بالفرنك الإفريقي', signin: 'تسجيل الدخول', signup: 'إنشاء حساب', otp: 'رمز البريد', name: 'الاسم الكامل', email: 'البريد الإلكتروني', pass: 'كلمة المرور', go: 'متابعة', month: '/ شهر', sub: 'اشترك ←', simC: 'محاكاة شركتي ←', devis: 'طلب عرض سعر ←', pick: 'اختر بلدك', unconfirmed: 'يتم التحقق مع شريك محلي' },
};
