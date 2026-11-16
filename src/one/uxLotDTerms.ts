// Correctif UX, étape D (espace partenaire, guichet, back-office) : textes en EN / PT / ES / AR.
import { addTranslations } from './appI18n';

addTranslations({
  'La liste n’a pas pu être chargée. Réessaie.': ['The list could not be loaded. Try again.', 'Não foi possível carregar a lista. Tenta de novo.', 'No se pudo cargar la lista. Inténtalo de nuevo.', 'تعذّر تحميل القائمة. حاول مرة أخرى.'],
  'La liste n’a pas pu être chargée': ['The list could not be loaded', 'Não foi possível carregar a lista', 'No se pudo cargar la lista', 'تعذّر تحميل القائمة'],
  'Action impossible. Réessaie.': ['That action did not work. Try again.', 'A ação não funcionou. Tenta de novo.', 'La acción no funcionó. Inténtalo de nuevo.', 'لم ينجح الإجراء. حاول مرة أخرى.'],
  'Ton espace partenaire n’a pas pu être chargé.': ['Your partner space could not be loaded.', 'Não foi possível carregar o teu espaço de parceiro.', 'No se pudo cargar tu espacio de socio.', 'تعذّر تحميل مساحة الشريك الخاصة بك.'],
  'Réessayer': ['Try again', 'Tentar de novo', 'Reintentar', 'إعادة المحاولة'],
  'Envoi impossible.': ['Could not send.', 'Envio impossível.', 'No se pudo enviar.', 'تعذّر الإرسال.'],
  'Téléchargement impossible.': ['Could not download.', 'Download impossível.', 'No se pudo descargar.', 'تعذّر التنزيل.'],
});
