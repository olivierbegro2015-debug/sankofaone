// Correctif UX, étape B (navigation, choix de départ, profil, Dossier express) : textes en EN / PT / ES / AR.
import { addTranslations } from './appI18n';

addTranslations({
  'Quelques informations suffisent pour commencer. Ton profil est enregistré quand tu confirmes.': ['A few details are enough to start. Your profile is saved when you confirm.', 'Bastam algumas informações para começar. O teu perfil é guardado quando confirmas.', 'Bastan unos pocos datos para empezar. Tu perfil se guarda cuando confirmas.', 'تكفي بعض المعلومات للبدء. يُحفظ ملفك عندما تؤكد.'],
  'Tes changements ne sont pas encore enregistrés. Tu quittes quand même ?': ['Your changes are not saved yet. Leave anyway?', 'As tuas alterações ainda não estão guardadas. Sais mesmo assim?', 'Tus cambios todavía no están guardados. ¿Sales de todos modos?', 'لم تُحفظ تغييراتك بعد. هل تغادر رغم ذلك؟'],
  'Cette forme n’est pas proposée dans ce pays. Nous avons choisi « Société, seul associé (SARLU) » : tu peux la changer.': ['This form is not offered in this country. We chose “Company, single partner (SARLU)”: you can change it.', 'Esta forma não é proposta neste país. Escolhemos «Sociedade, um só sócio (SARLU)»: podes mudá-la.', 'Esta forma no se ofrece en este país. Elegimos «Sociedad, un solo socio (SARLU)»: puedes cambiarla.', 'هذا الشكل غير متاح في هذا البلد. اخترنا «شركة بشريك واحد (SARLU)»: يمكنك تغييره.'],
  'Ça n’a pas marché. Réessaie.': ['That did not work. Try again.', 'Não funcionou. Tenta de novo.', 'No funcionó. Inténtalo de nuevo.', 'لم ينجح ذلك. حاول مرة أخرى.'],
  'Création impossible.': ['Could not create it.', 'Criação impossível.', 'No se pudo crear.', 'تعذّر الإنشاء.'],
});
