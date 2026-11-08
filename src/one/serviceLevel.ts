// Real service level per country (cahier additionnel § Country Packs): Information, Accompagnement, Exécution.
// Browser-safe and deterministic. « Exécution » means the Sankofa team files the dossier itself; it never
// means an automated filing with the authority, which stays blocked without a signed agreement.
import { countryCapability } from './countryCapability';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';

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
    summary: 'Sankofa One prépare ton dossier et l’équipe Legalis Africa le dépose pour toi.',
    does: ['Statuts et documents de création préparés', 'Contrôle par l’équipe avant dépôt', 'Dépôt au guichet par l’équipe et suivi', 'Documents officiels enregistrés dans ton coffre'],
    doesNot: ['Pas de dépôt automatique en ligne sans convention avec l’administration'],
  };
  if (cap?.authorityConfirmed && listed) return {
    tier: 'ACCOMPAGNEMENT', label: 'Accompagnement',
    summary: 'Sankofa One te guide pas à pas ; tu fais le dépôt au guichet national.',
    does: ['Liste officielle des pièces du pays', 'Simulateur et assistant IA dans ta langue', 'Préparation et suivi de ton dossier', 'Rendez-vous avec des experts vérifiés quand ils sont disponibles'],
    doesNot: ['Pas de dépôt par Sankofa One', 'Pas d’actes juridiques locaux générés automatiquement'],
  };
  return {
    tier: 'INFORMATION', label: 'Information',
    summary: 'Sankofa One t’informe sur les démarches ; la liste nationale des pièces reste à compléter.',
    does: ['Démarches et organisme compétent', 'Simulateur et assistant IA dans ta langue'],
    doesNot: ['Pas de dépôt par Sankofa One', 'Pas de préparation de dossier national'],
  };
}
