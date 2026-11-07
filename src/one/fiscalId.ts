// Browser-safe national name of the business tax identifier, shown in « À la fin, je reçois ».
// The identifier itself is always issued by the national tax administration.
export type FiscalId = { short: string; name: string };

const NIF: FiscalId = { short: 'NIF', name: 'Numéro d’identification fiscale' };
const NIU: FiscalId = { short: 'NIU', name: 'Numéro d’identifiant unique' };
const TIN: FiscalId = { short: 'TIN', name: 'Numéro d’identification du contribuable' };
const TPIN: FiscalId = { short: 'TPIN', name: 'Numéro d’identification du contribuable' };

export const FISCAL_IDS: Record<string, FiscalId> = {
  CI: { short: 'NCC', name: 'Numéro de compte contribuable' },
  SN: { short: 'NINEA', name: 'Identifiant national des entreprises et associations' },
  BF: { short: 'IFU', name: 'Identifiant financier unique' },
  BJ: { short: 'IFU', name: 'Identifiant fiscal unique' },
  ML: NIF, TG: NIF, NE: NIF, GW: NIF, GA: NIF, CF: NIF, TD: NIF, GQ: NIF, GN: NIF, KM: NIF, MR: NIF, DZ: NIF,
  CD: NIF, BI: NIF, DJ: NIF, MG: NIF, AO: NIF, CV: NIF, ST: NIF,
  CM: NIU, CG: NIU,
  MA: { short: 'ICE', name: 'Identifiant commun de l’entreprise et identifiant fiscal' },
  TN: { short: 'Matricule fiscal', name: 'Matricule fiscal de l’entreprise' },
  LY: { short: 'Numéro fiscal', name: 'Numéro d’enregistrement fiscal' },
  EG: { short: 'Carte fiscale', name: 'Numéro d’enregistrement fiscal' },
  KE: { short: 'KRA PIN', name: 'Numéro fiscal de la Kenya Revenue Authority' },
  ZA: { short: 'Numéro fiscal SARS', name: 'Numéro de référence fiscale' },
  MZ: { short: 'NUIT', name: 'Numéro unique d’identification fiscale' },
  MU: { short: 'TAN', name: 'Numéro de compte fiscal' },
  ZM: TPIN, MW: TPIN,
  NG: TIN, GH: TIN, LR: TIN, SL: TIN, GM: TIN, UG: TIN, TZ: TIN, RW: TIN, ET: TIN, ER: TIN, SO: TIN, SD: TIN, SS: TIN,
  BW: TIN, NA: TIN, LS: TIN, SZ: TIN, ZW: TIN, SC: TIN,
};

export const fiscalId = (code?: string): FiscalId => FISCAL_IDS[code ?? 'CI'] ?? NIF;
