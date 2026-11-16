// Correctif UX, étape F (mobile, langues, accessibilité) : textes en EN / PT / ES / AR.
import { addTranslations } from './appI18n';

addTranslations({
  'Ton lien de parrainage': ['Your referral link', 'O teu link de convite', 'Tu enlace de invitación', 'رابط الإحالة الخاص بك'],
  'Enregistrement impossible. Réessaie.': ['Could not save. Try again.', 'Não foi possível guardar. Tenta de novo.', 'No se pudo guardar. Inténtalo de nuevo.', 'تعذّر الحفظ. حاول مرة أخرى.'],
  'Sélectionne et copie le lien.': ['Select and copy the link.', 'Seleciona e copia o link.', 'Selecciona y copia el enlace.', 'حدّد الرابط وانسخه.'],
  'Aucun abonnement en cours': ['No current subscription', 'Nenhuma assinatura em curso', 'Ninguna suscripción en curso', 'لا يوجد اشتراك حالي'],
  'dossier': ['file', 'processo', 'expediente', 'ملف'],
  'dossiers': ['files', 'processos', 'expedientes', 'ملفات'],
});
