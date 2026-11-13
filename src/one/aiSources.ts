// CDC-SKO-2026-02 · IA-1 — Registre versionné des sources que l'assistant peut citer. Browser-safe et déterministe.
// Une source n'est citée que pour son pays (ou pour l'espace OHADA si le pays en est membre) : jamais une source ivoirienne ailleurs.
// « TO_CONFIRM » = adresse officielle connue mais contenu / montants non revérifiés : l'assistant doit le dire.
import { COUNTRIES, NATIONAL_FORMALIZATION, countryPack } from './countries';

export const AI_SOURCES_VERSION = '2026-11-13';
export type SourceTopic = 'creation' | 'societes' | 'commercial' | 'fiscal' | 'comptable' | 'donnees' | 'tarifs';
export type SourceStatus = 'VERIFIED' | 'TO_CONFIRM';
export interface LegalSource {
  id: string;
  title: string;
  authority: string;
  url: string;
  /** 'OHADA' = droit commun de tous les États membres ; sinon codes ISO des pays concernés. */
  scope: 'OHADA' | string[];
  topics: SourceTopic[];
  /** Date du dernier contrôle de l'adresse et de l'intitulé (AAAA-MM-JJ). */
  checkedOn: string;
  status: SourceStatus;
  /** Lien seulement : le texte officiel n'est jamais recopié. */
  reuse: 'LINK_ONLY';
  /** false = source interne Sankofa (tarifs), jamais présentée comme texte officiel. */
  official: boolean;
}

const STATIC: LegalSource[] = [
  { id: 'OHADA-AUSCGIE', title: 'Acte uniforme relatif au droit des sociétés commerciales et du GIE (AUSCGIE)', authority: 'OHADA', url: 'https://www.ohada.org/droit-des-societes-commerciales-et-du-gie/', scope: 'OHADA', topics: ['societes', 'creation'], checkedOn: '2026-11-13', status: 'VERIFIED', reuse: 'LINK_ONLY', official: true },
  { id: 'OHADA-AUDCG', title: 'Acte uniforme portant sur le droit commercial général (AUDCG, RCCM, entreprenant)', authority: 'OHADA', url: 'https://www.ohada.org/droit-commercial-general/', scope: 'OHADA', topics: ['commercial', 'creation'], checkedOn: '2026-11-13', status: 'VERIFIED', reuse: 'LINK_ONLY', official: true },
  { id: 'OHADA-AUDCIF', title: 'Acte uniforme relatif au droit comptable et à l’information financière (AUDCIF, SYSCOHADA)', authority: 'OHADA', url: 'https://www.ohada.org/acte-uniforme-relatif-au-droit-comptable-et-a-linformation-financiere-audcif/', scope: 'OHADA', topics: ['comptable'], checkedOn: '2026-11-13', status: 'VERIFIED', reuse: 'LINK_ONLY', official: true },
  { id: 'CI-CEPICI-ACTES', title: 'CEPICI — actes et formulaires de création d’entreprise', authority: 'CEPICI (Côte d’Ivoire)', url: 'https://www.cepici.ci/index.php/creation-entreprise', scope: ['CI'], topics: ['creation'], checkedOn: '2026-11-13', status: 'VERIFIED', reuse: 'LINK_ONLY', official: true },
  { id: 'CI-CEPICI-FRAIS', title: 'Frais réglementaires CEPICI et enregistrement du bail (grille reprise par Legalis Africa)', authority: 'CEPICI / DGI (Côte d’Ivoire)', url: 'https://www.cepici.ci/index.php/creation-entreprise', scope: ['CI'], topics: ['tarifs', 'creation', 'fiscal'], checkedOn: '2026-11-13', status: 'TO_CONFIRM', reuse: 'LINK_ONLY', official: true },
  { id: 'CI-DGI-EIMPOTS', title: 'DGI Côte d’Ivoire — e-Impôts (déclarations et paiements)', authority: 'Direction générale des impôts (Côte d’Ivoire)', url: 'https://e-impots.gouv.ci', scope: ['CI'], topics: ['fiscal'], checkedOn: '2026-11-13', status: 'VERIFIED', reuse: 'LINK_ONLY', official: true },
  { id: 'CI-ANSSI-LOIS', title: 'Loi n° 2013-450 relative à la protection des données à caractère personnel', authority: 'ARTCI / ANSSI (Côte d’Ivoire)', url: 'https://anssi.gouv.ci/reglementations/textes-nationaux/lois/', scope: ['CI'], topics: ['donnees'], checkedOn: '2026-11-13', status: 'TO_CONFIRM', reuse: 'LINK_ONLY', official: true },
  { id: 'SANKOFA-TARIFS', title: 'Tarifs Sankofa One (honoraires et abonnements)', authority: 'Legalis Africa', url: 'https://www.sankofaone.com/', scope: COUNTRIES.map(c => c.code), topics: ['tarifs'], checkedOn: '2026-11-13', status: 'VERIFIED', reuse: 'LINK_ONLY', official: false },
];

/** Organisme national de création de chaque pays (portail officiel repéré ; « à confirmer » s'il n'est pas confirmé). */
const NATIONAL: LegalSource[] = COUNTRIES.flatMap(c => {
  const n = NATIONAL_FORMALIZATION[c.code];
  if (!n?.source) return [];
  return [{ id: `${c.code}-CREATION`, title: `${n.authority} — création d’entreprise`, authority: n.authority, url: n.source, scope: [c.code], topics: ['creation'] as SourceTopic[], checkedOn: '2026-11-07', status: (n.confirmed ? 'VERIFIED' : 'TO_CONFIRM') as SourceStatus, reuse: 'LINK_ONLY' as const, official: true }];
});

export const AI_SOURCES: LegalSource[] = [...STATIC, ...NATIONAL];

export const sourceById = (id: string) => AI_SOURCES.find(s => s.id === id);

/** Sources applicables à un pays et à des sujets : sources nationales du pays, puis OHADA si le pays en est membre. */
export function sourcesFor(country: string, topics: SourceTopic[], limit = 4): LegalSource[] {
  const pack = countryPack(country);
  if (!pack) return [];
  const want = new Set(topics);
  const applies = (s: LegalSource) => s.scope === 'OHADA' ? pack.ohada : s.scope.includes(pack.code);
  const relevant = AI_SOURCES.filter(s => applies(s) && s.topics.some(t => want.has(t)));
  // National d'abord (plus précis), puis OHADA ; les sources internes Sankofa en dernier.
  const rank = (s: LegalSource) => (s.official ? 0 : 2) + (s.scope === 'OHADA' ? 1 : 0);
  return relevant.sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id)).slice(0, limit);
}
