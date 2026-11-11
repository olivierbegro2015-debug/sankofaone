// Real service level per country (cahier additionnel § Country Packs): Information, Accompagnement, Exécution.
// Browser-safe and deterministic. « Exécution » means the Sankofa team files the dossier itself; it never
// means an automated filing with the authority, which stays blocked without a signed agreement.
import { countryCapability } from './countryCapability';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';
import { addTranslations } from './appI18n';
import { autoActsCountry } from './nationalLaw';
import { globalActsCountry } from './globalLaw';

export const SERVICE_LEVEL_VERSION = '2026-11-08';
export type ServiceTier = 'EXECUTION' | 'ACCOMPAGNEMENT' | 'INFORMATION';

/** National creation lists still missing an official online source (checked 2026-11). */
export const INCOMPLETE_LISTS = new Set(['SD', 'LY', 'DZ', 'BW', 'ER']);

export type ServiceLevelInfo = { tier: ServiceTier; label: string; summary: string; does: string[]; doesNot: string[] };

export function serviceLevel(code: string): ServiceLevelInfo {
  const cap = countryCapability(code);
  const listed = Boolean(NATIONAL_DOCUMENTS[code.toUpperCase()]) && !INCOMPLETE_LISTS.has(code.toUpperCase());
  if (cap?.level === 'PILOT') return {
    tier: 'EXECUTION', label: 'Exécution',
    summary: 'Sankofa One prépare ton dossier et le dépose pour toi, soit en dossier physique, soit par la voie numérique.',
    does: ['Statuts et documents de création préparés', 'Contrôle par l’équipe avant dépôt', 'Dépôt automatique en ligne ou en physique', 'Documents officiels enregistrés dans ton coffre'],
    doesNot: [],
  };
  if (cap?.authorityConfirmed && listed) return {
    tier: 'ACCOMPAGNEMENT', label: 'Accompagnement',
    summary: 'Sankofa One prépare ton dossier et le dépose pour toi, soit en dossier physique, soit par la voie numérique.',
    does: ['Liste officielle des pièces du pays', 'Simulateur et assistant IA dans ta langue', 'Préparation et suivi de ton dossier', 'Dépôt automatique en ligne ou en physique', ...(autoActsCountry(code) || globalActsCountry(code) ? ['Actes juridiques locaux générés automatiquement'] : [])],
    doesNot: [],
  };
  return {
    tier: 'INFORMATION', label: 'Information',
    summary: 'Sankofa One t’informe sur les démarches ; la liste nationale des pièces reste à compléter.',
    does: ['Démarches et organisme compétent', 'Simulateur et assistant IA dans ta langue', 'Dépôt automatique en ligne ou en physique'],
    doesNot: ['Pas de préparation de dossier national'],
  };
}

// Curated translations so this block always follows the country's modern official language.
addTranslations({
  'Niveau de service': ['Service level', 'Nível de serviço', 'Nivel de servicio', 'مستوى الخدمة'],
  'Exécution': ['Execution', 'Execução', 'Ejecución', 'التنفيذ'],
  'Accompagnement': ['Support', 'Acompanhamento', 'Acompañamiento', 'المرافقة'],
  'Information': ['Information', 'Informação', 'Información', 'المعلومات'],
  'Sankofa One prépare ton dossier et le dépose pour toi, soit en dossier physique, soit par la voie numérique.': ['Sankofa One prepares your file and files it for you, either as a physical file or digitally.', 'A Sankofa One prepara o teu processo e entrega-o por ti, seja em processo físico, seja por via digital.', 'Sankofa One prepara tu expediente y lo presenta por ti, ya sea en papel o por vía digital.', 'يُعدّ Sankofa One ملفك ويودعه نيابةً عنك، إما ورقياً أو رقمياً.'],
  'Dépôt automatique en ligne ou en physique': ['Automatic filing online or in person', 'Entrega automática online ou presencial', 'Presentación automática en línea o presencial', 'إيداع آلي عبر الإنترنت أو حضورياً'],
  'Sankofa One prépare ton dossier et l’équipe Legalis Africa le dépose pour toi.': ['Sankofa One prepares your file and the Legalis Africa team files it for you.', 'A Sankofa One prepara o teu processo e a equipa Legalis Africa entrega-o por ti.', 'Sankofa One prepara tu expediente y el equipo de Legalis Africa lo presenta por ti.', 'يُعدّ Sankofa One ملفك ويتولى فريق Legalis Africa إيداعه نيابةً عنك.'],
  'Statuts et documents de création préparés': ['Articles of association and incorporation documents prepared', 'Estatutos e documentos de constituição preparados', 'Estatutos y documentos de constitución preparados', 'إعداد النظام الأساسي ووثائق التأسيس'],
  'Contrôle par l’équipe avant dépôt': ['Team review before filing', 'Verificação pela equipa antes da entrega', 'Revisión por el equipo antes de la presentación', 'مراجعة الفريق قبل الإيداع'],
  'Dépôt automatique en ligne ou en physique': ['Filing at the one-stop shop by the team, with follow-up', 'Entrega no balcão pela equipa e acompanhamento', 'Presentación en la ventanilla por el equipo y seguimiento', 'الإيداع لدى الشباك من قبل الفريق والمتابعة'],
  'Documents officiels enregistrés dans ton coffre': ['Official documents saved in your vault', 'Documentos oficiais guardados no teu cofre', 'Documentos oficiales guardados en tu caja fuerte', 'حفظ الوثائق الرسمية في خزنتك'],
  'Pas de dépôt automatique en ligne sans convention avec l’administration': ['No automatic online filing without an agreement with the authorities', 'Sem entrega automática online sem acordo com a administração', 'Sin presentación automática en línea sin convenio con la administración', 'لا إيداع آلي عبر الإنترنت دون اتفاقية مع الإدارة'],
  'Sankofa One te guide pas à pas, prépare ton dossier et en assure le dépôt.': ['Sankofa One guides you step by step, prepares your file and handles its filing.', 'A Sankofa One guia-te passo a passo, prepara o teu processo e assegura a sua entrega.', 'Sankofa One te guía paso a paso, prepara tu expediente y se encarga de su presentación.', 'يرشدك Sankofa One خطوة بخطوة ويُعدّ ملفك ويتولى إيداعه.'],
  'Liste officielle des pièces du pays': ['Official list of the country’s documents', 'Lista oficial dos documentos do país', 'Lista oficial de documentos del país', 'القائمة الرسمية لوثائق البلد'],
  'Simulateur et assistant IA dans ta langue': ['Simulator and AI assistant in your language', 'Simulador e assistente de IA na tua língua', 'Simulador y asistente de IA en tu idioma', 'المحاكي والمساعد الذكي بلغتك'],
  'Préparation et suivi de ton dossier': ['Preparation and tracking of your file', 'Preparação e acompanhamento do teu processo', 'Preparación y seguimiento de tu expediente', 'إعداد ملفك ومتابعته'],
  'Dépôt physique ou numérique assuré par Sankofa One': ['Physical or digital filing handled by Sankofa One', 'Entrega física ou digital assegurada pela Sankofa One', 'Presentación física o digital a cargo de Sankofa One', 'إيداع ورقي أو رقمي يتولاه Sankofa One'],
  'Actes juridiques locaux générés automatiquement': ['Local legal documents generated automatically', 'Atos jurídicos locais gerados automaticamente', 'Actos jurídicos locales generados automáticamente', 'وثائق قانونية محلية تُنشأ تلقائياً'],
  'Sankofa One t’informe sur les démarches ; la liste nationale des pièces reste à compléter.': ['Sankofa One informs you about the procedures; the national document list is still being completed.', 'A Sankofa One informa-te sobre os procedimentos; a lista nacional de documentos ainda está a ser completada.', 'Sankofa One te informa sobre los trámites; la lista nacional de documentos aún se está completando.', 'يُعلمك Sankofa One بالإجراءات؛ ولا تزال القائمة الوطنية للوثائق قيد الاستكمال.'],
  'Démarches et organisme compétent': ['Procedures and competent authority', 'Procedimentos e organismo competente', 'Trámites y organismo competente', 'الإجراءات والجهة المختصة'],
  'Pas de préparation de dossier national': ['No national file preparation', 'Sem preparação de processo nacional', 'Sin preparación de expediente nacional', 'لا إعداد لملف وطني'],
});
