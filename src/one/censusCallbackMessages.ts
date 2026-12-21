import type { WaLang } from './whatsappTransactionCatalog';
// Fixed, deterministic translations shared by the web screen and WhatsApp.
export const CALLBACK_TRANSLATIONS: Record<string, [string, string, string, string]> = {
  'Si un conseiller du guichet doit te rappeler, acceptes-tu d’être rappelé sur ce numéro WhatsApp ?\n1 · Oui\n2 · Non': [
    'If a desk adviser needs to call you back, do you agree to be called on this WhatsApp number?\n1 · Yes\n2 · No',
    'Se um conselheiro do balcão precisar de te ligar, aceitas receber a chamada neste número WhatsApp?\n1 · Sim\n2 · Não',
    'Si un asesor de la ventanilla necesita llamarte, ¿aceptas recibir la llamada en este número de WhatsApp?\n1 · Sí\n2 · No',
    'إذا احتاج مستشار الشباك إلى الاتصال بك، هل توافق على تلقي الاتصال على رقم واتساب هذا؟\n1 · نعم\n2 · لا'],
  'Veux-tu recevoir jusqu’à 3 rappels pour avancer ? 1 · Oui  2 · Non': ['Would you like up to 3 reminders to move forward? 1 · Yes  2 · No', 'Queres receber até 3 lembretes para avançar? 1 · Sim  2 · Não', '¿Quieres recibir hasta 3 recordatorios para avanzar? 1 · Sí  2 · No', 'هل تريد تلقي ما يصل إلى 3 تذكيرات للتقدم؟ 1 · نعم  2 · لا'],
  'Réponds 1 (oui) ou 2 (non).': ['Reply 1 (yes) or 2 (no).', 'Responde 1 (sim) ou 2 (não).', 'Responde 1 (sí) o 2 (no).', 'أجب 1 (نعم) أو 2 (لا).'],
  'Pour qu’un conseiller te rappelle, accepte que le guichet voie ta fiche.': ['For an adviser to call you back, agree to let the desk see your record.', 'Para um conselheiro te ligar, aceita que o balcão veja a tua ficha.', 'Para que un asesor te llame, acepta que la ventanilla vea tu ficha.', 'لكي يتصل بك مستشار، وافق على أن يطّلع الشباك على ملفك.'],
  'Conseiller': ['Adviser', 'Conselheiro', 'Asesor', 'المستشار'],
  'Non attribué': ['Unassigned', 'Não atribuído', 'Sin asignar', 'غير مسند'],
  'À traiter avant': ['Handle by', 'Tratar antes de', 'Tratar antes de', 'يجب المعالجة قبل'],
  '24 heures après la création du rappel': ['24 hours after the callback task is created', '24 horas após a criação da tarefa de chamada', '24 horas después de crear la tarea de llamada', '24 ساعة بعد إنشاء مهمة الاتصال'],
  'Attribuer le rappel': ['Assign callback', 'Atribuir chamada', 'Asignar llamada', 'إسناد مهمة الاتصال'],
  'Choisis un conseiller.': ['Choose an adviser.', 'Escolhe um conselheiro.', 'Elige un asesor.', 'اختر مستشارًا.'],
  'Choisis un conseiller actif du guichet.': ['Choose an active desk adviser.', 'Escolhe um conselheiro ativo do balcão.', 'Elige un asesor activo de la ventanilla.', 'اختر مستشارًا نشطًا في الشباك.'],
  'Rappel PNRI : numéro de téléphone, accord séparé daté, conseiller attribué et dates de traitement': ['PNRI callback: phone number, separately dated consent, assigned adviser and handling dates', 'Chamada PNRI: número de telefone, consentimento separado datado, conselheiro atribuído e datas de tratamento', 'Llamada PNRI: número de teléfono, consentimiento separado fechado, asesor asignado y fechas de tratamiento', 'اتصال PNRI: رقم الهاتف وموافقة منفصلة مؤرخة والمستشار المكلف وتواريخ المعالجة'],
  'Permettre au conseiller de préciser les réponses inconnues et de traiter le rappel sous 24 heures': ['Let the adviser clarify unknown answers and handle the callback within 24 hours', 'Permitir ao conselheiro esclarecer respostas desconhecidas e tratar a chamada em 24 horas', 'Permitir al asesor aclarar respuestas desconocidas y tratar la llamada en 24 horas', 'تمكين المستشار من توضيح الإجابات غير المعروفة ومعالجة الاتصال خلال 24 ساعة'],
  'Dans ta fiche de recensement ; le numéro et son accord sont effacés si tu retires cet accord en mettant à jour ta fiche, ou si ta fiche est supprimée. Les messages WhatsApp suivent leur durée propre de 90 jours.': ['In your census record; the number and its consent are erased if you withdraw that consent by updating your record, or if your record is deleted. WhatsApp messages have their own 90-day retention.', 'Na tua ficha de recenseamento; o número e o consentimento são apagados se retirares esse consentimento ao atualizar a ficha, ou se a ficha for apagada. As mensagens WhatsApp têm a sua própria conservação de 90 dias.', 'En tu ficha de censo; el número y su consentimiento se borran si retiras ese consentimiento al actualizar tu ficha, o si se elimina la ficha. Los mensajes de WhatsApp tienen su propia conservación de 90 días.', 'في ملف إحصائك؛ يُحذف الرقم وموافقته إذا سحبت هذه الموافقة بتحديث ملفك أو إذا حُذف الملف. تخضع رسائل واتساب لفترة احتفاظ خاصة بها مدتها 90 يومًا.'],
};
export function localizeCallbackText(text: string, lang: WaLang): string {
  if (lang === 'fr') return text;
  const index = { en: 0, pt: 1, es: 2, ar: 3 }[lang];
  for (const [source, translations] of Object.entries(CALLBACK_TRANSLATIONS)) text = text.split(source).join(translations[index] ?? source);
  return text;
}
