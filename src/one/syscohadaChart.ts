// États financiers, lot 2 : comptes principaux (2 chiffres) du plan comptable SYSCOHADA révisé
// (Acte uniforme OHADA relatif au droit comptable et à l'information financière, 26 janvier 2017).
// Tout sous-compte se range sous son compte principal. Liste à faire vérifier par l'expert-comptable habilité (lot 5).
export const SYSCOHADA_CHART_VERSION = 'SYSCOHADA-2017-COMPTES-PRINCIPAUX-1';

export const MAIN_ACCOUNTS: Readonly<Record<string, string>> = {
  // Classe 1 — Ressources durables
  '10': 'Capital', '11': 'Réserves', '12': 'Report à nouveau', '13': 'Résultat net de l’exercice', '14': 'Subventions d’investissement',
  '15': 'Provisions réglementées et fonds assimilés', '16': 'Emprunts et dettes assimilées', '17': 'Dettes de location-acquisition',
  '18': 'Dettes liées à des participations et comptes de liaison', '19': 'Provisions pour risques et charges',
  // Classe 2 — Actif immobilisé
  '21': 'Immobilisations incorporelles', '22': 'Terrains', '23': 'Bâtiments, installations techniques et agencements', '24': 'Matériel, mobilier et actifs biologiques',
  '25': 'Avances et acomptes versés sur immobilisations', '26': 'Titres de participation', '27': 'Autres immobilisations financières',
  '28': 'Amortissements', '29': 'Dépréciations des immobilisations',
  // Classe 3 — Stocks
  '31': 'Marchandises', '32': 'Matières premières et fournitures liées', '33': 'Autres approvisionnements', '34': 'Produits en cours', '35': 'Services en cours',
  '36': 'Produits finis', '37': 'Produits intermédiaires et résiduels', '38': 'Stocks en cours de route, en consignation ou en dépôt', '39': 'Dépréciations des stocks et encours de production',
  // Classe 4 — Tiers
  '40': 'Fournisseurs et comptes rattachés', '41': 'Clients et comptes rattachés', '42': 'Personnel', '43': 'Organismes sociaux', '44': 'État et collectivités publiques',
  '45': 'Organismes internationaux', '46': 'Apporteurs, associés et groupe', '47': 'Débiteurs et créditeurs divers', '48': 'Créances et dettes hors activités ordinaires',
  '49': 'Dépréciations et risques provisionnés (tiers)',
  // Classe 5 — Trésorerie
  '50': 'Titres de placement', '51': 'Valeurs à encaisser', '52': 'Banques', '53': 'Établissements financiers et assimilés', '54': 'Instruments de trésorerie',
  '55': 'Instruments de monnaie électronique', '56': 'Banques, crédits de trésorerie et d’escompte', '57': 'Caisse', '58': 'Régies d’avances, accréditifs et virements internes',
  '59': 'Dépréciations et risques provisionnés (trésorerie)',
  // Classe 6 — Charges des activités ordinaires
  '60': 'Achats et variations de stocks', '61': 'Transports', '62': 'Services extérieurs', '63': 'Autres services extérieurs', '64': 'Impôts et taxes',
  '65': 'Autres charges', '66': 'Charges de personnel', '67': 'Frais financiers et charges assimilées', '68': 'Dotations aux amortissements', '69': 'Dotations aux provisions et aux dépréciations',
  // Classe 7 — Produits des activités ordinaires
  '70': 'Ventes', '71': 'Subventions d’exploitation', '72': 'Production immobilisée', '73': 'Variations des stocks de biens et de services produits',
  '75': 'Autres produits', '77': 'Revenus financiers et produits assimilés', '78': 'Transferts de charges', '79': 'Reprises de provisions, de dépréciations et autres',
  // Classe 8 — Autres charges et autres produits
  '81': 'Valeurs comptables des cessions d’immobilisations', '82': 'Produits des cessions d’immobilisations', '83': 'Charges hors activités ordinaires',
  '84': 'Produits hors activités ordinaires', '85': 'Dotations hors activités ordinaires', '86': 'Reprises hors activités ordinaires',
  '87': 'Participation des travailleurs', '88': 'Subventions d’équilibre', '89': 'Impôts sur le résultat',
  // Classe 9 — Engagements hors bilan et comptabilité analytique (jamais repris dans les états)
  '90': 'Engagements obtenus et engagements accordés', '91': 'Contreparties des engagements', '92': 'Comptabilité analytique de gestion',
  '93': 'Comptabilité analytique de gestion', '94': 'Comptabilité analytique de gestion', '95': 'Comptabilité analytique de gestion', '96': 'Comptabilité analytique de gestion',
  '97': 'Comptabilité analytique de gestion', '98': 'Comptabilité analytique de gestion', '99': 'Comptabilité analytique de gestion',
};

/** Numéro de compte nettoyé (chiffres seulement, 2 à 14 chiffres) ou null. */
export function cleanAccount(raw: unknown): string | null {
  const s = String(raw ?? '').replace(/[\s.\-_/]/g, '');
  return /^\d{2,14}$/.test(s) ? s : null;
}
export const mainAccount = (account: string): string | null => Object.prototype.hasOwnProperty.call(MAIN_ACCOUNTS, account.slice(0, 2)) ? account.slice(0, 2) : null;
export const accountClass = (account: string) => Number(account[0]);
/** Comptes correcteurs (amortissements, dépréciations) : solde normalement créditeur. */
export const isContraAccount = (account: string) => ['28', '29', '39', '49', '59'].includes(account.slice(0, 2));
/** Comptes du bilan (classes 1 à 5) et du résultat (classes 6 à 8). */
export const isBalanceSheet = (account: string) => accountClass(account) >= 1 && accountClass(account) <= 5;
export const isResultAccount = (account: string) => accountClass(account) >= 6 && accountClass(account) <= 8;
