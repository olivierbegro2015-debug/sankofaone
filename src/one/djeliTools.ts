// CDC-SKO-2026-02 · IA-1 — Outils de lecture de Djeli (§ 7). Browser-safe : règles pays et sources, sans base de données.
// Les outils sur les données d'une entreprise vivent dans djeli.server.ts (client RLS de l'utilisateur).
import { countryCapability } from './countryCapability';
import { serviceLevel } from './serviceLevel';
import { sourcesFor, type LegalSource, type SourceTopic } from './aiSources';

export type ToolName = 'get_country_form_rules' | 'search_legal_sources' | 'get_dossier_summary' | 'list_missing_documents';
/** Catalogue : toutes les entrées sont en lecture seule ; aucune écriture n'est exposée au modèle. */
export const DJELI_TOOLS: Record<ToolName, { kind: 'READ'; description: string }> = {
  get_country_form_rules: { kind: 'READ', description: 'Base juridique, organisme et niveau de service du pays (règles versionnées).' },
  search_legal_sources: { kind: 'READ', description: 'Sources officielles enregistrées pour le pays et le sujet, avec date de contrôle.' },
  get_dossier_summary: { kind: 'READ', description: 'État des dossiers de formalisation de l’entreprise de l’utilisateur (RLS).' },
  list_missing_documents: { kind: 'READ', description: 'Contrôles du dossier non encore satisfaits, sans donnée personnelle.' },
};

export function countryFormRules(country: string) {
  const cap = countryCapability(country);
  if (!cap) return null;
  const level = serviceLevel(country);
  return {
    pays: cap.name, code: cap.code, monnaie: cap.currency,
    base_juridique: cap.legalBase === 'OHADA' ? 'OHADA (actes uniformes) + dispositions nationales' : 'Droit national (hors OHADA)',
    organisme_creation: cap.authority ? `${cap.authority}${cap.authorityConfirmed ? '' : ' (à confirmer)'}` : 'à confirmer',
    niveau_service: level.label ?? level.tier,
    modeles_locaux: cap.templates === 'VERSIONED' ? 'modèles versionnés (projets non officiels)' : cap.templates === 'UNIFORM_ACTS_ONLY' ? 'projets fondés sur les actes uniformes OHADA, à faire valider localement' : 'aucun modèle local validé',
    depot_automatique: 'bloqué : aucun dépôt officiel automatique sans accord et connecteur autorisés',
  };
}

/** Bloc de données vérifiées transmis au modèle, numéroté pour les citations [S1], [S2]… */
export function toolContext(country: string, topics: SourceTopic[]) {
  const rules = countryFormRules(country);
  const sources: LegalSource[] = topics.length ? sourcesFor(country, topics) : [];
  return { rules, sources };
}
