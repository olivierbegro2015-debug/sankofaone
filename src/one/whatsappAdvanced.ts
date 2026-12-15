// Browser-safe questions only. Business authorization stays in sankofaApi.
import { CHANGE_LABEL, openTypesFor, answersFor } from './corporateChange';
import { countryPack } from './countries';
import { entryError } from './activityBook';
import { travelRequestError, TRAVEL_CABINS } from './travel';
import { efEligibility, efFiscalYearError, SECTOR_LABEL } from './financialStatements';
import type { Field, WaDraft } from './whatsappNative';
import { FNE_TEMPLATES, FNE_PAYMENT_METHODS, FNE_VAT_TYPES, fneFieldError, fneReadiness } from './eInvoice';
import { PARITY_FEATURES, parityFields, parityError } from './whatsappParity';

// Client-supplied pieces only: official proofs and Sankofa drafts are never attachable from WhatsApp.
export const DOSSIER_PIECE_SLOTS = { identityDocumentId: 'CNI ou passeport', residenceDocumentId: 'Justificatif de résidence', seatDocumentId: 'Bail ou titre du siège', utilityBillDocumentId: 'Facture d’eau ou d’électricité', lessorIdDocumentId: 'Pièce du bailleur', marriageDocumentId: 'Acte de mariage', criminalRecordDocumentId: 'Casier judiciaire', birthExtractDocumentId: 'Extrait de naissance' } as const;
export const ADVANCED_FEATURES = ['dossiers', 'changes', 'activity-book', 'travel', 'ledger', 'tax-profile', 'statements', 'documents', 'payments', 'fne', ...PARITY_FEATURES] as const;
const labels = (fr: string, en = fr, pt = fr, es = fr, ar = fr): Field['label'] => [fr, en, pt, es, ar];
const field = (key: string, fr: string, type?: Field['type'], min = 1): Field => ({ key, label: labels(fr), ...(type ? { type, min } : {}) });
const choice = (key: string, fr: string, options: Record<string, string>): Field => ({ key, label: labels(fr), choices: Object.entries(options).map(([value, label]) => ({ value, label })) });
const yes = (key: string, fr: string): Field => ({ key, label: labels(fr), type: 'boolean', choices: [{ value: 'true', label: 'Oui / Yes / Sim / Sí / نعم' }, { value: 'false', label: 'Non / No / Não / No / لا' }] });
const date = (key: string, fr: string) => field(key, `${fr} (AAAA-MM-JJ)`, 'date');
const amount = (key: string, fr: string, min = 1) => field(key, fr, 'number', min);
const effective = date('effectiveDate', 'Date de la décision');
const rccm = field('rccm', 'Numéro d’immatriculation, comme sur ton extrait');

export function changeFields(d: WaDraft): Field[] {
  const v = d.values;
  const head = [choice('changeType', 'Que veux-tu modifier ?', Object.fromEntries(openTypesFor(d.country).map(t => [t, CHANGE_LABEL[t]]))), rccm];
  switch (v['changeType']) {
    case 'SIEGE': return [...head, yes('sameCountry', 'Le nouveau siège reste-t-il dans ce pays ?'), field('currentAddress', 'Adresse actuelle'), field('newAddress', 'Nouvelle adresse'), field('newCity', 'Nouvelle ville'), choice('premises', 'Nouveau local', { LEASE: 'Loué', DOMICILIATION: 'Domiciliation', OWNED: 'Propriété' }), effective];
    case 'NOM': return [...head, field('currentName', 'Nom actuel'), field('newName', 'Nouveau nom'), { ...field('acronym', 'Sigle (écris - si aucun)'), optional: true }, choice('nameChecked', 'As-tu vérifié que le nom est libre ?', { YES: 'Oui', NO: 'Pas encore' }), effective];
    case 'ACTIVITE': return [...head, choice('mode', 'Changement d’activité', { REPLACE: 'Remplacer', ADD: 'Ajouter' }), field('currentActivity', 'Activité actuelle'), field('newActivity', 'Nouvelle activité'), choice('regulated', 'Autorisation nécessaire ?', { NO: 'Non', YES: 'Oui', UNKNOWN: 'Je ne sais pas' }), effective];
    case 'GERANT': return [...head, choice('mode', 'Changement de gérant', { REPLACE: 'Remplacer', ADD: 'Ajouter un co-gérant' }), ...(v['mode'] === 'REPLACE' ? [field('outgoingName', 'Gérant qui part'), choice('departure', 'Pourquoi part-il ?', { RESIGNATION: 'Démission', REVOCATION: 'Révocation', END_OF_TERM: 'Fin du mandat' })] : []), field('firstName', 'Prénom du nouveau gérant'), field('lastName', 'Nom du nouveau gérant'), date('birthDate', 'Date de naissance'), field('birthPlace', 'Lieu de naissance'), field('nationality', 'Nationalité (code pays, ex. CI)'), field('address', 'Adresse du nouveau gérant'), choice('idType', 'Pièce d’identité', { CNI: 'CNI', PASSPORT: 'Passeport' }), field('idNumber', 'Numéro de la pièce'), yes('isAssociate', 'Est-il associé ?'), choice('inStatutes', 'Gérant nommé dans les statuts ?', { YES: 'Oui', NO: 'Non', UNKNOWN: 'Je ne sais pas' }), effective];
    case 'CAPITAL': {
      const count = Math.min(20, Math.max(0, Number(v['subscriberCount'] ?? 0)));
      return [...head, choice('mode', 'Origine de l’augmentation', { CASH: 'Argent', IN_KIND: 'Biens', RESERVES: 'Réserves ou bénéfices' }), amount('currentCapital', 'Capital actuel (FCFA)'), amount('currentParts', 'Nombre de parts actuel'), amount('amount', 'Augmentation (FCFA)'), effective,
        ...(v['mode'] === 'RESERVES' ? [choice('reserveSource', 'Origine des réserves', { RESERVES: 'Réserves', BENEFICES: 'Bénéfices', PRIMES: 'Primes' })] : [amount('subscriberCount', 'Combien de personnes apportent ? (1 à 20)'), ...Array.from({ length: count }, (_, i) => [field(`subscriber${i}Name`, `Personne ${i + 1} : nom`), yes(`subscriber${i}Associate`, `Personne ${i + 1} : déjà associée ?`), amount(`subscriber${i}Parts`, `Personne ${i + 1} : parts prises`), ...(v['mode'] === 'IN_KIND' ? [field(`subscriber${i}Contribution`, `Personne ${i + 1} : bien apporté`)] : [])]).flat(), ...(v['mode'] === 'CASH' ? [amount('paidPercent', 'Pourcentage versé (50 à 100)'), field('depositary', 'Banque, microfinance ou notaire dépositaire')] : Number(v['amount']) > 5_000_000 ? [field('commissaire', 'Nom du commissaire aux apports')] : [])])];
    }
    case 'CESSION': return [...head, choice('buyerKind', 'Acheteur', { ASSOCIATE: 'Associé', FAMILY: 'Famille', THIRD: 'Personne extérieure' }), amount('totalParts', 'Nombre total de parts'), amount('nominal', 'Valeur d’une part (FCFA)'), choice('statutesClause', 'Règles de cession dans les statuts ?', { NONE: 'Non', YES: 'Oui', UNKNOWN: 'Je ne sais pas' }), field('sellerName', 'Nom du vendeur'), amount('sellerParts', 'Parts du vendeur'), field('buyerName', 'Nom de l’acheteur'), ...(v['buyerKind'] === 'ASSOCIATE' ? [amount('buyerParts', 'Parts de l’acheteur aujourd’hui')] : []), amount('partsSold', 'Parts vendues'), amount('price', 'Prix de vente (FCFA)'), choice('paymentTerms', 'Paiement du prix', { PAID: 'À la signature', LATER: 'Plus tard' }), effective];
    case 'REDUCTION': return [...head, choice('cause', 'Pourquoi réduire ?', { LOSSES: 'Pertes', REFUND: 'Rendre de l’argent aux associés' }), amount('currentCapital', 'Capital actuel (FCFA)'), amount('currentParts', 'Nombre de parts actuel'), choice('method', 'Méthode', { NOMINAL: 'Baisser la valeur des parts', PARTS: 'Annuler des parts' }), amount('amount', 'Réduction (FCFA)'), effective, ...(v['cause'] === 'LOSSES' ? [amount('lossesAmount', 'Pertes dans les comptes approuvés (FCFA)'), date('accountsDate', 'Date d’approbation des comptes')] : []), yes('hasAuditor', 'Commissaire aux comptes ?')];
    case 'DISSOLUTION': return [...head, choice('reason', 'Pourquoi fermer ?', { STOPPED: 'Arrêt de l’activité', LOSSES: 'Pertes', DONE: 'Projet terminé' }), yes('canPayDebts', 'L’entreprise peut-elle encore payer ses dettes ?'), ...(d.businessLegalForm === 'SARLU' ? [choice('soleOwner', 'Associé unique', { PERSON: 'Personne', COMPANY: 'Société' })] : []), ...(v['soleOwner'] === 'COMPANY' ? [field('ownerName', 'Nom de la société associée unique')] : [field('liquidatorName', 'Nom du liquidateur'), field('liquidatorAddress', 'Adresse du liquidateur'), yes('liquidatorIsAssociate', 'Liquidateur associé ?'), yes('liquidatorPaid', 'Liquidateur rémunéré ?'), ...(v['liquidatorPaid'] === true ? [amount('liquidatorFee', 'Rémunération (FCFA)')] : []), field('correspondence', 'Adresse pour le courrier pendant la fermeture')]), yes('hasAuditor', 'Commissaire aux comptes ?'), effective];
    case 'CLOTURE': return [...head, ...(d.closingTransfer ? [choice('oppositions', 'Opposition des créanciers', { NONE: 'Aucune', RESOLVED: 'Réglée' })] : [choice('outcome', 'Que reste-t-il ?', { NONE: 'Rien à partager', BALANCE: 'Argent à partager', DEBTS: 'Dettes impayées' }), ...(v['outcome'] === 'BALANCE' ? [amount('balance', 'Argent à partager (FCFA)')] : []), date('accountsDate', 'Date des comptes de fin')]), date('closingDate', d.closingTransfer ? 'Date de transmission' : 'Date de clôture')];
    default: return head.slice(0, 1);
  }
}

export function advancedFields(d: WaDraft): Field[] | null {
  const parity = parityFields(d); if (parity) return parity;
  const v = d.values;
  switch (d.feature) {
    case 'changes': return changeFields(d);
    case 'dossiers': return [choice('dossierAction', 'Que veux-tu faire avec ton dossier ?', { NEW: 'Préparer un nouveau dossier', UPDATE: 'Compléter un brouillon', PREPARE: 'Préparer les documents', SUBMIT: 'Envoyer pour contrôle', ATTACH: 'Ajouter une pièce au dossier' }), ...(v['dossierAction'] && v['dossierAction'] !== 'NEW' ? [field('recordTitle', 'Nom exact du dossier dans Mes dossiers')] : []), ...(v['dossierAction'] === 'ATTACH' ? [choice('pieceSlot', 'Quelle pièce ajoutes-tu ?', DOSSIER_PIECE_SLOTS)] : []), ...(['NEW', 'UPDATE'].includes(String(v['dossierAction'])) ? [field('companyName', 'Nom de l’entreprise'), field('activity', 'Activité'), field('address', 'Adresse du siège'), field('city', 'Ville'), field('manager', 'Nom du dirigeant'), field('contact', 'E-mail ou numéro de contact'), amount('capital', 'Capital (nombre entier, 0 si entreprise individuelle)', 0)] : [])];
    case 'activity-book': return [date('operationDate', 'Date de l’opération'), choice('nature', 'Opération', { RESOURCE: 'Recette', USE: 'Dépense' }), field('counterpart', 'De qui ou à qui ?'), amount('amount', `Montant (${countryPack(d.country)?.currency ?? d.country})`), choice('payment', 'Règlement', { CASH: 'Espèces', OTHER: 'Autre' }), field('label', 'Libellé')];
    case 'travel': return [field('origin', 'Ville de départ'), field('destination', 'Ville d’arrivée'), date('departDate', 'Départ'), yes('roundTrip', 'Aller-retour ?'), ...(v['roundTrip'] === true ? [date('returnDate', 'Retour')] : []), amount('travelers', 'Nombre de voyageurs (1 à 9)'), field('travelerNames', 'Noms comme sur les passeports'), choice('cabin', 'Classe', TRAVEL_CABINS), yes('flexible', 'Dates flexibles ?'), field('purpose', 'Objet de la mission')];
    case 'ledger': return [field('label', 'Libellé de l’écriture'), date('date', 'Date comptable'), amount('lineCount', 'Nombre de lignes (2 à 100)'), ...Array.from({ length: Math.min(100, Math.max(0, Number(v['lineCount'] ?? 0))) }, (_, i) => [field(`line${i}Account`, `Ligne ${i + 1} : compte (3 à 8 chiffres)`), field(`line${i}Label`, `Ligne ${i + 1} : libellé`), choice(`line${i}Side`, `Ligne ${i + 1} : sens`, { DEBIT: 'Débit', CREDIT: 'Crédit' }), amount(`line${i}Amount`, `Ligne ${i + 1} : montant (XOF)`)]).flat()];
    case 'tax-profile': return [field('taxpayerId', 'Identifiant fiscal reçu de l’administration'), { ...field('regime', 'Régime fiscal (écris - si inconnu)'), optional: true }, { ...field('center', 'Centre fiscal (écris - si inconnu)'), optional: true }, { ...date('effectiveOn', 'Date d’effet (- si inconnue)'), optional: true }];
    case 'statements': return [amount('fiscalYear', 'Année de l’exercice'), choice('sector', 'Activité', SECTOR_LABEL), amount('turnoverHT', 'Chiffre d’affaires annuel HT (FCFA)', 0), yes('optionNormal', 'Choisis-tu le système normal ?')];
    case 'payments': return [choice('product', 'Que souhaites-tu payer ?', { FORMALISATION: 'Formalisation', TPE: 'Abonnement TPE', PME: 'Abonnement PME', UPGRADE: 'Passage TPE → PME' })];
    case 'fne': return [choice('fneAction', 'Facture normalisée électronique', { CREATE: 'Préparer une facture FNE', COMPLETE: 'Compléter les données FNE d’une facture', SEND: 'Transmettre une facture à la FNE', STATUS: 'Voir le résultat de la FNE' }), ...(v['fneAction'] === 'CREATE' ? [field('title', 'Nom de la facture'), field('client', 'Nom du client'), field('description', 'Description de la prestation'), amount('quantity', 'Quantité'), amount('unitPrice', 'Prix unitaire hors taxes (FCFA)')] : v['fneAction'] ? [field('invoiceTitle', 'Nom exact de la facture')] : []), ...(['CREATE', 'COMPLETE'].includes(String(v['fneAction'])) ? [choice('fneTemplate', 'Type de client', FNE_TEMPLATES), ...(v['fneTemplate'] === 'B2B' ? [field('fneClientNcc', 'NCC du client (7 chiffres et 1 lettre)')] : []), choice('fnePaymentMethod', 'Moyen de règlement', FNE_PAYMENT_METHODS), choice('fneVatType', 'Type de TVA applicable à cette facture', FNE_VAT_TYPES), field('fnePointOfSale', 'Point de vente'), field('fneEstablishment', 'Établissement'), { ...field('fneUnit', 'Unité (- si aucune)'), optional: true }, { ...field('fneClientPhone', 'Téléphone du client (- si aucun)'), optional: true }, { ...field('fneClientEmail', 'E-mail du client (- si aucun)'), optional: true }] : [])];
    case 'documents': return [choice('documentAction', 'Que veux-tu faire ?', { UPLOAD: 'Ajouter une pièce', SIGN: 'Signer un document PDF' }), ...(v['documentAction'] === 'UPLOAD' ? [field('name', 'Nom de la pièce'), { key: 'mediaMessageId', label: labels('Envoie maintenant la pièce en PDF, JPG ou PNG (5 Mo maximum).', 'Send the PDF, JPG or PNG file now (maximum 5 MB).', 'Envia o PDF, JPG ou PNG (máximo 5 MB).', 'Envía el PDF, JPG o PNG (máximo 5 MB).', 'أرسل ملف PDF أو JPG أو PNG الآن (5 ميغابايت كحد أقصى).'), type: 'media' as const }] : v['documentAction'] === 'SIGN' ? [field('documentName', 'Nom du document PDF à signer')] : [])];
    default: return null;
  }
}

export function advancedBody(d: WaDraft): Record<string, unknown> {
  const v = { ...d.values };
  if (d.feature === 'changes') {
    delete v['changeType'];
    if (v['mode'] !== 'RESERVES' && d.values['changeType'] === 'CAPITAL') {
      const subscribers = Array.from({ length: Math.min(20, Math.max(0, Number(v['subscriberCount'] ?? 0))) }, (_, i) => ({ name: v[`subscriber${i}Name`], isAssociate: v[`subscriber${i}Associate`], parts: v[`subscriber${i}Parts`], ...(v['mode'] === 'IN_KIND' ? { contribution: v[`subscriber${i}Contribution`] } : {}) }));
      return { ...v, subscribers };
    }
  }
  if (d.feature === 'ledger') return { label: v['label'], date: v['date'], lines: Array.from({ length: Math.min(100, Math.max(0, Number(v['lineCount']))) }, (_, i) => ({ account: v[`line${i}Account`], label: v[`line${i}Label`], debit: v[`line${i}Side`] === 'DEBIT' ? v[`line${i}Amount`] : 0, credit: v[`line${i}Side`] === 'CREDIT' ? v[`line${i}Amount`] : 0 })) };
  if (d.feature === 'activity-book') return { ...v, currency: countryPack(d.country)?.currency };
  if (d.feature === 'travel') { delete v['roundTrip']; return v; }
  return v;
}

export function advancedError(d: WaDraft, today: string): string | null {
  const parity = parityError(d, Date.now()); if (parity) return parity;
  const v = advancedBody(d);
  if (d.feature === 'fne') {
    if (d.country !== 'CI') return 'La FNE de la DGI concerne seulement la Côte d’Ivoire.';
    const err = fneFieldError(d.values); if (err) return err;
    if (v['fneAction'] === 'CREATE' && !fneReadiness(d.values).ready) return 'Complète tous les champs obligatoires de la facture FNE.';
  }
  if (d.feature === 'changes' && d.values['changeType'] !== 'CLOTURE') {
    const checked = answersFor(d.values['changeType'] as import('./corporateChange').ChangeType, v, today, d.businessLegalForm ?? 'SARL');
    return 'error' in checked ? checked.error : null;
  }
  if (d.feature === 'travel') return travelRequestError(v as unknown as import('./travel').TravelInput, today);
  if (d.feature === 'activity-book') return entryError(v as unknown as import('./activityBook').CashEntry, d.country, today);
  if (d.feature === 'statements') {
    const yearError = efFiscalYearError(v['fiscalYear'], Number(today.slice(0, 4))); if (yearError) return yearError;
    const elig = efEligibility({ country: d.country, sector: v['sector'], turnoverHT: v['turnoverHT'], optionNormal: v['optionNormal'] === true });
    return elig.ok ? null : elig.message;
  }
  if (d.feature === 'ledger') {
    const lines = v['lines'] as { account: string; debit: number; credit: number }[];
    if (lines.length < 2 || lines.length > 100 || lines.some(l => !/^\d{3,8}$/.test(l.account))) return 'Comptes : 3 à 8 chiffres, avec 2 à 100 lignes.';
    const debit = lines.reduce((s, l) => s + l.debit, 0), credit = lines.reduce((s, l) => s + l.credit, 0);
    if (!Number.isSafeInteger(debit) || debit !== credit) return 'Le total des débits doit être égal au total des crédits.';
  }
  return null;
}