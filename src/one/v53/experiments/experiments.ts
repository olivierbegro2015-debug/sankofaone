// V5.3 § 9 — A/B experiment register with guardrails (browser-safe). Every experiment is OFF: none may run before
// its protocol (primary event, denominator, duration from real volumes, stop rule) is approved and the user
// consented to product research. Variants may only change copy, layout or order — never prices, public fees,
// legal status, legal documents or rights (UX-038).
export type ExperimentTarget = 'copy' | 'layout' | 'order' | 'channel';
export const FORBIDDEN_TARGETS = ['price', 'public_fee', 'legal_status', 'legal_document', 'rights', 'deadline'] as const;
export type Experiment = {
  id: string; objective: string; control: string; variant: string; primary: string;
  targets: string[]; status: 'OFF' | 'RUNNING' | 'STOPPED';
};

export const EXPERIMENTS: Experiment[] = [
  { id: 'EXP-01', objective: 'Accueil', control: 'Accueil « Créer »', variant: 'Accueil « Mon activité doit grandir »', primary: 'Démarrages qualifiés', targets: ['copy'], status: 'OFF' },
  { id: 'EXP-02', objective: 'Diagnostic', control: 'Formulaire long', variant: '1 question par écran', primary: 'Diagnostic complété', targets: ['layout'], status: 'OFF' },
  { id: 'EXP-03', objective: 'Compte', control: 'Demande de compte initiale', variant: 'Premier résultat puis compte', primary: 'Activation et confiance', targets: ['order'], status: 'OFF' },
  { id: 'EXP-04', objective: 'Entreprise existante', control: 'Certificat à l’entrée de Gérer', variant: 'Découverte puis vérification', primary: 'Activation vérifiée sans fraude', targets: ['order'], status: 'OFF' },
  { id: 'EXP-05', objective: 'Prix', control: 'Texte tarif synthétique', variant: 'Prix ventilé et expliqué', primary: 'Achat éclairé, réclamations', targets: ['copy', 'layout'], status: 'OFF' },
  { id: 'EXP-06', objective: 'Relance', control: 'Relance générique', variant: 'Rappel contextualisé consenti', primary: 'Reprise et désinscription', targets: ['copy'], status: 'OFF' },
  { id: 'EXP-07', objective: 'Aide', control: 'FAQ seule', variant: 'FAQ + aide de l’assistant', primary: 'Résolution autonome correcte', targets: ['layout'], status: 'OFF' },
  { id: 'EXP-08', objective: 'Canal', control: 'Web direct', variant: 'WhatsApp guidé puis web', primary: 'Dossiers prêts et coût par résultat', targets: ['channel'], status: 'OFF' },
];

/** Problems that forbid running an experiment. */
export function experimentViolations(x: Experiment): string[] {
  const out: string[] = [];
  for (const t of x.targets) if ((FORBIDDEN_TARGETS as readonly string[]).includes(t)) out.push(`Cible interdite : ${t}`);
  if (!x.primary.trim()) out.push('Événement principal manquant');
  return out;
}

/** FNV-1a 32-bit: the same pseudonymous id always gets the same variant for one experiment. */
function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
/** Variant for a pseudonymous id. Returns CONTROL whenever the experiment is not running, invalid or not consented. */
export function assignVariant(pseudoId: string, x: Experiment, consented: boolean): 'CONTROL' | 'VARIANT' {
  if (x.status !== 'RUNNING' || !consented || experimentViolations(x).length) return 'CONTROL';
  return hash(`${x.id}:${pseudoId}`) % 2 === 0 ? 'CONTROL' : 'VARIANT';
}
