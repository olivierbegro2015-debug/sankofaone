// Browser-safe, deterministic standard partnership agreement between Legalis Africa (publisher of Sankofa One) and a
// professional partner. OHADA member states: Uniform Acts + the national law of the partner's state (Ivorian statutes
// are cited for Côte d'Ivoire only). Other African states: the national law of the partner's state, without any
// OHADA reference and without inventing statute numbers. The same model feeds the PDF, the fingerprint and the tests.
import { COMPANY } from './legal';
import { countryName } from './countries';
import { NATIONAL_LAW } from './nationalLaw';
import { GLOBAL_LAW } from './globalLaw';
import { PROFESSION_LABELS } from './partnerProfessions';
import { BOOKING_FEE_RATE } from './payments';
import { WORLD_ROWS } from './countryData';
import { officialUiLang } from './i18n';
import { arabic, portuguese } from './partnerContractIntl';

export const PARTNER_CONTRACT_VERSION = 'SANKOFA-CONVENTION-PARTENAIRE-2026-11-a';

export type PartnerContractInput = { country: string; profession: string; organization: string; registrationNumber: string; phone: string; representative: string; email: string };
export type ContractLang = 'fr' | 'en' | 'pt' | 'ar';
export type PartnerContract = {
  version: string; lang: ContractLang; basis: 'OHADA' | 'NATIONAL'; country: string;
  title: string; refs: string; parties: [string, string][]; sections: [string, string][]; signers: [string, string]; footer: string; place: string;
};

const LEGAL_PROFESSIONS = ['notaire', 'avocat', 'conseiller_juridique', 'commissaire_justice', 'expert_comptable', 'cabinet_gestion'];
const PROFESSION_EN: Record<string, string> = {
  notaire: 'Notary', avocat: 'Lawyer', conseiller_juridique: 'Licensed legal adviser', commissaire_justice: 'Judicial officer', expert_comptable: 'Chartered accountant',
  cabinet_gestion: 'Licensed management firm', marketplace: 'Marketplace', courtier_assurance: 'Insurance broker', banque: 'Bank', agence_voyage: 'Travel agency',
  fenacci: 'FENACCI', ucci: 'UCCI', gude_pme: 'GUDE-PME',
};
const englishName = (code: string) => new RegExp(`^${code}\\|[^|]*\\|[^|]*\\|([^|]+)\\|`, 'm').exec(WORLD_ROWS)?.[1] ?? countryName(code);
const pct = `${Math.round(BOOKING_FEE_RATE * 100)}`;

/** Language of the agreement: the official language of the partner's country (English, Portuguese, Arabic), French otherwise. */
export const contractLang = (country: string): ContractLang => { const l = officialUiLang(country); return l === 'en' || l === 'pt' || l === 'ar' ? l : 'fr'; };
export const contractBasis = (country: string): 'OHADA' | 'NATIONAL' => NATIONAL_LAW[country.toUpperCase()] ? 'OHADA' : 'NATIONAL';

function professionClauseFr(p: string, here: string): string {
  if (LEGAL_PROFESSIONS.includes(p)) return `Le Partenaire demeure soumis aux règles législatives, réglementaires et déontologiques de sa profession applicables ${here}, notamment au secret professionnel et aux règles d’indépendance, de conflit d’intérêts, de sollicitation de clientèle et de fixation des honoraires. Aucune stipulation de la convention ne peut être interprétée comme un partage d’honoraires prohibé, une délégation d’actes réservés à sa profession ou une atteinte à son indépendance ; en cas de doute, la règle professionnelle prévaut. Le Partenaire accomplit seul les actes réservés à sa profession : Sankofa One prépare des projets et des informations, sans jamais les valider à sa place.`;
  if (p === 'banque') return `La Banque agit dans le cadre de son agrément et de la réglementation bancaire applicable ${here}. Les décisions d’entrée en relation, d’ouverture de compte et de crédit ainsi que les diligences de connaissance du client relèvent exclusivement de la Banque. Sankofa One ne transmet le dossier d’un Client qu’avec le consentement exprès de celui-ci et n’agit ni comme établissement de crédit, ni comme intermédiaire en opérations de banque.`;
  if (p === 'courtier_assurance') return `Le Partenaire exerce l’intermédiation en assurance sous son propre agrément, dans le respect de la réglementation des assurances applicable ${here}, et remplit seul ses obligations d’information et de conseil envers les Clients. Sankofa One n’agit ni comme assureur, ni comme intermédiaire d’assurance.`;
  if (p === 'agence_voyage') return 'Le Partenaire émet les titres de transport et organise les prestations de voyage sous sa propre licence et sa seule responsabilité, y compris envers les transporteurs. Le prix des billets est réglé directement au Partenaire : Sankofa One n’encaisse aucun paiement de billet. Les données des voyageurs ne lui sont communiquées qu’après acceptation de son devis par le Client, pour la seule émission du billet.';
  if (p === 'gude_pme') return 'Le GUDE-PME agit dans le cadre des missions de service public que lui confient les textes qui l’instituent et selon ses propres procédures. La convention ne lui retire ni ne lui transfère aucune prérogative, et Sankofa One ne se présente jamais comme agissant au nom du GUDE-PME ou de l’État. Le GUDE-PME n’oriente une entreprise vers la plateforme qu’avec l’accord de celle-ci, qui reste libre de choisir ses prestataires, et ne transmet à Sankofa One aucune donnée d’une entreprise sans son consentement.';
  if (p === 'marketplace') return `Le Partenaire est seul responsable des produits et services qu’il propose, de leur conformité, de leur prix, de leur livraison et de l’information loyale des Clients, dans le respect de la réglementation applicable ${here} en matière de commerce et de protection des consommateurs.`;
  return 'Le Partenaire agit dans les limites de son objet statutaire, au bénéfice de ses membres. Il ne transmet à Sankofa One aucune donnée d’un membre sans le consentement de ce dernier et ne peut se prévaloir de la convention pour imposer un service à ses membres.';
}
function professionClauseEn(p: string): string {
  const here = 'in the Partner’s country of practice';
  if (LEGAL_PROFESSIONS.includes(p)) return `The Partner remains bound by the statutory, regulatory and ethical rules of its profession applicable ${here}, in particular professional secrecy and the rules on independence, conflicts of interest, solicitation of clients and fees. Nothing in this agreement shall be construed as a prohibited fee-sharing arrangement, a delegation of acts reserved to its profession or an impairment of its independence; in case of doubt, the professional rule prevails. The Partner alone performs the acts reserved to its profession: Sankofa One prepares drafts and information and never validates them in its place.`;
  if (p === 'banque') return `The Bank acts under its licence and the banking regulations applicable ${here}. Decisions to enter into a relationship, open an account or grant credit, and know-your-customer checks, are the sole responsibility of the Bank. Sankofa One only transmits a Client’s file with that Client’s express consent and acts neither as a credit institution nor as a banking intermediary.`;
  if (p === 'courtier_assurance') return `The Partner carries out insurance intermediation under its own licence, in compliance with the insurance regulations applicable ${here}, and alone fulfils its duties to inform and advise Clients. Sankofa One acts neither as an insurer nor as an insurance intermediary.`;
  if (p === 'agence_voyage') return 'The Partner issues tickets and arranges travel services under its own licence and sole responsibility, including towards carriers. Ticket prices are paid directly to the Partner: Sankofa One collects no ticket payment. Travellers’ data are disclosed to it only after the Client has accepted its quote, solely to issue the ticket.';
  if (p === 'gude_pme') return 'GUDE-PME acts within the public-service missions conferred on it by its founding instruments and under its own procedures. This agreement neither removes nor transfers any of its prerogatives, and Sankofa One never presents itself as acting on behalf of GUDE-PME or the State. GUDE-PME refers a business to the platform only with that business’s agreement, which remains free to choose its providers, and transmits no business data to Sankofa One without its consent.';
  if (p === 'marketplace') return `The Partner is solely responsible for the products and services it offers, their conformity, price and delivery, and for fair information to Clients, in compliance with the trade and consumer protection rules applicable ${here}.`;
  return 'The Partner acts within the limits of its statutory purpose, for the benefit of its members. It transmits no member data to Sankofa One without that member’s consent and may not rely on this agreement to impose any service on its members.';
}

function french(i: PartnerContractInput, k: string): PartnerContract {
  const n = NATIONAL_LAW[k]; const g = GLOBAL_LAW[k]; const ohada = Boolean(n);
  const name = countryName(k);
  const here = n ? n.inCountry : 'dans l’État d’exercice du Partenaire';
  const ci = k === 'CI';
  const dp = ci ? 'la loi n° 2013-450 du 19 juin 2013 relative à la protection des données à caractère personnel' : `la législation applicable ${here} en matière de protection des données à caractère personnel`;
  const et = ci ? 'la loi n° 2013-546 du 30 juillet 2013 relative aux transactions électroniques' : `la législation applicable ${here} en matière de transactions électroniques`;
  const registry = g && g.lang !== 'ar' ? ` (pour les sociétés : ${g.registry})` : '';
  const sections: [string, string][] = [
    ['Objet', 'La présente convention fixe les conditions dans lesquelles le Partenaire, professionnel indépendant, rejoint le réseau des partenaires de la plateforme Sankofa One éditée par Legalis Africa, accède à son espace partenaire et propose ses services aux entrepreneurs utilisateurs de la plateforme (les « Clients »). Elle est conclue sans exclusivité de part et d’autre.'],
    ['Documents contractuels', 'La relation entre les Parties est régie par la présente convention, les conditions générales d’utilisation de Sankofa One et la politique de confidentialité publiées sur la plateforme à la date de signature. En cas de contradiction, la présente convention prévaut. Aucune condition générale du Partenaire ne s’applique sans l’accord écrit de Legalis Africa.'],
    ['Indépendance du Partenaire', `Le Partenaire exerce son activité en toute indépendance, sous sa seule responsabilité et selon ses propres méthodes. La convention ne crée entre les Parties ni lien de subordination, ni société, ni mandat. Le Partenaire n’est ni agent commercial, ni commissionnaire, ni courtier de Legalis Africa${ohada ? ' au sens des dispositions de l’Acte uniforme relatif au droit commercial général consacrées aux intermédiaires de commerce' : ''} ; il ne peut ni engager Legalis Africa, ni conclure d’acte en son nom.`],
    ['Conditions d’accès et vérification', `L’espace partenaire complet n’est ouvert qu’après la vérification, par Legalis Africa, de l’inscription du Partenaire à son ordre professionnel, de son agrément ou de son immatriculation (n° ${i.registrationNumber}), puis la contresignature de la présente convention. Le Partenaire informe Legalis Africa sans délai, par la plateforme, de toute suspension, radiation, retrait d’agrément, procédure disciplinaire ou procédure collective le concernant. Legalis Africa peut à tout moment demander la preuve que ces conditions restent remplies.`],
    ['Règles propres à la profession du Partenaire', professionClauseFr(i.profession, here)],
    ['Engagements du Partenaire', 'Le Partenaire s’engage à : (a) fournir des informations exactes et à jour ; (b) n’agir pour un Client qu’avec son mandat ou son consentement écrit, recueilli par la plateforme lorsque celle-ci le prévoit ; (c) traiter les Clients avec loyauté et diligence, dans les délais annoncés ; (d) ne jamais présenter Sankofa One ou Legalis Africa comme une administration, un guichet officiel ou une autorité publique, ni se prévaloir d’une connexion officielle avec une administration qui n’existe pas ; (e) ne jamais fabriquer, modifier ou transmettre un document officiel faux ou falsifié, notamment une immatriculation, un identifiant fiscal, une attestation ou un agrément ; (f) préserver la sécurité de ses accès et signaler sans délai tout usage non autorisé de son compte.'],
    ['Engagements de Legalis Africa', 'Legalis Africa s’engage à : (a) mettre à la disposition du Partenaire les outils de l’espace partenaire correspondant à sa profession ; (b) mettre en œuvre des mesures de sécurité raisonnables, dont un journal des opérations et la conservation intacte des documents signés ; (c) informer le Partenaire des évolutions substantielles de la plateforme ; (d) orienter les demandes des Clients avec impartialité. Legalis Africa est tenue d’une obligation de moyens ; elle ne garantit aucun volume de Clients ni de chiffre d’affaires.'],
    ['Conditions financières', `Le Partenaire fixe librement le prix de ses prestations dans son espace, dans le respect des règles tarifaires de sa profession. Pour chaque rendez-vous ou prestation réservé par la plateforme, des frais de réservation égaux à ${pct} % du prix, réglés par le Client lors de la réservation, sont perçus par Legalis Africa par l’intermédiaire du prestataire de paiement de la plateforme. L’accès à l’espace partenaire ne donne lieu à aucun droit d’entrée. Toute autre rémunération entre les Parties, notamment une commission, ne peut résulter que d’un avenant écrit. Chaque Partie supporte les impôts et taxes dont elle est redevable.`],
    ['Confidentialité et secret professionnel', 'Chaque Partie garde confidentielles les informations non publiques reçues de l’autre Partie ou des Clients à l’occasion de la convention et ne les utilise que pour son exécution. Cette obligation s’ajoute au secret professionnel auquel le Partenaire peut être tenu ; elle survit cinq ans après la fin de la convention, et sans limite de durée pour les données des Clients et les secrets protégés par la loi.'],
    ['Protection des données à caractère personnel', `Chaque Partie est responsable des traitements de données à caractère personnel qu’elle met en œuvre pour son propre compte et respecte ${dp}. Le Partenaire n’accède aux données d’un Client qu’à travers les accès que ce dernier lui ouvre sur la plateforme et pour la seule mission confiée ; il ne les copie, ne les cède ni ne les réutilise à d’autres fins. Les Parties mettent en œuvre des mesures de sécurité adaptées et s’informent mutuellement, dans les 72 heures après en avoir eu connaissance, de toute violation de données concernant les Clients. À la fin de la convention, le Partenaire cesse tout accès ; les Clients restent propriétaires de leurs données et de leurs documents.`],
    ['Lutte contre le blanchiment, la corruption et la fraude documentaire', `Les Parties respectent la réglementation applicable ${here} en matière de lutte contre le blanchiment de capitaux, le financement du terrorisme et la corruption. Le Partenaire s’interdit d’offrir ou d’accepter tout avantage indu lié à la convention. Toute fraude documentaire, toute fausse déclaration ou tout usage de documents falsifiés autorise la suspension immédiate de l’accès et, le cas échéant, le signalement aux autorités compétentes.`],
    ['Signes distinctifs et propriété intellectuelle', 'Les dénominations, marques et logos SANKOFA ONE et LEGALIS AFRICA, ainsi que la plateforme, ses textes, modèles et logiciels, restent la propriété exclusive de Legalis Africa. Pendant la durée de la convention, le Partenaire peut faire état de sa qualité de partenaire de Sankofa One, sans modifier les logos ni laisser croire à une exclusivité, à une certification de ses services ou à une garantie de Legalis Africa. Le Partenaire conserve la propriété de ses propres contenus et signes distinctifs.'],
    ['Responsabilité et assurance', 'Chaque Partie répond des dommages résultant de ses propres manquements. Le Partenaire est seul responsable des actes, conseils et prestations qu’il fournit aux Clients ; il justifie, lorsque sa profession l’exige, d’une assurance de responsabilité civile professionnelle en cours de validité. Legalis Africa ne répond ni du contenu des prestations du Partenaire, ni des interruptions de service dues à la maintenance, aux réseaux de télécommunication ou au fait d’un tiers.'],
    ['Force majeure', 'Aucune Partie n’est responsable d’un manquement causé par un événement de force majeure, imprévisible, irrésistible et extérieur. La Partie empêchée en informe l’autre sans délai ; si l’empêchement dure plus de soixante jours, chaque Partie peut résilier la convention sans indemnité.'],
    ['Durée, suspension et résiliation', 'La convention prend effet à la date de sa contresignature par Legalis Africa, qui ouvre l’espace partenaire complet, pour une durée indéterminée. Chaque Partie peut y mettre fin à tout moment par un préavis de trente jours notifié par la plateforme ou par courrier électronique. Legalis Africa peut suspendre l’accès sans préavis en cas de perte de l’inscription ou de l’agrément, de fraude, d’atteinte à la sécurité de la plateforme ou de manquement grave ; pour tout autre manquement, la résiliation intervient quinze jours après une mise en demeure restée sans effet. La fin de la convention n’affecte ni les prestations déjà réservées, menées à leur terme sauf fraude, ni les stipulations relatives à la confidentialité, aux données, à la responsabilité et aux différends.'],
    ['Preuve et signature électronique', `Les Parties concluent la convention par voie électronique sur la plateforme Sankofa One. La signature de chaque Partie résulte de son authentification par son compte, de son consentement exprès et de l’ajout d’un certificat daté indiquant l’empreinte SHA-256 du document signé. ${ohada ? `Conformément à ${et}, et en cohérence avec les principes posés par l’Acte uniforme relatif au droit commercial général pour les documents sous forme électronique, l’écrit` : `Dans toute la mesure permise par ${et}, l’écrit`} et la signature électroniques ont la même valeur que sur support papier dès lors que leur auteur est identifié et leur intégrité garantie. Chaque version signée est conservée sans modification possible et peut être téléchargée par les Parties. La présente clause vaut convention sur la preuve entre les Parties.`],
    ['Droit applicable', ohada ? `La convention est régie par les Actes uniformes de l’OHADA, directement applicables et obligatoires dans les États parties en vertu de l’article 10 du Traité relatif à l’harmonisation du droit des affaires en Afrique, et, pour les matières qu’ils ne régissent pas, par le droit ${n!.ofRepublic}, État d’exercice du Partenaire.` : `La convention est régie par le droit de l’État d’exercice du Partenaire : ${name}, y compris ses règles relatives aux contrats, à la protection des données et aux transactions électroniques.`],
    ['Règlement des différends', ohada ? `Les Parties recherchent d’abord une solution amiable pendant trente jours à compter de la notification écrite du différend. À défaut, elles peuvent recourir à une médiation conduite conformément à l’Acte uniforme relatif à la médiation du 23 novembre 2017. Si le différend persiste, il est porté devant les juridictions compétentes ${n!.inCountry} du ressort du domicile professionnel du Partenaire, sous réserve de la compétence de la Cour commune de justice et d’arbitrage (CCJA) pour l’application des Actes uniformes.` : 'Les Parties recherchent d’abord une solution amiable pendant trente jours à compter de la notification écrite du différend. À défaut, elles peuvent recourir à une médiation conventionnelle. Si le différend persiste, il est porté devant les juridictions compétentes de l’État d’exercice du Partenaire, du ressort de son domicile professionnel.'],
    ['Langue, modifications et dispositions finales', 'La convention est rédigée en français, langue qui fait foi. Legalis Africa peut faire évoluer la convention type : toute nouvelle version est notifiée au Partenaire trente jours avant son entrée en vigueur et soumise à sa signature, le Partenaire restant libre de résilier. Si une stipulation est déclarée nulle, les autres restent applicables. La convention exprime l’intégralité de l’accord des Parties sur son objet. Les notifications sont valablement faites par la plateforme ou aux adresses électroniques indiquées en tête de la convention.'],
  ];
  const refs = ohada
    ? ['Traité OHADA (art. 10)', 'Acte uniforme relatif au droit commercial général (révisé le 15 décembre 2010)', 'Acte uniforme relatif à la médiation (23 novembre 2017)', ...(ci ? ['loi n° 2013-450 (données personnelles)', 'loi n° 2013-546 (transactions électroniques)'] : [`droit ${n!.ofRepublic}`])].join(' ; ')
    : `Droit national de l’État d’exercice : ${name}`;
  const profession = PROFESSION_LABELS[i.profession] ?? i.profession;
  return {
    version: PARTNER_CONTRACT_VERSION, lang: 'fr', basis: ohada ? 'OHADA' : 'NATIONAL', country: k,
    title: 'Convention de partenariat Sankofa One', refs,
    parties: [
      ['Entre', `${COMPANY.name}, ${COMPANY.form} au capital de ${COMPANY.capital}, immatriculée au RCCM sous le n° ${COMPANY.rccm}, dont le siège est à ${COMPANY.seat}, éditrice de la plateforme Sankofa One, représentée par ${COMPANY.manager}, Gérant (ci-après « Legalis Africa »),`],
      ['Et', `${i.organization}, ${profession}, exerçant ${n ? n.inCountry : `dans l’État suivant : ${name}`}, inscrit(e), agréé(e) ou immatriculé(e) auprès de l’autorité compétente${registry} sous le n° ${i.registrationNumber}, représenté(e) par ${i.representative}, joignable au ${i.phone} et à l’adresse ${i.email} (ci-après « le Partenaire »).`],
    ],
    sections,
    signers: ['Pour LEGALIS AFRICA', `Pour ${i.organization}`],
    footer: `Convention de partenariat Sankofa One · ${PARTNER_CONTRACT_VERSION}`,
    place: 'Fait par voie électronique, en un exemplaire numérique conservé sur Sankofa One et téléchargeable par chaque Partie.',
  };
}

function english(i: PartnerContractInput, k: string): PartnerContract {
  const name = englishName(k); const g = GLOBAL_LAW[k];
  const sections: [string, string][] = [
    ['Purpose', 'This agreement sets out the terms on which the Partner, an independent professional, joins the partner network of the Sankofa One platform published by Legalis Africa, accesses its partner space and offers its services to the entrepreneurs using the platform (the “Clients”). It is entered into on a non-exclusive basis for both Parties.'],
    ['Contract documents', 'The relationship between the Parties is governed by this agreement, the Sankofa One terms of use and the privacy policy published on the platform on the date of signature. In case of conflict, this agreement prevails. No general terms of the Partner apply without the written consent of Legalis Africa.'],
    ['Independence of the Partner', 'The Partner carries out its activity independently, under its sole responsibility and using its own methods. This agreement creates no employment relationship, partnership, joint venture or agency between the Parties. The Partner is not a commercial agent, commission agent or broker of Legalis Africa and may neither bind Legalis Africa nor enter into any act on its behalf.'],
    ['Access conditions and verification', `The full partner space opens only after Legalis Africa has verified the Partner’s membership of its professional body, its licence or its registration (No. ${i.registrationNumber}), and after this agreement has been countersigned. The Partner shall promptly inform Legalis Africa, through the platform, of any suspension, striking-off, withdrawal of licence, disciplinary or insolvency proceedings concerning it. Legalis Africa may at any time ask for evidence that these conditions are still met.`],
    ['Rules specific to the Partner’s profession', professionClauseEn(i.profession)],
    ['Undertakings of the Partner', 'The Partner undertakes to: (a) provide accurate and up-to-date information; (b) act for a Client only under that Client’s written mandate or consent, collected through the platform where the platform provides for it; (c) treat Clients fairly and diligently, within the announced time frames; (d) never present Sankofa One or Legalis Africa as a public administration, an official one-stop shop or a public authority, nor claim any official connection with an administration that does not exist; (e) never fabricate, alter or transmit a false or falsified official document, in particular a registration, tax identifier, certificate or licence; (f) keep its access credentials secure and promptly report any unauthorised use of its account.'],
    ['Undertakings of Legalis Africa', 'Legalis Africa undertakes to: (a) make available to the Partner the partner-space tools matching its profession; (b) implement reasonable security measures, including an operations log and the unaltered storage of signed documents; (c) inform the Partner of substantial changes to the platform; (d) route Client requests impartially. Legalis Africa is bound by a best-efforts obligation and guarantees no volume of Clients or revenue.'],
    ['Financial terms', `The Partner freely sets the price of its services in its space, in compliance with the fee rules of its profession. For each appointment or service booked through the platform, a booking fee equal to ${pct}% of the price, paid by the Client at the time of booking, is collected by Legalis Africa through the platform’s payment provider. Access to the partner space involves no entry fee. Any other remuneration between the Parties, including a commission, may only result from a written amendment. Each Party bears the taxes for which it is liable.`],
    ['Confidentiality and professional secrecy', 'Each Party keeps confidential the non-public information received from the other Party or from Clients in connection with this agreement and uses it only to perform the agreement. This obligation is in addition to any professional secrecy binding the Partner; it survives for five years after the end of the agreement, and without time limit for Client data and secrets protected by law.'],
    ['Personal data protection', 'Each Party is responsible for the personal data processing it carries out on its own behalf and complies with the personal data protection rules applicable in the Partner’s country of practice. The Partner accesses a Client’s data only through the access that Client grants on the platform and solely for the assignment entrusted to it; it does not copy, transfer or reuse such data for other purposes. The Parties implement appropriate security measures and notify each other, within 72 hours of becoming aware of it, of any data breach affecting Clients. At the end of the agreement, the Partner ceases all access; Clients remain the owners of their data and documents.'],
    ['Anti-money laundering, anti-corruption and document fraud', 'The Parties comply with the rules applicable in the Partner’s country of practice on combating money laundering, terrorist financing and corruption. The Partner shall not offer or accept any undue advantage in connection with this agreement. Any document fraud, false statement or use of falsified documents entitles Legalis Africa to suspend access immediately and, where appropriate, to report to the competent authorities.'],
    ['Distinctive signs and intellectual property', 'The names, trademarks and logos SANKOFA ONE and LEGALIS AFRICA, as well as the platform, its texts, templates and software, remain the exclusive property of Legalis Africa. During the term of this agreement, the Partner may state that it is a Sankofa One partner, without altering the logos or suggesting any exclusivity, certification of its services or guarantee by Legalis Africa. The Partner retains ownership of its own content and distinctive signs.'],
    ['Liability and insurance', 'Each Party is liable for damage resulting from its own breaches. The Partner is solely responsible for the acts, advice and services it provides to Clients; where its profession so requires, it holds valid professional liability insurance. Legalis Africa is not liable for the content of the Partner’s services, nor for service interruptions due to maintenance, telecommunication networks or third parties.'],
    ['Force majeure', 'Neither Party is liable for a failure caused by an unforeseeable, irresistible and external event of force majeure. The affected Party informs the other without delay; if the impediment lasts more than sixty days, either Party may terminate the agreement without compensation.'],
    ['Term, suspension and termination', 'This agreement takes effect on the date of its countersignature by Legalis Africa, which opens the full partner space, for an indefinite term. Either Party may terminate it at any time with thirty days’ notice given through the platform or by email. Legalis Africa may suspend access without notice in the event of loss of registration or licence, fraud, a threat to platform security or a serious breach; for any other breach, termination takes effect fifteen days after a formal notice that remains unremedied. Termination does not affect services already booked, which are completed save in case of fraud, nor the clauses on confidentiality, data, liability and disputes.'],
    ['Evidence and electronic signature', 'The Parties conclude this agreement electronically on the Sankofa One platform. Each Party’s signature results from its authentication through its account, its express consent and the addition of a dated certificate showing the SHA-256 fingerprint of the signed document. To the fullest extent permitted by the law on electronic transactions in force in the Partner’s country of practice, the electronic record and signature have the same value as paper, provided the signatory is identified and integrity is guaranteed. Each signed version is stored in a form that cannot be altered and may be downloaded by the Parties. This clause constitutes an evidence agreement between the Parties.'],
    ['Governing law', `This agreement is governed by the laws of the Partner’s country of practice: ${name}, including its rules on contracts, personal data protection and electronic transactions.`],
    ['Dispute resolution', 'The Parties shall first seek an amicable settlement for thirty days from written notice of the dispute. Failing that, they may refer the dispute to mediation. If the dispute persists, it shall be brought before the competent courts of the Partner’s country of practice having jurisdiction over its place of business.'],
    ['Language, amendments and final provisions', 'This agreement is drawn up in English, which is the authoritative version. Legalis Africa may update the standard agreement: any new version is notified to the Partner thirty days before it takes effect and submitted for signature, the Partner remaining free to terminate. If any clause is held invalid, the others remain in force. This agreement constitutes the entire agreement of the Parties on its subject matter. Notices are validly given through the platform or to the email addresses stated at the head of this agreement.'],
  ];
  return {
    version: PARTNER_CONTRACT_VERSION, lang: 'en', basis: 'NATIONAL', country: k,
    title: 'Sankofa One Partnership Agreement', refs: `National law of the country of practice: ${name}`,
    parties: [
      ['Between', `${COMPANY.name}, a limited liability company (SARL) with a share capital of ${COMPANY.capital}, registered with the Trade and Personal Property Credit Register (RCCM) under No. ${COMPANY.rccm}, having its registered office at Grand-Bassam, Mockeyville district, Block 100, Lot 35, Côte d’Ivoire, publisher of the Sankofa One platform, represented by ${COMPANY.manager}, Manager (“Legalis Africa”),`],
      ['And', `${i.organization}, ${PROFESSION_EN[i.profession] ?? i.profession}, practising in ${name}, registered or licensed with the competent authority${g ? ` (for companies: ${g.registry})` : ''} under No. ${i.registrationNumber}, represented by ${i.representative}, reachable at ${i.phone} and ${i.email} (the “Partner”).`],
    ],
    sections,
    signers: ['For LEGALIS AFRICA', `For ${i.organization}`],
    footer: `Sankofa One Partnership Agreement · ${PARTNER_CONTRACT_VERSION}`,
    place: 'Executed electronically, in one digital original stored on Sankofa One and downloadable by each Party.',
  };
}

/** The standard agreement for one partner application (deterministic: same input, same text). */
export function partnerContract(input: PartnerContractInput): PartnerContract {
  const k = input.country.toUpperCase();
  const i = { ...input, organization: input.organization.trim(), registrationNumber: input.registrationNumber.trim(), phone: input.phone.trim(), representative: input.representative.trim() || input.organization.trim(), email: input.email.trim() };
  const lang = contractLang(k);
  return lang === 'en' ? english(i, k) : lang === 'pt' ? portuguese(i, k, PARTNER_CONTRACT_VERSION) : lang === 'ar' ? arabic(i, k, PARTNER_CONTRACT_VERSION) : french(i, k);
}

/** Canonical text hashed into the agreement fingerprint (any change to the text = a new agreement to sign). */
export const contractCanonical = (c: PartnerContract) => JSON.stringify([c.version, c.lang, c.basis, c.country, c.title, c.refs, c.parties, c.sections, c.signers]);

export type ContractKind = 'DRAFT' | 'PARTNER_SIGNED' | 'COUNTERSIGNED';
export type ContractRow = { id: string; kind: ContractKind; parent_id: string | null; fingerprint: string; created_at: string; signed_at: string | null; signer_name: string | null };
export type ContractStatus = 'NONE' | 'TO_SIGN' | 'SIGNED' | 'COUNTERSIGNED';
export type ContractState = { status: ContractStatus; draft?: ContractRow; signed?: ContractRow; countersigned?: ContractRow };

/**
 * Current agreement of a partner from its append-only rows: the draft matching the current text, then the partner's
 * signature on that draft, then Legalis Africa's countersignature. An active partner keeps its latest countersigned
 * agreement even if a later profile change would alter the text.
 */
export function contractState(rows: ContractRow[], fingerprint: string, approved: boolean): ContractState {
  const child = (kind: ContractKind, parent: string | undefined) => parent ? rows.find(r => r.kind === kind && r.parent_id === parent) : undefined;
  const chain = (draft: ContractRow) => { const signed = child('PARTNER_SIGNED', draft.id); const countersigned = child('COUNTERSIGNED', signed?.id); return { draft, ...(signed ? { signed } : {}), ...(countersigned ? { countersigned } : {}) }; };
  const drafts = rows.filter(r => r.kind === 'DRAFT').sort((a, b) => a.created_at.localeCompare(b.created_at));
  if (approved) {
    const done = [...drafts].reverse().map(chain).find(c => c.countersigned);
    if (done) return { status: 'COUNTERSIGNED', ...done };
  }
  const current = drafts.find(d => d.fingerprint === fingerprint);
  if (!current) return { status: 'NONE' };
  const c = chain(current);
  return { status: c.countersigned ? 'COUNTERSIGNED' : c.signed ? 'SIGNED' : 'TO_SIGN', ...c };
}

/** Approval of a partner requires its signature on the current agreement. */
export const approvalBlocker = (s: ContractState): string | null => s.status === 'SIGNED' || s.status === 'COUNTERSIGNED' ? null : 'Le partenaire doit d’abord signer sa convention de partenariat.';

export const CONTRACT_STATUS_LABEL: Record<ContractStatus, string> = { NONE: 'En préparation', TO_SIGN: 'À signer', SIGNED: 'Signée par le partenaire', COUNTERSIGNED: 'Signée par les deux parties' };
