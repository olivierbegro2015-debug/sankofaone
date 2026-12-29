// Textes du simulateur WhatsApp dans les cinq langues officielles. Le calcul reste celui de simulator.ts :
// seules les phrases changent, jamais le conseil rendu.
import { QUESTIONS } from './simulator';
import type { WaLang } from './whatsappTransactionCatalog';

type Row = readonly [fr: string, en: string, pt: string, es: string, ar: string];

export const WA_SIM_ROWS: readonly Row[] = [
  ['As-tu déjà une activité ?', 'Do you already have a business activity?', 'Já tens uma atividade?', '¿Ya tienes una actividad?', 'هل لديك نشاط بالفعل؟'],
  ['Oui, j’ai une activité', 'Yes, I have an activity', 'Sim, tenho uma atividade', 'Sí, tengo una actividad', 'نعم، لدي نشاط'],
  ['Non, je veux créer mon entreprise', 'No, I want to create my business', 'Não, quero criar a minha empresa', 'No, quiero crear mi empresa', 'لا، أريد إنشاء شركتي'],
  ['Mon entreprise est déjà créée', 'My business is already registered', 'A minha empresa já está criada', 'Mi empresa ya está creada', 'شركتي منشأة بالفعل'],
  ['Dans quel pays veux-tu créer ton entreprise ? Écris son nom (ex. Côte d’Ivoire) ou son code (ex. CI).', 'In which country do you want to start your business? Write its name (e.g. Côte d’Ivoire) or its code (e.g. CI).', 'Em que país queres criar a tua empresa? Escreve o nome (ex. Costa do Marfim) ou o código (ex. CI).', '¿En qué país quieres crear tu empresa? Escribe su nombre (ej. Costa de Marfil) o su código (ej. CI).', 'في أي بلد تريد إنشاء شركتك؟ اكتب اسمه (مثال: ساحل العاج) أو رمزه (مثال: CI).'],
  ['Je n’ai pas reconnu ce pays.', 'I did not recognise this country.', 'Não reconheci este país.', 'No reconocí este país.', 'لم أتعرف على هذا البلد.'],
  ['Réponds avec un chiffre de 1 à {n}.', 'Reply with a number from 1 to {n}.', 'Responde com um número de 1 a {n}.', 'Responde con un número del 1 al {n}.', 'أجب برقم من 1 إلى {n}.'],
  // Questions et réponses (mêmes textes que simulator.ts)
  ['Que fais-tu, ou que veux-tu faire ?', 'What do you do, or what do you want to do?', 'O que fazes, ou o que queres fazer?', '¿Qué haces o qué quieres hacer?', 'ماذا تعمل، أو ماذا تريد أن تعمل؟'],
  ['Commerce / Vente', 'Trade / Sales', 'Comércio / Vendas', 'Comercio / Ventas', 'تجارة / بيع'],
  ['Services', 'Services', 'Serviços', 'Servicios', 'خدمات'],
  ['Agriculture / Élevage', 'Farming / Livestock', 'Agricultura / Pecuária', 'Agricultura / Ganadería', 'زراعة / تربية مواشٍ'],
  ['Artisanat / Fabrication', 'Crafts / Manufacturing', 'Artesanato / Fabrico', 'Artesanía / Fabricación', 'حرف / صناعة'],
  ['Autre', 'Other', 'Outro', 'Otro', 'أخرى'],
  ['Tu te lances seul ou avec d’autres personnes ?', 'Are you starting alone or with other people?', 'Começas sozinho ou com outras pessoas?', '¿Empiezas solo o con otras personas?', 'هل تبدأ وحدك أم مع آخرين؟'],
  ['Seul(e)', 'Alone', 'Sozinho(a)', 'Solo(a)', 'وحدي'],
  ['Avec des associés', 'With partners', 'Com sócios', 'Con socios', 'مع شركاء'],
  ['Je ne sais pas encore', 'I don’t know yet', 'Ainda não sei', 'Aún no lo sé', 'لا أعرف بعد'],
  ['Combien d’argent as-tu pour démarrer ?', 'How much money do you have to start?', 'Quanto dinheiro tens para começar?', '¿Cuánto dinero tienes para empezar?', 'كم لديك من المال للبدء؟'],
  ['Moins de 500 000 FCFA', 'Less than 500,000 FCFA', 'Menos de 500 000 FCFA', 'Menos de 500 000 FCFA', 'أقل من 500000 فرنك'],
  ['500 000 à 2 millions FCFA', '500,000 to 2 million FCFA', '500 000 a 2 milhões FCFA', '500 000 a 2 millones FCFA', 'من 500000 إلى مليوني فرنك'],
  ['Plus de 2 millions FCFA', 'More than 2 million FCFA', 'Mais de 2 milhões FCFA', 'Más de 2 millones FCFA', 'أكثر من مليوني فرنك'],
  ['Qu’est-ce qui compte le plus pour toi ?', 'What matters most to you?', 'O que é mais importante para ti?', '¿Qué es lo más importante para ti?', 'ما الأهم بالنسبة إليك؟'],
  ['Démarrer simplement', 'Starting simply', 'Começar de forma simples', 'Empezar de forma sencilla', 'البدء ببساطة'],
  ['Protéger mes biens personnels', 'Protecting my personal assets', 'Proteger os meus bens pessoais', 'Proteger mis bienes personales', 'حماية أملاكي الشخصية'],
  ['Grandir avec des associés', 'Growing with partners', 'Crescer com sócios', 'Crecer con socios', 'النمو مع شركاء'],
  ['Faire entrer des investisseurs', 'Bringing in investors', 'Atrair investidores', 'Atraer inversores', 'استقطاب مستثمرين'],
  // Raisons du conseil (mêmes textes que simulate())
  ['Tu veux accueillir des investisseurs : la SAS offre des statuts souples (AUSCGIE).', 'You want to bring in investors: the SAS offers flexible articles (AUSCGIE).', 'Queres receber investidores: a SAS oferece estatutos flexíveis (AUSCGIE).', 'Quieres recibir inversores: la SAS ofrece estatutos flexibles (AUSCGIE).', 'تريد استقبال مستثمرين: شركة SAS تتيح نظاماً أساسياً مرناً (AUSCGIE).'],
  ['La responsabilité est limitée à tes apports.', 'Your liability is limited to your contributions.', 'A responsabilidade é limitada às tuas entradas.', 'La responsabilidad se limita a tus aportaciones.', 'مسؤوليتك محدودة بقيمة حصصك.'],
  ['Seul(e) et pour démarrer simplement : l’entreprise individuelle est la plus légère.', 'Alone and starting simply: a sole proprietorship is the lightest option.', 'Sozinho e para começar de forma simples: a empresa individual é a mais leve.', 'Solo y para empezar sencillo: la empresa individual es la más ligera.', 'وحدك ولبدء بسيط: المؤسسة الفردية هي الأخف.'],
  ['Attention : tes biens personnels ne sont pas séparés.', 'Careful: your personal assets are not separated.', 'Atenção: os teus bens pessoais não ficam separados.', 'Atención: tus bienes personales no quedan separados.', 'انتبه: أملاكك الشخصية غير مفصولة.'],
  ['Tu es seul(e) aujourd’hui : une société à associé unique suffit pour commencer.', 'You are alone today: a single-shareholder company is enough to start.', 'Hoje estás sozinho: uma sociedade com um único sócio basta para começar.', 'Hoy estás solo: una sociedad de un solo socio basta para empezar.', 'أنت وحدك اليوم: شركة بشريك واحد تكفي للبدء.'],
  ['La SASU accueille facilement de futurs associés sans changer de forme.', 'The SASU easily welcomes future partners without changing legal form.', 'A SASU acolhe facilmente futuros sócios sem mudar de forma.', 'La SASU acoge fácilmente futuros socios sin cambiar de forma.', 'تستقبل SASU شركاء مستقبليين بسهولة دون تغيير الشكل القانوني.'],
  ['À plusieurs : la SARL est la forme la plus utilisée dans l’espace OHADA.', 'Several people: the SARL is the most common form in the OHADA area.', 'Várias pessoas: a SARL é a forma mais usada no espaço OHADA.', 'Varias personas: la SARL es la forma más usada en el espacio OHADA.', 'لعدة أشخاص: SARL هو الشكل الأكثر استعمالاً في منطقة OHADA.'],
  ['Chaque associé n’est engagé qu’à hauteur de ses apports.', 'Each partner is only liable up to their contributions.', 'Cada sócio só responde até ao valor das suas entradas.', 'Cada socio solo responde hasta el valor de sus aportaciones.', 'لا يلتزم كل شريك إلا بقدر حصته.'],
  ['Tu veux protéger ton patrimoine : la SARL unipersonnelle limite ta responsabilité.', 'You want to protect your assets: the single-member SARL limits your liability.', 'Queres proteger o teu património: a SARL unipessoal limita a tua responsabilidade.', 'Quieres proteger tu patrimonio: la SARL unipersonal limita tu responsabilidad.', 'تريد حماية أملاكك: SARL ذات الشريك الواحد تحدّ من مسؤوليتك.'],
  ['Tu restes seul(e) maître de ton entreprise.', 'You remain the only one in charge of your business.', 'Continuas a ser o único dono da tua empresa.', 'Sigues siendo el único dueño de tu empresa.', 'تبقى المتحكم الوحيد في شركتك.'],
  ['Si tu as finalement des associés, choisis plutôt la forme proposée en second : nous te le redemanderons avant de préparer le dossier.', 'If you end up with partners, choose the second form instead: we will ask you again before preparing your file.', 'Se afinal tiveres sócios, escolhe antes a segunda forma: voltaremos a perguntar antes de preparar o processo.', 'Si al final tienes socios, elige la segunda forma: te lo preguntaremos de nuevo antes de preparar el expediente.', 'إذا انضم إليك شركاء، فاختر الشكل الثاني: سنسألك مجدداً قبل إعداد الملف.'],
  ['Tu ne sais pas encore si tu seras seul(e) : une forme évolutive te laisse le choix plus tard.', 'You don’t know yet if you will be alone: a flexible form lets you decide later.', 'Ainda não sabes se estarás sozinho: uma forma evolutiva deixa-te decidir depois.', 'Aún no sabes si estarás solo: una forma flexible te deja decidir más tarde.', 'لا تعرف بعد إن كنت ستكون وحدك: الشكل المرن يترك لك الخيار لاحقاً.'],
  ['Agriculture / élevage : une société coopérative (OHADA) peut aussi être étudiée.', 'Farming / livestock: a cooperative company (OHADA) can also be considered.', 'Agricultura / pecuária: também se pode estudar uma sociedade cooperativa (OHADA).', 'Agricultura / ganadería: también se puede estudiar una sociedad cooperativa (OHADA).', 'الزراعة وتربية المواشي: يمكن أيضاً دراسة شركة تعاونية (OHADA).'],
  ['Le budget seul ne fixe ni la forme ni le capital : il sera confirmé avec toi.', 'Budget alone does not set the legal form or capital: we will confirm it with you.', 'O orçamento sozinho não define a forma nem o capital: será confirmado contigo.', 'El presupuesto solo no fija la forma ni el capital: lo confirmaremos contigo.', 'الميزانية وحدها لا تحدد الشكل ولا رأس المال: سنؤكدها معك.'],
  ['Ton pays ou ton activité demande une vérification complémentaire par un juriste.', 'Your country or activity needs an extra check by a legal expert.', 'O teu país ou atividade exige uma verificação adicional por um jurista.', 'Tu país o actividad requiere una verificación adicional de un jurista.', 'بلدك أو نشاطك يتطلب تحققاً إضافياً من قانوني.'],
  // Résultat
  ['Forme conseillée pour {name} : {form}', 'Recommended form for {name}: {form}', 'Forma aconselhada para {name}: {form}', 'Forma recomendada para {name}: {form}', 'الشكل الموصى به في {name}: {form}'],
  ['(autre choix : {form})', '(other option: {form})', '(outra opção: {form})', '(otra opción: {form})', '(خيار آخر: {form})'],
  ['Tu exerces déjà : ce pré-diagnostic t’oriente vers la formalisation de ton activité ; il ne fixe pas seul ta situation légale.', 'You already trade: this pre-diagnosis guides you towards formalising your activity; it does not settle your legal situation on its own.', 'Já exerces: este pré-diagnóstico orienta-te para a formalização da atividade; não define sozinho a tua situação legal.', 'Ya ejerces: este prediagnóstico te orienta hacia la formalización de tu actividad; no fija por sí solo tu situación legal.', 'أنت تمارس نشاطك بالفعل: هذا التشخيص الأولي يوجهك نحو تقنينه، ولا يحدد وحده وضعك القانوني.'],
  ['Un juriste vérifiera ce choix avant toute démarche.', 'A legal expert will check this choice before any procedure.', 'Um jurista verificará esta escolha antes de qualquer diligência.', 'Un jurista revisará esta elección antes de cualquier trámite.', 'سيتحقق قانوني من هذا الاختيار قبل أي إجراء.'],
  ['Pré-diagnostic indicatif, non opposable, pas un conseil juridique (règles {version}).', 'Indicative pre-diagnosis, not binding, not legal advice (rules {version}).', 'Pré-diagnóstico indicativo, não vinculativo, não é aconselhamento jurídico (regras {version}).', 'Prediagnóstico indicativo, no vinculante, no es asesoramiento jurídico (reglas {version}).', 'تشخيص أولي استرشادي غير ملزم وليس استشارة قانونية (القواعد {version}).'],
  ['{name} n’applique pas le droit OHADA.', '{name} does not apply OHADA law.', '{name} não aplica o direito OHADA.', '{name} no aplica el derecho OHADA.', '{name} لا يطبق قانون OHADA.'],
  ['Formes prévues par le droit du pays : {list}.', 'Forms provided by the country’s law: {list}.', 'Formas previstas pela lei do país: {list}.', 'Formas previstas por la ley del país: {list}.', 'الأشكال المنصوص عليها في قانون البلد: {list}.'],
  ['Les formes de société relèvent du droit national.', 'Company forms are set by national law.', 'As formas societárias dependem do direito nacional.', 'Las formas de sociedad dependen del derecho nacional.', 'أشكال الشركات يحددها القانون الوطني.'],
  ['Un conseiller vérifie ton projet avant toute recommandation. Écris ASSISTANCE pour lui parler.', 'An adviser checks your project before any recommendation. Send ASSISTANCE to talk to them.', 'Um conselheiro verifica o teu projeto antes de qualquer recomendação. Envia ASSISTANCE para falar com ele.', 'Un asesor revisa tu proyecto antes de cualquier recomendación. Envía ASSISTANCE para hablar con él.', 'يراجع مستشار مشروعك قبل أي توصية. أرسل ASSISTANCE للتحدث إليه.'],
  ['Continue en ligne : {url}', 'Continue online: {url}', 'Continua online: {url}', 'Continúa en línea: {url}', 'تابع عبر الإنترنت: {url}'],
  ['Écris MENU pour revenir au menu.', 'Send MENU to go back to the menu.', 'Envia MENU para voltar ao menu.', 'Envía MENU para volver al menú.', 'أرسل MENU للعودة إلى القائمة.'],
  ['Ajoute ton entreprise dans ton espace SANKOFA ONE{link}. L’équipe vérifie ton RCCM ou ton certificat avant de confirmer ton entreprise. Ne m’envoie pas ta pièce ici.', 'Add your business in your SANKOFA ONE space{link}. The team checks your registration certificate before confirming your business. Do not send your document here.', 'Adiciona a tua empresa no teu espaço SANKOFA ONE{link}. A equipa verifica o teu registo comercial ou certificado antes de confirmar a empresa. Não me envies o documento aqui.', 'Añade tu empresa en tu espacio SANKOFA ONE{link}. El equipo verifica tu registro mercantil o certificado antes de confirmar tu empresa. No me envíes el documento aquí.', 'أضف شركتك في فضائك على SANKOFA ONE{link}. يتحقق الفريق من سجلك التجاري أو شهادتك قبل تأكيد شركتك. لا ترسل وثيقتك هنا.'],
];

const INDEX = new Map(WA_SIM_ROWS.map(r => [r[0], r]));
const COLUMN: Record<WaLang, number> = { fr: 0, en: 1, pt: 2, es: 3, ar: 4 };

export function simText(fr: string, lang: WaLang, vars: Record<string, string> = {}): string {
  const text = INDEX.get(fr)?.[COLUMN[lang]] ?? fr;
  return text.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '');
}

/** Phrases fixes du simulateur, pour préparer les traductions traditionnelles. */
export function simulatorSources(lang: WaLang): string[] {
  const rows = WA_SIM_ROWS.filter(r => !r[0].includes('{')).map(r => simText(r[0], lang));
  const questions = QUESTIONS.filter(q => q.id !== 'country').flatMap((q, i) => [`Question ${i + 2}/5 — ${simText(q.q, lang)}`]);
  return [...rows, ...questions];
}
