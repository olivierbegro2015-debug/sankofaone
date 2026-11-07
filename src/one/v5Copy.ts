// V5 interface copy (model "Cahier de charges V3.1"), tutoiement, 5 interface languages.
// Wording stays preparatory: step 5 and the receipts depend on the competent authority.
import type { UiLang } from './i18n';

export interface V5Copy {
  heroA: string; heroB: string; heroTag: string; cta: string; ctaLogin: string; ctaManage: string; formedTitle: string;
  hello: string; question: string;
  steps: [string, string][];
  journeyTitle: string; journeySub: string;
  receiveTitle: string; receiveOhada: string[]; receiveOther: string[]; receiveNote: string;
  tiles: [string, string][];
  dossier: string; dossierRunning: string; dossierDone: string; stepOf: (n: number) => string;
  modulesTitle: string; modulesSub: string; modules: [string, string][]; plansLabel: string;
  platformsTitle: string; platforms: [string, string][]; soon: string;
  backTitle: string; back: string[];
  audiences: string[];
  principlesTitle: string; principles: [string, string][];
  nav: [string, string, string, string, string];
}

const fr: V5Copy = {
  heroA: 'Formalise ton activité', heroB: 'en 5 minutes', heroTag: 'Simple · Rapide · 100 % en ligne',
  cta: 'Je formalise mon activité', ctaLogin: 'Accéder à mon espace', ctaManage: 'Gérer mon entreprise', formedTitle: 'Ton entreprise est formalisée',
  hello: 'Bonjour', question: 'Que veux-tu faire aujourd’hui ?',
  steps: [['Mon activité', '2 clics'], ['Mes infos', 'CNI ou passeport'], ['Ma structure', 'Conseillée'], ['Je signe', 'Électronique'], ['Mon entreprise', 'Après preuve officielle']],
  journeyTitle: 'Parcours de formalisation ultra-simplifié', journeySub: 'Le cœur de Sankofa One',
  receiveTitle: 'À la fin, je reçois :',
  receiveOhada: ['Mon RCCM / récépissé', 'Mes statuts / actes', 'Mon NIF / compte contribuable', 'Mon dossier numérique', 'Un accompagnement après la création'],
  receiveOther: ['Mon immatriculation officielle', 'Mes statuts / actes', 'Mon identifiant fiscal', 'Mon dossier numérique', 'Un accompagnement après la création'],
  receiveNote: 'Les pièces officielles sont délivrées par l’administration compétente.',
  tiles: [['Formaliser', 'mon activité'], ['Gérer', 'mon entreprise'], ['Sécuriser', 'juridique'], ['Développer', 'financement']],
  dossier: 'Mon dossier', dossierRunning: 'En cours de formalisation', dossierDone: 'Entreprise formalisée', stepOf: n => `Étape ${n} sur 5`,
  modulesTitle: 'Modules complémentaires', modulesSub: 'simples et performants',
  modules: [['Factures & ventes', 'Gérer · My Business'], ['Fiscalis & échéances', 'Gérer · obligations fiscales'], ['Comptabilité', 'Gérer · trésorerie et TVA'], ['Contrats', 'Sécuriser · bibliothèque et revue'], ['Agréments', 'Sécuriser · autorisations et licences'], ['Registre légal', 'Sécuriser · associés et décisions'], ['Veille & conformité', 'Sécuriser · échéances juridiques'], ['Dossiers de financement', 'Développer · Bankability'], ['Opportunités & CRM', 'Développer · Business Growth'], ['Experts & marketplace', 'Rendez-vous et services']],
  plansLabel: 'Abonnement',
  platformsTitle: 'Disponible partout', platforms: [['Ordinateur', 'Complet et professionnel'], ['Mobile', 'Android et iOS, fluide'], ['WhatsApp', 'Conversationnel']], soon: 'Bientôt',
  backTitle: 'Automatisation back-office', back: ['Génération automatique des documents (statuts, formulaires, PV)', 'Contrôles de conformité (OHADA et droit national)', 'Suivi du dépôt et des preuves officielles', 'Notifications automatiques (SMS, e-mail)', 'Archivage sécurisé et traçabilité'],
  audiences: ['Pour les entrepreneurs du secteur informel', 'Pour les TPE, PME et start-up', 'Pour les OSC et associations', 'En Côte d’Ivoire et dans 54 pays'],
  principlesTitle: 'Principes clés', principles: [['Simplicité extrême', '2 clics par étape'], ['Automatisation', 'Édition, dépôt, suivi'], ['Multi-canal', 'Web, app, WhatsApp'], ['Inclusif et africain', 'Langues locales, voix'], ['Conforme', 'OHADA et droit national']],
  nav: ['Accueil', 'Dossiers', 'Nouveau', 'Aide', 'Profil'],
};

const en: V5Copy = {
  heroA: 'Formalize your business', heroB: 'in 5 minutes', heroTag: 'Simple · Fast · 100% online',
  cta: 'Formalize my business', ctaLogin: 'Open my space', ctaManage: 'Manage my company', formedTitle: 'Your company is formalized',
  hello: 'Hello', question: 'What do you want to do today?',
  steps: [['My activity', '2 clicks'], ['My details', 'ID card or passport'], ['My structure', 'Recommended'], ['I sign', 'Electronic'], ['My company', 'After official proof']],
  journeyTitle: 'Ultra-simple formalization journey', journeySub: 'The heart of Sankofa One',
  receiveTitle: 'At the end, I receive:',
  receiveOhada: ['My RCCM / receipt', 'My articles / deeds', 'My tax ID / taxpayer account', 'My digital file', 'Post-creation support'],
  receiveOther: ['My official registration', 'My articles / deeds', 'My tax ID', 'My digital file', 'Post-creation support'],
  receiveNote: 'Official documents are issued by the competent authority.',
  tiles: [['Formalize', 'my activity'], ['Manage', 'my company'], ['Secure', 'legal'], ['Grow', 'financing']],
  dossier: 'My file', dossierRunning: 'Formalization in progress', dossierDone: 'Company formalized', stepOf: n => `Step ${n} of 5`,
  modulesTitle: 'Additional modules', modulesSub: 'simple and powerful',
  modules: [['Invoices & sales', 'Manage · My Business'], ['Fiscalis & deadlines', 'Manage · tax obligations'], ['Accounting', 'Manage · cash & VAT'], ['Contracts', 'Secure · library & review'], ['Permits', 'Secure · authorizations & licences'], ['Legal register', 'Secure · partners & decisions'], ['Monitoring & compliance', 'Secure · legal deadlines'], ['Financing files', 'Grow · Bankability'], ['Opportunities & CRM', 'Grow · Business Growth'], ['Experts & marketplace', 'Appointments & services']],
  plansLabel: 'Plan',
  platformsTitle: 'Available everywhere', platforms: [['Computer', 'Complete and professional'], ['Mobile', 'Android and iOS'], ['WhatsApp', 'Conversational']], soon: 'Soon',
  backTitle: 'Back-office automation', back: ['Automatic document generation (articles, forms, minutes)', 'Compliance checks (OHADA and national law)', 'Filing and official proof tracking', 'Automatic notifications (SMS, email)', 'Secure archiving and traceability'],
  audiences: ['For informal-sector entrepreneurs', 'For micro, small businesses & start-ups', 'For NGOs and associations', 'In Côte d’Ivoire and 54 countries'],
  principlesTitle: 'Key principles', principles: [['Extreme simplicity', '2 clicks per step'], ['Automation', 'Drafting, filing, tracking'], ['Multi-channel', 'Web, app, WhatsApp'], ['Inclusive & African', 'Local languages, voice'], ['Compliant', 'OHADA and national law']],
  nav: ['Home', 'Files', 'New', 'Help', 'Profile'],
};

const pt: V5Copy = {
  ...en,
  heroA: 'Formalize a sua atividade', heroB: 'em 5 minutos', heroTag: 'Simples · Rápido · 100 % online',
  cta: 'Formalizar a minha atividade', ctaLogin: 'Aceder ao meu espaço', ctaManage: 'Gerir a minha empresa', formedTitle: 'A sua empresa está formalizada',
  hello: 'Olá', question: 'O que quer fazer hoje?',
  steps: [['A minha atividade', '2 cliques'], ['Os meus dados', 'BI ou passaporte'], ['A minha estrutura', 'Recomendada'], ['Assino', 'Eletrónica'], ['A minha empresa', 'Após prova oficial']],
  journeyTitle: 'Percurso de formalização ultra-simples', journeySub: 'O coração da Sankofa One',
  receiveTitle: 'No fim, recebo:',
  receiveOhada: ['O meu RCCM / recibo', 'Os meus estatutos / atos', 'O meu NIF', 'O meu dossiê digital', 'Acompanhamento pós-criação'],
  receiveOther: ['O meu registo oficial', 'Os meus estatutos / atos', 'O meu NIF', 'O meu dossiê digital', 'Acompanhamento pós-criação'],
  receiveNote: 'Os documentos oficiais são emitidos pela autoridade competente.',
  tiles: [['Formalizar', 'a minha atividade'], ['Gerir', 'a minha empresa'], ['Proteger', 'jurídico'], ['Desenvolver', 'financiamento']],
  dossier: 'O meu dossiê', dossierRunning: 'Formalização em curso', dossierDone: 'Empresa formalizada', stepOf: n => `Etapa ${n} de 5`,
  modulesTitle: 'Módulos complementares', modulesSub: 'simples e eficazes',
  modules: [['Faturas e vendas', 'Gerir · My Business'], ['Fiscalis e prazos', 'Gerir · obrigações fiscais'], ['Contabilidade', 'Gerir · tesouraria e IVA'], ['Contratos', 'Proteger · biblioteca e revisão'], ['Licenças', 'Proteger · autorizações e licenças'], ['Registo legal', 'Proteger · sócios e decisões'], ['Vigilância e conformidade', 'Proteger · prazos jurídicos'], ['Dossiês de financiamento', 'Desenvolver · Bankability'], ['Oportunidades e CRM', 'Desenvolver · Business Growth'], ['Especialistas e marketplace', 'Consultas e serviços']],
  plansLabel: 'Assinatura',
  platformsTitle: 'Disponível em todo o lado', soon: 'Em breve',
  nav: ['Início', 'Dossiês', 'Novo', 'Ajuda', 'Perfil'],
};

const es: V5Copy = {
  ...en,
  heroA: 'Formaliza tu actividad', heroB: 'en 5 minutos', heroTag: 'Sencillo · Rápido · 100 % en línea',
  cta: 'Formalizo mi actividad', ctaLogin: 'Acceder a mi espacio', ctaManage: 'Gestionar mi empresa', formedTitle: 'Tu empresa está formalizada',
  hello: 'Hola', question: '¿Qué quieres hacer hoy?',
  steps: [['Mi actividad', '2 clics'], ['Mis datos', 'DNI o pasaporte'], ['Mi estructura', 'Recomendada'], ['Firmo', 'Electrónica'], ['Mi empresa', 'Tras prueba oficial']],
  journeyTitle: 'Recorrido de formalización ultrasencillo', journeySub: 'El corazón de Sankofa One',
  receiveTitle: 'Al final, recibo:',
  receiveOhada: ['Mi RCCM / resguardo', 'Mis estatutos / actas', 'Mi NIF', 'Mi expediente digital', 'Acompañamiento tras la creación'],
  receiveOther: ['Mi inscripción oficial', 'Mis estatutos / actas', 'Mi NIF', 'Mi expediente digital', 'Acompañamiento tras la creación'],
  receiveNote: 'Los documentos oficiales los expide la autoridad competente.',
  tiles: [['Formalizar', 'mi actividad'], ['Gestionar', 'mi empresa'], ['Proteger', 'jurídico'], ['Desarrollar', 'financiación']],
  dossier: 'Mi expediente', dossierRunning: 'Formalización en curso', dossierDone: 'Empresa formalizada', stepOf: n => `Etapa ${n} de 5`,
  modulesTitle: 'Módulos complementarios', modulesSub: 'sencillos y eficaces',
  modules: [['Facturas y ventas', 'Gestionar · My Business'], ['Fiscalis y plazos', 'Gestionar · obligaciones fiscales'], ['Contabilidad', 'Gestionar · tesorería e IVA'], ['Contratos', 'Proteger · biblioteca y revisión'], ['Licencias', 'Proteger · autorizaciones y licencias'], ['Registro legal', 'Proteger · socios y decisiones'], ['Vigilancia y cumplimiento', 'Proteger · plazos jurídicos'], ['Expedientes de financiación', 'Desarrollar · Bankability'], ['Oportunidades y CRM', 'Desarrollar · Business Growth'], ['Expertos y marketplace', 'Citas y servicios']],
  plansLabel: 'Suscripción',
  platformsTitle: 'Disponible en todas partes', soon: 'Pronto',
  nav: ['Inicio', 'Expedientes', 'Nuevo', 'Ayuda', 'Perfil'],
};

const ar: V5Copy = {
  ...en,
  heroA: 'قنّن نشاطك', heroB: 'في 5 دقائق', heroTag: 'بسيط · سريع · 100٪ عبر الإنترنت',
  cta: 'أقنّن نشاطي', ctaLogin: 'الدخول إلى مساحتي', ctaManage: 'إدارة شركتي', formedTitle: 'شركتك مسجّلة رسميًا',
  hello: 'مرحبًا', question: 'ماذا تريد أن تفعل اليوم؟',
  steps: [['نشاطي', 'نقرتان'], ['بياناتي', 'بطاقة الهوية أو الجواز'], ['هيكلي', 'موصى به'], ['أوقّع', 'إلكترونيًا'], ['شركتي', 'بعد الإثبات الرسمي']],
  journeyTitle: 'مسار تقنين مبسّط للغاية', journeySub: 'قلب سانكوفا وان',
  receiveTitle: 'في النهاية أحصل على:',
  receiveOhada: ['السجل التجاري / الإيصال', 'النظام الأساسي / العقود', 'الرقم الضريبي', 'ملفي الرقمي', 'مرافقة بعد التأسيس'],
  receiveOther: ['تسجيلي الرسمي', 'النظام الأساسي / العقود', 'الرقم الضريبي', 'ملفي الرقمي', 'مرافقة بعد التأسيس'],
  receiveNote: 'تصدر الوثائق الرسمية عن الجهة المختصة.',
  tiles: [['تقنين', 'نشاطي'], ['إدارة', 'شركتي'], ['حماية', 'قانونية'], ['تطوير', 'التمويل']],
  dossier: 'ملفي', dossierRunning: 'التقنين قيد التنفيذ', dossierDone: 'الشركة مسجّلة', stepOf: n => `المرحلة ${n} من 5`,
  modulesTitle: 'وحدات إضافية', modulesSub: 'بسيطة وفعّالة',
  modules: [['الفواتير والمبيعات', 'إدارة · My Business'], ['Fiscalis والمواعيد', 'إدارة · الالتزامات الضريبية'], ['المحاسبة', 'إدارة · الخزينة والضريبة'], ['العقود', 'تأمين · المكتبة والمراجعة'], ['التراخيص', 'تأمين · التصاريح والرخص'], ['السجل القانوني', 'تأمين · الشركاء والقرارات'], ['اليقظة والامتثال', 'تأمين · المواعيد القانونية'], ['ملفات التمويل', 'تطوير · Bankability'], ['الفرص وإدارة العملاء', 'تطوير · Business Growth'], ['الخبراء والسوق', 'المواعيد والخدمات']],
  plansLabel: 'الاشتراك',
  platformsTitle: 'متاح في كل مكان', soon: 'قريبًا',
  nav: ['الرئيسية', 'الملفات', 'جديد', 'مساعدة', 'حسابي'],
};

const COPY: Record<UiLang, V5Copy> = { fr, en, pt, es, ar };
export const v5Copy = (lang: UiLang): V5Copy => COPY[lang] ?? fr;
