// Browser-safe translations of the simulator questions and interface. French (simulator.ts) stays the reference.
import type { UiLang } from './i18n';

type Q = Record<string, { q: string; a: Record<string, string> }>;
const EN: Q = {
  activity: { q: 'What business do you run, or want to run?', a: { COMMERCE: 'Trade / Sales', SERVICES: 'Services', AGRI: 'Agriculture / Livestock', CRAFT: 'Crafts / Production', OTHER: 'Other activity' } },
  team: { q: 'Do you want to start alone or with other people?', a: { ONE: 'Alone', MANY: 'With partners', UNSURE: 'I don’t know yet' } },
  budget: { q: 'What budget do you plan to start your activity?', a: { LT500K: 'Less than 500,000 FCFA', '500K2M': '500,000 to 2 million FCFA', GT2M: 'More than 2 million FCFA', UNSURE: 'I don’t know yet' } },
  goal: { q: 'What is your main goal?', a: { SIMPLE: 'Start simply', PROTECT: 'Protect my personal assets', PARTNERS: 'Grow a business with partners', INVESTORS: 'Welcome investors' } },
  country: { q: 'Where do you want to create your business?', a: { CI: 'Côte d’Ivoire', SN: 'Senegal', BJ: 'Benin', TG: 'Togo', OHADA: 'Other OHADA country' } },
};
const PT: Q = {
  activity: { q: 'Que atividade exerces ou queres exercer?', a: { COMMERCE: 'Comércio / Venda', SERVICES: 'Serviços', AGRI: 'Agricultura / Pecuária', CRAFT: 'Artesanato / Produção', OTHER: 'Outra atividade' } },
  team: { q: 'Deseja empreender sozinho ou com outras pessoas?', a: { ONE: 'Sozinho(a)', MANY: 'Com sócios', UNSURE: 'Ainda não sei' } },
  budget: { q: 'Que orçamento prevê para começar a sua atividade?', a: { LT500K: 'Menos de 500 000 FCFA', '500K2M': '500 000 a 2 milhões FCFA', GT2M: 'Mais de 2 milhões FCFA', UNSURE: 'Ainda não sei' } },
  goal: { q: 'Qual é o seu objetivo principal?', a: { SIMPLE: 'Começar de forma simples', PROTECT: 'Proteger o meu património pessoal', PARTNERS: 'Desenvolver uma empresa com sócios', INVESTORS: 'Acolher investidores' } },
  country: { q: 'Onde deseja criar a sua empresa?', a: { CI: 'Costa do Marfim', SN: 'Senegal', BJ: 'Benim', TG: 'Togo', OHADA: 'Outro país OHADA' } },
};
const ES: Q = {
  activity: { q: '¿Qué actividad ejerces o quieres ejercer?', a: { COMMERCE: 'Comercio / Venta', SERVICES: 'Servicios', AGRI: 'Agricultura / Ganadería', CRAFT: 'Artesanía / Producción', OTHER: 'Otra actividad' } },
  team: { q: '¿Desea emprender solo o con otras personas?', a: { ONE: 'Solo(a)', MANY: 'Con socios', UNSURE: 'Aún no lo sé' } },
  budget: { q: '¿Qué presupuesto prevé para empezar su actividad?', a: { LT500K: 'Menos de 500 000 FCFA', '500K2M': '500 000 a 2 millones FCFA', GT2M: 'Más de 2 millones FCFA', UNSURE: 'Aún no lo sé' } },
  goal: { q: '¿Cuál es su objetivo principal?', a: { SIMPLE: 'Empezar de forma sencilla', PROTECT: 'Proteger mi patrimonio personal', PARTNERS: 'Desarrollar una empresa con socios', INVESTORS: 'Recibir inversores' } },
  country: { q: '¿Dónde desea crear su empresa?', a: { CI: 'Costa de Marfil', SN: 'Senegal', BJ: 'Benín', TG: 'Togo', OHADA: 'Otro país OHADA' } },
};
const AR: Q = {
  activity: { q: 'ما النشاط الذي تمارسه أو ترغب في ممارسته؟', a: { COMMERCE: 'تجارة / بيع', SERVICES: 'خدمات', AGRI: 'زراعة / تربية مواشي', CRAFT: 'حِرف / إنتاج', OTHER: 'نشاط آخر' } },
  team: { q: 'هل تريد أن تبدأ بمفردك أم مع أشخاص آخرين؟', a: { ONE: 'بمفردي', MANY: 'مع شركاء', UNSURE: 'لا أعرف بعد' } },
  budget: { q: 'ما الميزانية التي تخططها لبدء نشاطك؟', a: { LT500K: 'أقل من 500 000 فرنك', '500K2M': 'من 500 000 إلى 2 مليون فرنك', GT2M: 'أكثر من 2 مليون فرنك', UNSURE: 'لا أعرف بعد' } },
  goal: { q: 'ما هو هدفك الرئيسي؟', a: { SIMPLE: 'البدء ببساطة', PROTECT: 'حماية ممتلكاتي الشخصية', PARTNERS: 'تطوير شركة مع شركاء', INVESTORS: 'استقبال مستثمرين' } },
  country: { q: 'أين تريد إنشاء شركتك؟', a: { CI: 'كوت ديفوار', SN: 'السنغال', BJ: 'بنين', TG: 'توغو', OHADA: 'دولة أخرى في أوهادا' } },
};
const QS: Partial<Record<UiLang, Q>> = { en: EN, pt: PT, es: ES, ar: AR };

export const simQ = (lang: UiLang, id: string, fallback: string) => QS[lang]?.[id]?.q ?? fallback;
export const simA = (lang: UiLang, id: string, code: string, fallback: string) => QS[lang]?.[id]?.a[code] ?? fallback;

const fr = { title: 'Simulateur juridique', pitch: '5 questions, moins de 60 secondes, sans inscription.', question: 'Question', prev: 'Question précédente', suggested: 'Structure suggérée', alt: 'Alternative', stepsT: 'Démarches essentielles', fees: 'Estimation des frais', total: 'Total indicatif', create: 'Créer mon entreprise', restart: 'Recommencer', others: 'Les autres formes juridiques', nonprofit: 'Coopératives, associations, ONG et fondations', createShort: 'Créer', frNote: '' };
type W = typeof fr;
export const SIM_WORDS: Record<UiLang, W> = {
  fr,
  en: { title: 'Legal simulator', pitch: '5 questions, under 60 seconds, no sign-up.', question: 'Question', prev: 'Previous question', suggested: 'Suggested structure', alt: 'Alternative', stepsT: 'Key steps', fees: 'Fee estimate', total: 'Estimated total', create: 'Create my business', restart: 'Start again', others: 'Other legal forms', nonprofit: 'Cooperatives, associations, NGOs and foundations', createShort: 'Create', frNote: 'Detailed legal explanations are shown in French, the language of the official texts.' },
  pt: { title: 'Simulador jurídico', pitch: '5 perguntas, menos de 60 segundos, sem inscrição.', question: 'Pergunta', prev: 'Pergunta anterior', suggested: 'Estrutura sugerida', alt: 'Alternativa', stepsT: 'Etapas essenciais', fees: 'Estimativa dos custos', total: 'Total indicativo', create: 'Criar a minha empresa', restart: 'Recomeçar', others: 'Outras formas jurídicas', nonprofit: 'Cooperativas, associações, ONG e fundações', createShort: 'Criar', frNote: 'As explicações jurídicas detalhadas são apresentadas em francês, a língua dos textos oficiais.' },
  es: { title: 'Simulador jurídico', pitch: '5 preguntas, menos de 60 segundos, sin registro.', question: 'Pregunta', prev: 'Pregunta anterior', suggested: 'Estructura sugerida', alt: 'Alternativa', stepsT: 'Trámites esenciales', fees: 'Estimación de gastos', total: 'Total indicativo', create: 'Crear mi empresa', restart: 'Empezar de nuevo', others: 'Otras formas jurídicas', nonprofit: 'Cooperativas, asociaciones, ONG y fundaciones', createShort: 'Crear', frNote: 'Las explicaciones jurídicas detalladas se muestran en francés, la lengua de los textos oficiales.' },
  ar: { title: 'المحاكي القانوني', pitch: '5 أسئلة، أقل من 60 ثانية، بدون تسجيل.', question: 'السؤال', prev: 'السؤال السابق', suggested: 'الهيكل المقترح', alt: 'بديل', stepsT: 'الإجراءات الأساسية', fees: 'تقدير التكاليف', total: 'المجموع التقديري', create: 'إنشاء شركتي', restart: 'البدء من جديد', others: 'الأشكال القانونية الأخرى', nonprofit: 'التعاونيات والجمعيات والمنظمات والمؤسسات', createShort: 'إنشاء', frNote: 'تُعرض الشروح القانونية المفصلة بالفرنسية، لغة النصوص الرسمية.' },
};
