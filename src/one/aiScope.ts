// What the AI assistant does and does not do, shown on /assistant-ia. Every line must stay true to the code:
// AI reads and proposes (identity OCR, proof OCR re-checked by staff, contract review without verdict),
// acts only through confirmed actions, never approves, files, signs, pays or issues official documents.
export const AI_DOES: readonly string[] = [
  'Il répond à tes questions sur ton entreprise, à l’écrit ou à la voix.',
  'Il utilise la langue officielle de ton pays. Certaines langues locales sont proposées en version pilote.',
  'Il t’explique les étapes et les papiers demandés dans ton pays.',
  'Il lit ta pièce d’identité et te propose les informations. Tu les vérifies avant de les garder.',
  'Il relit un contrat et te montre les points à surveiller.',
  'Il peut remplir un formulaire pour toi. Rien n’est envoyé sans ton accord.',
  'Il lit les papiers officiels que tu ajoutes. L’équipe vérifie ensuite chaque lecture.',
  'Il suit les nouvelles lois et les impôts de ton pays, à partir des sites officiels.',
];
export const AI_DOES_NOT: readonly string[] = [
  'Il ne décide pas à ta place.',
  'Il ne valide pas ton dossier et ne dépose rien seul à l’administration.',
  'Il ne délivre aucun document officiel (RCCM, numéro fiscal…) et n’en invente jamais.',
  'Il ne dit pas qu’un contrat est bon ou valable. Ce n’est pas l’avis d’un avocat.',
  'Il ne signe rien et ne paie rien à ta place.',
  'Il ne vérifie pas ton identité : il lit seulement ta pièce.',
  'Il n’applique pas les règles d’un autre pays au tien.',
  'Il n’imite aucune voix inventée.',
];
export const AI_GOOD_TO_KNOW: readonly string[] = [
  'Les prix et la forme d’entreprise conseillée viennent de règles fixes, pas de l’IA : tout le monde a le même résultat.',
  'L’IA peut se tromper. Vérifie toujours les informations importantes.',
  'Pour une décision importante, parle à un professionnel : avocat, notaire ou expert-comptable.',
];
