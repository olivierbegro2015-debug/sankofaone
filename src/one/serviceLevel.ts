// Real service level per country (cahier additionnel § Country Packs): Information, Accompagnement, Exécution.
// Browser-safe and deterministic. « Exécution » means the Sankofa team files the dossier itself; it never
// means an automated filing with the authority, which stays blocked without a signed agreement.
import { countryCapability } from './countryCapability';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';
import { addTranslations } from './appI18n';
import { autoActsCountry } from './nationalLaw';
import { globalActsCountry } from './globalLaw';

export const SERVICE_LEVEL_VERSION = '2026-11-20';
export type ServiceTier = 'EXECUTION' | 'ACCOMPAGNEMENT' | 'INFORMATION';

/** National creation lists still missing an official online source (checked 2026-11). */
export const INCOMPLETE_LISTS = new Set(['SD', 'LY', 'DZ', 'BW', 'ER']);

export type ServiceLevelInfo = { tier: ServiceTier; label: string; summary: string; does: string[]; doesNot: string[] };

export function serviceLevel(code: string): ServiceLevelInfo {
  const cap = countryCapability(code);
  const listed = Boolean(NATIONAL_DOCUMENTS[code.toUpperCase()]) && !INCOMPLETE_LISTS.has(code.toUpperCase());
  // Owner rule (20 nov. 2026): every country with a confirmed authority and an official list gets the same service as
  // Côte d'Ivoire, built on OHADA + national texts (OHADA states) or on national law only (other states).
  if (cap?.level === 'PILOT' || (cap?.authorityConfirmed && listed)) {
    const acts = cap.level === 'PILOT' || autoActsCountry(code) || globalActsCountry(code);
    return {
      tier: 'EXECUTION', label: 'Exécution',
      summary: 'Sankofa One prépare ton dossier et le dépose pour toi, soit en dossier physique, soit par la voie numérique.',
      does: [...(acts ? ['Statuts et documents de création préparés'] : []), 'Liste officielle des pièces du pays', 'Contrôle par l’équipe avant dépôt', 'Dépôt accompagné selon les règles du pays', 'Documents officiels enregistrés dans ton coffre', 'Simulateur et assistant IA dans ta langue', ...(acts && cap.level !== 'PILOT' ? ['Actes juridiques locaux générés automatiquement'] : [])],
      doesNot: [],
    };
  }
  return {
    tier: 'INFORMATION', label: 'Information',
    summary: 'Sankofa One t’informe sur les démarches ; la liste nationale des pièces reste à compléter.',
    // Exigence multipays (20 nov. 2026, accord d'Olivier) : aucune promesse de préparation ni de dépôt à ce niveau.
    does: ['Démarches et organisme compétent', 'Simulateur et assistant IA dans ta langue'],
    doesNot: ['Pas de préparation de dossier national', 'Pas de dépôt par Sankofa One pour l’instant'],
  };
}

/** Server and screens share this rule: a new creation dossier is prepared only where Sankofa prepares and files (not « Information »). */
export const formalizationOffered = (code: string): boolean => serviceLevel(code).tier !== 'INFORMATION';
export const GUIDE_ONLY_MESSAGE = 'Dans ce pays, SANKOFA ONE t’indique les démarches, les pièces et l’organisme compétent. Nous ne préparons pas encore le dossier ici.';

// Curated translations so this block always follows the country's modern official language.
addTranslations({
  'Niveau de service': ['Service level', 'Nível de serviço', 'Nivel de servicio', 'مستوى الخدمة'],
  'Exécution': ['Execution', 'Execução', 'Ejecución', 'التنفيذ'],
  'Accompagnement': ['Support', 'Acompanhamento', 'Acompañamiento', 'المرافقة'],
  'Information': ['Information', 'Informação', 'Información', 'المعلومات'],
  'Sankofa One prépare ton dossier et le dépose pour toi, soit en dossier physique, soit par la voie numérique.': ['Sankofa One prepares your file and files it for you, either as a physical file or digitally.', 'A Sankofa One prepara o teu processo e entrega-o por ti, seja em processo físico, seja por via digital.', 'Sankofa One prepara tu expediente y lo presenta por ti, ya sea en papel o por vía digital.', 'يُعدّ Sankofa One ملفك ويودعه نيابةً عنك، إما ورقياً أو رقمياً.'],
  'Dépôt accompagné selon les règles du pays': ['Assisted filing following the country’s rules', 'Entrega acompanhada segundo as regras do país', 'Presentación acompañada según las normas del país', 'إيداع بمرافقة وفق قواعد البلد'],
  'Statuts et documents de création préparés': ['Articles of association and incorporation documents prepared', 'Estatutos e documentos de constituição preparados', 'Estatutos y documentos de constitución preparados', 'إعداد النظام الأساسي ووثائق التأسيس'],
  'Contrôle par l’équipe avant dépôt': ['Team review before filing', 'Verificação pela equipa antes da entrega', 'Revisión por el equipo antes de la presentación', 'مراجعة الفريق قبل الإيداع'],
  'Documents officiels enregistrés dans ton coffre': ['Official documents saved in your vault', 'Documentos oficiais guardados no teu cofre', 'Documentos oficiales guardados en tu caja fuerte', 'حفظ الوثائق الرسمية في خزنتك'],
  'Liste officielle des pièces du pays': ['Official list of the country’s documents', 'Lista oficial dos documentos do país', 'Lista oficial de documentos del país', 'القائمة الرسمية لوثائق البلد'],
  'Simulateur et assistant IA dans ta langue': ['Simulator and AI assistant in your language', 'Simulador e assistente de IA na tua língua', 'Simulador y asistente de IA en tu idioma', 'المحاكي والمساعد الذكي بلغتك'],
  'Préparation et suivi de ton dossier': ['Preparation and tracking of your file', 'Preparação e acompanhamento do teu processo', 'Preparación y seguimiento de tu expediente', 'إعداد ملفك ومتابعته'],
  'Actes juridiques locaux générés automatiquement': ['Local legal documents generated automatically', 'Atos jurídicos locais gerados automaticamente', 'Actos jurídicos locales generados automáticamente', 'وثائق قانونية محلية تُنشأ تلقائياً'],
  'Sankofa One t’informe sur les démarches ; la liste nationale des pièces reste à compléter.': ['Sankofa One informs you about the procedures; the national document list is still being completed.', 'A Sankofa One informa-te sobre os procedimentos; a lista nacional de documentos ainda está a ser completada.', 'Sankofa One te informa sobre los trámites; la lista nacional de documentos aún se está completando.', 'يُعلمك Sankofa One بالإجراءات؛ ولا تزال القائمة الوطنية للوثائق قيد الاستكمال.'],
  'Démarches et organisme compétent': ['Procedures and competent authority', 'Procedimentos e organismo competente', 'Trámites y organismo competente', 'الإجراءات والجهة المختصة'],
  'Pas de préparation de dossier national': ['No national file preparation', 'Sem preparação de processo nacional', 'Sin preparación de expediente nacional', 'لا إعداد لملف وطني'],
  'Pas de dépôt par Sankofa One pour l’instant': ['No filing by Sankofa One for now', 'Sem entrega pela Sankofa One por agora', 'Sin presentación por Sankofa One por ahora', 'لا إيداع من Sankofa One حاليًا'],
});
