// Textes du premier écran de Djeli dans chaque langue officielle (fr, en, pt, es, ar).
export interface DjeliCopy { writeAbout: string; voiceAbout: string; topicsLabel: string; chip: string; hello: string; sub: string; topics: string[]; start: string; official: string; modern: string; trad: string; country: string; write: string; voice: string; home: string }

export const DJELI_COPY: Record<string, DjeliCopy> = {
  fr: { writeAbout: 'Discuter par écrit', voiceAbout: 'Discuter vocalement', topicsLabel: 'Sujets de discussion', chip: 'Ton griot IA · à l’écrit et vocalement', hello: 'Bonjour, je suis', sub: 'Créons, gérons et développons ton entreprise ensemble, dans ta langue.', topics: ['Je crée mon entreprise', 'Factures et caisse', 'Échéances fiscales', 'Contrats', 'Financement', 'Mon abonnement'], start: 'Comment veux-tu discuter avec Djeli ?', official: 'Langue officielle', modern: 'Autre langue moderne', trad: 'Langue traditionnelle', country: 'Pays', write: 'Discuter par écrit', voice: 'Discuter vocalement', home: 'Accueil' },
  en: { writeAbout: 'Chat in writing', voiceAbout: 'Chat by voice', topicsLabel: 'Discussion topics', chip: 'Your AI griot · in writing and by voice', hello: 'Hello, I am', sub: 'Let’s create, manage and grow your business together, in your language.', topics: ['Start my business', 'Invoices and cash', 'Tax deadlines', 'Contracts', 'Financing', 'My subscription'], start: 'How would you like to talk with Djeli?', official: 'Official language', modern: 'Another modern language', trad: 'Traditional language', country: 'Country', write: 'Chat in writing', voice: 'Chat by voice', home: 'Home' },
  pt: { writeAbout: 'Conversar por escrito', voiceAbout: 'Conversar por voz', topicsLabel: 'Temas de conversa', chip: 'O teu griô IA · por escrito e por voz', hello: 'Olá, sou o', sub: 'Vamos criar, gerir e desenvolver a tua empresa juntos, na tua língua.', topics: ['Criar a minha empresa', 'Faturas e caixa', 'Prazos fiscais', 'Contratos', 'Financiamento', 'A minha assinatura'], start: 'Como queres conversar com o Djeli?', official: 'Língua oficial', modern: 'Outra língua moderna', trad: 'Língua tradicional', country: 'País', write: 'Conversar por escrito', voice: 'Conversar por voz', home: 'Início' },
  es: { writeAbout: 'Conversar por escrito', voiceAbout: 'Conversar por voz', topicsLabel: 'Temas de conversación', chip: 'Tu griot IA · por escrito y por voz', hello: 'Hola, soy', sub: 'Creemos, gestionemos y desarrollemos tu empresa juntos, en tu idioma.', topics: ['Crear mi empresa', 'Facturas y caja', 'Plazos fiscales', 'Contratos', 'Financiación', 'Mi suscripción'], start: '¿Cómo quieres hablar con Djeli?', official: 'Idioma oficial', modern: 'Otro idioma moderno', trad: 'Idioma tradicional', country: 'País', write: 'Conversar por escrito', voice: 'Conversar por voz', home: 'Inicio' },
  ar: { writeAbout: 'المحادثة كتابةً', voiceAbout: 'المحادثة صوتيًا', topicsLabel: 'مواضيع النقاش', chip: 'مساعدك الذكي · كتابةً وصوتًا', hello: 'مرحبًا، أنا', sub: 'لننشئ شركتك وندِرها ونطوّرها معًا، بلغتك.', topics: ['إنشاء شركتي', 'الفواتير والصندوق', 'المواعيد الضريبية', 'العقود', 'التمويل', 'اشتراكي'], start: 'كيف تريد التحدث مع دجيلي؟', official: 'اللغة الرسمية', modern: 'لغة حديثة أخرى', trad: 'لغة تقليدية', country: 'البلد', write: 'المحادثة كتابةً', voice: 'المحادثة صوتيًا', home: 'الرئيسية' },
};
export const djeliCopy = (lang: string): DjeliCopy => DJELI_COPY[lang] ?? DJELI_COPY['fr']!;
export const COUNTRY_KEY = 'sankofa.country';

// Zone de saisie de la conversation, dans la langue officielle du pays (repli : français).
export const DJELI_COMPOSE: Record<string, { placeholder: string; listening: string; label: string; send: string; speak: string; stop: string; typing: string; note: string }> = {
  fr: { placeholder: 'Écris ton message…', listening: 'Djeli t’écoute…', label: 'Ton message à Djeli', send: 'Envoyer', speak: 'Parler à Djeli', stop: 'Arrêter l’écoute', typing: 'Djeli écrit…', note: "Les langues traditionnelles sont en cours de validation par des locuteurs natifs. Ne partage pas de pièce d’identité ici." },
  en: { placeholder: 'Type your message…', listening: 'Djeli is listening…', label: 'Your message to Djeli', send: 'Send', speak: 'Speak to Djeli', stop: 'Stop listening', typing: 'Djeli is typing…', note: "Traditional languages are being reviewed by native speakers. Do not share identity documents here." },
  pt: { placeholder: 'Escreve a tua mensagem…', listening: 'O Djeli está a ouvir…', label: 'A tua mensagem para o Djeli', send: 'Enviar', speak: 'Falar com o Djeli', stop: 'Parar de ouvir', typing: 'O Djeli está a escrever…', note: "As línguas tradicionais estão a ser validadas por falantes nativos. Não partilhes documentos de identidade aqui." },
  es: { placeholder: 'Escribe tu mensaje…', listening: 'Djeli te escucha…', label: 'Tu mensaje para Djeli', send: 'Enviar', speak: 'Hablar con Djeli', stop: 'Dejar de escuchar', typing: 'Djeli está escribiendo…', note: "Las lenguas tradicionales están siendo validadas por hablantes nativos. No compartas documentos de identidad aquí." },
  ar: { placeholder: 'اكتب رسالتك…', listening: 'دجيلي يستمع إليك…', label: 'رسالتك إلى دجيلي', send: 'إرسال', speak: 'تحدث إلى دجيلي', stop: 'إيقاف الاستماع', typing: 'دجيلي يكتب…', note: "اللغات التقليدية قيد المراجعة من قبل متحدثين أصليين. لا تشارك وثائق الهوية هنا." },
};
export const djeliCompose = (lang: string) => DJELI_COMPOSE[lang] ?? DJELI_COMPOSE['fr']!;

/** Textes français traduits automatiquement vers la langue traditionnelle choisie (accueil, erreurs micro). */
export const DJELI_EXTRA_FR = {
  greeting: 'Bonjour, je suis **Djeli**, ton griot IA. Parlons de ton entreprise. Quel est ton projet aujourd’hui ?',
  micError: 'L’écoute a été interrompue ou le microphone est indisponible. Réessaie ou écris ta question.',
  noDictation: 'La dictée vocale n’est pas disponible sur ce navigateur. Tu peux écrire ta question ci-dessous.',
};

/** Phrases de la conversation (messages envoyés pour l'utilisateur, sources, actions, aides) par langue moderne. */
export interface DjeliChatCopy {
  topicDraft: (topic: string) => string; topicSend: (topic: string) => string; spokenTopic: (topic: string, said: string) => string;
  beginWrite: (name: string) => string; signIn: (name: string) => string; signInCta: string;
  sources: string; checkedOn: string; toConfirm: string; nativeVoice: string; listenNative: string; teamPreview: string;
  prefill: string; prefillConfirm: (name: string, label: string, list: string) => string; confirmAction: (label: string) => string;
  noAsr: (langName: string, phrases: boolean) => string; noTranscribe: (langName: string) => string;
  conversation: (name: string) => string; voiceOff: (name: string) => string; voiceOn: (name: string) => string;
  pilot: string; messages: string; language: string; otherModern: string; listen: (t: string) => string; recorded: (langName: string) => string;
}
export const DJELI_CHAT: Record<'fr' | 'en' | 'pt' | 'es' | 'ar', DjeliChatCopy> = {
  fr: {
    topicDraft: t => `Je souhaite parler de : ${t}. `, topicSend: t => `Je souhaite parler de : ${t}. Guide-moi et pose-moi une première question pour comprendre mon besoin.`, spokenTopic: (t, s) => `Sujet : ${t}. ${s}`,
    beginWrite: n => `Bonjour ${n}, je veux discuter par écrit. Salue-moi et demande-moi comment tu peux m’aider.`,
    signIn: n => `Connecte-toi à ton espace SANKOFA ONE pour discuter avec ${n}.`, signInCta: 'Se connecter',
    sources: 'Sources', checkedOn: 'contrôlé le', toConfirm: 'à confirmer', nativeVoice: 'Voix native', listenNative: 'Écouter la voix native', teamPreview: 'Aperçu réservé à l’équipe',
    prefill: 'Préremplir', prefillConfirm: (n, l, list) => `${n} va préremplir « ${l} » :\n${list}\n\nTu vérifieras et confirmeras avant l’envoi.`, confirmAction: l => `Confirmer : ${l} ?`,
    noAsr: (l, p) => `La dictée en ${l} n’est pas encore disponible : aucun moteur de reconnaissance validé pour cette langue. ${p ? 'Choisis une phrase enregistrée ci-dessous ou écris ta question.' : 'Écris ta question.'}`,
    noTranscribe: l => `Je n’ai pas pu transcrire ce message en ${l}. Écris ta question ou choisis une phrase ci-dessous.`,
    conversation: n => `Conversation avec ${n}`, voiceOff: n => `Couper la voix de ${n}`, voiceOn: n => `Activer la voix de ${n}`,
    pilot: 'pilote', messages: 'Messages', language: 'Langue', otherModern: 'Autres langues modernes', listen: t => `Écouter : ${t}`, recorded: l => `Phrases enregistrées en ${l}`,
  },
  en: {
    topicDraft: t => `I would like to talk about: ${t}. `, topicSend: t => `I would like to talk about: ${t}. Guide me and ask me a first question to understand my need.`, spokenTopic: (t, s) => `Topic: ${t}. ${s}`,
    beginWrite: n => `Hello ${n}, I want to chat in writing. Greet me and ask me how you can help.`,
    signIn: n => `Sign in to your SANKOFA ONE space to chat with ${n}.`, signInCta: 'Sign in',
    sources: 'Sources', checkedOn: 'checked on', toConfirm: 'to be confirmed', nativeVoice: 'Native voice', listenNative: 'Listen to the native voice', teamPreview: 'Team-only preview',
    prefill: 'Prefill', prefillConfirm: (n, l, list) => `${n} will prefill “${l}”:\n${list}\n\nYou will check and confirm before sending.`, confirmAction: l => `Confirm: ${l}?`,
    noAsr: (l, p) => `Dictation in ${l} is not available yet: no validated speech recognition engine for this language. ${p ? 'Choose a recorded phrase below or type your question.' : 'Type your question.'}`,
    noTranscribe: l => `I could not transcribe this message in ${l}. Type your question or choose a phrase below.`,
    conversation: n => `Conversation with ${n}`, voiceOff: n => `Mute ${n}’s voice`, voiceOn: n => `Turn on ${n}’s voice`,
    pilot: 'pilot', messages: 'Messages', language: 'Language', otherModern: 'Other modern languages', listen: t => `Listen: ${t}`, recorded: l => `Recorded phrases in ${l}`,
  },
  pt: {
    topicDraft: t => `Quero falar sobre: ${t}. `, topicSend: t => `Quero falar sobre: ${t}. Guia-me e faz-me uma primeira pergunta para perceber a minha necessidade.`, spokenTopic: (t, s) => `Tema: ${t}. ${s}`,
    beginWrite: n => `Olá ${n}, quero conversar por escrito. Cumprimenta-me e pergunta-me como me podes ajudar.`,
    signIn: n => `Inicia sessão no teu espaço SANKOFA ONE para conversar com ${n}.`, signInCta: 'Iniciar sessão',
    sources: 'Fontes', checkedOn: 'verificado em', toConfirm: 'a confirmar', nativeVoice: 'Voz nativa', listenNative: 'Ouvir a voz nativa', teamPreview: 'Pré-visualização reservada à equipa',
    prefill: 'Pré-preencher', prefillConfirm: (n, l, list) => `${n} vai pré-preencher «${l}»:\n${list}\n\nVais verificar e confirmar antes do envio.`, confirmAction: l => `Confirmar: ${l}?`,
    noAsr: (l, p) => `O ditado em ${l} ainda não está disponível: nenhum motor de reconhecimento validado para esta língua. ${p ? 'Escolhe uma frase gravada abaixo ou escreve a tua pergunta.' : 'Escreve a tua pergunta.'}`,
    noTranscribe: l => `Não consegui transcrever esta mensagem em ${l}. Escreve a tua pergunta ou escolhe uma frase abaixo.`,
    conversation: n => `Conversa com ${n}`, voiceOff: n => `Desligar a voz de ${n}`, voiceOn: n => `Ligar a voz de ${n}`,
    pilot: 'piloto', messages: 'Mensagens', language: 'Língua', otherModern: 'Outras línguas modernas', listen: t => `Ouvir: ${t}`, recorded: l => `Frases gravadas em ${l}`,
  },
  es: {
    topicDraft: t => `Quiero hablar de: ${t}. `, topicSend: t => `Quiero hablar de: ${t}. Guíame y hazme una primera pregunta para entender lo que necesito.`, spokenTopic: (t, s) => `Tema: ${t}. ${s}`,
    beginWrite: n => `Hola ${n}, quiero conversar por escrito. Salúdame y pregúntame cómo puedes ayudarme.`,
    signIn: n => `Inicia sesión en tu espacio SANKOFA ONE para conversar con ${n}.`, signInCta: 'Iniciar sesión',
    sources: 'Fuentes', checkedOn: 'verificado el', toConfirm: 'por confirmar', nativeVoice: 'Voz nativa', listenNative: 'Escuchar la voz nativa', teamPreview: 'Vista previa reservada al equipo',
    prefill: 'Prerrellenar', prefillConfirm: (n, l, list) => `${n} va a prerrellenar «${l}»:\n${list}\n\nVerificarás y confirmarás antes del envío.`, confirmAction: l => `Confirmar: ${l}?`,
    noAsr: (l, p) => `El dictado en ${l} todavía no está disponible: ningún motor de reconocimiento validado para este idioma. ${p ? 'Elige una frase grabada abajo o escribe tu pregunta.' : 'Escribe tu pregunta.'}`,
    noTranscribe: l => `No pude transcribir este mensaje en ${l}. Escribe tu pregunta o elige una frase abajo.`,
    conversation: n => `Conversación con ${n}`, voiceOff: n => `Silenciar la voz de ${n}`, voiceOn: n => `Activar la voz de ${n}`,
    pilot: 'piloto', messages: 'Mensajes', language: 'Idioma', otherModern: 'Otros idiomas modernos', listen: t => `Escuchar: ${t}`, recorded: l => `Frases grabadas en ${l}`,
  },
  ar: {
    topicDraft: t => `أود التحدث عن: ${t}. `, topicSend: t => `أود التحدث عن: ${t}. أرشدني واطرح عليّ سؤالًا أول لفهم حاجتي.`, spokenTopic: (t, s) => `الموضوع: ${t}. ${s}`,
    beginWrite: n => `مرحبًا ${n}، أريد المحادثة كتابةً. رحّب بي واسألني كيف يمكنك مساعدتي.`,
    signIn: n => `سجّل الدخول إلى مساحتك في SANKOFA ONE للتحدث مع ${n}.`, signInCta: 'تسجيل الدخول',
    sources: 'المصادر', checkedOn: 'تم التحقق في', toConfirm: 'للتأكيد', nativeVoice: 'صوت أصلي', listenNative: 'الاستماع إلى الصوت الأصلي', teamPreview: 'معاينة خاصة بالفريق',
    prefill: 'تعبئة مسبقة', prefillConfirm: (n, l, list) => `سيقوم ${n} بالتعبئة المسبقة لـ «${l}»:\n${list}\n\nستتحقق وتؤكد قبل الإرسال.`, confirmAction: l => `تأكيد: ${l}؟`,
    noAsr: (l, p) => `الإملاء الصوتي بـ${l} غير متاح بعد: لا يوجد محرك تعرّف معتمد لهذه اللغة. ${p ? 'اختر عبارة مسجلة أدناه أو اكتب سؤالك.' : 'اكتب سؤالك.'}`,
    noTranscribe: l => `لم أتمكن من تحويل هذه الرسالة بـ${l} إلى نص. اكتب سؤالك أو اختر عبارة أدناه.`,
    conversation: n => `محادثة مع ${n}`, voiceOff: n => `كتم صوت ${n}`, voiceOn: n => `تشغيل صوت ${n}`,
    pilot: 'تجريبي', messages: 'الرسائل', language: 'اللغة', otherModern: 'لغات حديثة أخرى', listen: t => `استمع: ${t}`, recorded: l => `عبارات مسجلة بـ${l}`,
  },
};
/** Langue moderne choisie, sinon langue officielle du pays, sinon français. */
export const djeliChat = (lang: string, official: string): DjeliChatCopy => DJELI_CHAT[lang as 'fr'] ?? DJELI_CHAT[official as 'fr'] ?? DJELI_CHAT.fr;

/** Libellés des boutons d'action proposés par l'IA, par langue moderne (le français reste dans djeliActions.ts). */
export const DJELI_ACTION_LABELS: Record<'en' | 'pt' | 'es' | 'ar', Record<string, string>> = {
  en: { create: 'Open “Start my business” (formalisation)', manage: 'Open “Manage” (invoices, cash, deadlines)', secure: 'Open “Secure” (contracts, authorisations)', grow: 'Open “Grow” (financing, opportunities)', documents: 'Open my documents', activity: 'Open the activity log', support: 'Contact Legalis Africa', settings: 'Open my settings', simulator: 'Launch the legal simulator', offers: 'See subscriptions' },
  pt: { create: 'Abrir «Criar a minha empresa» (formalização)', manage: 'Abrir «Gerir» (faturas, caixa, prazos)', secure: 'Abrir «Proteger» (contratos, autorizações)', grow: 'Abrir «Desenvolver» (financiamento, oportunidades)', documents: 'Abrir os meus documentos', activity: 'Abrir o registo de atividade', support: 'Contactar a Legalis Africa', settings: 'Abrir as minhas definições', simulator: 'Lançar o simulador jurídico', offers: 'Ver as assinaturas' },
  es: { create: 'Abrir «Crear mi empresa» (formalización)', manage: 'Abrir «Gestionar» (facturas, caja, plazos)', secure: 'Abrir «Proteger» (contratos, autorizaciones)', grow: 'Abrir «Desarrollar» (financiación, oportunidades)', documents: 'Abrir mis documentos', activity: 'Abrir el registro de actividad', support: 'Contactar con Legalis Africa', settings: 'Abrir mis ajustes', simulator: 'Iniciar el simulador jurídico', offers: 'Ver las suscripciones' },
  ar: { create: 'فتح «إنشاء شركتي» (التأسيس)', manage: 'فتح «الإدارة» (الفواتير، الصندوق، المواعيد)', secure: 'فتح «الحماية» (العقود، التراخيص)', grow: 'فتح «التطوير» (التمويل، الفرص)', documents: 'فتح وثائقي', activity: 'فتح سجل النشاط', support: 'التواصل مع Legalis Africa', settings: 'فتح إعداداتي', simulator: 'تشغيل المحاكي القانوني', offers: 'عرض الاشتراكات' },
};
export const djeliActionLabel = (id: string, lang: string, fallback: string): string => DJELI_ACTION_LABELS[lang as 'en']?.[id] ?? fallback;
