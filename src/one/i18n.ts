// Browser-safe UI translations for public pages. French is the reference language.
export type UiLang = 'fr' | 'en' | 'pt' | 'es' | 'ar';
export const UI_LANGS: [UiLang, string][] = [['fr', 'Français'], ['en', 'English'], ['pt', 'Português'], ['es', 'Español'], ['ar', 'العربية']];
const fr = {
  sim: 'Simulateur', signin: 'Se connecter', signup: 'Créer mon compte', chip: 'Côte d’Ivoire · 54 pays africains',
  h1: 'Le guichet numérique de l’entrepreneur africain.', lead: 'De la formalisation à la croissance : créez, gérez et développez votre entreprise depuis un seul endroit, guidé par Djeli, notre IA.',
  ctaSim: 'Simuler ma création gratuitement', ctaDjeli: 'Parler à Djeli', s1: 'Répondez à 5 questions simples', s2: 'Recevez vos documents prêts', s3: 'Suivez votre dossier en ligne',
  countries: 'Choisissez votre pays', countriesSub: 'Cliquez sur un drapeau pour voir Sankofa One dans votre pays.',
  create: 'Créer', manage: 'Gérer', secure: 'Sécuriser', grow: 'Développer',
  createT: 'Formalisez votre entreprise : RCCM, statuts, contrat de bail, IDU, avis de constitution.', manageT: 'Échéances fiscales automatiques et documents.', secureT: 'Contrats de tout type conformes OHADA et droit ivoirien.', growT: 'Accompagnement et outils pour grandir.',
  feeF: 'Honoraires de formalisation, hors frais CEPICI', tpe: 'Abonnement TPE / mois', pme: 'Abonnement PME / mois', quote: 'Sur devis', ge: 'Grandes entreprises',
  back: 'Retour à l’accueil', authority: 'Organisme de création', source: 'Site officiel', toConfirm: 'À confirmer avec un partenaire local',
  ohada: 'Pays membre de l’OHADA : droit des affaires commun.', notOhada: 'Hors OHADA : règles nationales spécifiques.', currency: 'Monnaie', langs: 'Langues proposées par Djeli',
  pilot: 'Contexte préparatoire : aucune démarche officielle n’est déposée sans validation humaine.', start: 'Commencer dans ce pays', other: 'Interface traduite : pages publiques. L’espace client reste en français pour l’instant.',
};
type Dict = typeof fr;
const en: Dict = {
  sim: 'Simulator', signin: 'Sign in', signup: 'Create my account', chip: 'Côte d’Ivoire · 54 African countries',
  h1: 'The digital one-stop shop for African entrepreneurs.', lead: 'From formalization to growth: create, manage and grow your business from one place, guided by Djeli, our AI.',
  ctaSim: 'Simulate my company for free', ctaDjeli: 'Talk to Djeli', s1: 'Answer 5 simple questions', s2: 'Get your documents ready', s3: 'Track your file online',
  countries: 'Choose your country', countriesSub: 'Click a flag to see Sankofa One in your country.',
  create: 'Create', manage: 'Manage', secure: 'Secure', grow: 'Grow',
  createT: 'Register your business: RCCM, statutes, lease, IDU, incorporation notice.', manageT: 'Automatic tax deadlines and documents.', secureT: 'All types of contracts compliant with OHADA and Ivorian law.', growT: 'Support and tools to grow.',
  feeF: 'Formalization fees, excluding CEPICI fees', tpe: 'Micro-business plan / month', pme: 'SME plan / month', quote: 'On quote', ge: 'Large companies',
  back: 'Back to home', authority: 'Registration body', source: 'Official website', toConfirm: 'To be confirmed with a local partner',
  ohada: 'OHADA member state: common business law.', notOhada: 'Outside OHADA: specific national rules.', currency: 'Currency', langs: 'Languages offered by Djeli',
  pilot: 'Preparatory context: no official filing is made without human validation.', start: 'Start in this country', other: 'Translated: public pages. The client space remains in French for now.',
};
const pt: Dict = {
  sim: 'Simulador', signin: 'Entrar', signup: 'Criar a minha conta', chip: 'Costa do Marfim · 54 países africanos',
  h1: 'O balcão digital do empreendedor africano.', lead: 'Da formalização ao crescimento: crie, gira e desenvolva a sua empresa num só lugar, guiado pela Djeli, a nossa IA.',
  ctaSim: 'Simular a minha empresa grátis', ctaDjeli: 'Falar com a Djeli', s1: 'Responda a 5 perguntas simples', s2: 'Receba os seus documentos prontos', s3: 'Acompanhe o seu processo online',
  countries: 'Escolha o seu país', countriesSub: 'Clique numa bandeira para ver a Sankofa One no seu país.',
  create: 'Criar', manage: 'Gerir', secure: 'Proteger', grow: 'Crescer',
  createT: 'Formalize a sua empresa: estatutos, CEPICI, arrendamento.', manageT: 'Prazos fiscais automáticos e documentos.', secureT: 'Contratos Kora conformes à OHADA e ao direito marfinense.', growT: 'Acompanhamento e ferramentas para crescer.',
  feeF: 'Honorários de formalização, sem taxas CEPICI', tpe: 'Assinatura microempresa / mês', pme: 'Assinatura PME / mês', quote: 'Sob orçamento', ge: 'Grandes empresas',
  back: 'Voltar ao início', authority: 'Organismo de registo', source: 'Site oficial', toConfirm: 'A confirmar com um parceiro local',
  ohada: 'Estado membro da OHADA: direito comercial comum.', notOhada: 'Fora da OHADA: regras nacionais específicas.', currency: 'Moeda', langs: 'Línguas propostas pela Djeli',
  pilot: 'Contexto preparatório: nenhum pedido oficial é feito sem validação humana.', start: 'Começar neste país', other: 'Traduzido: páginas públicas. O espaço do cliente continua em francês por agora.',
};
const es: Dict = {
  sim: 'Simulador', signin: 'Iniciar sesión', signup: 'Crear mi cuenta', chip: 'Costa de Marfil · 54 países africanos',
  h1: 'La ventanilla digital del emprendedor africano.', lead: 'De la formalización al crecimiento: cree, gestione y desarrolle su empresa desde un solo lugar, guiado por Djeli, nuestra IA.',
  ctaSim: 'Simular mi empresa gratis', ctaDjeli: 'Hablar con Djeli', s1: 'Responda 5 preguntas sencillas', s2: 'Reciba sus documentos listos', s3: 'Siga su expediente en línea',
  countries: 'Elija su país', countriesSub: 'Haga clic en una bandera para ver Sankofa One en su país.',
  create: 'Crear', manage: 'Gestionar', secure: 'Proteger', grow: 'Crecer',
  createT: 'Formalice su empresa: estatutos, CEPICI, arrendamiento.', manageT: 'Plazos fiscales automáticos y documentos.', secureT: 'Contratos Kora conformes a la OHADA y al derecho marfileño.', growT: 'Acompañamiento y herramientas para crecer.',
  feeF: 'Honorarios de formalización, sin tasas CEPICI', tpe: 'Suscripción microempresa / mes', pme: 'Suscripción pyme / mes', quote: 'Bajo presupuesto', ge: 'Grandes empresas',
  back: 'Volver al inicio', authority: 'Organismo de registro', source: 'Sitio oficial', toConfirm: 'Por confirmar con un socio local',
  ohada: 'Estado miembro de la OHADA: derecho mercantil común.', notOhada: 'Fuera de la OHADA: normas nacionales específicas.', currency: 'Moneda', langs: 'Idiomas que ofrece Djeli',
  pilot: 'Contexto preparatorio: ningún trámite oficial se presenta sin validación humana.', start: 'Empezar en este país', other: 'Traducido: páginas públicas. El espacio cliente sigue en francés por ahora.',
};
const ar: Dict = {
  sim: 'المحاكي', signin: 'تسجيل الدخول', signup: 'إنشاء حسابي', chip: 'كوت ديفوار · 54 دولة أفريقية',
  h1: 'الشباك الرقمي لرائد الأعمال الأفريقي.', lead: 'من التأسيس إلى النمو: أنشئ شركتك وأدرها وطوّرها من مكان واحد، بمرافقة جيلي، ذكائنا الاصطناعي.',
  ctaSim: 'محاكاة تأسيس شركتي مجانًا', ctaDjeli: 'تحدث إلى جيلي', s1: 'أجب عن 5 أسئلة بسيطة', s2: 'احصل على وثائقك جاهزة', s3: 'تابع ملفك عبر الإنترنت',
  countries: 'اختر بلدك', countriesSub: 'انقر على علم لرؤية سانكوفا ون في بلدك.',
  create: 'إنشاء', manage: 'إدارة', secure: 'حماية', grow: 'تطوير',
  createT: 'سجّل شركتك: النظام الأساسي، CEPICI، عقد الإيجار.', manageT: 'مواعيد ضريبية تلقائية ووثائق.', secureT: 'عقود كورا وفق قانون أوهادا والقانون الإيفواري.', growT: 'مرافقة وأدوات للنمو.',
  feeF: 'أتعاب التأسيس، دون رسوم CEPICI', tpe: 'اشتراك المقاولة الصغيرة / شهر', pme: 'اشتراك المؤسسات الصغيرة والمتوسطة / شهر', quote: 'حسب العرض', ge: 'الشركات الكبرى',
  back: 'العودة إلى الرئيسية', authority: 'جهة التسجيل', source: 'الموقع الرسمي', toConfirm: 'يُؤكَّد مع شريك محلي',
  ohada: 'دولة عضو في أوهادا: قانون أعمال موحد.', notOhada: 'خارج أوهادا: قواعد وطنية خاصة.', currency: 'العملة', langs: 'اللغات التي تقترحها جيلي',
  pilot: 'سياق تحضيري: لا يُودَع أي إجراء رسمي دون تحقق بشري.', start: 'ابدأ في هذا البلد', other: 'مترجم: الصفحات العامة. يبقى فضاء العميل بالفرنسية حاليًا.',
};
export const DICTS: Record<UiLang, Dict> = { fr, en, pt, es, ar };
export const isUiLang = (v: unknown): v is UiLang => typeof v === 'string' && v in DICTS;

/** Official UI language of each country page (French unless the country's official language differs). */
const OFFICIAL: Partial<Record<string, UiLang>> = {
  NG: 'en', GH: 'en', KE: 'en', ZA: 'en', UG: 'en', TZ: 'en', ZM: 'en', ZW: 'en', MW: 'en', BW: 'en', NA: 'en', LS: 'en', SZ: 'en',
  SL: 'en', LR: 'en', GM: 'en', SS: 'en', ET: 'en', ER: 'en', RW: 'en', MU: 'en', SC: 'en',
  EG: 'ar', LY: 'ar', TN: 'ar', DZ: 'ar', MA: 'ar', MR: 'ar', SD: 'ar', SO: 'ar',
  CV: 'pt', AO: 'pt', MZ: 'pt', ST: 'pt', GW: 'pt', GQ: 'es',
};
export const officialUiLang = (code: string): UiLang => OFFICIAL[code.toUpperCase()] ?? 'fr';
