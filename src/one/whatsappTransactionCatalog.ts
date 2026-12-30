// Browser-safe catalogue: destinations are existing screens, never privileged action URLs.
export type WaLang = 'fr' | 'en' | 'pt' | 'es' | 'ar';
export type WaSection = 'formalization' | 'legal' | 'business' | 'funding' | 'simulator' | 'help' | 'djeli';
export type WaFeature = { id: string; section: WaSection; labels: readonly [string, string, string, string, string]; destination: string; public?: boolean; anchor?: string; ciOnly?: boolean };
export const WA_LANGS: readonly WaLang[] = ['fr', 'en', 'pt', 'es', 'ar'];
export const WA_SECTIONS: readonly WaSection[] = ['simulator', 'formalization', 'legal', 'business', 'funding', 'help', 'djeli'];
export const WA_MENU_PAGE_SIZE = 9; // Nine services + next page: never more than ten list choices.
export const WA_SECTION_LABELS: Record<WaSection, WaFeature['labels']> = {
  formalization: ['Créer', 'Create', 'Criar', 'Crear', 'إنشاء'],
  legal: ['Sécuriser', 'Secure', 'Proteger', 'Proteger', 'حماية'],
  business: ['Gérer', 'Manage', 'Gerir', 'Gestionar', 'إدارة'],
  funding: ['Développer', 'Grow', 'Desenvolver', 'Desarrollar', 'تطوير'],
  simulator: ['Simulateur', 'Simulator', 'Simulador', 'Simulador', 'المحاكي'],
  help: ['Assistance', 'Support', 'Assistência', 'Asistencia', 'المساعدة'],
  djeli: ['Djeli IA', 'Djeli IA', 'Djeli IA', 'Djeli IA', 'جيلي IA'],
};
/** Keep saved conversations and older list IDs usable after regrouping. */
export function resolveWaSection(value: unknown): WaSection | null {
  if (typeof value !== 'string') return null;
  const current = WA_SECTIONS.find(section => section === value);
  if (current) return current;
  const previous: Record<string, WaSection> = { tax: 'business', partners: 'funding', files: 'formalization', account: 'help' };
  return previous[value] ?? null;
}
export const WA_FEATURES: readonly WaFeature[] = [
  { id: 'diagnostic', section: 'simulator', labels: ['Simuler mon projet', 'Simulate my project', 'Simular o meu projeto', 'Simular mi proyecto', 'محاكاة مشروعي'], destination: '/simulateur', public: true },
  { id: 'compass', section: 'simulator', labels: ['Boussole', 'Compass', 'Bússola', 'Brújula', 'البوصلة'], destination: '/boussole', public: true },
  { id: 'create', section: 'formalization', labels: ['Je crée mon entreprise', 'Create my business', 'Criar a minha empresa', 'Crear mi empresa', 'إنشاء شركتي'], destination: 'create' },
  { id: 'registered', section: 'formalization', labels: ['Ajouter une entreprise créée', 'Add a registered business', 'Adicionar uma empresa registada', 'Añadir una empresa registrada', 'إضافة شركة مسجلة'], destination: 'create' },
  { id: 'osc', section: 'formalization', labels: ['Association, ONG, fondation (CI)', 'Association, NGO, foundation (CI)', 'Associação, ONG, fundação (CI)', 'Asociación, ONG, fundación (CI)', 'جمعية أو منظمة أو مؤسسة (CI)'], destination: '/osc', public: true },
  { id: 'entreprenant', section: 'formalization', labels: ['e-Entreprenant (CI)', 'e-Entreprenant (CI)', 'e-Entreprenant (CI)', 'e-Entreprenant (CI)', 'e-Entreprenant (CI)'], destination: '/entreprenant', public: true },
  { id: 'contracts', section: 'legal', labels: ['Contrats et bibliothèque', 'Contracts and library', 'Contratos e biblioteca', 'Contratos y biblioteca', 'العقود والمكتبة'], destination: 'secure' },
  { id: 'changes', section: 'legal', labels: ['Modifications d’entreprise', 'Company changes', 'Alterações da empresa', 'Cambios de empresa', 'تعديلات الشركة'], destination: 'secure' },
  { id: 'registry', section: 'legal', labels: ['Associés et décisions', 'Shareholders and decisions', 'Sócios e decisões', 'Socios y decisiones', 'الشركاء والقرارات'], destination: 'secure' },
  { id: 'permits', section: 'legal', labels: ['Autorisations et veille', 'Permits and legal watch', 'Autorizações e vigilância jurídica', 'Permisos y vigilancia jurídica', 'التراخيص والمتابعة القانونية'], destination: 'secure' },
  { id: 'carnet', section: 'business', labels: ['Mon carnet du jour (vendre, dépenser, caisse)', 'My daily cash book', 'O meu livro de caixa', 'Mi libro de caja diario', 'دفتر يومي (بيع، مصروف، صندوق)'], destination: 'manage' },
  { id: 'invoices', section: 'business', labels: ['Factures et devis', 'Invoices and quotes', 'Faturas e orçamentos', 'Facturas y presupuestos', 'الفواتير وعروض الأسعار'], destination: 'manage' },
  { id: 'treasury', section: 'business', labels: ['Trésorerie et indicateurs', 'Cash flow and indicators', 'Tesouraria e indicadores', 'Tesorería e indicadores', 'الخزينة والمؤشرات'], destination: 'manage' },
  { id: 'activity-book', section: 'business', labels: ['Livre privé d’activité', 'Private activity book', 'Livro privado de atividade', 'Libro privado de actividad', 'سجل النشاط الخاص'], destination: 'manage' },
  { id: 'travel', section: 'business', labels: ['Voyages professionnels', 'Business travel', 'Viagens profissionais', 'Viajes profesionales', 'رحلات العمل'], destination: 'manage' },
  { id: 'ledger', section: 'business', labels: ['Écritures comptables', 'Accounting entries', 'Lançamentos contabilísticos', 'Asientos contables', 'القيود المحاسبية'], destination: 'manage' },
  { id: 'tax-profile', section: 'business', labels: ['Régime fiscal et échéances', 'Tax regime and deadlines', 'Regime fiscal e prazos', 'Régimen fiscal y plazos', 'النظام الضريبي والمواعيد'], destination: 'manage' },
  { id: 'statements', section: 'business', labels: ['États financiers', 'Financial statements', 'Demonstrações financeiras', 'Estados financieros', 'القوائم المالية'], destination: 'manage' },
  { id: 'fne', section: 'business', labels: ['Facture électronique', 'Electronic invoice', 'Fatura eletrónica', 'Factura electrónica', 'الفاتورة الإلكترونية'], destination: 'manage' },
  { id: 'tax-portals', section: 'business', labels: ['e-Impôts et portails fiscaux (CI)', 'e-Impôts and tax portals (CI)', 'e-Impôts e portais fiscais (CI)', 'e-Impôts y portales fiscales (CI)', 'e-Impôts والبوابات الضريبية (CI)'], destination: 'manage', public: true },
  { id: 'financing', section: 'funding', labels: ['Dossier de financement', 'Funding application', 'Processo de financiamento', 'Expediente de financiación', 'ملف التمويل'], destination: 'grow' },
  { id: 'opportunities', section: 'funding', labels: ['Opportunités et trajectoire', 'Opportunities and trajectory', 'Oportunidades e trajetória', 'Oportunidades y trayectoria', 'الفرص والمسار'], destination: 'grow' },
  { id: 'partner', section: 'funding', labels: ['Partenaires', 'Partners', 'Parceiros', 'Socios', 'الشركاء'], destination: '/partenaires', public: true },
  { id: 'experts', section: 'help', labels: ['Rendez-vous avec un expert', 'Expert appointment', 'Marcar com um especialista', 'Cita con un experto', 'موعد مع خبير'], destination: 'support' },
  { id: 'connections', section: 'help', labels: ['Applications connectées', 'Connected applications', 'Aplicações conectadas', 'Aplicaciones conectadas', 'التطبيقات المرتبطة'], destination: 'settings' },
  { id: 'dossiers', section: 'formalization', labels: ['Mes dossiers', 'My files', 'Os meus processos', 'Mis expedientes', 'ملفاتي'], destination: 'create' },
  { id: 'documents', section: 'legal', labels: ['Documents et signatures', 'Documents and signatures', 'Documentos e assinaturas', 'Documentos y firmas', 'المستندات والتوقيعات'], destination: 'documents' },
  { id: 'payments', section: 'help', labels: ['Paiements et abonnements', 'Payments and subscriptions', 'Pagamentos e assinaturas', 'Pagos y suscripciones', 'المدفوعات والاشتراكات'], destination: 'settings' },
  { id: 'businesses', section: 'help', labels: ['Mes entreprises', 'My businesses', 'As minhas empresas', 'Mis empresas', 'شركاتي'], destination: 'home' },
  { id: 'security', section: 'help', labels: ['Compte, sécurité et WhatsApp', 'Account, security and WhatsApp', 'Conta, segurança e WhatsApp', 'Cuenta, seguridad y WhatsApp', 'الحساب والأمان وواتساب'], destination: 'settings' },
  { id: 'privacy', section: 'help', labels: ['Données, consentements et hors connexion', 'Data, consent and offline', 'Dados, consentimentos e sem ligação', 'Datos, consentimiento y sin conexión', 'البيانات والموافقة والعمل دون اتصال'], destination: 'settings' },
  { id: 'profile', section: 'funding', labels: ['Profil public et parrainage', 'Public profile and referrals', 'Perfil público e recomendações', 'Perfil público y referidos', 'الملف العام والإحالات'], destination: 'settings' },
  { id: 'tutorials', section: 'help', labels: ['Tutoriels', 'Tutorials', 'Tutoriais', 'Tutoriales', 'الدروس'], destination: '/tutoriels', public: true },
  { id: 'support', section: 'help', labels: ['Mes demandes d’aide', 'My support requests', 'Os meus pedidos de ajuda', 'Mis solicitudes de ayuda', 'طلبات المساعدة'], destination: 'support' },
  { id: 'registration', section: 'formalization', labels: ['Faire vérifier mon immatriculation', 'Request registration review', 'Verificar o registo', 'Verificar mi registro', 'التحقق من التسجيل'], destination: 'create' },
  { id: 'record-action', section: 'legal', labels: ['Suivre et reprendre un dossier', 'Manage an existing file', 'Gerir um processo existente', 'Gestionar un expediente', 'إدارة ملف قائم'], destination: 'secure' },
  { id: 'products', section: 'business', labels: ['Publier un produit ou service', 'Publish a product or service', 'Publicar um produto ou serviço', 'Publicar un producto o servicio', 'نشر منتج أو خدمة'], destination: 'manage' },
  { id: 'overview', section: 'business', labels: ['Consulter mes informations', 'View my information', 'Consultar informações', 'Consultar mis datos', 'عرض معلوماتي'], destination: 'settings' },
  { id: 'transition', section: 'formalization', labels: ['De l’informel au formel (CI)', 'From informal to formal (CI)', 'Do informal ao formal (CI)', 'De lo informal a lo formal (CI)', 'من غير الرسمي إلى الرسمي (CI)'], destination: '/transition', public: true },
  { id: 'business-tools', section: 'business', labels: ['Outils de gestion', 'Business tools', 'Ferramentas de gestão', 'Herramientas de gestión', 'أدوات الإدارة'], destination: '/outils-gestion', public: true },
  { id: 'offers', section: 'help', labels: ['Nos offres', 'Our offers', 'As nossas ofertas', 'Nuestras ofertas', 'عروضنا'], destination: '/offres', public: true },
  { id: 'bank-reconciliation', section: 'business', labels: ['Rapprochement banque et Mobile Money', 'Bank and Mobile Money reconciliation', 'Conciliação bancária e Mobile Money', 'Conciliación bancaria y Mobile Money', 'مطابقة البنك وMobile Money'], destination: '/outils-gestion', anchor: 'rapprochement', public: true },
  { id: 'payroll', section: 'business', labels: ['Bulletins de paie (CI)', 'Payslips (CI)', 'Recibos de salário (CI)', 'Nóminas (CI)', 'كشوف الرواتب (CI)'], destination: '/outils-gestion', anchor: 'paie', public: true, ciOnly: true },
  { id: 'stock', section: 'business', labels: ['Stock et inventaires', 'Stock and inventory', 'Stock e inventários', 'Existencias e inventarios', 'المخزون والجرد'], destination: '/outils-gestion', anchor: 'stock', public: true },
  { id: 'purchases', section: 'business', labels: ['Achats et fournisseurs', 'Purchases and suppliers', 'Compras e fornecedores', 'Compras y proveedores', 'المشتريات والموردون'], destination: '/outils-gestion', anchor: 'achats', public: true },
  { id: 'leave', section: 'business', labels: ['Congés et absences (CI)', 'Leave and absences (CI)', 'Férias e ausências (CI)', 'Vacaciones y ausencias (CI)', 'الإجازات والغياب (CI)'], destination: '/outils-gestion', anchor: 'conges', public: true, ciOnly: true },
  { id: 'client-followups', section: 'business', labels: ['Clients et relances', 'Clients and follow-ups', 'Clientes e acompanhamento', 'Clientes y seguimiento', 'العملاء والمتابعة'], destination: '/outils-gestion', anchor: 'clients', public: true },
  { id: 'compare-funding', section: 'funding', labels: ['Comparer les offres de financement', 'Compare funding offers', 'Comparar ofertas de financiamento', 'Comparar ofertas de financiación', 'مقارنة عروض التمويل'], destination: '/outils-gestion', anchor: 'financement', public: true },
  { id: 'pnri-followup', section: 'formalization', labels: ['Suivi social, crédit et formation PNRI (CI)', 'PNRI social, loan and training follow-up (CI)', 'Acompanhamento social, crédito e formação PNRI (CI)', 'Seguimiento social, crédito y formación PNRI (CI)', 'متابعة الحماية الاجتماعية والقرض والتدريب PNRI (CI)'], destination: '/suivi-pnri', public: true, ciOnly: true },
];
export const waLabel = (labels: WaFeature['labels'], lang: WaLang) => labels[WA_LANGS.indexOf(lang)] ?? labels[0];
export const availableWaFeatures = (country: string | null) => WA_FEATURES.filter(f => country === 'CI' || (!f.ciOnly && !['osc', 'entreprenant', 'tax-portals', 'transition'].includes(f.id)));
export const sectionFeatures = (section: WaSection, country: string | null) => availableWaFeatures(country).filter(f => f.section === section);
export function searchWaFeatures(query: string, country: string | null): WaFeature[] {
  const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const words = normalize(query.trim().slice(0, 80)).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return availableWaFeatures(country).filter(f => words.every(word => normalize([f.id, ...f.labels].join(' ')).includes(word)));
}

/** No bearer token or business identifier in chat; the existing Web session enforces membership and second factors. */
export function waFeatureUrl(feature: WaFeature, base: string | null, country: string | null, lang: WaLang): string | null {
  if (!base || !country) return null;
  let origin: URL;
  try { origin = new URL(base); } catch { return null; }
  if (origin.protocol !== 'https:' || origin.username || origin.password || origin.search || origin.hash || origin.pathname !== '/') return null;
  if (!/^[A-Z]{2}$/.test(country)) return null;
  if (feature.public) {
    const q = new URLSearchParams({ country, wa_lang: lang });
    if (feature.id === 'partner') { q.delete('country'); q.set('pays', country.toLowerCase()); }
    return `${origin.origin}${feature.destination}?${q}${feature.anchor ? `#${encodeURIComponent(feature.anchor)}` : ''}`;
  }
  const next = `/?espace=1#${feature.destination}`;
  return `${origin.origin}/pays/${country.toLowerCase()}?${new URLSearchParams({ mode: 'signin', next, wa_lang: lang })}`;
}