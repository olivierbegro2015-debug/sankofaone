// Cahier « SANKOFA ONE sur WhatsApp » V1.0 (30 déc. 2026) : règles pures de présentation et de navigation.
// Aucun réseau, aucune base : le serveur fournit les montants convertis et les données du compte.
import { DOMICILIATION_MONTHLY } from './simulator';
import { OFFERS_2027, SERVICES_2027, annualPrice } from './pricing2027';
import { BOOKING_FEE_RATE, REGIONAL_EXTRA_TRIP_FCFA, REGIONAL_PACKS } from './payments';
import { WA_LANGS, type WaLang } from './whatsappTransactionCatalog';

export type T5 = readonly [fr: string, en: string, pt: string, es: string, ar: string];
const t = (lang: WaLang, x: T5) => x[WA_LANGS.indexOf(lang)] ?? x[0];
const lines = (...x: (string | false | null | undefined)[]) => x.filter(Boolean).join('\n');

/* ---------- Boutons d'un ancien écran (R02) ---------- */

/** Empreinte courte d'un message envoyé : ses boutons la portent, un bouton d'un autre écran se reconnaît. */
export function waScreenKey(body: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < body.length; i++) h = Math.imul(h ^ body.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
/** Seuls les choix numérotés portent l'empreinte : « langue fr » est une commande claire, où qu'on la touche. */
export const keyedChoiceId = (key: string, id: string) => (/^\d{1,2}$/.test(id) ? `k${key}:${id}` : id);
export function readChoiceId(input: string): { key: string; choice: string } | null {
  const m = /^k([0-9a-f]{8}):(\d{1,2})$/.exec(input);
  return m ? { key: m[1]!, choice: m[2]! } : null;
}
export const SCREEN_KEY = '_screen';

export const STALE_BUTTON: T5 = [
  '↩️ Ce bouton vient d’un ancien message : je n’ai rien fait.\nRéponds au dernier message, ou écris CONTINUER ou MENU.',
  '↩️ That button is from an older message: I did nothing.\nAnswer the latest message, or write CONTINUE or MENU.',
  '↩️ Esse botão é de uma mensagem antiga: não fiz nada.\nResponde à última mensagem, ou escreve CONTINUAR ou MENU.',
  '↩️ Ese botón es de un mensaje antiguo: no hice nada.\nResponde al último mensaje, o escribe CONTINUAR o MENU.',
  '↩️ هذا الزر من رسالة قديمة: لم أفعل شيئا.\nأجب عن آخر رسالة، أو أرسل CONTINUER أو MENU.',
];
export const staleButtonText = (lang: WaLang) => t(lang, STALE_BUTTON);

/* ---------- Accueil, reprise, incompréhension, préférences ---------- */

/** Salutations (accents retirés, majuscules) : elles proposent de reprendre ce qui attend. */
export const GREETING = /^(BONJOUR|BONSOIR|SALUT|COUCOU|HELLO|HI|OLA|HOLA|مرحبا|السلام عليكم)$/;

export function resumeScreen(lang: WaLang, o: { firstName?: string | null; label?: string | null }): string {
  const name = o.firstName ? ` ${o.firstName}` : '';
  return lines(
    t(lang, [`👋 Bonjour${name} !`, `👋 Hello${name}!`, `👋 Olá${name}!`, `👋 ¡Hola${name}!`, `👋 مرحبا${name}!`]),
    o.label
      ? t(lang, [`Tu as une démarche en attente : ${o.label}.`, `You have a request waiting: ${o.label}.`, `Tens um pedido em espera: ${o.label}.`, `Tienes un trámite pendiente: ${o.label}.`, `لديك إجراء في الانتظار: ${o.label}.`])
      : t(lang, ['Tu as une démarche en attente.', 'You have a request waiting.', 'Tens um pedido em espera.', 'Tienes un trámite pendiente.', 'لديك إجراء في الانتظار.']),
    t(lang, ['Que veux-tu faire ?', 'What would you like to do?', 'O que queres fazer?', '¿Qué quieres hacer?', 'ماذا تريد أن تفعل؟']),
    t(lang, ['1 · Reprendre', '1 · Resume', '1 · Retomar', '1 · Retomar', '1 · متابعة']),
    t(lang, ['2 · Autres services', '2 · Other services', '2 · Outros serviços', '2 · Otros servicios', '2 · خدمات أخرى']),
    t(lang, ['3 · Parler à une personne', '3 · Talk to a person', '3 · Falar com alguém', '3 · Hablar con alguien', '3 · التحدث مع شخص']),
  );
}

export const stuckScreen = (lang: WaLang) => lines(
  t(lang, ['🤔 Je n’ai pas compris. Que veux-tu faire ?', '🤔 I didn’t understand. What would you like to do?', '🤔 Não percebi. O que queres fazer?', '🤔 No entendí. ¿Qué quieres hacer?', '🤔 لم أفهم. ماذا تريد أن تفعل؟']),
  t(lang, ['1 · Recommencer', '1 · Start over', '1 · Recomeçar', '1 · Empezar de nuevo', '1 · البدء من جديد']),
  '2 · Menu',
  t(lang, ['3 · Parler à un conseiller', '3 · Talk to an adviser', '3 · Falar com um conselheiro', '3 · Hablar con un asesor', '3 · التحدث مع مستشار']),
);

export const helpLine = (lang: WaLang) => t(lang, ['👤 Besoin d’une personne ? Écris SOS.', '👤 Need a person? Write SOS.', '👤 Precisas de alguém? Escreve SOS.', '👤 ¿Necesitas a alguien? Escribe SOS.', '👤 تحتاج إلى شخص؟ أرسل SOS.']);
export const pendingLine = (lang: WaLang) => t(lang, ['▶️ Une démarche attend : écris CONTINUER.', '▶️ A request is waiting: write CONTINUE.', '▶️ Um pedido está em espera: escreve CONTINUAR.', '▶️ Hay un trámite pendiente: escribe CONTINUAR.', '▶️ هناك إجراء في الانتظار: أرسل CONTINUER.']);

export const expiredDraft = (lang: WaLang, label: string) => t(lang, [
  `⌛ Ton brouillon « ${label} » a expiré : rien n’a été envoyé. Choisis-le à nouveau pour recommencer.`,
  `⌛ Your draft “${label}” expired: nothing was sent. Choose it again to start over.`,
  `⌛ O teu rascunho «${label}» expirou: nada foi enviado. Escolhe-o de novo para recomeçar.`,
  `⌛ Tu borrador «${label}» caducó: no se envió nada. Elígelo de nuevo para empezar otra vez.`,
  `⌛ انتهت صلاحية مسودتك «${label}»: لم يُرسل شيء. اخترها من جديد للبدء.`,
]);

export const LIGHT_ON = /^(LEGER|LIGHT|LEVE|LIGERO|خفيف)$/;
export const LIGHT_OFF = /^(IMAGES|IMAGE|IMAGENS|IMAGENES|صور)$/;
export const PRIVACY = /^(PRIVE|PRIVEE|PRIVACY|PRIVADO|خاص)$/;
export const lightText = (lang: WaLang, light: boolean) => light
  ? t(lang, ['🪶 Mode léger : messages courts, sans images. Écris IMAGES pour revenir.', '🪶 Light mode: short messages, no pictures. Write IMAGES to undo.', '🪶 Modo leve: mensagens curtas, sem imagens. Escreve IMAGES para voltar.', '🪶 Modo ligero: mensajes cortos, sin imágenes. Escribe IMAGES para volver.', '🪶 الوضع الخفيف: رسائل قصيرة دون صور. أرسل IMAGES للعودة.'])
  : t(lang, ['🖼️ Images réactivées. Écris LÉGER pour des messages courts.', '🖼️ Pictures are back. Write LIGHT for short messages.', '🖼️ Imagens reativadas. Escreve LEVE para mensagens curtas.', '🖼️ Imágenes activadas. Escribe LIGERO para mensajes cortos.', '🖼️ عادت الصور. أرسل LEGER لرسائل قصيرة.']);
export const privacyText = (lang: WaLang, open: boolean) => open
  ? t(lang, ['👁️ Ton prénom et le nom de ta démarche peuvent s’afficher. Écris PRIVÉ pour les masquer (téléphone partagé).', '👁️ Your first name and request name may be shown. Write PRIVACY to hide them (shared phone).', '👁️ O teu nome e o do pedido podem aparecer. Escreve PRIVADO para os ocultar (telemóvel partilhado).', '👁️ Tu nombre y el del trámite pueden mostrarse. Escribe PRIVADO para ocultarlos (teléfono compartido).', '👁️ قد يظهر اسمك واسم إجرائك. أرسل PRIVE لإخفائهما (هاتف مشترك).'])
  : t(lang, ['🔒 Mode privé : ton prénom et le détail de tes démarches sont masqués. Écris PRIVÉ pour les afficher.', '🔒 Private mode: your first name and request details are hidden. Write PRIVACY to show them.', '🔒 Modo privado: o teu nome e os detalhes ficam ocultos. Escreve PRIVADO para os mostrar.', '🔒 Modo privado: tu nombre y los detalles quedan ocultos. Escribe PRIVADO para mostrarlos.', '🔒 الوضع الخاص: اسمك وتفاصيل إجراءاتك مخفية. أرسل PRIVE لإظهارها.']);

/** Pourquoi passer par le site, et quoi y faire : dit avant le lien (cahier, pages 11 et 21 à 23). */
export const WEB_WHY: Record<string, T5> = {
  compass: ['La boussole situe ton activité en quelques questions.', 'The compass places your business in a few questions.', 'A bússola situa a tua atividade em poucas perguntas.', 'La brújula sitúa tu actividad en pocas preguntas.', 'تحدد البوصلة وضع نشاطك بأسئلة قليلة.'],
  osc: ['Choisis ta catégorie (association, ONG, fondation) puis demande le devis.', 'Choose your category (association, NGO, foundation), then ask for the quote.', 'Escolhe a categoria (associação, ONG, fundação) e pede o orçamento.', 'Elige tu categoría (asociación, ONG, fundación) y pide el presupuesto.', 'اختر الفئة (جمعية أو منظمة أو مؤسسة) ثم اطلب عرض السعر.'],
  entreprenant: ['Le statut d’entreprenant se déclare sur la plateforme officielle : la page t’y conduit.', 'The entreprenant status is declared on the official platform: the page takes you there.', 'O estatuto de empreendedor declara-se na plataforma oficial: a página leva-te lá.', 'La condición de emprendedor se declara en la plataforma oficial: la página te lleva allí.', 'يُصرّح بوضع المقاول الذاتي في المنصة الرسمية: الصفحة توصلك إليها.'],
  partner: ['Vois les partenaires et leur métier, ou propose ta candidature.', 'See partners and their profession, or apply.', 'Vê os parceiros e a profissão, ou candidata-te.', 'Mira los socios y su profesión, o presenta tu solicitud.', 'اطّلع على الشركاء ومهنهم أو قدّم طلبك.'],
  connections: ['Choisis les applications qui peuvent lire tes données, et retire-les quand tu veux.', 'Choose which apps may read your data, and remove them anytime.', 'Escolhe as aplicações que podem ler os dados e remove-as quando quiseres.', 'Elige qué aplicaciones leen tus datos y quítalas cuando quieras.', 'اختر التطبيقات التي تقرأ بياناتك وأزلها متى شئت.'],
  security: ['Mot de passe, code secret WhatsApp et appareils : ces réglages restent sur ta page protégée.', 'Password, WhatsApp secret code and devices stay on your protected page.', 'Palavra-passe, código WhatsApp e aparelhos ficam na tua página protegida.', 'Contraseña, código de WhatsApp y dispositivos están en tu página protegida.', 'كلمة المرور ورمز واتساب والأجهزة في صفحتك المحمية.'],
  privacy: ['Vois tes données et tes accords. Pour ne plus recevoir de messages, écris simplement STOP ici.', 'See your data and consents. To stop messages, just write STOP here.', 'Vê os teus dados e consentimentos. Para parar mensagens, escreve STOP aqui.', 'Mira tus datos y permisos. Para no recibir mensajes, escribe STOP aquí.', 'اطّلع على بياناتك وموافقاتك. لإيقاف الرسائل أرسل STOP هنا.'],
  businesses: ['Choisis l’entreprise sur laquelle tu veux travailler.', 'Choose the business you want to work on.', 'Escolhe a empresa em que queres trabalhar.', 'Elige la empresa en la que quieres trabajar.', 'اختر الشركة التي تريد العمل عليها.'],
  profile: ['Règle ton profil public et ton code de parrainage.', 'Set your public profile and referral code.', 'Define o perfil público e o código de recomendação.', 'Configura tu perfil público y tu código de referido.', 'اضبط ملفك العام ورمز الإحالة.'],
  tutorials: ['La vidéo montre chaque service ; le guide écrit est à côté.', 'The video shows each service; the written guide is next to it.', 'O vídeo mostra cada serviço; o guia escrito está ao lado.', 'El vídeo muestra cada servicio; la guía escrita está al lado.', 'يعرض الفيديو كل خدمة، والدليل المكتوب بجانبه.'],
  'bank-reconciliation': ['Colle ou importe ton relevé, puis vérifie les lignes qui ne correspondent pas.', 'Paste or import your statement, then check the lines that do not match.', 'Cola ou importa o extrato e verifica as linhas que não batem.', 'Pega o importa el extracto y revisa las líneas que no cuadran.', 'الصق كشفك أو استورده ثم راجع الأسطر غير المطابقة.'],
  payroll: ['Prépare les bulletins. Aucun salaire n’est envoyé dans la conversation.', 'Prepare payslips. No salary is ever sent in this chat.', 'Prepara os recibos. Nenhum salário é enviado na conversa.', 'Prepara las nóminas. Ningún sueldo se envía en el chat.', 'حضّر كشوف الرواتب. لا يُرسل أي راتب في المحادثة.'],
  stock: ['Fais ton inventaire et tes entrées. Pour une vente avec stock, écris VENTE ici.', 'Count your stock and entries. For a sale with stock, write SALE here.', 'Faz o inventário e as entradas. Para vender com stock, escreve VENTE aqui.', 'Haz el inventario y las entradas. Para vender con existencias, escribe VENTE aquí.', 'قم بالجرد والإدخالات. للبيع مع المخزون أرسل VENTE هنا.'],
  purchases: ['Note tes achats et tes fournisseurs, avec la date à payer.', 'Record purchases and suppliers, with the date due.', 'Regista compras e fornecedores, com a data de pagamento.', 'Anota compras y proveedores, con la fecha de pago.', 'سجّل المشتريات والموردين مع تاريخ الدفع.'],
  leave: ['Les absences restent confidentielles sur ta page protégée.', 'Absences stay confidential on your protected page.', 'As ausências ficam confidenciais na tua página protegida.', 'Las ausencias son confidenciales en tu página protegida.', 'تبقى الغيابات سرية في صفحتك المحمية.'],
  'client-followups': ['Prépare la relance : tu la vérifies et tu l’envoies toi-même.', 'Prepare the reminder: you check it and send it yourself.', 'Prepara o lembrete: verificas e envias tu.', 'Prepara el recordatorio: lo revisas y lo envías tú.', 'حضّر التذكير: تراجعه وترسله بنفسك.'],
  'compare-funding': ['Entre les offres reçues pour comparer leur coût réel. Aucune n’est garantie.', 'Enter the offers you received to compare their real cost. None is guaranteed.', 'Indica as ofertas recebidas para comparar o custo real. Nenhuma é garantida.', 'Introduce las ofertas recibidas para comparar el coste real. Ninguna está garantizada.', 'أدخل العروض التي تلقيتها لمقارنة كلفتها الفعلية. لا شيء مضمون.'],
  'business-tools': ['Choisis l’outil : rapprochement, paie, stock, achats, congés ou clients.', 'Choose a tool: reconciliation, payroll, stock, purchases, leave or clients.', 'Escolhe a ferramenta: conciliação, salários, stock, compras, férias ou clientes.', 'Elige la herramienta: conciliación, nóminas, existencias, compras, vacaciones o clientes.', 'اختر الأداة: المطابقة أو الرواتب أو المخزون أو المشتريات أو الإجازات أو العملاء.'],
  'pnri-followup': ['Suis ta protection sociale, ton prêt et tes formations ; reprends où tu en étais.', 'Follow social cover, loan and training; resume where you stopped.', 'Acompanha proteção social, crédito e formação; retoma onde paraste.', 'Sigue protección social, crédito y formación; continúa donde lo dejaste.', 'تابع الحماية الاجتماعية والقرض والتدريب، واستأنف حيث توقفت.'],
};
export const webWhy = (feature: string, lang: WaLang) => WEB_WHY[feature] ? t(lang, WEB_WHY[feature]!) : null;
export const backHere = (lang: WaLang) => t(lang, ['Reviens ensuite ici et écris MENU.', 'Then come back here and write MENU.', 'Depois volta aqui e escreve MENU.', 'Luego vuelve aquí y escribe MENU.', 'ثم عد إلى هنا وأرسل MENU.']);
export const publicPage = (lang: WaLang) => t(lang, ['Page publique, sans connexion.', 'Public page, no sign-in needed.', 'Página pública, sem iniciar sessão.', 'Página pública, sin iniciar sesión.', 'صفحة عامة دون تسجيل دخول.']);

/* ---------- Offres en texte, promotion, suivi des paiements ---------- */

export const offersScreen = (lang: WaLang) => lines(
  t(lang, ['🏷️ *Nos offres* — que cherches-tu ?', '🏷️ *Our offers* — what are you looking for?', '🏷️ *As nossas ofertas* — o que procuras?', '🏷️ *Nuestras ofertas* — ¿qué buscas?', '🏷️ *عروضنا* — عمّ تبحث؟']),
  t(lang, ['1 · Créer mon entreprise', '1 · Create my business', '1 · Criar a minha empresa', '1 · Crear mi empresa', '1 · إنشاء شركتي']),
  t(lang, ['2 · Gérer au quotidien', '2 · Daily management', '2 · Gerir no dia a dia', '2 · Gestionar cada día', '2 · الإدارة اليومية']),
  t(lang, ['3 · Autre service', '3 · Another service', '3 · Outro serviço', '3 · Otro servicio', '3 · خدمة أخرى']),
);

/** Le montant vient des mêmes grilles que le paiement ; `money` affiche la monnaie du pays (conversion côté serveur). */
export function offersDetail(choice: 1 | 2 | 3, lang: WaLang, country: string, money: (xof: number) => string): string {
  const from = t(lang, ['dès', 'from', 'a partir de', 'desde', 'ابتداءً من']);
  const tax = t(lang, ['Frais officiels, débours et taxe éventuelle à part.', 'Official fees, disbursements and any tax are extra.', 'Taxas oficiais, despesas e imposto à parte.', 'Tasas oficiales, gastos e impuestos aparte.', 'الرسوم الرسمية والمصاريف والضريبة على حدة.']);
  if (choice === 1) return lines(
    t(lang, ['🏗️ *Créer* — honoraires SANKOFA, une seule fois :', '🏗️ *Create* — SANKOFA fees, paid once:', '🏗️ *Criar* — honorários SANKOFA, uma só vez:', '🏗️ *Crear* — honorarios SANKOFA, un solo pago:', '🏗️ *الإنشاء* — أتعاب SANKOFA مرة واحدة:']),
    `• ${t(lang, ['Entreprise individuelle', 'Sole proprietorship', 'Empresário em nome individual', 'Empresa individual', 'مؤسسة فردية'])} : ${money(SERVICES_2027.FORM_EI.amount)}`,
    `• SARL / SARLU : ${money(SERVICES_2027.FORM_SARL.amount)}`,
    `• GIE : ${money(SERVICES_2027.FORM_GIE.amount)}`,
    `• SAS / SASU, ${t(lang, ['coopérative', 'cooperative', 'cooperativa', 'cooperativa', 'تعاونية'])} : ${money(SERVICES_2027.FORM_SAS.amount)}`,
    `• SA : ${money(SERVICES_2027.FORM_SA.amount)}`,
    country === 'CI' && `• ${t(lang, ['Association, ONG, fondation (sur devis)', 'Association, NGO, foundation (quote)', 'Associação, ONG, fundação (orçamento)', 'Asociación, ONG, fundación (presupuesto)', 'جمعية أو منظمة أو مؤسسة (بعرض سعر)'])} : ${from} ${money(SERVICES_2027.FORM_ASSOC.amount)}`,
    tax,
  );
  if (choice === 2) {
    const month = t(lang, ['par mois', 'per month', 'por mês', 'al mes', 'شهريا']);
    const year = t(lang, ['pour 360 jours', 'for 360 days', 'por 360 dias', 'por 360 días', 'لمدة 360 يوما']);
    const onRequest = t(lang, ['sur demande', 'on request', 'a pedido', 'bajo solicitud', 'عند الطلب']);
    return lines(
      t(lang, ['📒 *Gérer* — abonnements :', '📒 *Manage* — subscriptions:', '📒 *Gerir* — assinaturas:', '📒 *Gestionar* — suscripciones:', '📒 *الإدارة* — الاشتراكات:']),
      `• ${t(lang, ['Découverte : gratuit', 'Free: no charge', 'Descoberta: grátis', 'Descubrimiento: gratis', 'الاكتشاف: مجانا'])}`,
      `• ${t(lang, ['Essentiel (TPE)', 'Essential (TPE)', 'Essencial (TPE)', 'Esencial (TPE)', 'الأساسي (TPE)'])} : ${money(OFFERS_2027.TPE.monthly!)} ${month} · ${money(annualPrice(OFFERS_2027.TPE.monthly!))} ${year}`,
      `• Business (PME) : ${money(OFFERS_2027.PME.monthly!)} ${month} · ${money(annualPrice(OFFERS_2027.PME.monthly!))} ${year}`,
      `• Premium (PRO) : ${money(OFFERS_2027.BUSINESS_PRO.monthly!)} ${month}, ${onRequest}`,
      `• ${t(lang, ['Entreprise', 'Enterprise', 'Empresa', 'Empresa', 'مؤسسة'])} : ${from} ${money(OFFERS_2027.ENTERPRISE.monthly!)} ${month}, ${onRequest}`,
      t(lang, ['Aucun prélèvement automatique. Les modules s’ouvrent après ton immatriculation officielle.', 'No automatic charge. Modules open after your official registration.', 'Sem débito automático. Os módulos abrem após o registo oficial.', 'Sin cobros automáticos. Los módulos se abren tras el registro oficial.', 'لا خصم تلقائي. تُفتح الوحدات بعد تسجيلك الرسمي.']),
      tax,
    );
  }
  return lines(
    t(lang, ['🧰 *Autres services* :', '🧰 *Other services*:', '🧰 *Outros serviços*:', '🧰 *Otros servicios*:', '🧰 *خدمات أخرى*:']),
    `• ${t(lang, ['Modification simple', 'Simple change', 'Alteração simples', 'Cambio simple', 'تعديل بسيط'])} : ${money(SERVICES_2027.MOD_SIMPLE.amount)}`,
    `• ${t(lang, ['Fermeture, capital, vente de parts (sur devis)', 'Closure, capital, share sale (quote)', 'Encerramento, capital, venda de quotas (orçamento)', 'Cierre, capital, venta de participaciones (presupuesto)', 'الإغلاق ورأس المال وبيع الحصص (بعرض سعر)'])} : ${from} ${money(SERVICES_2027.MOD_COMPLEX.amount)}`,
    ...(country === 'CI' ? [
      `• ${t(lang, ['Domiciliation, par mois', 'Registered address, per month', 'Domiciliação, por mês', 'Domiciliación, al mes', 'عنوان المقر شهريا'])} : ${money(DOMICILIATION_MONTHLY)}`,
      `• DFE : ${money(25_000)}`,
      `• ${t(lang, ['Code import-export', 'Import-export code', 'Código de importação-exportação', 'Código de importación-exportación', 'رمز الاستيراد والتصدير'])} : ${money(30_000)}`,
      `• ${t(lang, ['Dépôt en région, en plus des honoraires (sur devis, selon ta ville)', 'Regional filing, on top of fees (quote, depending on your town)', 'Depósito regional, além dos honorários (orçamento, conforme a cidade)', 'Presentación regional, además de honorarios (presupuesto, según tu ciudad)', 'الإيداع الجهوي إضافة إلى الأتعاب (بعرض سعر حسب مدينتك)'])} : P1 ${money(REGIONAL_PACKS.P1.supplement)} · P2 ${money(REGIONAL_PACKS.P2.supplement)} · P3 ${money(REGIONAL_PACKS.P3.supplement)} · ${t(lang, ['trajet en plus', 'extra trip', 'viagem extra', 'viaje extra', 'رحلة إضافية'])} ${money(REGIONAL_EXTRA_TRIP_FCFA)}`,
    ] : []),
    `• ${t(lang, ['Rendez-vous expert : réservation de', 'Expert appointment: booking of', 'Consulta com especialista: reserva de', 'Cita con experto: reserva de', 'موعد خبير: حجز بنسبة'])} ${Math.round(BOOKING_FEE_RATE * 100)} % ${t(lang, ['des honoraires', 'of the fees', 'dos honorários', 'de los honorarios', 'من الأتعاب'])}`,
    tax,
  );
}

export function promoText(lang: WaLang, country: string | null, youthOpen: boolean): string {
  const creators = t(lang, ['Les codes créateurs ne sont pas encore actifs.', 'Creator codes are not active yet.', 'Os códigos de criadores ainda não estão ativos.', 'Los códigos de creadores aún no están activos.', 'رموز صنّاع المحتوى غير مفعّلة بعد.']);
  if (country === 'CI' && youthOpen) return lines(
    t(lang, ['🎁 *Carte Jeunes* : −50 % sur la création, les abonnements TPE et PME et la modification d’entreprise, après vérification de ta carte dans ton compte. Frais officiels non remisés.', '🎁 *Youth Card*: 50% off creation, TPE and PME subscriptions and company changes, after your card is checked in your account. Official fees are not discounted.', '🎁 *Cartão Jovem*: −50 % na criação, assinaturas TPE e PME e alterações, após verificação do cartão na conta. Taxas oficiais sem desconto.', '🎁 *Carné Joven*: −50 % en creación, suscripciones TPE y PME y cambios, tras verificar tu carné en la cuenta. Las tasas oficiales no tienen descuento.', '🎁 *بطاقة الشباب*: خصم 50% على الإنشاء واشتراكي TPE وPME والتعديلات بعد التحقق من بطاقتك في حسابك. الرسوم الرسمية دون خصم.']),
    creators,
  );
  return lines(t(lang, ['Aucune promotion en cours pour ton pays.', 'No promotion is running for your country.', 'Não há promoções no teu país.', 'No hay promociones en tu país.', 'لا توجد عروض ترويجية في بلدك حاليا.']), creators);
}

export type WaPaymentRow = { product: string; status: string; date: string; ref: string };
const PRODUCT: Record<string, T5> = {
  FORMALISATION: ['Création d’entreprise', 'Company creation', 'Criação de empresa', 'Creación de empresa', 'إنشاء شركة'],
  TPE: ['Abonnement TPE', 'TPE subscription', 'Assinatura TPE', 'Suscripción TPE', 'اشتراك TPE'],
  PME: ['Abonnement PME', 'PME subscription', 'Assinatura PME', 'Suscripción PME', 'اشتراك PME'],
  TPE_AN: ['Abonnement TPE à l’année', 'TPE yearly subscription', 'Assinatura TPE anual', 'Suscripción TPE anual', 'اشتراك TPE السنوي'],
  PME_AN: ['Abonnement PME à l’année', 'PME yearly subscription', 'Assinatura PME anual', 'Suscripción PME anual', 'اشتراك PME السنوي'],
  UPGRADE: ['Passage à PME', 'Upgrade to PME', 'Passagem para PME', 'Cambio a PME', 'الترقية إلى PME'],
};
const STATUS: Record<string, T5> = {
  PAID: ['✅ Confirmé', '✅ Confirmed', '✅ Confirmado', '✅ Confirmado', '✅ مؤكد'],
  PENDING: ['⏳ En cours de vérification', '⏳ Being checked', '⏳ Em verificação', '⏳ En comprobación', '⏳ قيد التحقق'],
  FAILED: ['❌ Non abouti', '❌ Not completed', '❌ Não concluído', '❌ No completado', '❌ لم يكتمل'],
  CANCELLED: ['Annulé', 'Cancelled', 'Cancelado', 'Cancelado', 'ملغى'],
  REFUND_DUE: ['↩️ Remboursement à venir', '↩️ Refund due', '↩️ Reembolso previsto', '↩️ Reembolso pendiente', '↩️ استرداد مستحق'],
  REFUNDED: ['↩️ Remboursé', '↩️ Refunded', '↩️ Reembolsado', '↩️ Reembolsado', '↩️ مسترد'],
};
/** Aucun montant dans la conversation : la référence courte suffit pour suivre (téléphone partagé). */
export function paymentsText(lang: WaLang, rows: readonly WaPaymentRow[]): string {
  if (!rows.length) return t(lang, ['Aucun paiement sur ton compte pour le moment.', 'No payment on your account yet.', 'Ainda não há pagamentos na tua conta.', 'Aún no hay pagos en tu cuenta.', 'لا توجد مدفوعات في حسابك بعد.']);
  return lines(
    t(lang, ['💳 *Tes derniers paiements*', '💳 *Your latest payments*', '💳 *Os teus últimos pagamentos*', '💳 *Tus últimos pagos*', '💳 *آخر مدفوعاتك*']),
    ...rows.map(r => `• ${PRODUCT[r.product] ? t(lang, PRODUCT[r.product]!) : r.product} — ${STATUS[r.status] ? t(lang, STATUS[r.status]!) : r.status}\n  ${r.date} · réf. ${r.ref}`),
    rows.some(r => r.status === 'PENDING') && t(lang, ['Ne paie pas une seconde fois : écris WAVE dans quelques minutes pour vérifier.', 'Do not pay twice: write WAVE again in a few minutes to check.', 'Não pagues duas vezes: escreve WAVE daqui a pouco para verificar.', 'No pagues dos veces: escribe WAVE en unos minutos para comprobar.', 'لا تدفع مرتين: أرسل WAVE بعد دقائق للتحقق.']),
    t(lang, ['Le détail et le reçu sont dans ton compte.', 'Details and receipt are in your account.', 'Os detalhes e o recibo estão na tua conta.', 'El detalle y el recibo están en tu cuenta.', 'التفاصيل والإيصال في حسابك.']),
  );
}

/* ---------- Bannières (cahier, page 4) : une fois par module, jamais en mode léger ---------- */

export const BANNERS: Record<string, string> = {
  welcome: '/wa/accueil.jpg', formalization: '/wa/creer.jpg', business: '/wa/gerer.jpg', legal: '/wa/securiser.jpg', funding: '/wa/developper.jpg',
};
/** Les images portent un titre français : elles ne partent que pour les conversations en français. */
export function bannerToSend(screen: string | null, lang: WaLang, light: boolean, seen: string): { key: string; path: string; seen: string } | null {
  if (!screen || light || lang !== 'fr' || !BANNERS[screen]) return null;
  const code = screen[0]!;
  if (seen.includes(code)) return null;
  return { key: screen, path: BANNERS[screen]!, seen: `${seen}${code}`.slice(0, 20) };
}
