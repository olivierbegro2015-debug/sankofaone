// Correctif UX, étape C (« Mes dossiers ») : textes en EN / PT / ES / AR.
import { addTranslations } from './appI18n';

addTranslations({
  'Le QR code n’a pas pu être créé. Réessaie.': ['The QR code could not be created. Try again.', 'Não foi possível criar o código QR. Tenta de novo.', 'No se pudo crear el código QR. Inténtalo de nuevo.', 'تعذّر إنشاء رمز QR. حاول مرة أخرى.'],
  'Le téléchargement a échoué.': ['The download failed.', 'O download falhou.', 'La descarga falló.', 'فشل التنزيل.'],
  'Le document n’a pas pu être enregistré.': ['The document could not be saved.', 'Não foi possível guardar o documento.', 'No se pudo guardar el documento.', 'تعذّر حفظ المستند.'],
  'Choisis un document PDF, PNG, JPEG ou texte.': ['Choose a PDF, PNG, JPEG or text document.', 'Escolhe um documento PDF, PNG, JPEG ou texto.', 'Elige un documento PDF, PNG, JPEG o de texto.', 'اختر مستندًا بصيغة PDF أو PNG أو JPEG أو نص.'],
  'Le fichier doit contenir des données et ne pas dépasser 5 Mo.': ['The file must not be empty and must not exceed 5 MB.', 'O ficheiro não pode estar vazio nem ultrapassar 5 MB.', 'El archivo no puede estar vacío ni superar 5 MB.', 'يجب ألا يكون الملف فارغًا وألا يتجاوز 5 ميغابايت.'],
  'La vérification du document nécessite une connexion sécurisée à l’application.': ['Checking the document needs a secure connection to the app.', 'A verificação do documento precisa de uma ligação segura à aplicação.', 'La verificación del documento necesita una conexión segura a la aplicación.', 'يتطلب التحقق من المستند اتصالًا آمنًا بالتطبيق.'],
  'L’empreinte du document ne correspond pas. Le téléchargement a été interrompu.': ['The document fingerprint does not match. The download was stopped.', 'A impressão digital do documento não corresponde. O download foi interrompido.', 'La huella del documento no coincide. La descarga se detuvo.', 'بصمة المستند غير مطابقة. تم إيقاف التنزيل.'],
});
