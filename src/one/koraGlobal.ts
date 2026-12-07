// Lot 2 hors OHADA (20 nov. 2026) — Kora contracts outside OHADA, written only under the country's own law. Browser-safe.
// The OHADA models rest on the Uniform Acts (AUDCG) and on civil-law doctrines; outside OHADA they are rewritten as neutral
// contractual clauses in the country's document language (globalLaw.ts) citing only statutes verified on official or
// authoritative sources (koraGlobal.data.ts, URLs kept next to each entry). A subject whose statute was not verified is
// named generically, never with an invented number. Models resting on AUDCG articles (commercial lease, commercial sale,
// commercial agency) are not offered outside OHADA; the employment contract needs a verified labour statute. Arabic-language
// countries are not offered yet (the contract PDF has no Arabic shaping).
import { GLOBAL_LAW } from './globalLaw';
import { countryPack } from './countries';
import { findCountry } from './countrySearch';
import { KORA_GLOBAL_REFS, type KoraGlobalRefs } from './koraGlobal.data';
import { autoActsCountry } from './nationalLaw';
import type { KoraTemplate } from './kora';

export const KORA_GLOBAL_VERSION = 'KORA-NATIONAL-LAW-2026-11';
export type KoraLang = 'fr' | 'en' | 'pt';
/** Models resting on OHADA Uniform Act articles: never offered outside OHADA. */
export const OHADA_ONLY_MODELS = ['LEASE', 'SALE', 'AGENCY'] as const;
const NEUTRAL = ['SERVICES', 'NDA', 'SUBCONTRACT', 'DISTRIBUTION', 'EQUIPMENT_LEASE', 'LOAN', 'PARTNERSHIP', 'MANDATE', 'CUSTOM'];

/** French « du / de la / de l’ » forms for the French-language countries outside OHADA. */
const OF_FR: Record<string, string> = { MA: 'du Maroc', DZ: 'de l’Algérie', TN: 'de la Tunisie', MR: 'de la Mauritanie', DJ: 'de Djibouti', MG: 'de Madagascar', BI: 'du Burundi' };

export const globalLang = (country: string): KoraLang | null => {
  const k = country.toUpperCase(); const g = GLOBAL_LAW[k];
  if (!g || autoActsCountry(k) || k === 'CI') return null;
  if (g.lang === 'fr' && !OF_FR[k]) return null;
  return g.lang === 'fr' || g.lang === 'en' || g.lang === 'pt' ? g.lang : null;
};
const refsOf = (k: string): KoraGlobalRefs => KORA_GLOBAL_REFS[k] ?? { contractLaw: null, dataProtection: null, eTransactions: null, labour: null };

/** Template ids offered outside OHADA for this country (empty = none). */
export function koraGlobalIds(country: string): string[] {
  const k = country.toUpperCase();
  if (!globalLang(k)) return [];
  return refsOf(k).labour ? [...NEUTRAL.slice(0, 1), 'EMPLOYMENT', ...NEUTRAL.slice(1)] : [...NEUTRAL];
}
export const koraGlobalCountry = (country: string | undefined) => Boolean(country && koraGlobalIds(country).length);

type Ctx = Parameters<KoraTemplate['clauses']>[0];
type Sec = [string, string];
export type KoraDraft = { lang: KoraLang; heading: string; legal: string[]; sections: Sec[]; signers: [string, string]; footer: string; version: string };

const LABELS: Record<string, Record<KoraLang, string>> = {
  SERVICES: { fr: 'Contrat de prestation de services', en: 'Service agreement', pt: 'Contrato de prestação de serviços' },
  EMPLOYMENT: { fr: 'Contrat de travail', en: 'Employment contract', pt: 'Contrato de trabalho' },
  NDA: { fr: 'Accord de confidentialité', en: 'Non-disclosure agreement', pt: 'Acordo de confidencialidade' },
  SUBCONTRACT: { fr: 'Contrat de sous-traitance', en: 'Subcontracting agreement', pt: 'Contrato de subcontratação' },
  DISTRIBUTION: { fr: 'Contrat de distribution', en: 'Distribution agreement', pt: 'Contrato de distribuição' },
  EQUIPMENT_LEASE: { fr: 'Location de matériel', en: 'Equipment rental agreement', pt: 'Contrato de aluguer de equipamento' },
  LOAN: { fr: 'Prêt entre entreprises / reconnaissance de dette', en: 'Inter-company loan / acknowledgement of debt', pt: 'Empréstimo entre empresas / confissão de dívida' },
  PARTNERSHIP: { fr: 'Convention de coopération', en: 'Cooperation agreement', pt: 'Acordo de cooperação' },
  MANDATE: { fr: 'Mandat / procuration', en: 'Mandate / power of attorney', pt: 'Mandato / procuração' },
  CUSTOM: { fr: 'Autre contrat — rédaction personnalisée', en: 'Other contract — custom drafting', pt: 'Outro contrato — redação personalizada' },
};
export const koraGlobalLabel = (id: string, lang: KoraLang) => LABELS[id]?.[lang] ?? id;

const v = (d: Record<string, unknown>, k: string, fb = '…') => (d[k] === undefined || d[k] === '' ? fb : String(d[k]));
const LOCALE: Record<KoraLang, string> = { fr: 'fr-FR', en: 'en-GB', pt: 'pt-PT' };

/** National wording of the contract for a country outside OHADA, or null when the model is not offered there. */
export function koraGlobal(t: KoraTemplate, country: string, c: Ctx): KoraDraft | null {
  const k = country.toUpperCase(); const lang = globalLang(k);
  if (!lang || !koraGlobalIds(k).includes(t.id)) return null;
  const r = refsOf(k);
  const name = findCountry(k)?.names[lang] ?? k;
  const cur = countryPack(k)?.currency ?? '';
  const money = (key: string) => `${new Intl.NumberFormat(LOCALE[lang]).format(Number(c.d[key] || 0))} ${cur}`.trim();
  const d = c.d; const b = c.business;
  const W = WORDS[lang];
  const ofC = lang === 'fr' ? OF_FR[k]! : lang === 'pt' ? `de ${name}` : `of ${name}`;
  const parties = (): Sec => [W.parties, `${b.name}, ${b.legalForm}, ${b.city}, ${W.and} ${v(d, 'counterparty')}, ${v(d, 'counterpartyAddress')}.`];
  const term = (): Sec => [W.termH, W.term(v(d, 'startDate'), v(d, 'durationMonths'))];
  const ending: Sec = [W.endingH, W.ending];
  const common: Sec[] = [
    [W.lawH, W.law(ofC, r.contractLaw?.title ?? null)],
    [W.dataH, W.data(r.dataProtection?.title ?? null, ofC)],
    [W.proofH, W.proof(r.eTransactions?.title ?? null, ofC)],
  ];
  const lawRef = r.contractLaw?.title ?? W.contractLawGeneric(ofC);
  let sections: Sec[]; let legal: string[] = [lawRef];
  let signers: [string, string] = [`${W.for} ${b.name}`, `${W.for} ${v(d, 'counterparty', W.other)}`];
  switch (t.id) {
    case 'SERVICES':
      sections = [[W.parties, W.servicesParties(b.name, b.legalForm, b.city, v(d, 'counterparty'), v(d, 'counterpartyAddress'))], [W.object, W.servicesObject(v(d, 'scope'))],
        [W.durationH, W.duration(v(d, 'startDate'), v(d, 'durationMonths'))], [W.priceH, W.price(money('price'), v(d, 'paymentDays', '30'))], [W.obligH, W.servicesOblig],
        [W.termination, W.terminationText], ...common];
      break;
    case 'EMPLOYMENT': {
      const lab = r.labour!.title;
      legal = [lab, W.collective];
      const kind = v(d, 'contractType', 'CDI') === 'CDD' ? W.fixedTerm : W.indefinite;
      sections = [[W.parties, W.employParties(b.name, b.legalForm, v(d, 'counterparty'))], [W.engageH, W.engage(kind, v(d, 'jobTitle'), v(d, 'startDate'), v(d, 'workplace', b.city))],
        [W.trialH, W.trial(v(d, 'trialMonths', '1'), lab)], [W.payH, W.pay(money('salary'))],
        [W.hoursH, r.weeklyHours ? W.hours(r.weeklyHours.hours, r.weeklyHours.ref) : W.hoursGeneric(lab)],
        [W.socialH, W.social], ...common];
      signers = [`${W.for} ${b.name}`, v(d, 'counterparty', W.employee)];
      break;
    }
    case 'NDA':
      if (r.dataProtection) legal = [lawRef, r.dataProtection.title];
      sections = [[W.parties, `${b.name} ${W.and} ${v(d, 'counterparty')}.`], [W.object, W.ndaObject(v(d, 'purpose'))], [W.commitH, W.ndaCommit], [W.durationH, W.ndaDuration(v(d, 'durationMonths', '24'))], ...common];
      break;
    case 'SUBCONTRACT':
      sections = [parties(), [W.missionH, v(d, 'scope')], [W.acceptH, v(d, 'acceptance')], [W.scheduleH, `${money('price')}. ${v(d, 'paymentTerms')}`], term(), [W.liabH, W.subLiab], ending, ...common];
      break;
    case 'DISTRIBUTION':
      sections = [parties(), [W.productsH, W.products(v(d, 'goods'), v(d, 'territory'))], [W.exclH, v(d, 'exclusivity')], [W.ordersH, v(d, 'paymentTerms')], term(), [W.indepH, W.distIndep], ending, ...common];
      break;
    case 'EQUIPMENT_LEASE':
      sections = [parties(), [W.equipH, v(d, 'goods')], [W.rentH, W.rent(money('rent'), money('deposit'))], term(), [W.maintH, v(d, 'maintenance')], [W.useH, W.use], ending, ...common];
      break;
    case 'LOAN':
      sections = [parties(), [W.sumH, W.sum(money('price'), v(d, 'startDate'))], [W.repayH, `${v(d, 'paymentTerms')}. ${W.finalDue} ${v(d, 'endDate')}.`], [W.limitsH, W.limits], ...common];
      break;
    case 'PARTNERSHIP':
      sections = [parties(), [W.projectH, v(d, 'purpose')], [W.contribH, v(d, 'obligations')], [W.financeH, v(d, 'paymentTerms')], term(), [W.indepH, W.coopIndep], ending, ...common];
      break;
    case 'MANDATE':
      sections = [parties(), [W.powersH, v(d, 'scope')], term(), [W.feesH, v(d, 'paymentTerms')], [W.revokeH, W.revoke], ...common];
      break;
    default: // CUSTOM
      sections = [parties(), [W.natureH, v(d, 'contractName')], [W.object, v(d, 'scope')], [W.obligH, v(d, 'obligations')], [W.financialH, v(d, 'paymentTerms')], term(), [W.specialH, v(d, 'specialTerms')], [W.formalH, W.formal], ...common];
  }
  return { lang, heading: t.id === 'CUSTOM' ? v(d, 'contractName', koraGlobalLabel(t.id, lang)) : koraGlobalLabel(t.id, lang), legal, sections, signers, footer: W.footer, version: KORA_GLOBAL_VERSION };
}

const FR = {
    parties: 'Parties', and: 'et', for: 'Pour', other: 'l’autre partie', employee: 'Le Salarié', object: 'Objet',
    termH: 'Prise d’effet et durée', term: (s: string, m: string) => `À compter du ${s}, pour ${m} mois. Toute prolongation fait l’objet d’un accord écrit.`,
    endingH: 'Fin du contrat', ending: 'Tout manquement est notifié par écrit. Les parties conviennent des mesures correctives et des modalités de fin dans le respect des dispositions impératives. Les sommes acquises et les obligations de confidentialité restent dues.',
    lawH: 'Droit applicable et litiges', law: (of: string, cl: string | null) => `Le présent contrat est régi par le droit ${of}${cl ? `, notamment : ${cl}` : ''}. Les dispositions impératives de ce droit restent applicables. Les parties recherchent d’abord une solution amiable ; à défaut, le litige relève de la juridiction légalement compétente. Un arbitrage ne peut être prévu que par un accord écrit valide pour la matière concernée.`,
    dataH: 'Données personnelles', data: (dp: string | null, of: string) => `Chaque partie traite les données personnelles échangées conformément à la législation ${of} relative à la protection des données personnelles${dp ? ` (${dp})` : ''}.`,
    proofH: 'Preuve et signature', proof: (et: string | null, of: string) => `Les parties peuvent recourir à l’écrit et à la signature électroniques dans les conditions prévues par la législation ${of}${et ? ` (${et})` : ''}. Fait en autant d’exemplaires que de parties.`,
    contractLawGeneric: (of: string) => `Droit des contrats et des obligations ${of}`,
    servicesParties: (n: string, f: string, c: string, cp: string, a: string) => `${n}, ${f}, ${c}, ci-après « le Prestataire », et ${cp}, ${a}, ci-après « le Client ».`,
    servicesObject: (s: string) => `Le Prestataire s’engage à réaliser les prestations suivantes : ${s}.`,
    durationH: 'Durée', duration: (s: string, m: string) => `Le contrat prend effet le ${s} pour ${m} mois.`,
    priceH: 'Prix et paiement', price: (p: string, days: string) => `Prix convenu : ${p} hors taxes. Paiement à ${days} jours à compter de la facture. Un retard de paiement ouvre droit aux intérêts et indemnités prévus par la loi applicable ou convenus par écrit.`,
    obligH: 'Obligations', servicesOblig: 'Le Prestataire exécute les prestations avec le soin et la compétence attendus d’un professionnel et informe le Client de tout point utile. Le Client fournit les informations nécessaires et paie le prix.',
    termination: 'Résiliation', terminationText: 'En cas de manquement grave non réparé 15 jours après une mise en demeure écrite, l’autre partie peut résilier le contrat par écrit, sous réserve des dispositions impératives applicables.',
    collective: 'Conventions collectives éventuellement applicables', fixedTerm: 'contrat à durée déterminée', indefinite: 'contrat à durée indéterminée',
    employParties: (n: string, f: string, e: string) => `${n}, ${f}, ci-après « l’Employeur », et ${e}, ci-après « le Salarié ».`,
    engageH: 'Engagement', engage: (k: string, j: string, s: string, w: string) => `Le Salarié est engagé par ${k} au poste de ${j} à compter du ${s}, à ${w}.`,
    trialH: 'Période d’essai', trial: (m: string, lab: string) => `Période d’essai de ${m} mois, dans les limites fixées par la législation du travail (${lab}) et, le cas échéant, par la convention collective applicable.`,
    payH: 'Rémunération', pay: (s: string) => `Salaire brut mensuel : ${s}, qui ne peut être inférieur au salaire minimum applicable, le cas échéant.`,
    hoursH: 'Durée du travail et congés', hours: (h: number, ref: string) => `Durée normale du travail dans la limite légale de ${h} heures par semaine (${ref}) ; congés selon la législation du travail.`, hoursGeneric: (lab: string) => `Durée du travail et congés fixés par la législation du travail (${lab}).`,
    socialH: 'Protection sociale', social: 'L’Employeur effectue, dès l’embauche, les déclarations et cotisations sociales obligatoires auprès des organismes nationaux compétents.',
    ndaObject: (p: string) => `Protéger les informations échangées dans le cadre de : ${p}.`, commitH: 'Engagements', ndaCommit: 'Chaque partie n’utilise les informations confidentielles que pour le projet, ne les divulgue pas sans accord écrit, et les restitue ou détruit à première demande.',
    ndaDuration: (m: string) => `Obligations maintenues ${m} mois après la fin des échanges.`,
    missionH: 'Mission', acceptH: 'Réception', scheduleH: 'Prix et échéancier', liabH: 'Responsabilités', subLiab: 'Le sous-traitant demeure responsable de ses moyens et du respect des exigences contractuelles. Le contrat ne transfère pas les obligations réglementaires du donneur d’ordre. Les droits de propriété intellectuelle font l’objet d’un accord écrit distinct.',
    productsH: 'Produits et territoire', products: (g: string, t: string) => `${g}. Territoire : ${t}.`, exclH: 'Exclusivité', ordersH: 'Commandes et règlement', indepH: 'Indépendance',
    distIndep: 'Le distributeur agit pour son propre compte. Aucun pouvoir de représentation n’est conféré. Les autorisations sectorielles et règles de concurrence doivent être respectées.',
    equipH: 'Matériel loué', rentH: 'Loyer et garantie', rent: (r: string, g: string) => `${r} par mois ; garantie : ${g}.`, maintH: 'Entretien et restitution', useH: 'Usage', use: 'Le matériel ne peut être cédé ou sous-loué sans accord écrit. Un état contradictoire est établi à la remise et à la restitution.',
    sumH: 'Somme et versement', sum: (p: string, s: string) => `Montant : ${p}, mis à disposition le ${s}. La réception des fonds doit être justifiée.`, repayH: 'Remboursement', finalDue: 'Échéance finale :',
    limitsH: 'Limites', limits: 'Aucune sûreté n’est constituée par ce document. Les intérêts doivent respecter les limites légales et la réglementation des activités de crédit ; aucun taux légal n’est présumé.',
    projectH: 'Projet', contribH: 'Contributions', financeH: 'Organisation financière', coopIndep: 'Cette convention ne crée ni société, ni association de personnes, ni pouvoir de représentation. Les droits sur les résultats sont précisés par écrit.',
    powersH: 'Pouvoirs confiés', feesH: 'Frais et rémunération', revokeH: 'Compte rendu et révocation', revoke: 'Le mandataire rend compte et conserve les justificatifs. Le mandat peut être révoqué dans les conditions du droit applicable. Les actes soumis à une forme spéciale nécessitent une procuration conforme à cette forme.',
    natureH: 'Nature du contrat', financialH: 'Conditions financières', specialH: 'Conditions particulières', formalH: 'Formalités spécifiques', formal: 'Ce projet doit être adapté à la matière concernée. Il ne remplace pas un acte notarié, une autorisation administrative ou les formalités d’une opération réglementée.',
    footer: 'Projet SANKOFA ONE - validation juridique avant signature',
};
const WORDS: Record<KoraLang, typeof FR> = {
  fr: FR,
  en: {
    parties: 'Parties', and: 'and', for: 'For', other: 'the other party', employee: 'The Employee', object: 'Purpose',
    termH: 'Commencement and term', term: (s: string, m: string) => `From ${s}, for ${m} months. Any extension requires a written agreement.`,
    endingH: 'Termination', ending: 'Any breach is notified in writing. The parties agree on corrective measures and on the terms of termination, subject to mandatory provisions of law. Amounts already due and confidentiality obligations survive.',
    lawH: 'Governing law and disputes', law: (of: string, cl: string | null) => `This contract is governed by the laws ${of}${cl ? ` (in particular: ${cl})` : ''}. Mandatory provisions of those laws remain applicable. The parties first seek an amicable settlement; failing that, the dispute is brought before the court having jurisdiction under the law. Arbitration may only be provided for by a written agreement valid for the matter concerned.`,
    dataH: 'Personal data', data: (dp: string | null, of: string) => `Each party processes the personal data exchanged in accordance with the data protection laws ${of}${dp ? ` (${dp})` : ''}.`,
    proofH: 'Evidence and signature', proof: (et: string | null, of: string) => `The parties may use electronic records and electronic signatures as permitted by the laws ${of}${et ? ` (${et})` : ''}. Signed in as many counterparts as there are parties.`,
    contractLawGeneric: (of: string) => `Law of contract ${of}`,
    servicesParties: (n: string, f: string, c: string, cp: string, a: string) => `${n}, ${f}, ${c} (the "Provider"), and ${cp}, ${a} (the "Client").`,
    servicesObject: (s: string) => `The Provider undertakes to perform the following services: ${s}.`,
    durationH: 'Term', duration: (s: string, m: string) => `This contract takes effect on ${s} for ${m} months.`,
    priceH: 'Price and payment', price: (p: string, days: string) => `Agreed price: ${p}, exclusive of taxes. Payment within ${days} days of the invoice. Late payment gives rise to the interest and charges provided by the applicable law or agreed in writing.`,
    obligH: 'Obligations', servicesOblig: 'The Provider performs the services with the care and skill expected of a professional and informs the Client of any relevant matter. The Client provides the necessary information and pays the price.',
    termination: 'Termination for breach', terminationText: 'If a material breach is not remedied within 15 days of a written notice, the other party may terminate this contract in writing, subject to mandatory provisions of law.',
    collective: 'Collective agreements, if any', fixedTerm: 'a fixed-term contract', indefinite: 'a contract of indefinite duration',
    employParties: (n: string, f: string, e: string) => `${n}, ${f} (the "Employer"), and ${e} (the "Employee").`,
    engageH: 'Employment', engage: (k: string, j: string, s: string, w: string) => `The Employee is employed under ${k} as ${j} from ${s}, at ${w}.`,
    trialH: 'Probation', trial: (m: string, lab: string) => `Probationary period of ${m} month(s), within the limits set by the employment legislation (${lab}) and any applicable collective agreement.`,
    payH: 'Remuneration', pay: (s: string) => `Gross monthly salary: ${s}, which may not be lower than any applicable minimum wage.`,
    hoursH: 'Working time and leave', hours: (h: number, ref: string) => `Ordinary working time within the statutory limit of ${h} hours per week (${ref}); leave in accordance with the employment legislation.`, hoursGeneric: (lab: string) => `Working time and leave as set by the employment legislation (${lab}).`,
    socialH: 'Social security', social: 'From the start of employment, the Employer makes the mandatory registrations and contributions with the competent national bodies.',
    ndaObject: (p: string) => `To protect the information exchanged in connection with: ${p}.`, commitH: 'Undertakings', ndaCommit: 'Each party uses confidential information only for the project, does not disclose it without written consent, and returns or destroys it on first request.',
    ndaDuration: (m: string) => `These obligations continue for ${m} months after the exchanges end.`,
    missionH: 'Work', acceptH: 'Acceptance', scheduleH: 'Price and payment schedule', liabH: 'Responsibilities', subLiab: 'The subcontractor remains responsible for its means and for meeting the contractual requirements. This contract does not transfer the main contractor’s regulatory obligations. Intellectual property rights are dealt with in a separate written agreement.',
    productsH: 'Products and territory', products: (g: string, t: string) => `${g}. Territory: ${t}.`, exclH: 'Exclusivity', ordersH: 'Orders and payment', indepH: 'Independence',
    distIndep: 'The distributor acts on its own account. No power of representation is granted. Sector authorisations and competition rules must be complied with.',
    equipH: 'Rented equipment', rentH: 'Rent and deposit', rent: (r: string, g: string) => `${r} per month; deposit: ${g}.`, maintH: 'Maintenance and return', useH: 'Use', use: 'The equipment may not be transferred or sublet without written consent. A joint condition report is drawn up on delivery and on return.',
    sumH: 'Amount and disbursement', sum: (p: string, s: string) => `Amount: ${p}, made available on ${s}. Receipt of the funds must be evidenced.`, repayH: 'Repayment', finalDue: 'Final due date:',
    limitsH: 'Limits', limits: 'This document creates no security. Any interest must comply with legal limits and the regulation of lending activities; no statutory rate is presumed.',
    projectH: 'Project', contribH: 'Contributions', financeH: 'Financial arrangements', coopIndep: 'This agreement does not create a company, a partnership or any power of representation. Rights in the results are set out in writing.',
    powersH: 'Powers granted', feesH: 'Expenses and remuneration', revokeH: 'Reporting and revocation', revoke: 'The agent reports and keeps supporting documents. The mandate may be revoked as permitted by the applicable law. Acts requiring a special form need a power of attorney in that form.',
    natureH: 'Nature of the contract', financialH: 'Financial terms', specialH: 'Special terms', formalH: 'Specific formalities', formal: 'This draft must be adapted to the matter concerned. It does not replace a notarial deed, an administrative authorisation or the formalities of a regulated transaction.',
    footer: 'SANKOFA ONE draft - legal review before signature',
  },
  pt: {
    parties: 'Partes', and: 'e', for: 'Por', other: 'a outra parte', employee: 'O Trabalhador', object: 'Objeto',
    termH: 'Início e duração', term: (s: string, m: string) => `A partir de ${s}, por ${m} meses. Qualquer prorrogação exige acordo escrito.`,
    endingH: 'Cessação do contrato', ending: 'Qualquer incumprimento é notificado por escrito. As partes acordam as medidas corretivas e as condições de cessação, no respeito das disposições imperativas. Os montantes vencidos e as obrigações de confidencialidade mantêm-se.',
    lawH: 'Lei aplicável e litígios', law: (of: string, cl: string | null) => `O presente contrato rege-se pela lei ${of}${cl ? `, nomeadamente: ${cl}` : ''}. As disposições imperativas dessa lei continuam aplicáveis. As partes procuram primeiro uma solução amigável; na sua falta, o litígio é submetido ao tribunal legalmente competente. Uma arbitragem só pode ser prevista por convenção escrita válida para a matéria em causa.`,
    dataH: 'Dados pessoais', data: (dp: string | null, of: string) => `Cada parte trata os dados pessoais trocados em conformidade com a legislação ${of} sobre proteção de dados pessoais${dp ? ` (${dp})` : ''}.`,
    proofH: 'Prova e assinatura', proof: (et: string | null, of: string) => `As partes podem recorrer a documentos e assinaturas eletrónicos nas condições previstas na legislação ${of}${et ? ` (${et})` : ''}. Feito em tantos exemplares quantas as partes.`,
    contractLawGeneric: (of: string) => `Direito dos contratos e das obrigações ${of}`,
    servicesParties: (n: string, f: string, c: string, cp: string, a: string) => `${n}, ${f}, ${c}, doravante « o Prestador », e ${cp}, ${a}, doravante « o Cliente ».`,
    servicesObject: (s: string) => `O Prestador obriga-se a realizar os seguintes serviços: ${s}.`,
    durationH: 'Duração', duration: (s: string, m: string) => `O contrato produz efeitos a partir de ${s}, por ${m} meses.`,
    priceH: 'Preço e pagamento', price: (p: string, days: string) => `Preço acordado: ${p}, sem impostos. Pagamento a ${days} dias a contar da fatura. O atraso no pagamento dá lugar aos juros e encargos previstos na lei aplicável ou acordados por escrito.`,
    obligH: 'Obrigações', servicesOblig: 'O Prestador executa os serviços com o cuidado e a competência esperados de um profissional e informa o Cliente de qualquer questão relevante. O Cliente fornece as informações necessárias e paga o preço.',
    termination: 'Resolução', terminationText: 'Em caso de incumprimento grave não sanado 15 dias após interpelação escrita, a outra parte pode resolver o contrato por escrito, sem prejuízo das disposições imperativas aplicáveis.',
    collective: 'Convenções coletivas eventualmente aplicáveis', fixedTerm: 'contrato a termo', indefinite: 'contrato por tempo indeterminado',
    employParties: (n: string, f: string, e: string) => `${n}, ${f}, doravante « o Empregador », e ${e}, doravante « o Trabalhador ».`,
    engageH: 'Admissão', engage: (k: string, j: string, s: string, w: string) => `O Trabalhador é admitido por ${k} na função de ${j} a partir de ${s}, em ${w}.`,
    trialH: 'Período experimental', trial: (m: string, lab: string) => `Período experimental de ${m} mês(es), nos limites fixados na legislação laboral (${lab}) e, se for o caso, na convenção coletiva aplicável.`,
    payH: 'Retribuição', pay: (s: string) => `Salário bruto mensal: ${s}, que não pode ser inferior ao salário mínimo aplicável, se existir.`,
    hoursH: 'Tempo de trabalho e férias', hours: (h: number, ref: string) => `Período normal de trabalho no limite legal de ${h} horas por semana (${ref}); férias nos termos da legislação laboral.`, hoursGeneric: (lab: string) => `Tempo de trabalho e férias fixados na legislação laboral (${lab}).`,
    socialH: 'Proteção social', social: 'Desde a admissão, o Empregador efetua as inscrições e contribuições sociais obrigatórias junto dos organismos nacionais competentes.',
    ndaObject: (p: string) => `Proteger as informações trocadas no âmbito de: ${p}.`, commitH: 'Compromissos', ndaCommit: 'Cada parte só utiliza as informações confidenciais para o projeto, não as divulga sem acordo escrito, e devolve-as ou destrói-as ao primeiro pedido.',
    ndaDuration: (m: string) => `Obrigações mantidas durante ${m} meses após o fim das trocas.`,
    missionH: 'Trabalhos', acceptH: 'Receção', scheduleH: 'Preço e calendário de pagamentos', liabH: 'Responsabilidades', subLiab: 'O subcontratado continua responsável pelos seus meios e pelo cumprimento das exigências contratuais. O contrato não transfere as obrigações regulamentares do contratante principal. Os direitos de propriedade intelectual são objeto de acordo escrito separado.',
    productsH: 'Produtos e território', products: (g: string, t: string) => `${g}. Território: ${t}.`, exclH: 'Exclusividade', ordersH: 'Encomendas e pagamento', indepH: 'Independência',
    distIndep: 'O distribuidor atua por conta própria. Não é conferido qualquer poder de representação. Devem ser respeitadas as autorizações setoriais e as regras da concorrência.',
    equipH: 'Equipamento alugado', rentH: 'Renda e caução', rent: (r: string, g: string) => `${r} por mês; caução: ${g}.`, maintH: 'Manutenção e devolução', useH: 'Utilização', use: 'O equipamento não pode ser cedido nem subalugado sem acordo escrito. É lavrado um auto de estado na entrega e na devolução.',
    sumH: 'Montante e entrega', sum: (p: string, s: string) => `Montante: ${p}, disponibilizado em ${s}. A receção dos fundos deve ser comprovada.`, repayH: 'Reembolso', finalDue: 'Vencimento final:',
    limitsH: 'Limites', limits: 'Este documento não constitui qualquer garantia. Os juros devem respeitar os limites legais e a regulamentação das atividades de crédito; nenhuma taxa legal é presumida.',
    projectH: 'Projeto', contribH: 'Contribuições', financeH: 'Organização financeira', coopIndep: 'Este acordo não cria sociedade, consórcio nem poder de representação. Os direitos sobre os resultados são definidos por escrito.',
    powersH: 'Poderes conferidos', feesH: 'Despesas e retribuição', revokeH: 'Prestação de contas e revogação', revoke: 'O mandatário presta contas e conserva os comprovativos. O mandato pode ser revogado nas condições da lei aplicável. Os atos sujeitos a forma especial exigem procuração nessa forma.',
    natureH: 'Natureza do contrato', financialH: 'Condições financeiras', specialH: 'Condições particulares', formalH: 'Formalidades específicas', formal: 'Este projeto deve ser adaptado à matéria em causa. Não substitui uma escritura notarial, uma autorização administrativa nem as formalidades de uma operação regulamentada.',
    footer: 'Projeto SANKOFA ONE - revisão jurídica antes da assinatura',
  },
};
