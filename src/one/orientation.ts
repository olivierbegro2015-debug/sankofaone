// Simulateur universel 360° — couche d'orientation déterministe (sans IA, sans donnée personnelle).
// Réutilise les règles pays existantes ; ne fixe jamais un statut légal : c'est une orientation déclarative.
import { countryPack } from './countries';

export const ORIENTATION_VERSION = 'ORIENT-360-2026-11-25';
export type Profile = 'INFORMAL' | 'PROJECT' | 'REGISTERED' | 'UNSURE';
export type Zone = 'CI' | 'OHADA' | 'NON_OHADA';
export type Orientation = {
  profile: Profile; zone: Zone; track: 'CREATE' | 'MANAGE' | 'CHECK_STATUS' | 'E_ENTREPRENANT_CI';
  href: string; reasons: string[]; requiresHumanReview: boolean; version: string;
};

export function zoneOf(country: string): Zone {
  if (country === 'CI') return 'CI';
  return countryPack(country)?.ohada ? 'OHADA' : 'NON_OHADA';
}

export function orient(profile: Profile, country: string): Orientation {
  const zone = zoneOf(country);
  const c = country.toLowerCase();
  const base = { profile, zone, version: ORIENTATION_VERSION };
  if (profile === 'REGISTERED') return { ...base, track: 'MANAGE', href: `/simulateur?country=${country}&intention=enregistree`, requiresHumanReview: false,
    reasons: ['Ton entreprise est déjà créée : on ne la recrée pas.', 'Ajoute-la avec ton numéro d’immatriculation ; l’équipe le vérifie.'] };
  if (profile === 'UNSURE') return { ...base, track: 'CHECK_STATUS', href: `/boussole?country=${c}`, requiresHumanReview: true,
    reasons: ['Ne pas savoir ne veut pas dire que ton activité n’est pas immatriculée.', 'Retrouve d’abord tes papiers ; l’équipe peut vérifier avec toi avant toute démarche.'] };
  const reasons = profile === 'INFORMAL' ? ['Tu as déjà une activité : on part de ce que tu fais.'] : ['Tu démarres : on choisit d’abord la bonne forme.'];
  reasons.push(zone === 'NON_OHADA' ? 'Ton pays suit sa propre loi nationale, pas les règles OHADA.' : zone === 'CI' ? 'Côte d’Ivoire : règles OHADA et démarches ivoiriennes.' : 'Ton pays applique le droit OHADA avec ses démarches nationales.');
  return { ...base, track: 'CREATE', href: `/simulateur?country=${country}&intention=${profile === 'INFORMAL' ? 'exerce' : 'creer'}`, reasons, requiresHumanReview: false };
}
