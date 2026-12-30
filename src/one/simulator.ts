import { isOscForm, OSC_FLOOR } from './oscPricing';
// Browser-safe deterministic pre-diagnostic (CDC-SNK-SIM-001). Non-binding; rules await legal approval.
import { ARABIC_UI_COUNTRIES } from './i18n';
export const RULESET_VERSION = 'CI-OHADA-2026-5Q-4';
export const SANKOFA_FORMALIZATION_FEE = 20_000;
/** Grille 2027 : honoraires de création selon la forme juridique (miroir de prepare_sankofa_payment), hors frais officiels. */
export const FORMALIZATION_FEES: Record<string, number> = { SARL: 35_000, SARLU: 35_000, SAS: 50_000, SASU: 50_000, GIE: 40_000, SCOOPS: 50_000, 'COOP-CA': 50_000, SA: 150_000, SUCCURSALE: 100_000, BUREAU_REP: 150_000, FILIALE_ETR: 150_000 };
export const formalizationFee = (legalForm?: string | null): number => isOscForm(legalForm) ? OSC_FLOOR : FORMALIZATION_FEES[String(legalForm ?? '').toUpperCase()] ?? SANKOFA_FORMALIZATION_FEE;
/** TVA par défaut sur les honoraires Sankofa ; le taux réel de chaque pays est réglé au back-office (vat_rates, src/one/vat.ts). */
export const SANKOFA_VAT_RATE = 0;
export const sankofaVat = (amount: number, rateBp = SANKOFA_VAT_RATE * 10000) => Math.round((amount * rateBp) / 10000);
export const SANKOFA_VAT_LABEL = `TVA sur les honoraires Sankofa (${SANKOFA_VAT_RATE * 100} %)`;
export const SUBSCRIPTIONS = [
  { code: 'TPE', label: 'TPE', monthly: 5_000 as number | null },
  { code: 'PME', label: 'PME', monthly: 15_000 as number | null },
  { code: 'GE', label: 'Grande entreprise', monthly: null as number | null },
];

export const QUESTIONS = [
  { id: 'country', q: 'Dans quel pays veux-tu créer ton entreprise ?', a: [['CI', 'Côte d’Ivoire'], ['SN', 'Sénégal'], ['BJ', 'Bénin'], ['TG', 'Togo'], ['OHADA', 'Autre pays OHADA']] },
  { id: 'activity', q: 'Que fais-tu, ou que veux-tu faire ?', a: [['COMMERCE', 'Commerce / Vente'], ['SERVICES', 'Services'], ['AGRI', 'Agriculture / Élevage'], ['CRAFT', 'Artisanat / Fabrication'], ['OTHER', 'Autre']] },
  { id: 'team', q: 'Tu te lances seul ou avec d’autres personnes ?', a: [['ONE', 'Seul(e)'], ['MANY', 'Avec des associés'], ['UNSURE', 'Je ne sais pas encore']] },
  { id: 'budget', q: 'Combien d’argent as-tu pour démarrer ?', a: [['LT500K', 'Moins de 500 000 FCFA'], ['500K2M', '500 000 à 2 millions FCFA'], ['GT2M', 'Plus de 2 millions FCFA'], ['UNSURE', 'Je ne sais pas encore']] },
  { id: 'goal', q: 'Qu’est-ce qui compte le plus pour toi ?', a: [['SIMPLE', 'Démarrer simplement'], ['PROTECT', 'Protéger mes biens personnels'], ['PARTNERS', 'Grandir avec des associés'], ['INVESTORS', 'Faire entrer des investisseurs']] },
] as const;

export type Answers = Partial<Record<(typeof QUESTIONS)[number]['id'], string>>;
export type SimResult = { recommended: string; alternative: string | null; reasons: string[]; steps: string[]; requiresHumanReview: boolean; handoff: 'FORMALISATION' | 'ESPACE_JURIDIQUE'; rulesetVersion: string; status: 'PRE_DIAGNOSTIC_NON_OPPOSABLE' };

/** Short presentations of the legal forms shown on the simulator page. */
export const LEGAL_FORMS = [
  { code: 'EI', name: 'Entreprise individuelle', who: 'Seul(e), pour démarrer vite', pros: 'Formalités et coûts les plus légers, pas de capital.', cons: 'Tes biens personnels ne sont pas séparés de ceux de l’entreprise.' },
  { code: 'SARLU', name: 'SARL unipersonnelle', who: 'Seul(e), avec protection', pros: 'Responsabilité limitée aux apports, cadre rassurant pour les banques.', cons: 'Statuts et règles de gestion à respecter.' },
  { code: 'SARL', name: 'SARL pluripersonnelle', who: 'À plusieurs associés', pros: 'Forme la plus courante en OHADA, responsabilité limitée.', cons: 'Entrée de nouveaux associés plus encadrée.' },
  { code: 'SASU', name: 'SAS unipersonnelle', who: 'Seul(e), projet évolutif', pros: 'Statuts très libres, idéale pour accueillir des investisseurs plus tard.', cons: 'Statuts à rédiger avec soin.' },
  { code: 'SAS', name: 'SAS pluripersonnelle', who: 'Associés et investisseurs', pros: 'Grande souplesse, entrée d’investisseurs facilitée.', cons: 'Rédaction des statuts plus exigeante.' },
  { code: 'SA', name: 'Société anonyme (SA)', who: 'Grands projets, levées de fonds importantes', pros: 'Crédibilité forte, accès aux marchés financiers (BRVM), capital ouvert.', cons: 'Capital minimum de 10 000 000 FCFA (AUSCGIE art. 387), conseil d’administration et commissaire aux comptes obligatoires.' },
] as const;

/** Non-commercial and cooperative structures offered after the simulator (distinct legal regimes, human review). */
export const OTHER_STRUCTURES = [
  { code: 'SCOOPS', name: 'Société coopérative simplifiée (SCOOPS)', who: 'Au moins 5 membres : agriculture, artisanat, commerce', law: 'Acte uniforme OHADA relatif aux sociétés coopératives (2010)' },
  { code: 'COOP-CA', name: 'Coopérative avec conseil d’administration (COOP-CA)', who: 'Au moins 15 membres, organisation plus structurée', law: 'Acte uniforme OHADA relatif aux sociétés coopératives (2010)' },
  { code: 'ASSOCIATION', name: 'Association', who: 'Projet sans but lucratif : culture, sport, quartier', law: 'Ordonnance n° 2024-368 du 12 juin 2024 relative à l’organisation de la société civile' },
  { code: 'ONG', name: 'ONG', who: 'Association à but humanitaire ou de développement', law: 'Ordonnance n° 2024-368 du 12 juin 2024 (organisations de la société civile) et formalités auprès du ministère de l’Intérieur' },
  { code: 'FONDATION', name: 'Fondation', who: 'Affecter un patrimoine à une œuvre d’intérêt général', law: 'Ordonnance n° 2024-368 du 12 juin 2024 relative à l’organisation de la société civile (fondations)' },
  { code: 'SCI', name: 'Société civile immobilière (SCI)', who: 'Détenir et gérer à plusieurs un bien immobilier', law: 'Droit civil national (hors AUSCGIE) — à confirmer selon le pays' },
  { code: 'GIE', name: 'Groupement d’intérêt économique (GIE)', who: 'Mettre en commun des moyens entre entreprises sans fusionner', law: 'AUSCGIE révisé, art. 869 à 885' },
  { code: 'SUCCURSALE', name: 'Succursale d’une société', who: 'Ouvrir un établissement autonome d’une société existante', law: 'AUSCGIE révisé, art. 116 à 120' },
  { code: 'BUREAU_REP', name: 'Bureau de représentation', who: 'Prospecter et représenter une société étrangère, sans vendre', law: 'AUSCGIE révisé, art. 120-1 à 120-5' },
  { code: 'FILIALE_ETR', name: 'Filiale d’une société étrangère', who: 'Créer une nouvelle société dans le pays avec une société étrangère comme associée', law: 'AUSCGIE révisé (SARL, SAS ou SA)' },
] as const;

export function simulate(a: Answers): SimResult {
  const base = { rulesetVersion: RULESET_VERSION, status: 'PRE_DIAGNOSTIC_NON_OPPOSABLE' as const };
  const solo = a.team !== 'MANY';
  let recommended: string; let alternative: string;
  const reasons: string[] = [];
  if (a.goal === 'INVESTORS') { recommended = solo ? 'SASU' : 'SAS'; alternative = solo ? 'SARLU' : 'SARL'; reasons.push('Tu veux accueillir des investisseurs : la SAS offre des statuts souples (AUSCGIE).', 'La responsabilité est limitée à tes apports.'); }
  else if (a.goal === 'SIMPLE' && solo) { recommended = 'EI'; alternative = 'SARLU'; reasons.push('Seul(e) et pour démarrer simplement : l’entreprise individuelle est la plus légère.', 'Attention : tes biens personnels ne sont pas séparés.'); }
  else if (a.goal === 'PARTNERS' && a.team === 'ONE') { recommended = 'SASU'; alternative = 'SARLU'; reasons.push('Tu es seul(e) aujourd’hui : une société à associé unique suffit pour commencer.', 'La SASU accueille facilement de futurs associés sans changer de forme.'); }
  else if (a.goal === 'PARTNERS' || !solo) { recommended = 'SARL'; alternative = 'SAS'; reasons.push('À plusieurs : la SARL est la forme la plus utilisée dans l’espace OHADA.', 'Chaque associé n’est engagé qu’à hauteur de ses apports.'); }
  else { recommended = 'SARLU'; alternative = 'SASU'; reasons.push('Tu veux protéger ton patrimoine : la SARL unipersonnelle limite ta responsabilité.', 'Tu restes seul(e) maître de ton entreprise.'); }
  if (a.team === 'UNSURE') { alternative = ({ EI: 'SARL', SARLU: 'SARL', SASU: 'SAS' } as Record<string, string>)[recommended] ?? alternative; reasons.push('Si tu as finalement des associés, choisis plutôt la forme proposée en second : nous te le redemanderons avant de préparer le dossier.'); }
  if (a.team === 'UNSURE') reasons.push('Tu ne sais pas encore si tu seras seul(e) : une forme évolutive te laisse le choix plus tard.');
  else if (a.activity === 'AGRI') reasons.push('Agriculture / élevage : une société coopérative (OHADA) peut aussi être étudiée.');
  else reasons.push('Le budget seul ne fixe ni la forme ni le capital : il sera confirmé avec toi.');
  const review = a.country === 'OHADA' || a.activity === 'OTHER';
  if (review) reasons.push('Ton pays ou ton activité demande une vérification complémentaire par un juriste.');
  const steps = ['Créer ton ONE ID', 'Déposer ta CNI ou passeport dans le coffre', 'Nous préparons les statuts, le bail et les formulaires', 'Dépôt au guichet unique après validation du dossier'];
  return { ...base, recommended, alternative, reasons: reasons.slice(0, 4), steps, requiresHumanReview: review, handoff: 'FORMALISATION' };
}

/** CEPICI base fees (fiches CEPICI au 29/10/2026), excluding lease, stamps, notary, proportional duties. */
export function cepiciBaseFee(form: string, taxablePv = false) {
  if (form === 'EI') return 10_000;
  return 15_000 + (taxablePv ? 25_000 : 0);
}
/** Domiciliation d'entreprise (option) : 25 000 FCFA par mois, sur 3, 6 ou 12 mois. */
export const DOMICILIATION_MONTHLY = 25_000;
export const DOMICILIATION_DURATIONS = [3, 6, 12] as const;
export const EDFE_URL = 'https://e-impots.gouv.ci';
export const LEASE_MINIMUM_TOTAL = 25_000;
export function leaseFees(monthlyRent: number, pages = 4) {
  if (!Number.isFinite(monthlyRent) || monthlyRent < 0 || monthlyRent > 1e12 || !Number.isSafeInteger(pages) || pages < 1 || pages > 100) throw new Error('Montant du loyer ou nombre de pages invalide.');
  const proportional = Math.round(monthlyRent * 12 * 0.025);
  // Minimum réglementaire d'enregistrement : 25 000 FCFA.
  const registration = Math.max(LEASE_MINIMUM_TOTAL, proportional);
  const stamps = 500 * pages * 4;
  return { proportional, registration, stamps, minimumAdjustment: 0, total: registration + stamps };
}
export function quote(form: string, opts: { monthlyRent?: number; leaseMonths?: number; leasePages?: number; taxablePv?: boolean; importExport?: boolean } = {}) {
  const lines: { label: string; amount: number; kind: 'REGLEMENTAIRE' | 'HONORAIRES' | 'CONDITIONNEL' }[] = [
    { label: `Frais CEPICI de base (${form})`, amount: form === 'EI' ? 10_000 : 15_000, kind: 'REGLEMENTAIRE' },
  ];
  if (opts.taxablePv && form !== 'EI') lines.push({ label: 'Procès-verbal au droit fixe', amount: 25_000, kind: 'CONDITIONNEL' });
  // Le bail est obligatoire : enregistrement sur les loyers annuels (12 mois) + timbres.
  const bail = leaseFees(opts.monthlyRent ?? 0, opts.leasePages ?? 4);
  lines.push({ label: 'Enregistrement du bail (2,5 % des loyers annuels, minimum 25 000 FCFA)', amount: bail.registration, kind: 'REGLEMENTAIRE' });
  lines.push({ label: 'Timbres du bail', amount: bail.stamps, kind: 'REGLEMENTAIRE' });
  if (opts.importExport) lines.push({ label: 'Code import-export', amount: 30_000, kind: 'CONDITIONNEL' });
  lines.push({ label: 'Honoraires Sankofa (hors frais réglementaires)', amount: formalizationFee(form), kind: 'HONORAIRES' });
  lines.push({ label: SANKOFA_VAT_LABEL, amount: sankofaVat(formalizationFee(form)), kind: 'HONORAIRES' });
  return { lines, total: lines.reduce((s, l) => s + l.amount, 0), version: QUOTE_VERSION };
}
/** V5.1 § 7 — transparent quote: official fees, conditional fees and Sankofa fees are shown apart. */
export const QUOTE_VERSION = 'CI-QUOTE-2026-11';
export const QUOTE_VALIDITY_DAYS = 30;
export const QUOTE_KIND_LABEL = { REGLEMENTAIRE: 'Frais officiels (payés à l’administration)', CONDITIONNEL: 'Frais selon ta situation', HONORAIRES: 'Honoraires SANKOFA ONE' } as const;
export const QUOTE_EXCLUSIONS = ['Frais de notaire si ta forme l’exige', 'Dépôt du capital en banque', 'Options choisies : domiciliation, DFE, code import-export'];
export { fcfa } from './money';

export const LANGUAGES = [
  ['fr', 'Français'], ['en', 'English'], ['pt', 'Português'], ['es', 'Español'], ['ar', 'العربية'],
  ['dyu', 'Dioula'], ['sef', 'Sénoufo'], ['bet', 'Bété'], ['bci', 'Baoulé'], ['any', 'Agni'],
  ['bm', 'Bambara'], ['wo', 'Wolof'], ['ff', 'Peul / Fulfulde'], ['srr', 'Sérère'], ['dyo', 'Diola / Jola'], ['snk', 'Soninké'], ['son', 'Songhaï'], ['tmh', 'Tamasheq'],
  ['mos', 'Mooré'], ['gux', 'Gourmantché'], ['ha', 'Haoussa'], ['dje', 'Zarma'], ['kr', 'Kanouri'], ['fon', 'Fon'], ['yo', 'Yoruba'], ['bba', 'Bariba'], ['ddn', 'Dendi'],
  ['ee', 'Éwé'], ['kbp', 'Kabiyè'], ['gej', 'Mina / Gen'], ['kdh', 'Tem'], ['pov', 'Kriol bissau-guinéen'], ['bjt', 'Balante'], ['mnk', 'Mandingue'], ['mfv', 'Manjaque'],
  ['emk', 'Malinké'], ['sus', 'Soussou'], ['kpe', 'Kpellé'], ['kss', 'Kissi'], ['ewo', 'Ewondo'], ['bas', 'Bassa'], ['dua', 'Douala'], ['bai', 'Bamiléké'],
  ['ln', 'Lingala'], ['sw', 'Swahili'], ['kg', 'Kikongo'], ['lua', 'Tshiluba'], ['zne', 'Zandé'], ['ktu', 'Kituba'], ['tek', 'Téké'], ['vif', 'Vili'],
  ['sg', 'Sango'], ['gba', 'Gbaya'], ['bjo', 'Banda'], ['shu', 'Arabe tchadien'], ['sba', 'Ngambay'], ['mde', 'Maba'],
  ['fan', 'Fang'], ['mye', 'Myènè'], ['puu', 'Punu'], ['nzb', 'Nzébi'], ['bvb', 'Bubi'], ['fab', 'Annobonais'], ['fpe', 'Pichi'], ['bnm', 'Benga'],
  ['zdj', 'Shingazidja'], ['wni', 'Shindzuani'], ['wlc', 'Shimwali'], ['swb', 'Shimaore'],
  ['ig', 'Igbo'], ['pcm', 'Pidgin nigérian'], ['tw', 'Akan / Twi'], ['dag', 'Dagbani'], ['gaa', 'Ga'], ['fat', 'Fanti'],
  ['bsq', 'Bassa (Liberia)'], ['kro', 'Kru'], ['vai', 'Vaï'], ['lir', 'Anglais libérien'], ['kri', 'Krio'], ['men', 'Mendé'], ['tem', 'Temné'], ['lia', 'Limba'],
  ['mey', 'Hassanya'], ['kea', 'Créole cap-verdien'], ['cri', 'Forro'], ['aoa', 'Angolar'], ['pre', 'Principense'],
  ['ber', 'Amazigh / Berbère'], ['tzm', 'Tamazight'], ['shi', 'Tachelhit'], ['rif', 'Tarifit'], ['ary', 'Darija marocaine'], ['kab', 'Kabyle'], ['shy', 'Chaoui'], ['arq', 'Darija algérienne'],
  ['aeb', 'Darija tunisienne'], ['ayl', 'Arabe libyen'], ['tuq', 'Toubou'], ['jbn', 'Nafoussi'], ['arz', 'Arabe égyptien'], ['aec', 'Saïdi'], ['fia', 'Nubien'], ['siz', 'Siwi'], ['bej', 'Bedja'],
  ['apd', 'Arabe soudanais'], ['fvr', 'Four'], ['mls', 'Massalit'], ['din', 'Dinka'], ['nus', 'Nuer'], ['bfa', 'Bari'], ['shk', 'Shilluk'],
  ['kik', 'Kikuyu'], ['luo', 'Dholuo'], ['luy', 'Luhya'], ['kam', 'Kamba'], ['suk', 'Sukuma'], ['hay', 'Haya'], ['jmc', 'Chaga'], ['mas', 'Maasaï'],
  ['lg', 'Luganda'], ['nyn', 'Runyankole'], ['teo', 'Ateso'], ['ach', 'Acholi'], ['rw', 'Kinyarwanda'], ['rn', 'Kirundi'],
  ['am', 'Amharique'], ['om', 'Oromo'], ['so', 'Somali'], ['ti', 'Tigrigna'], ['sid', 'Sidamo'], ['tig', 'Tigré'], ['ssy', 'Saho'], ['aa', 'Afar'], ['ymm', 'Maay'],
  ['umb', 'Umbundu'], ['kmb', 'Kimbundu'], ['cjk', 'Tchokwé'], ['kj', 'Kwanyama'], ['vmw', 'Makhuwa'], ['ts', 'Tsonga'], ['seh', 'Sena'], ['ndc', 'Ndau'],
  ['ny', 'Chichewa / Nyanja'], ['bem', 'Bemba'], ['toi', 'Tonga'], ['loz', 'Lozi'], ['lun', 'Lunda'], ['sn', 'Shona'], ['nd', 'Ndébélé'], ['ve', 'Venda'],
  ['yao', 'Yao'], ['tum', 'Tumbuka'], ['ngl', 'Lomwe'], ['ng', 'Oshiwambo'], ['hz', 'Herero'], ['naq', 'Khoekhoe / Nama'], ['af', 'Afrikaans'], ['kck', 'Kalanga'],
  ['zu', 'Zoulou'], ['xh', 'Xhosa'], ['st', 'Sesotho'], ['tn', 'Setswana'], ['ss', 'Swati'], ['mg', 'Malgache'], ['mfe', 'Créole mauricien'], ['bho', 'Bhojpuri'], ['crs', 'Créole seychellois'],
] as const;
/** Up to five traditional languages most spoken per country (fewer where the country has fewer distinct living languages). */
export const COUNTRY_LANGUAGES: Record<string, string[]> = {
  // CI : dioula retiré en Côte d'Ivoire (Olivier, 20 nov. 2026).
  CI: ['emk', 'sef', 'bet', 'bci', 'any'], SN: ['wo', 'ff', 'srr', 'dyo', 'snk'], ML: ['bm', 'ff', 'snk', 'son', 'tmh'], BF: ['mos', 'dyu', 'ff', 'gux', 'son'],
  NE: ['ha', 'dje', 'ff', 'tmh', 'kr'], BJ: ['fon', 'yo', 'bba', 'ddn', 'ff'], TG: ['ee', 'kbp', 'gej', 'kdh', 'ff'], GW: ['pov', 'ff', 'bjt', 'mnk', 'mfv'],
  GN: ['ff', 'emk', 'sus', 'kpe', 'kss'], CM: ['bai', 'ewo', 'ff', 'bas', 'dua'], CD: ['ln', 'sw', 'kg', 'lua', 'zne'], CG: ['ln', 'kg', 'ktu', 'tek', 'vif'],
  CF: ['sg', 'gba', 'bjo', 'zne', 'ff'], TD: ['shu', 'sba', 'kr', 'mde', 'ff'], GA: ['fan', 'mye', 'puu', 'nzb', 'tek'], GQ: ['fan', 'bvb', 'fab', 'fpe', 'bnm'],
  KM: ['zdj', 'wni', 'wlc', 'swb', 'sw'], NG: ['ha', 'yo', 'ig', 'ff', 'pcm'], GH: ['tw', 'ee', 'dag', 'gaa', 'fat'], LR: ['kpe', 'bsq', 'kro', 'vai', 'lir'],
  SL: ['kri', 'men', 'tem', 'lia', 'kss'], GM: ['mnk', 'wo', 'ff', 'dyo', 'snk'], MR: ['mey', 'ff', 'snk', 'wo', 'ber'], CV: ['kea'], ST: ['cri', 'aoa', 'pre', 'kea'],
  MA: ['tzm', 'shi', 'rif', 'ary', 'mey'], DZ: ['kab', 'tzm', 'shy', 'arq', 'tmh'], TN: ['aeb', 'ber'], LY: ['ayl', 'ber', 'tmh', 'tuq', 'jbn'], EG: ['arz', 'aec', 'fia', 'siz', 'bej'],
  SD: ['apd', 'bej', 'fvr', 'fia', 'mls'], SS: ['din', 'nus', 'bfa', 'zne', 'shk'],
  KE: ['sw', 'kik', 'luo', 'luy', 'kam'], TZ: ['sw', 'suk', 'hay', 'jmc', 'mas'], UG: ['lg', 'sw', 'nyn', 'teo', 'ach'], RW: ['rw', 'sw'], BI: ['rn', 'sw'],
  ET: ['am', 'om', 'so', 'ti', 'sid'], ER: ['ti', 'tig', 'bej', 'ssy', 'aa'], DJ: ['so', 'aa'], SO: ['so', 'ymm', 'sw'],
  AO: ['umb', 'kmb', 'kg', 'cjk', 'kj'], MZ: ['vmw', 'ts', 'seh', 'ndc', 'ny'], ZM: ['ny', 'bem', 'toi', 'loz', 'lun'], ZW: ['sn', 'nd', 'toi', 've', 'ts'],
  MW: ['ny', 'yao', 'tum', 'ngl', 'seh'], NA: ['ng', 'hz', 'naq', 'af', 'loz'], BW: ['tn', 'kck', 'hz', 'naq', 'loz'], ZA: ['zu', 'xh', 'st', 'tn', 'af'],
  LS: ['st', 'zu', 'xh'], SZ: ['ss', 'zu', 'ts'], MG: ['mg'], MU: ['mfe', 'bho'], SC: ['crs'],
};
export const INTERNATIONAL_LANGS = ['fr', 'en', 'pt', 'es', 'ar'];
// Official modern language Djeli uses first in each country (fr by default).
const OFFICIAL_BY_LANG: Record<string, string[]> = {
  en: ['NG', 'GH', 'KE', 'UG', 'TZ', 'ZA', 'ZM', 'ZW', 'MW', 'BW', 'NA', 'LS', 'SZ', 'LR', 'SL', 'GM', 'SS', 'ET', 'ER', 'RW', 'MU', 'SC'],
  pt: ['AO', 'MZ', 'GW', 'CV', 'ST'],
  es: ['GQ'],
  ar: [...ARABIC_UI_COUNTRIES],
};
export function officialLang(country: string): string {
  for (const [l, cs] of Object.entries(OFFICIAL_BY_LANG)) if (cs.includes(country)) return l;
  return 'fr';
}
export const languageName = (code: string) => LANGUAGES.find(([c]) => c === code)?.[1] ?? code;
