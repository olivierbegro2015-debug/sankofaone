// Activity e-mails sent to clients (browser-safe, deterministic). Two transactional messages only:
// « dossier received » when a formalization is sent for review, and « appointment reminder » before a confirmed
// expert appointment. Each client can switch each one off; the wording follows the company's official language.
import type { UiLang } from '../i18n';

export const ACTIVITY_EMAILS_VERSION = 'ACTIVITY-EMAILS-2026-11-12';
export type EmailKind = 'dossier_received' | 'appointment_reminder' | 'action_reminder' | 'security_alert';
export const EMAIL_KINDS: readonly EmailKind[] = ['dossier_received', 'appointment_reminder', 'action_reminder'];
export const EMAIL_KIND_LABEL: Record<EmailKind, { label: string; detail: string }> = {
  dossier_received: { label: 'Dossier reçu', detail: 'Un e-mail quand ton dossier de création est bien reçu par l’équipe.' },
  appointment_reminder: { label: 'Rappel de rendez-vous', detail: 'Un e-mail la veille de ton rendez-vous confirmé avec un expert.' },
  action_reminder: { label: 'Relances', detail: 'Un e-mail quand une étape de ton dossier t’attend (pièces, signature, certificat, abonnement).' },
  security_alert: { label: 'Alerte de connexion', detail: 'Toujours envoyé : une connexion depuis un nouvel appareil ou un nouveau pays.' },
};
export const isEmailKind = (v: unknown): v is EmailKind => typeof v === 'string' && (EMAIL_KINDS as readonly string[]).includes(v);

/** Every activity e-mail is on by default: it answers an action of the client. A saved choice wins. */
export function emailEnabled(prefs: Partial<Record<EmailKind, boolean>>, kind: EmailKind): boolean {
  if (kind === 'security_alert') return true; // security alerts cannot be switched off
  return prefs[kind] ?? true;
}

/** Reminder window: sent once when the confirmed appointment starts in more than 1 h and at most 24 h. */
export const REMINDER_HOURS = 24;
export const REMINDER_MIN_HOURS = 1;
export function reminderDue(appt: { status: string; scheduled_at: string | null }, nowMs: number): boolean {
  if (appt.status !== 'CONFIRMED' || !appt.scheduled_at) return false;
  const t = Date.parse(appt.scheduled_at);
  if (!Number.isFinite(t)) return false;
  const left = t - nowMs;
  return left > REMINDER_MIN_HOURS * 3600_000 && left <= REMINDER_HOURS * 3600_000;
}
/** A new time after rescheduling gives a new key, so the client is reminded of the new time once. */
export const reminderKey = (appointmentId: string, scheduledAt: string) => `appointment_reminder:${appointmentId}:${scheduledAt}`.slice(0, 200);
export const receivedKey = (recordId: string, revision: number | string) => `dossier_received:${recordId}:${revision}`.slice(0, 200);

/** Addresses we never write to: empty, malformed, or the reserved addresses of WhatsApp-only accounts. */
export function deliverableEmail(email: string | null | undefined, reservedDomain: string): boolean {
  if (!email) return false;
  const e = email.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && !e.endsWith(`@${reservedDomain}`);
}

const LOCALE: Record<UiLang, string> = { fr: 'fr-FR', en: 'en-GB', pt: 'pt-PT', es: 'es-ES', ar: 'ar' };
/** Appointment time written in UTC with its zone, so it is never ambiguous across countries. */
export function formatWhen(iso: string, lang: UiLang): string {
  return new Intl.DateTimeFormat(LOCALE[lang], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'UTC', timeZoneName: 'short' }).format(new Date(iso));
}

const MODE: Record<string, Record<UiLang, string>> = {
  visio: { fr: 'Visioconférence', en: 'Video call', pt: 'Videochamada', es: 'Videollamada', ar: 'مكالمة فيديو' },
  telephone: { fr: 'Téléphone', en: 'Phone', pt: 'Telefone', es: 'Teléfono', ar: 'هاتف' },
  presentiel: { fr: 'Au cabinet', en: 'At the office', pt: 'No escritório', es: 'En el despacho', ar: 'في المكتب' },
};
export const modeLabel = (mode: string, lang: UiLang) => MODE[mode]?.[lang] ?? mode;

type Copy = { subject: string; preview: string; heading: string; lines: string[]; cta: string; footer: string };
const FOOTER: Record<UiLang, string> = {
  fr: 'Tu reçois ce message parce que tu utilises SANKOFA ONE. Tu peux couper ces e-mails dans Paramètres → Compte.',
  en: 'You are receiving this because you use SANKOFA ONE. You can turn these e-mails off in Settings → Account.',
  pt: 'Recebes esta mensagem porque usas o SANKOFA ONE. Podes desativar estes e-mails em Definições → Conta.',
  es: 'Recibes este mensaje porque usas SANKOFA ONE. Puedes desactivar estos correos en Ajustes → Cuenta.',
  ar: 'تصلك هذه الرسالة لأنك تستخدم سانكوفا وان. يمكنك إيقاف هذه الرسائل من الإعدادات ← الحساب.',
};

/** Texts with {company}, {dossier}, {when}, {mode}, {topic} placeholders. No official status is ever claimed. */
export const EMAIL_COPY: Record<EmailKind, Record<UiLang, Copy>> = {
  dossier_received: {
    fr: { subject: 'Ton dossier « {dossier} » est bien reçu', preview: 'L’équipe SANKOFA ONE a reçu ton dossier.', heading: 'Ton dossier est bien reçu', lines: ['Bonjour,', 'Nous avons bien reçu le dossier « {dossier} » de {company}. L’équipe le vérifie maintenant.', 'Ce message confirme seulement la réception : ce n’est ni une validation, ni un dépôt auprès de l’administration. Nous te prévenons à chaque étape.'], cta: 'Suivre mon dossier', footer: FOOTER.fr },
    en: { subject: 'Your file “{dossier}” has been received', preview: 'The SANKOFA ONE team has received your file.', heading: 'Your file has been received', lines: ['Hello,', 'We have received the file “{dossier}” for {company}. The team is now checking it.', 'This message only confirms receipt: it is neither an approval nor a filing with the authorities. We will keep you informed at every step.'], cta: 'Track my file', footer: FOOTER.en },
    pt: { subject: 'O teu processo «{dossier}» foi recebido', preview: 'A equipa SANKOFA ONE recebeu o teu processo.', heading: 'O teu processo foi recebido', lines: ['Olá,', 'Recebemos o processo «{dossier}» de {company}. A equipa está agora a verificá-lo.', 'Esta mensagem confirma apenas a receção: não é uma validação nem um depósito junto da administração. Avisamos-te em cada etapa.'], cta: 'Acompanhar o meu processo', footer: FOOTER.pt },
    es: { subject: 'Tu expediente «{dossier}» se ha recibido', preview: 'El equipo de SANKOFA ONE ha recibido tu expediente.', heading: 'Tu expediente se ha recibido', lines: ['Hola:', 'Hemos recibido el expediente «{dossier}» de {company}. El equipo lo está revisando.', 'Este mensaje solo confirma la recepción: no es una validación ni una presentación ante la administración. Te avisaremos en cada etapa.'], cta: 'Seguir mi expediente', footer: FOOTER.es },
    ar: { subject: 'تم استلام ملفك «{dossier}»', preview: 'استلم فريق سانكوفا وان ملفك.', heading: 'تم استلام ملفك', lines: ['مرحبًا،', 'استلمنا ملف «{dossier}» الخاص بـ {company}. يقوم الفريق الآن بمراجعته.', 'تؤكد هذه الرسالة الاستلام فقط: ليست موافقة ولا إيداعًا لدى الإدارة. سنُعلمك في كل مرحلة.'], cta: 'متابعة ملفي', footer: FOOTER.ar },
  },
  appointment_reminder: {
    fr: { subject: 'Rappel : ton rendez-vous avec un expert', preview: 'Ton rendez-vous est prévu {when}.', heading: 'Ton rendez-vous approche', lines: ['Bonjour,', 'Petit rappel : ton rendez-vous avec un expert pour {company} est prévu le {when}.', 'Mode : {mode}. Sujet : {topic}.', 'Prépare les documents utiles. Si tu as un empêchement, préviens l’expert depuis ton espace.'], cta: 'Voir mon rendez-vous', footer: FOOTER.fr },
    en: { subject: 'Reminder: your appointment with an expert', preview: 'Your appointment is scheduled for {when}.', heading: 'Your appointment is coming up', lines: ['Hello,', 'A quick reminder: your appointment with an expert for {company} is scheduled for {when}.', 'Format: {mode}. Topic: {topic}.', 'Have the useful documents ready. If you cannot attend, let the expert know from your space.'], cta: 'See my appointment', footer: FOOTER.en },
    pt: { subject: 'Lembrete: a tua reunião com um especialista', preview: 'A tua reunião está marcada para {when}.', heading: 'A tua reunião está a chegar', lines: ['Olá,', 'Um pequeno lembrete: a tua reunião com um especialista para {company} está marcada para {when}.', 'Modalidade: {mode}. Assunto: {topic}.', 'Prepara os documentos úteis. Se tiveres um impedimento, avisa o especialista a partir do teu espaço.'], cta: 'Ver a minha reunião', footer: FOOTER.pt },
    es: { subject: 'Recordatorio: tu cita con un experto', preview: 'Tu cita está prevista para el {when}.', heading: 'Tu cita se acerca', lines: ['Hola:', 'Un breve recordatorio: tu cita con un experto para {company} está prevista para el {when}.', 'Modalidad: {mode}. Tema: {topic}.', 'Prepara los documentos útiles. Si no puedes asistir, avisa al experto desde tu espacio.'], cta: 'Ver mi cita', footer: FOOTER.es },
    ar: { subject: 'تذكير: موعدك مع خبير', preview: 'موعدك مقرر في {when}.', heading: 'موعدك يقترب', lines: ['مرحبًا،', 'تذكير سريع: موعدك مع خبير لصالح {company} مقرر في {when}.', 'الطريقة: {mode}. الموضوع: {topic}.', 'جهّز الوثائق المفيدة. إذا تعذّر عليك الحضور، أخبر الخبير من فضائك.'], cta: 'عرض موعدي', footer: FOOTER.ar },
  },
  action_reminder: {
    fr: { subject: '{title}', preview: '{body}', heading: '{title}', lines: ['Bonjour,', '{body}', 'Entreprise : {company}.'], cta: 'Ouvrir SANKOFA ONE', footer: FOOTER.fr },
    en: { subject: '{title}', preview: '{body}', heading: '{title}', lines: ['Hello,', '{body}', 'Company: {company}.'], cta: 'Open SANKOFA ONE', footer: FOOTER.en },
    pt: { subject: '{title}', preview: '{body}', heading: '{title}', lines: ['Olá,', '{body}', 'Empresa: {company}.'], cta: 'Abrir o SANKOFA ONE', footer: FOOTER.pt },
    es: { subject: '{title}', preview: '{body}', heading: '{title}', lines: ['Hola:', '{body}', 'Empresa: {company}.'], cta: 'Abrir SANKOFA ONE', footer: FOOTER.es },
    ar: { subject: '{title}', preview: '{body}', heading: '{title}', lines: ['مرحبًا،', '{body}', 'الشركة: {company}.'], cta: 'افتح سانكوفا وان', footer: FOOTER.ar },
  },
  security_alert: {
    fr: { subject: 'Nouvelle connexion à ton compte SANKOFA ONE', preview: 'Connexion depuis {device} ({place}).', heading: 'Nouvelle connexion', lines: ['Bonjour,', 'Ton compte SANKOFA ONE vient d’être ouvert depuis {device} ({place}), le {when}.', 'Si c’est toi, tu n’as rien à faire.', 'Si ce n’est pas toi, change ton mot de passe tout de suite et préviens-nous sur WhatsApp au +225 07 01 96 99 65.'], cta: 'Sécuriser mon compte', footer: 'Message de sécurité : il est toujours envoyé et ne peut pas être désactivé.' },
    en: { subject: 'New sign-in to your SANKOFA ONE account', preview: 'Sign-in from {device} ({place}).', heading: 'New sign-in', lines: ['Hello,', 'Your SANKOFA ONE account was just opened from {device} ({place}) on {when}.', 'If this was you, there is nothing to do.', 'If not, change your password right away and tell us on WhatsApp at +225 07 01 96 99 65.'], cta: 'Secure my account', footer: 'Security message: it is always sent and cannot be turned off.' },
    pt: { subject: 'Novo início de sessão na tua conta SANKOFA ONE', preview: 'Sessão iniciada a partir de {device} ({place}).', heading: 'Novo início de sessão', lines: ['Olá,', 'A tua conta SANKOFA ONE acabou de ser aberta a partir de {device} ({place}), em {when}.', 'Se foste tu, não tens nada a fazer.', 'Se não foste tu, muda já a tua palavra-passe e avisa-nos no WhatsApp: +225 07 01 96 99 65.'], cta: 'Proteger a minha conta', footer: 'Mensagem de segurança: é sempre enviada e não pode ser desativada.' },
    es: { subject: 'Nuevo inicio de sesión en tu cuenta SANKOFA ONE', preview: 'Inicio de sesión desde {device} ({place}).', heading: 'Nuevo inicio de sesión', lines: ['Hola:', 'Tu cuenta SANKOFA ONE se acaba de abrir desde {device} ({place}), el {when}.', 'Si fuiste tú, no tienes que hacer nada.', 'Si no, cambia tu contraseña ahora mismo y avísanos por WhatsApp: +225 07 01 96 99 65.'], cta: 'Proteger mi cuenta', footer: 'Mensaje de seguridad: siempre se envía y no se puede desactivar.' },
    ar: { subject: 'تسجيل دخول جديد إلى حسابك في سانكوفا وان', preview: 'تسجيل دخول من {device} ({place}).', heading: 'تسجيل دخول جديد', lines: ['مرحبًا،', 'تم فتح حسابك في سانكوفا وان للتو من {device} ({place}) بتاريخ {when}.', 'إن كنت أنت، فلا شيء عليك فعله.', 'إن لم تكن أنت، غيّر كلمة المرور فورًا وأخبرنا عبر واتساب: ‎+225 07 01 96 99 65.'], cta: 'تأمين حسابي', footer: 'رسالة أمان: تُرسل دائمًا ولا يمكن إيقافها.' },
  },
};

export type EmailVars = Partial<Record<'company' | 'dossier' | 'when' | 'mode' | 'topic' | 'device' | 'place' | 'title' | 'body', string>>;
export const fill = (s: string, v: EmailVars) => s.replace(/\{(company|dossier|when|mode|topic|device|place|title|body)\}/g, (_, k: keyof EmailVars) => (v[k] ?? '').trim() || '—');
export const asLang = (v: unknown): UiLang => (v === 'en' || v === 'pt' || v === 'es' || v === 'ar' ? v : 'fr');
