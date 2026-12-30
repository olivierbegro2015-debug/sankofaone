// Services à la carte (cahier « Offres et Wave », pages 20-21). Les montants viennent des mêmes constantes que
// les paiements. Le dépôt en région est ouvert (Olivier, 30 déc.) : sur devis, là où un correspondant est validé.
import { DOMICILIATION_MONTHLY } from '../simulator';
import { EXTENSIONS_2027, SERVICES_2027 } from '../pricing2027';
import { BOOKING_FEE_RATE, REGIONAL_EXTRA_TRIP_FCFA, REGIONAL_PACKS } from '../payments';
import { EF_PRICES } from '../financialStatements';

export type ServiceStatus = 'IN_DOSSIER' | 'IN_ACCOUNT' | 'ON_REQUEST' | 'ON_CITY_QUOTE' | 'INCLUDED';
export const SERVICE_STATUS_LABEL: Record<ServiceStatus, string> = {
  IN_DOSSIER: 'À choisir dans ton dossier', IN_ACCOUNT: 'Dans ton espace (abonnés)', ON_REQUEST: 'Sur demande', ON_CITY_QUOTE: 'Sur devis, selon ta ville', INCLUDED: 'Inclus selon ton offre',
};
export type CatalogService = {
  id: string; label: string; status: ServiceStatus; ciOnly?: boolean; keywords: string;
  price?: { amount: number; from?: boolean; plus?: boolean; per?: string } | { percent: number };
};

export const SERVICE_CATALOG: CatalogService[] = [
  { id: 'dom3', label: 'Domiciliation • 3 mois', status: 'IN_DOSSIER', ciOnly: true, price: { amount: DOMICILIATION_MONTHLY * 3 }, keywords: 'adresse siège domiciliation bureau boîte' },
  { id: 'dom6', label: 'Domiciliation • 6 mois', status: 'IN_DOSSIER', ciOnly: true, price: { amount: DOMICILIATION_MONTHLY * 6 }, keywords: 'adresse siège domiciliation bureau' },
  { id: 'dom12', label: 'Domiciliation • 12 mois', status: 'IN_DOSSIER', ciOnly: true, price: { amount: DOMICILIATION_MONTHLY * 12 }, keywords: 'adresse siège domiciliation bureau' },
  { id: 'dfe', label: 'Déclaration fiscale d’existence (DFE)', status: 'IN_DOSSIER', ciOnly: true, price: { amount: 25_000 }, keywords: 'dfe impôts fiscal déclaration existence' },
  { id: 'impex', label: 'Code import-export', status: 'IN_DOSSIER', ciOnly: true, price: { amount: 30_000 }, keywords: 'import export douane commerce' },
  { id: 'efsmt', label: 'États financiers SMT (système minimal de trésorerie)', status: 'ON_REQUEST', ciOnly: true, price: { amount: EF_PRICES.SMT.amount }, keywords: 'bilan comptabilité états financiers smt trésorerie' },
  { id: 'efsn', label: 'États financiers SN (système normal)', status: 'ON_REQUEST', ciOnly: true, price: { amount: EF_PRICES.NORMAL.amount }, keywords: 'bilan comptabilité états financiers normal sn' },
  { id: 'modsimple', label: 'Modification simple', status: 'IN_ACCOUNT', price: { amount: SERVICES_2027.MOD_SIMPLE.amount }, keywords: 'changer adresse gérant nom activité modification' },
  { id: 'modcomplex', label: 'Modification complexe (fermeture, capital, vente de parts)', status: 'ON_REQUEST', price: { amount: SERVICES_2027.MOD_COMPLEX.amount, from: true }, keywords: 'fermeture dissolution capital augmentation réduction cession parts modification' },
  { id: 'p1', label: REGIONAL_PACKS.P1.label, status: 'ON_CITY_QUOTE', ciOnly: true, price: { amount: REGIONAL_PACKS.P1.supplement, plus: true }, keywords: 'région dépôt retrait intérieur' },
  { id: 'p2', label: REGIONAL_PACKS.P2.label, status: 'ON_CITY_QUOTE', ciOnly: true, price: { amount: REGIONAL_PACKS.P2.supplement, plus: true }, keywords: 'région dépôt missions intérieur' },
  { id: 'p3', label: REGIONAL_PACKS.P3.label, status: 'ON_CITY_QUOTE', ciOnly: true, price: { amount: REGIONAL_PACKS.P3.supplement, plus: true }, keywords: 'région mission locale intérieur' },
  { id: 'trip', label: 'Trajet supplémentaire accepté', status: 'ON_CITY_QUOTE', ciOnly: true, price: { amount: REGIONAL_EXTRA_TRIP_FCFA, plus: true }, keywords: 'trajet déplacement région' },
  { id: 'expert', label: 'Rendez-vous expert (réservation)', status: 'IN_ACCOUNT', price: { percent: BOOKING_FEE_RATE * 100 }, keywords: 'expert avocat comptable conseil rendez-vous notaire' },
  { id: 'partner', label: 'Prestation partenaire (réservation)', status: 'IN_ACCOUNT', price: { percent: BOOKING_FEE_RATE * 100 }, keywords: 'partenaire prestation service place de marché' },
  { id: 'user', label: 'Utilisateur en plus', status: 'ON_REQUEST', price: { amount: EXTENSIONS_2027.EXTRA_USER }, keywords: 'utilisateur accès siège équipe' },
  { id: 'payroll', label: 'Paie • lot de 10 salariés', status: 'ON_REQUEST', price: { amount: EXTENSIONS_2027.PAYROLL_10 }, keywords: 'paie salaire salarié employé' },
  { id: 'site', label: 'Site supplémentaire', status: 'ON_REQUEST', price: { amount: EXTENSIONS_2027.EXTRA_SITE }, keywords: 'site boutique agence' },
  { id: 'entity', label: 'Entité supplémentaire (offre Entreprise)', status: 'ON_REQUEST', price: { amount: EXTENSIONS_2027.EXTRA_ENTITY_ENTERPRISE }, keywords: 'société filiale entité groupe' },
  { id: 'storage', label: 'Stockage • 10 Go', status: 'ON_REQUEST', price: { amount: EXTENSIONS_2027.STORAGE_10GB }, keywords: 'stockage documents coffre espace' },
  { id: 'desk', label: 'Guichet numérique (institutions)', status: 'ON_REQUEST', keywords: 'guichet convention agence institution' },
  { id: 'contracts', label: 'Contrats et registres', status: 'INCLUDED', keywords: 'contrat bail registre juridique' },
  { id: 'vault', label: 'Coffre-fort et signature', status: 'INCLUDED', keywords: 'coffre documents signature électronique ocr photo' },
  { id: 'invoices', label: 'Factures et caisse', status: 'INCLUDED', keywords: 'facture devis caisse vente dépense' },
  { id: 'funding', label: 'Préparation au financement', status: 'INCLUDED', keywords: 'financement banque crédit prêt' },
  { id: 'djeli', label: 'Assistant Djeli', status: 'INCLUDED', keywords: 'ia assistant djeli question voix' },
];

export const normalizeSearch = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’']/g, ' ');

/** Every word of the query must be found in the label, the shown label or the synonyms (accents ignored). */
export function searchServices(query: string, country: string, shownLabel: (label: string) => string = l => l): CatalogService[] {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  return SERVICE_CATALOG.filter(s => (!s.ciOnly || country === 'CI')
    && words.every(w => normalizeSearch(`${s.label} ${shownLabel(s.label)} ${s.keywords}`).includes(w)));
}
