// Browser-safe translations of the simulator questions and interface. French (simulator.ts) stays the reference.
import type { UiLang } from './i18n';

type Q = Record<string, { q: string; a: Record<string, string> }>;
const EN: Q = {
  activity: { q: 'What do you do, or want to do?', a: { COMMERCE: 'Trade / Sales', SERVICES: 'Services', AGRI: 'Farming / Livestock', CRAFT: 'Crafts / Making', OTHER: 'Other' } },
  team: { q: 'Are you starting alone or with other people?', a: { ONE: 'Alone', MANY: 'With partners', UNSURE: 'I don’t know yet' } },
  budget: { q: 'How much money do you have to start?', a: { LT500K: 'Less than 500,000 FCFA', '500K2M': '500,000 to 2 million FCFA', GT2M: 'More than 2 million FCFA', UNSURE: 'I don’t know yet' } },
  goal: { q: 'What matters most to you?', a: { SIMPLE: 'Start simply', PROTECT: 'Protect my personal belongings', PARTNERS: 'Grow with partners', INVESTORS: 'Bring in investors' } },
  country: { q: 'In which country do you want to start your business?', a: { CI: 'Côte d’Ivoire', SN: 'Senegal', BJ: 'Benin', TG: 'Togo', OHADA: 'Other OHADA country' } },
};
const PT: Q = {
  activity: { q: 'O que fazes, ou queres fazer?', a: { COMMERCE: 'Comércio / Venda', SERVICES: 'Serviços', AGRI: 'Agricultura / Pecuária', CRAFT: 'Artesanato / Fabrico', OTHER: 'Outra' } },
  team: { q: 'Começas sozinho ou com outras pessoas?', a: { ONE: 'Sozinho(a)', MANY: 'Com sócios', UNSURE: 'Ainda não sei' } },
  budget: { q: 'Quanto dinheiro tens para começar?', a: { LT500K: 'Menos de 500 000 FCFA', '500K2M': '500 000 a 2 milhões FCFA', GT2M: 'Mais de 2 milhões FCFA', UNSURE: 'Ainda não sei' } },
  goal: { q: 'O que é mais importante para ti?', a: { SIMPLE: 'Começar de forma simples', PROTECT: 'Proteger os meus bens pessoais', PARTNERS: 'Crescer com sócios', INVESTORS: 'Receber investidores' } },
  country: { q: 'Em que país queres criar a tua empresa?', a: { CI: 'Costa do Marfim', SN: 'Senegal', BJ: 'Benim', TG: 'Togo', OHADA: 'Outro país OHADA' } },
};
const ES: Q = {
  activity: { q: '¿Qué haces, o qué quieres hacer?', a: { COMMERCE: 'Comercio / Venta', SERVICES: 'Servicios', AGRI: 'Agricultura / Ganadería', CRAFT: 'Artesanía / Fabricación', OTHER: 'Otra' } },
  team: { q: '¿Empiezas solo o con otras personas?', a: { ONE: 'Solo(a)', MANY: 'Con socios', UNSURE: 'Aún no lo sé' } },
  budget: { q: '¿Cuánto dinero tienes para empezar?', a: { LT500K: 'Menos de 500 000 FCFA', '500K2M': '500 000 a 2 millones FCFA', GT2M: 'Más de 2 millones FCFA', UNSURE: 'Aún no lo sé' } },
  goal: { q: '¿Qué es lo más importante para ti?', a: { SIMPLE: 'Empezar de forma sencilla', PROTECT: 'Proteger mis bienes personales', PARTNERS: 'Crecer con socios', INVESTORS: 'Recibir inversores' } },
  country: { q: '¿En qué país quieres crear tu empresa?', a: { CI: 'Costa de Marfil', SN: 'Senegal', BJ: 'Benín', TG: 'Togo', OHADA: 'Otro país OHADA' } },
};
const AR: Q = {
  activity: { q: 'ماذا تعمل، أو ماذا تريد أن تعمل؟', a: { COMMERCE: 'تجارة / بيع', SERVICES: 'خدمات', AGRI: 'زراعة / تربية مواشي', CRAFT: 'حِرف / صناعة', OTHER: 'أخرى' } },
  team: { q: 'هل تبدأ وحدك أم مع أشخاص آخرين؟', a: { ONE: 'وحدي', MANY: 'مع شركاء', UNSURE: 'لا أعرف بعد' } },
  budget: { q: 'كم من المال لديك للبدء؟', a: { LT500K: 'أقل من 500 000 فرنك', '500K2M': 'من 500 000 إلى 2 مليون فرنك', GT2M: 'أكثر من 2 مليون فرنك', UNSURE: 'لا أعرف بعد' } },
  goal: { q: 'ما الأهم بالنسبة لك؟', a: { SIMPLE: 'البدء ببساطة', PROTECT: 'حماية ممتلكاتي الشخصية', PARTNERS: 'النمو مع شركاء', INVESTORS: 'إدخال مستثمرين' } },
  country: { q: 'في أي بلد تريد إنشاء شركتك؟', a: { CI: 'كوت ديفوار', SN: 'السنغال', BJ: 'بنين', TG: 'توغو', OHADA: 'دولة أخرى في أوهادا' } },
};
const QS: Partial<Record<UiLang, Q>> = { en: EN, pt: PT, es: ES, ar: AR };

export const simQ = (lang: UiLang, id: string, fallback: string) => QS[lang]?.[id]?.q ?? fallback;
export const simA = (lang: UiLang, id: string, code: string, fallback: string) => QS[lang]?.[id]?.a[code] ?? fallback;

const fr = { title: 'Quelle entreprise pour moi ?', pitch: '5 questions, 1 minute, sans compte.', question: 'Question', prev: 'Retour', suggested: 'Pour toi :', alt: 'Autre choix', stepsT: 'Les étapes', fees: 'Combien ça coûte', total: 'Total (environ)', create: 'Je crée mon entreprise', restart: 'Recommencer', others: 'Les autres types d’entreprise', nonprofit: 'Associations, ONG, coopératives et fondations', createShort: 'Créer', frNote: '' };
type W = typeof fr;
export const SIM_WORDS: Record<UiLang, W> = {
  fr,
  en: { title: 'Which business for me?', pitch: '5 questions, 1 minute, no account.', question: 'Question', prev: 'Back', suggested: 'For you:', alt: 'Other choice', stepsT: 'The steps', fees: 'How much it costs', total: 'Total (about)', create: 'I start my business', restart: 'Start again', others: 'Other types of business', nonprofit: 'Associations, NGOs, cooperatives and foundations', createShort: 'Create', frNote: 'Detailed legal explanations are in French, the language of the official texts.' },
  pt: { title: 'Que empresa para mim?', pitch: '5 perguntas, 1 minuto, sem conta.', question: 'Pergunta', prev: 'Voltar', suggested: 'Para ti:', alt: 'Outra escolha', stepsT: 'As etapas', fees: 'Quanto custa', total: 'Total (aproximado)', create: 'Crio a minha empresa', restart: 'Recomeçar', others: 'Outros tipos de empresa', nonprofit: 'Associações, ONG, cooperativas e fundações', createShort: 'Criar', frNote: 'As explicações jurídicas detalhadas estão em francês, a língua dos textos oficiais.' },
  es: { title: '¿Qué empresa para mí?', pitch: '5 preguntas, 1 minuto, sin cuenta.', question: 'Pregunta', prev: 'Volver', suggested: 'Para ti:', alt: 'Otra opción', stepsT: 'Los pasos', fees: 'Cuánto cuesta', total: 'Total (aproximado)', create: 'Creo mi empresa', restart: 'Empezar de nuevo', others: 'Otros tipos de empresa', nonprofit: 'Asociaciones, ONG, cooperativas y fundaciones', createShort: 'Crear', frNote: 'Las explicaciones jurídicas detalladas están en francés, la lengua de los textos oficiales.' },
  ar: { title: 'أي شركة تناسبني؟', pitch: '5 أسئلة، دقيقة واحدة، بدون حساب.', question: 'السؤال', prev: 'رجوع', suggested: 'لك:', alt: 'خيار آخر', stepsT: 'الخطوات', fees: 'كم يكلف', total: 'المجموع (تقريباً)', create: 'أنشئ شركتي', restart: 'البدء من جديد', others: 'أنواع أخرى من الشركات', nonprofit: 'الجمعيات والمنظمات والتعاونيات والمؤسسات', createShort: 'إنشاء', frNote: 'الشروح القانونية المفصلة بالفرنسية، لغة النصوص الرسمية.' },
};
