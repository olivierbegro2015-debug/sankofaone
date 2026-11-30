// Browser-safe UI translations for public pages. French is the reference language.
export type UiLang = 'fr' | 'en' | 'pt' | 'es' | 'ar';
export const UI_LANGS: [UiLang, string][] = [['fr', 'Français'], ['en', 'English'], ['pt', 'Português'], ['es', 'Español'], ['ar', 'العربية']];
const fr = {
  djeliTop: "Parle avec Djeli dans ta langue", tradLangs: "Langues traditionnelles", feeItems: "RCCM et IDU|Statuts et contrat de bail|Avis de constitution|Option domiciliation : 25 000 FCFA {m}|Option rattachement impôts et DFE|Option rattachement et numéro employeur CNPS", geItems: "Tout ce qui est inclus dans l’offre PME|Plusieurs entités et pays|Un conseiller pour le droit, les impôts et les comptes", contactOn: "Fais le choix entre ton mail et ton numéro de téléphone pour t’inscrire.", contactOff: "Fais le choix entre ton mail et ton numéro de téléphone pour t’inscrire.",
  sim: 'Simulateur', signin: 'Se connecter', signup: 'Je m’inscris', chip: 'Côte d’Ivoire · 54 pays africains',
  h1: 'Le guichet numérique de l’entrepreneur africain.', lead: 'Crée, gère et développe ton entreprise depuis le guichet numérique Sankofa One.',
  ctaSim: 'Simule gratuitement ton entreprise', ctaDjeli: 'Parler à Djeli', s1: 'Réponds à 5 questions simples', s2: 'Reçois tes documents prêts', s3: 'Suis ton dossier en ligne',
  countries: 'Choisis ton pays', countriesSub: 'Sankofa One dans ton pays',
  create: 'Créer', manage: 'Gérer', secure: 'Sécuriser', grow: 'Développer',
  createT: 'Crée ton entreprise : RCCM, statuts, contrat de bail, IDU, avis de constitution.', manageT: 'Échéances fiscales automatiques et documents.', secureT: 'Contrats de tout type conformes OHADA et droit ivoirien.', growT: 'Accompagnement et outils pour grandir.',
  feeF: 'Prix de la création de ton entreprise (sans les frais CEPICI)', tpe: 'Abonnement TPE / mois', pme: 'Abonnement PME / mois', quote: 'Sur devis', ge: 'Grandes entreprises',
  back: 'Retour à l’accueil', authority: 'Organisme de création', source: 'Site officiel', toConfirm: 'À confirmer avec un partenaire local',
  ohada: 'Pays membre de l’OHADA : droit des affaires commun.', notOhada: 'Règles nationales spécifiques.', currency: 'Monnaie', langs: 'Langues proposées par Djeli',
  pilot: 'Toute démarche officielle nécessite un dossier validé et un canal habilité.', start: 'Commencer dans ce pays', other: 'Interface disponible en cinq langues.',
};
type Dict = typeof fr;
const en: Dict = {
  djeliTop: "Talk with Djeli in your language", tradLangs: "Traditional languages", feeItems: "RCCM and IDU|Statutes and lease|Incorporation notice|Business address option: 25,000 FCFA {m}|Tax and DFE registration option|CNPS employer registration option", geItems: "Everything in the SME plan|Several entities and countries|Dedicated legal, tax and accounting support", contactOn: "Choose between your email and your phone number to sign up.", contactOff: "Choose between your email and your phone number to sign up.",
  sim: 'Simulator', signin: 'Sign in', signup: 'Sign up', chip: 'Côte d’Ivoire · 54 African countries',
  h1: 'The digital one-stop shop for African entrepreneurs.', lead: 'Create, manage and grow your business from the Sankofa One digital one-stop shop.',
  ctaSim: 'Simulate your business for free', ctaDjeli: 'Talk to Djeli', s1: 'Answer 5 simple questions', s2: 'Get your documents ready', s3: 'Track your file online',
  countries: 'Choose your country', countriesSub: 'Sankofa One in your country',
  create: 'Create', manage: 'Manage', secure: 'Secure', grow: 'Grow',
  createT: 'Register your business: RCCM, statutes, lease, IDU, incorporation notice.', manageT: 'Automatic tax deadlines and documents.', secureT: 'All types of contracts compliant with OHADA and Ivorian law.', growT: 'Support and tools to grow.',
  feeF: 'Formalization fees, excluding CEPICI fees', tpe: 'Micro-business plan / month', pme: 'SME plan / month', quote: 'On quote', ge: 'Large companies',
  back: 'Back to home', authority: 'Registration body', source: 'Official website', toConfirm: 'To be confirmed with a local partner',
  ohada: 'OHADA member state: common business law.', notOhada: 'Specific national rules.', currency: 'Currency', langs: 'Languages offered by Djeli',
  pilot: "Any official procedure requires a validated file and an authorized channel.", start: 'Start in this country', other: "Interface available in five languages.",
};
const pt: Dict = {
  djeliTop: "Fale com a Djeli na sua língua", tradLangs: "Línguas tradicionais", feeItems: "RCCM e IDU|Estatutos e contrato de arrendamento|Aviso de constituição|Opção domiciliação: 25 000 FCFA {m}|Opção registo fiscal e DFE|Opção registo de empregador CNPS", geItems: "Tudo o que está incluído na oferta PME|Várias entidades e países|Acompanhamento jurídico, fiscal e contabilístico dedicado", contactOn: "Escolha entre o seu e-mail e o seu número de telefone para se inscrever.", contactOff: "Escolha entre o seu e-mail e o seu número de telefone para se inscrever.",
  sim: 'Simulador', signin: 'Entrar', signup: 'Inscrevo-me', chip: 'Costa do Marfim · 54 países africanos',
  h1: 'O balcão digital do empreendedor africano.', lead: 'Crie, gira e desenvolva a sua empresa a partir do balcão digital Sankofa One.',
  ctaSim: 'Simule grátis a sua empresa', ctaDjeli: 'Falar com a Djeli', s1: 'Responda a 5 perguntas simples', s2: 'Receba os seus documentos prontos', s3: 'Acompanhe o seu processo online',
  countries: 'Escolha o seu país', countriesSub: 'Sankofa One no seu país',
  create: 'Criar', manage: 'Gerir', secure: 'Proteger', grow: 'Crescer',
  createT: "Formalize a sua empresa: RCCM, estatutos, contrato de arrendamento, IDU, aviso de constituição.", manageT: 'Prazos fiscais automáticos e documentos.', secureT: "Contratos de todo o tipo conformes à OHADA e ao direito marfinense.", growT: 'Acompanhamento e ferramentas para crescer.',
  feeF: 'Honorários de formalização, sem taxas CEPICI', tpe: 'Assinatura microempresa / mês', pme: 'Assinatura PME / mês', quote: 'Sob orçamento', ge: 'Grandes empresas',
  back: 'Voltar ao início', authority: 'Organismo de registo', source: 'Site oficial', toConfirm: 'A confirmar com um parceiro local',
  ohada: 'Estado membro da OHADA: direito comercial comum.', notOhada: 'Regras nacionais específicas.', currency: 'Moeda', langs: 'Línguas propostas pela Djeli',
  pilot: "Qualquer procedimento oficial exige um processo validado e um canal autorizado.", start: 'Começar neste país', other: "Interface disponível em cinco línguas.",
};
const es: Dict = {
  djeliTop: "Habla con Djeli en tu idioma", tradLangs: "Lenguas tradicionales", feeItems: "RCCM e IDU|Estatutos y contrato de arrendamiento|Aviso de constitución|Opción domiciliación: 25 000 FCFA {m}|Opción alta fiscal y DFE|Opción alta como empleador CNPS", geItems: "Todo lo incluido en la oferta pyme|Varias entidades y países|Acompañamiento jurídico, fiscal y contable dedicado", contactOn: "Elige entre tu correo y tu número de teléfono para registrarte.", contactOff: "Elige entre tu correo y tu número de teléfono para registrarte.",
  sim: 'Simulador', signin: 'Iniciar sesión', signup: 'Me inscribo', chip: 'Costa de Marfil · 54 países africanos',
  h1: 'La ventanilla digital del emprendedor africano.', lead: 'Cree, gestione y desarrolle su empresa desde la ventanilla digital Sankofa One.',
  ctaSim: 'Simula gratis tu empresa', ctaDjeli: 'Hablar con Djeli', s1: 'Responda 5 preguntas sencillas', s2: 'Reciba sus documentos listos', s3: 'Siga su expediente en línea',
  countries: 'Elija su país', countriesSub: 'Sankofa One en su país',
  create: 'Crear', manage: 'Gestionar', secure: 'Proteger', grow: 'Crecer',
  createT: "Formalice su empresa: RCCM, estatutos, contrato de arrendamiento, IDU, aviso de constitución.", manageT: 'Plazos fiscales automáticos y documentos.', secureT: "Contratos de todo tipo conformes a la OHADA y al derecho marfileño.", growT: 'Acompañamiento y herramientas para crecer.',
  feeF: 'Honorarios de formalización, sin tasas CEPICI', tpe: 'Suscripción microempresa / mes', pme: 'Suscripción pyme / mes', quote: 'Bajo presupuesto', ge: 'Grandes empresas',
  back: 'Volver al inicio', authority: 'Organismo de registro', source: 'Sitio oficial', toConfirm: 'Por confirmar con un socio local',
  ohada: 'Estado miembro de la OHADA: derecho mercantil común.', notOhada: 'Normas nacionales específicas.', currency: 'Moneda', langs: 'Idiomas que ofrece Djeli',
  pilot: "Todo trámite oficial requiere un expediente validado y un canal autorizado.", start: 'Empezar en este país', other: "Interfaz disponible en cinco idiomas.",
};
const ar: Dict = {
  djeliTop: "تحدث مع جيلي بلغتك", tradLangs: "اللغات التقليدية", feeItems: "السجل التجاري والمعرّف الموحد|النظام الأساسي وعقد الإيجار|إشعار التأسيس|خيار التوطين: 25 000 فرنك {m}|خيار التسجيل الضريبي وDFE|خيار رقم صاحب العمل CNPS", geItems: "كل ما يتضمنه عرض المؤسسات الصغيرة والمتوسطة|عدة كيانات وبلدان|مرافقة قانونية وضريبية ومحاسبية مخصصة", contactOn: "اختر بين بريدك الإلكتروني ورقم هاتفك للتسجيل.", contactOff: "اختر بين بريدك الإلكتروني ورقم هاتفك للتسجيل.",
  sim: 'المحاكي', signin: 'تسجيل الدخول', signup: 'أسجّل الآن', chip: 'كوت ديفوار · 54 دولة أفريقية',
  h1: 'الشباك الرقمي لرائد الأعمال الأفريقي.', lead: 'أنشئ شركتك وأدرها وطوّرها من الشباك الرقمي سانكوفا وان.',
  ctaSim: 'حاكِ مشروعك مجانًا', ctaDjeli: 'تحدث إلى جيلي', s1: 'أجب عن 5 أسئلة بسيطة', s2: 'احصل على وثائقك جاهزة', s3: 'تابع ملفك عبر الإنترنت',
  countries: 'اختر بلدك', countriesSub: 'سانكوفا ون في بلدك',
  create: 'إنشاء', manage: 'إدارة', secure: 'حماية', grow: 'تطوير',
  createT: "سجّل شركتك: السجل التجاري، النظام الأساسي، عقد الإيجار، المعرّف الموحد، إشعار التأسيس.", manageT: 'مواعيد ضريبية تلقائية ووثائق.', secureT: "عقود من جميع الأنواع وفق قانون أوهادا والقانون الإيفواري.", growT: 'مرافقة وأدوات للنمو.',
  feeF: 'أتعاب التأسيس، دون رسوم CEPICI', tpe: 'اشتراك المقاولة الصغيرة / شهر', pme: 'اشتراك المؤسسات الصغيرة والمتوسطة / شهر', quote: 'حسب العرض', ge: 'الشركات الكبرى',
  back: 'العودة إلى الرئيسية', authority: 'جهة التسجيل', source: 'الموقع الرسمي', toConfirm: 'يُؤكَّد مع شريك محلي',
  ohada: 'دولة عضو في أوهادا: قانون أعمال موحد.', notOhada: 'قواعد وطنية خاصة.', currency: 'العملة', langs: 'اللغات التي تقترحها جيلي',
  pilot: "يتطلب أي إجراء رسمي ملفًا معتمدًا وقناة مخوّلة.", start: 'ابدأ في هذا البلد', other: "الواجهة متاحة بخمس لغات.",
};
export const DICTS: Record<UiLang, Dict> = { fr, en, pt, es, ar };
export const isUiLang = (v: unknown): v is UiLang => typeof v === 'string' && Object.prototype.hasOwnProperty.call(DICTS, v);
export const ARABIC_UI_COUNTRIES = ['MA', 'DZ', 'TN', 'LY', 'EG', 'SD', 'MR', 'SO', 'DJ', 'KM'] as const;

/** Official UI language of each country page (French unless the country's official language differs). */
const OFFICIAL: Partial<Record<string, UiLang>> = {
  NG: 'en', GH: 'en', KE: 'en', ZA: 'en', UG: 'en', TZ: 'en', ZM: 'en', ZW: 'en', MW: 'en', BW: 'en', NA: 'en', LS: 'en', SZ: 'en',
  SL: 'en', LR: 'en', GM: 'en', SS: 'en', ET: 'en', ER: 'en', RW: 'en', MU: 'en', SC: 'en',
  EG: 'ar', LY: 'ar', TN: 'ar', DZ: 'ar', MA: 'ar', MR: 'ar', SD: 'ar', SO: 'ar', DJ: 'ar', KM: 'ar',
  CV: 'pt', AO: 'pt', MZ: 'pt', ST: 'pt', GW: 'pt', GQ: 'es',
};
export const officialUiLang = (code: string): UiLang => OFFICIAL[code.toUpperCase()] ?? 'fr';
