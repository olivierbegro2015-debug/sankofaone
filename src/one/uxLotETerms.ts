// Correctif UX, étape E (connexion, codes WhatsApp, clé d'accès, Djeli, paramètres) : textes en EN / PT / ES / AR.
import { addTranslations } from './appI18n';

addTranslations({
  'Connexion impossible pour le moment. Réessaie.': ['Sign-in is not possible right now. Try again.', 'Não é possível entrar agora. Tenta de novo.', 'No se puede iniciar sesión ahora. Inténtalo de nuevo.', 'تعذّر تسجيل الدخول الآن. حاول مرة أخرى.'],
  'Une erreur est survenue. Réessaie.': ['Something went wrong. Try again.', 'Ocorreu um erro. Tenta de novo.', 'Se produjo un error. Inténtalo de nuevo.', 'حدث خطأ. حاول مرة أخرى.'],
  'Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé.': ['If an account exists for this address, a reset link has just been sent.', 'Se existir uma conta para este endereço, acabámos de enviar um link de redefinição.', 'Si existe una cuenta para esta dirección, acabamos de enviar un enlace de restablecimiento.', 'إذا كان هناك حساب لهذا العنوان، فقد أُرسل للتو رابط لإعادة التعيين.'],
  'La connexion a coupé. Vérifie ton réseau puis renvoie ta question.': ['The connection dropped. Check your network, then send your question again.', 'A ligação caiu. Verifica a tua rede e volta a enviar a tua pergunta.', 'La conexión se cortó. Revisa tu red y vuelve a enviar tu pregunta.', 'انقطع الاتصال. تحقّق من شبكتك ثم أعد إرسال سؤالك.'],
  'Export impossible. Réessaie.': ['Export did not work. Try again.', 'A exportação falhou. Tenta de novo.', 'La exportación falló. Inténtalo de nuevo.', 'تعذّر التصدير. حاول مرة أخرى.'],
  'Le profil entreprise a été créé. Il reste à constituer et vérifier les justificatifs officiels.': ['The business profile has been created. The official supporting documents still need to be gathered and checked.', 'O perfil da empresa foi criado. Falta reunir e verificar os comprovativos oficiais.', 'El perfil de la empresa se ha creado. Faltan reunir y verificar los justificantes oficiales.', 'تم إنشاء ملف الشركة. يبقى جمع الوثائق الرسمية والتحقق منها.'],
  'La création du profil a échoué.': ['Creating the profile did not work.', 'A criação do perfil falhou.', 'La creación del perfil falló.', 'تعذّر إنشاء الملف.'],
  'Le journal n’a pas pu être chargé.': ['The activity log could not be loaded.', 'Não foi possível carregar o registo.', 'No se pudo cargar el registro.', 'تعذّر تحميل السجل.'],
  'PARAMÈTRES': ['SETTINGS', 'DEFINIÇÕES', 'AJUSTES', 'الإعدادات'],
  'Pas encore ouvert dans ce pays : utilise ton e-mail.': ['Not yet open in this country: use your email.', 'Ainda não disponível neste país: usa o teu e-mail.', 'Aún no disponible en este país: usa tu correo.', 'غير متاح بعد في هذا البلد: استخدم بريدك الإلكتروني.'],
});
