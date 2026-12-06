// Public authority destinations only. Never carry credentials or imply active API access.
import { FNE_SOURCE } from './eInvoice';

export const CI_TAX_PORTALS = [
  { id: 'e-impots', label: 'Aller sur e-Impôts', url: 'https://e-impots.gouv.ci' },
  { id: 'fne', label: 'Aller sur FNE', url: FNE_SOURCE.portal },
] as const;

/** Sites officiels des administrations fiscales (recherchés le 6 déc. 2026). Simple lien public, aucun accès automatique. */
export const NATIONAL_TAX_PORTALS: Record<string, string> = {
  SN: 'https://www.dgid.sn',
  BJ: 'https://www.impots.bj',
  BF: 'https://esintax.bf',
  ML: 'https://dgi.gouv.ml',
  NE: 'https://www.impots.gouv.ne',
  TG: 'https://www.otr.tg',
  GN: 'https://dgi.gov.gn',
  GW: 'https://dgci.mef.gw',
  CM: 'https://www.impots.cm',
  GA: 'https://dgi.ga',
  CG: 'https://impots.gouv.cg/portail-client-web/public/accueil.xhtml',
  CD: 'https://dgi.gouv.cd',
  CF: 'https://etax.impots.gouv.cf/login-econtribuabledgid',
  TD: 'https://www.dgi.td',
  GQ: 'https://www.minhacienda-gob.com',
  KM: 'https://www.dgi.gouv.km/fr/index.php',
  MA: 'https://www.tax.gov.ma',
  DZ: 'https://www.mfdgi.gov.dz/fr/',
  TN: 'http://www.impots.finances.gov.tn',
  EG: 'https://www.eta.gov.eg',
  MR: 'https://impots.gov.mr/DGI/',
  NG: 'https://www.nrs.gov.ng',
  GH: 'https://gra.gov.gh',
  KE: 'https://www.kra.go.ke',
  ZA: 'https://www.sars.gov.za',
  RW: 'https://www.rra.gov.rw',
  UG: 'https://www.ura.go.ug',
  TZ: 'https://www.tra.go.tz',
  ET: 'https://www.mor.gov.et',
  MG: 'https://e-hetra.impots.mg',
  MU: 'https://www.mra.mu',
  DJ: 'https://budget.gouv.dj/dgi/',
  BI: 'https://www.obr.bi',
  SL: 'https://www.nra.gov.sl',
  LR: 'https://revenue.lra.gov.lr',
  GM: 'https://www.gra.gm',
  CV: 'https://portondinosilhas.gov.cv',
  AO: 'https://www.agt.minfin.gov.ao',
  MZ: 'https://www.at.gov.mz',
  ZM: 'https://www.zra.org.zm',
  ZW: 'https://www.zimra.co.zw',
  BW: 'https://www.burs.org.bw',
  NA: 'https://www.namra.org.na',
  MW: 'https://www.mra.mw',
  LS: 'https://www.rsl.org.ls',
  SZ: 'https://www.ers.org.sz',
  SC: 'https://www.src.gov.sc',
  ST: 'https://www.financas.gov.st',
  SS: 'https://www.nra.gov.ss',
  SO: 'https://mof.gov.so',
  LY: 'https://www.tax.gov.ly',
};
export function taxPortalLinks(country: string): readonly { id: string; label: string; url: string }[] {
  if (country === 'CI') return CI_TAX_PORTALS;
  const url = NATIONAL_TAX_PORTALS[country];
  return url ? [{ id: 'impots', label: 'Aller sur le site des impôts', url }] : [];
}