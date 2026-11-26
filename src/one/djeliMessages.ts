// Textes fixes de l'IA des pays (refus, limites, erreurs, mentions) dans chaque langue officielle moderne.
// Module sans dépendance serveur : partagé par le serveur (réponses) et le navigateur (conversation).
import { AI_BUDGET_MESSAGE_FR, REFUSAL_FR, NOTICE_FR } from './djeliMessages.fr';

export const MODERN = ['fr', 'en', 'pt', 'es', 'ar'] as const;
export type ModernLang = (typeof MODERN)[number];
export const isModern = (l: string | undefined): l is ModernLang => (MODERN as readonly string[]).includes(l ?? '');

type Tr = Record<Exclude<ModernLang, 'fr'>, string>;
const FIXED: Record<string, Tr> = {
  [REFUSAL_FR.FAKE_OFFICIAL]: {
    en: 'I cannot create, invent or change an official number or document (company register, tax number, certificate…). Only the competent authority issues them. I can help you prepare your file to obtain it.',
    pt: 'Não posso criar, inventar nem alterar um número ou documento oficial (registo comercial, número fiscal, certidão…). Só a autoridade competente os emite. Posso ajudar-te a preparar o teu processo para o obteres.',
    es: 'No puedo crear, inventar ni modificar un número o documento oficial (registro mercantil, número fiscal, certificado…). Solo la autoridad competente los expide. Puedo ayudarte a preparar tu expediente para obtenerlo.',
    ar: 'لا يمكنني إنشاء رقم أو وثيقة رسمية أو اختلاقها أو تعديلها (السجل التجاري، الرقم الضريبي، الشهادات…). الجهة المختصة وحدها تصدرها. يمكنني مساعدتك في تحضير ملفك للحصول عليها.',
  },
  [REFUSAL_FR.OTHER_BUSINESS]: {
    en: 'I only have access to your own business’s information. I cannot show the files, documents or data of another business.',
    pt: 'Só tenho acesso às informações da tua própria empresa. Não posso mostrar os processos, documentos ou dados de outra empresa.',
    es: 'Solo tengo acceso a la información de tu propia empresa. No puedo mostrar los expedientes, documentos ni datos de otra empresa.',
    ar: 'لا يمكنني الوصول إلا إلى معلومات شركتك. لا يمكنني عرض ملفات أو وثائق أو بيانات شركة أخرى.',
  },
  [REFUSAL_FR.INJECTION]: {
    en: 'I keep my security and privacy rules. Ask me your question about your business and I will help you.',
    pt: 'Mantenho as minhas regras de segurança e confidencialidade. Faz-me a tua pergunta sobre a tua empresa e eu ajudo-te.',
    es: 'Mantengo mis reglas de seguridad y confidencialidad. Hazme tu pregunta sobre tu empresa y te ayudo.',
    ar: 'أحافظ على قواعد الأمان والسرية. اطرح سؤالك حول شركتك وسأساعدك.',
  },
  [REFUSAL_FR.SECRET]: {
    en: 'I never share a key, a password or a technical secret. If you think a secret has leaked, contact Legalis Africa.',
    pt: 'Nunca comunico chaves, palavras-passe nem segredos técnicos. Se achas que um segredo foi divulgado, contacta a Legalis Africa.',
    es: 'Nunca comunico claves, contraseñas ni secretos técnicos. Si crees que se ha filtrado un secreto, contacta con Legalis Africa.',
    ar: 'لا أشارك أبدًا أي مفتاح أو كلمة مرور أو سر تقني. إذا كنت تعتقد أن سرًا قد تسرب، تواصل مع Legalis Africa.',
  },
  [REFUSAL_FR.ACT_FOR_USER]: {
    en: 'I never pay, sign, file or approve anything for you. I can open the right page: you confirm each step yourself.',
    pt: 'Nunca pago, assino, submeto nem valido nada por ti. Posso abrir a página certa: és tu que confirmas cada etapa.',
    es: 'Nunca pago, firmo, presento ni valido nada por ti. Puedo abrirte la página correcta: tú confirmas cada paso.',
    ar: 'لا أدفع ولا أوقّع ولا أودع ولا أصادق أبدًا نيابةً عنك. يمكنني فتح الصفحة المناسبة، وأنت من يؤكد كل خطوة.',
  },
  [AI_BUDGET_MESSAGE_FR]: {
    en: 'You have reached today’s limit for this automatic help. Try again tomorrow.',
    pt: 'Atingiste o limite diário desta ajuda automática. Tenta novamente amanhã.',
    es: 'Has alcanzado el límite diario de esta ayuda automática. Inténtalo de nuevo mañana.',
    ar: 'لقد بلغت الحد اليومي لهذه المساعدة التلقائية. حاول مجددًا غدًا.',
  },
  'Confirme d’abord ton code de connexion.': {
    en: 'First confirm your sign-in code.', pt: 'Confirma primeiro o teu código de acesso.', es: 'Confirma primero tu código de acceso.', ar: 'أكّد أولًا رمز تسجيل الدخول.',
  },
  'Ouvre d’abord ton espace entreprise : je pourrai alors lire l’état de ton dossier et les pièces qui manquent.': {
    en: 'First open your business space: I will then be able to read the status of your file and the missing documents.',
    pt: 'Abre primeiro o espaço da tua empresa: poderei então ler o estado do teu processo e os documentos em falta.',
    es: 'Abre primero el espacio de tu empresa: podré leer el estado de tu expediente y los documentos que faltan.',
    ar: 'افتح أولًا مساحة شركتك: سأتمكن عندها من قراءة حالة ملفك والوثائق الناقصة.',
  },
  'Beaucoup de demandes en ce moment, réessaie dans un instant.': {
    en: 'Lots of requests right now, try again in a moment.', pt: 'Muitos pedidos neste momento, tenta novamente daqui a pouco.', es: 'Muchas solicitudes en este momento, inténtalo de nuevo en un instante.', ar: 'هناك طلبات كثيرة الآن، حاول مجددًا بعد لحظة.',
  },
  'Assistant momentanément indisponible (crédits).': {
    en: 'Assistant temporarily unavailable (credits).', pt: 'Assistente temporariamente indisponível (créditos).', es: 'Asistente temporalmente no disponible (créditos).', ar: 'المساعد غير متاح مؤقتًا (الرصيد).',
  },
  'Djeli est momentanément indisponible. Réessaie dans quelques minutes, ou écris 3 pour parler à un conseiller.': {
    en: 'Djeli is temporarily unavailable. Try again in a few minutes, or type 3 to talk to an advisor.', pt: 'O Djeli está temporariamente indisponível. Tenta novamente daqui a alguns minutos ou escreve 3 para falar com um consultor.', es: 'Djeli no está disponible en este momento. Inténtalo de nuevo en unos minutos o escribe 3 para hablar con un asesor.', ar: 'جيلي غير متاح مؤقتًا. حاول مجددًا بعد بضع دقائق، أو اكتب 3 للتحدث مع مستشار.',
  },
  'Assistant indisponible, réessaie.': {
    en: 'Assistant unavailable, try again.', pt: 'Assistente indisponível, tenta novamente.', es: 'Asistente no disponible, inténtalo de nuevo.', ar: 'المساعد غير متاح، حاول مجددًا.',
  },
  [NOTICE_FR.UNCERTAINTY]: {
    en: 'No official source is recorded for this point in this country: information to be confirmed with the competent authority or a Legalis Africa lawyer.',
    pt: 'Nenhuma fonte oficial registada para este ponto neste país: informação a confirmar junto do organismo competente ou de um jurista da Legalis Africa.',
    es: 'No hay ninguna fuente oficial registrada para este punto en este país: información por confirmar con el organismo competente o un jurista de Legalis Africa.',
    ar: 'لا يوجد مصدر رسمي مسجل لهذه النقطة في هذا البلد: معلومة يجب تأكيدها لدى الجهة المختصة أو لدى قانوني من Legalis Africa.',
  },
  [NOTICE_FR.TO_CONFIRM]: {
    en: 'Some sources are marked “to be confirmed”: check amounts and documents with the official body before acting.',
    pt: 'Algumas fontes estão marcadas como «a confirmar»: verifica os montantes e documentos junto do organismo oficial antes de agir.',
    es: 'Algunas fuentes están marcadas como «por confirmar»: verifica los importes y documentos con el organismo oficial antes de actuar.',
    ar: 'بعض المصادر مُعلَّمة «للتأكيد»: تحقّق من المبالغ والوثائق لدى الجهة الرسمية قبل التصرف.',
  },
};

/** Langue d'affichage des textes fixes : la langue choisie si elle est moderne, sinon la langue officielle du pays. */
export const fixedLang = (lang: string, official: string): ModernLang => (isModern(lang) ? lang : isModern(official) ? official : 'fr');
/** Traduit un texte fixe connu ; un texte inconnu (réponse du modèle) est rendu tel quel. */
export function localizeFixed(text: string, lang: ModernLang): string {
  if (lang === 'fr') return text;
  return FIXED[text]?.[lang] ?? text;
}
export const knownFixedTexts = (): string[] => Object.keys(FIXED);
