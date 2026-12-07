// Browser-safe screening of official online company creation per African country (checked 2026-11-15 on the
// official portals and UNCTAD / World Bank sources, conservative reading). « online » = request, payment and
// certificate all online on an official portal; « partial » = some steps online but a desk visit, a paper original
// or an offline payment is still required, or full online completion could not be confirmed; « none » = no public
// transactional creation portal found. SANKOFA ONE can serve as a digital front office for « none » and « partial »
// countries, but it is never the official desk without a written act of the competent authority.
import { NATIONAL_FORMALIZATION } from './countries';
export const DIGITAL_DESK_CHECKED = '2026-11-15';
export type DigitalLevel = 'online' | 'partial' | 'none';
export type DigitalDesk = { level: DigitalLevel; url: string; note: string };

const d = (level: DigitalLevel, url: string, note: string): DigitalDesk => ({ level, url, note });

export const DIGITAL_DESK: Record<string, DigitalDesk> = {
  DZ: d('partial', 'https://sidjilcom-entreprise.cnrc.dz/acceuil', 'Inscription au registre en ligne ; les actes de la société se préparent hors ligne.'),
  AO: d('online', 'https://gue.gov.ao/portal/empresas-e-negocio-constituicao', 'Création simplifiée en ligne au GUE avec certificat électronique.'),
  BJ: d('online', 'https://monentreprise.bj/', 'Demande, paiement et documents en ligne sur monentreprise.bj.'),
  BW: d('online', 'https://www.cipa.co.bw/', 'Création en ligne sur le portail de la CIPA.'),
  BF: d('partial', 'https://creerentreprise.me.bf/', 'Demande en ligne au CEFORE ; paiement et retrait pas encore entièrement en ligne.'),
  BI: d('partial', 'https://investburundi.bi/enregistrer-votre-societe/', 'Demande en ligne ; paiement et certificat pas confirmés en ligne.'),
  CV: d('online', 'https://peo.gov.cv/criacaoempresa', 'Création en ligne avec signature et paiement électroniques.'),
  CM: d('online', 'https://easybusiness.cm/', 'Création en ligne au CFCE avec paiement intégré.'),
  CF: d('none', 'https://gufe-rca.org/', 'Informations publiées ; dépôt au guichet seulement.'),
  TD: d('partial', 'https://anie-guce.td/', 'Portail annoncé par l’ANIE ; mise en service à confirmer.'),
  KM: d('none', 'https://eregulations.investcomoros.net/', 'Démarches publiées ; pas de création en ligne.'),
  CG: d('online', 'https://monentreprise.acpce.cg/', 'Dépôt, paiement et documents électroniques en ligne à l’ACPCE.'),
  CD: d('partial', 'https://www.e-guce.guichetunique.cd/', 'Recherche du nom et suivi en ligne ; dépôt au guichet.'),
  CI: d('partial', 'https://www.225invest.ci/', 'Traitement électronique au CEPICI ; retrait des documents au guichet.'),
  DJ: d('partial', 'https://entreprendre.dj/portals/guichet-unique/create', 'Création en ligne lancée en janvier 2026 ; paiement et certificat à confirmer.'),
  EG: d('online', 'https://portal.gafi.gov.eg/', 'Création en ligne à la GAFI avec paiement et signature électroniques.'),
  GQ: d('none', 'https://minhacienda-gob.com/ventanilla-unica/', 'Guichet unique physique seulement.'),
  ER: d('none', 'https://www.womenconnect.org/web/eritrea/business-registration', 'Enregistrement au siège du registre à Asmara seulement.'),
  SZ: d('partial', 'https://online.gov.sz/', 'Réservation du nom en ligne ; dépôt des statuts au registre.'),
  ET: d('partial', 'https://etrade.gov.et/', 'Enregistrement en ligne sur eTrade ; actes authentifiés hors ligne.'),
  GA: d('partial', 'https://www.gni-anpigabon.com/', 'Demande en ligne à l’ANPI ; paiement et certificat à confirmer.'),
  GM: d('partial', 'https://easybusiness.gov.gm/', 'Demande en ligne ; paiement et certificat à confirmer.'),
  GH: d('partial', 'https://orc.gov.gh/', 'Services en ligne à l’ORC ; création entièrement à distance non confirmée.'),
  GN: d('partial', 'https://synergui.apipguinee.com/', 'Demande en ligne ; retrait des documents à l’APIP.'),
  GW: d('none', 'https://guineebissau.eregulations.org/menu/5?l=pt', 'Création au bureau du CFE seulement.'),
  KE: d('online', 'https://brsv2.ecitizen.go.ke/', 'Demande, paiement mobile et certificat en ligne sur eCitizen.'),
  LS: d('partial', 'https://www.companies.org.ls/', 'Création en ligne ; paiement à distance non confirmé.'),
  LR: d('partial', 'https://www.lbr.gov.lr/', 'Demande en ligne ; paiement et certificat à confirmer.'),
  LY: d('none', 'https://ejraat.gov.ly/', 'Démarches publiées ; création en ligne encore à l’essai.'),
  MG: d('partial', 'https://orinasa.edbm.mg/', 'Demande en ligne à l’EDBM ; paiement en ligne pas encore général.'),
  MW: d('online', 'https://accounts.mbrs.gov.mw/', 'Création en ligne depuis chez soi.'),
  ML: d('partial', 'https://www.monentreprise.ml/', 'Guichet électronique interne ; retrait à l’accueil de l’API-Mali.'),
  MR: d('partial', 'https://apim.gov.mr/fr/services-aux-investisseurs/creation-dentreprise/', 'Paiement mobile possible ; actes signés et certifiés au guichet.'),
  MU: d('online', 'https://portalmns.mu/cbris/', 'Création en ligne sur CBRIS avec paiement électronique.'),
  MA: d('online', 'https://www.directentreprise.ma/', 'Création électronique sur DirectEntreprise dans tout le pays.'),
  MZ: d('partial', 'https://www.bau.gov.mz/', 'Services en ligne au BAU ; création entièrement à distance non confirmée.'),
  NA: d('partial', 'https://www.bipa.na/business-registration/', 'Réservation du nom en ligne ; statuts déposés en papier.'),
  NE: d('none', 'https://mde.ne/', 'Dépôt au CFE de la Maison de l’entreprise seulement.'),
  NG: d('online', 'https://icrp.cac.gov.ng/', 'Création, paiement et certificat en ligne à la CAC.'),
  RW: d('online', 'https://urs.rdb.rw/', 'Création 100 % en ligne et gratuite au RDB.'),
  ST: d('none', 'https://dgrn.gov.st/reg_gue.php', 'Pièces publiées ; dépôt au guichet seulement.'),
  SN: d('partial', 'https://www.dgid.sn/fiches/ninea', 'Démarche NINEA publiée par la DGID ; constitution et RCCM pas entièrement en ligne.'),
  SC: d('partial', 'https://eservice.egov.sc/eGateway/', 'Paiement en ligne ; originaux papier demandés.'),
  SL: d('partial', 'https://nib.gov.sl/business-registration-portal/', 'Formulaires en ligne ; paiement à la banque.'),
  SO: d('partial', 'https://ebusiness.gov.so/', 'Nom et demande en ligne ; paiement et certificat à confirmer.'),
  ZA: d('online', 'https://www.bizportal.gov.za/', 'Création sans papier sur BizPortal.'),
  SS: d('partial', 'https://brs.eservices.gov.ss/', 'Vérification en ligne ; création complète à confirmer.'),
  SD: d('none', 'https://www.moj.gov.sd/', 'Pas de création en ligne en service.'),
  TZ: d('partial', 'https://bos.brela.go.tz/', 'Dépôt et paiement en ligne ; actes notariés hors ligne.'),
  TG: d('partial', 'https://www.cfetogo.tg/', 'Demande en ligne au CFE ; paiement et retrait à confirmer.'),
  TN: d('partial', 'https://www.registre-entreprises.tn/', 'Dépôt et paiement en ligne, puis originaux au bureau du registre.'),
  UG: d('online', 'https://obrs.ursb.go.ug/', 'Dépôt, paiement mobile et certificat en ligne à l’URSB.'),
  ZM: d('partial', 'https://zamportal.gov.zm/service-category/business-initiation/', 'Nom en ligne ; création complète à confirmer.'),
  ZW: d('partial', 'https://cipz.pfms.gov.zw:8090/Auth/CipzLandingPage', 'Demande et paiement en ligne ; certificat électronique à confirmer.'),
};

export const digitalDesk = (code: string): DigitalDesk | undefined => DIGITAL_DESK[code.toUpperCase()];
export const codesByLevel = (level: DigitalLevel): string[] => Object.keys(DIGITAL_DESK).filter(k => DIGITAL_DESK[k]!.level === level).sort();
/** Countries where SANKOFA ONE can serve as the digital front office: no or only partial official online creation. */
export const digitalGapCountries = (): string[] => Object.keys(DIGITAL_DESK).filter(k => DIGITAL_DESK[k]!.level !== 'online').sort();

/** Short badge on the country page. */
export const DIGITAL_LABEL: Record<DigitalLevel, string> = {
  online: 'Création en ligne par l’État',
  partial: 'En partie en ligne',
  none: 'Pas encore en ligne',
};
/** What SANKOFA ONE does for the visitor in that country. */
export const SANKOFA_ROLE: Record<DigitalLevel, string> = {
  online: 'SANKOFA ONE prépare ton dossier et suit ta demande sur le portail de l’État.',
  partial: 'Avec SANKOFA ONE, tout se fait en ligne. On fait pour toi les étapes au guichet.',
  none: 'Avec SANKOFA ONE, tout se fait en ligne. On dépose ton dossier pour toi au guichet.',
};

/** How advanced the country is, in plain words (shown on its /guichet-numerique presentation). */
export const DIGITAL_STATE: Record<DigitalLevel, string> = {
  online: 'Ce pays est avancé : la création d’entreprise se fait déjà en ligne sur le portail de l’État.',
  partial: 'Ce pays avance : une partie se fait en ligne, mais il faut encore aller au guichet, déposer des papiers ou payer ailleurs.',
  none: 'Ce pays n’a pas encore de création d’entreprise en ligne : tout se fait au guichet.',
};

export type DeskStructure = { name: string; role: string; url: string };
/** Official structures presented for a country's digital desk. Côte d'Ivoire: GUDE-PME and CEPICI (owner's choice). */
const STRUCTURES: Record<string, DeskStructure[]> = {
  CI: [
    { name: 'GUDE-PME', role: 'Guichet unique de développement des PME : formalisation, accompagnement, financement et marchés', url: 'https://gudepme.ci/' },
    { name: 'CEPICI', role: 'Centre de promotion des investissements : guichet unique de création d’entreprise', url: 'https://www.cepici.ci/' },
  ],
};
export function deskStructures(code: string): DeskStructure[] {
  const c = code.toUpperCase();
  if (STRUCTURES[c]) return STRUCTURES[c]!;
  const desk = DIGITAL_DESK[c];
  const nat = NATIONAL_FORMALIZATION[c];
  const url = desk?.url || nat?.source || '';
  return nat?.authority && url ? [{ name: nat.authority, role: 'Création d’entreprise', url }] : [];
}
