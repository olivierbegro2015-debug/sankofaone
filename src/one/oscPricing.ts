import type { OscCategory } from './osc';

// CI, honoraires minimaux par dossier. Les suppléments par catégorie restent sur devis.
export const OSC_FLOOR = 200_000;
export const OSC_FLOORS = {
  association: OSC_FLOOR, ong_nationale: OSC_FLOOR, representation_etrangere: OSC_FLOOR,
  culte_exclusif: OSC_FLOOR, culte_mixte: OSC_FLOOR, congregation: OSC_FLOOR,
  reseau: OSC_FLOOR, federation: OSC_FLOOR, plateforme: OSC_FLOOR, confederation: OSC_FLOOR,
  fondation_rup: OSC_FLOOR, fondation_entreprise: OSC_FLOOR,
} satisfies Record<OscCategory, number>;

export function isOscForm(form: unknown) {
  const key = String(form ?? '').trim().toLowerCase();
  return ['ong', 'fondation', 'osc', 'association'].includes(key) || Object.prototype.hasOwnProperty.call(OSC_FLOORS, key);
}
