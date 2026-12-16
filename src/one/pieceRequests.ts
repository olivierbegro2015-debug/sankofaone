// Back-office help (CI only): for each personal piece the client has not provided, the public online service
// where it can be requested. Plain public links, no API access; nothing here changes a dossier.
import { BIRTH_EXTRACT_FIELD } from './compliance';
import { EJUSTICE_RECORD_URL, ONECI_BIRTH_URL } from './connectors';

export type PieceRequestState = 'LINKED' | 'FOUND' | 'MISSING';
type Doc = { id: string; name: string; category: string };
export interface PieceRequest<D extends Doc = Doc> { field: string; label: string; service: string; url: string; state: PieceRequestState; doc?: D }

/** Accent-free lowercase, so « Nàissance », « NAISSANCE » and « naissance » read the same. */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// File-name hints, used only to point staff at a piece already in the vault; staff still looks at it.
const REQUESTS = [
  { field: BIRTH_EXTRACT_FIELD, label: 'Extrait de naissance', service: 'ONECI', url: ONECI_BIRTH_URL,
    hint: /(extrait|acte|certificat|copie)[\s_.-]*(d[e']?[\s_.-]*)?(acte[\s_.-]*)?(de[\s_.-]*)?naissance|\bean\b|birth[\s_.-]*(certificate|extract|cert)|nascimento|nacimiento|ميلاد/ },
  { field: 'criminalRecordDocumentId', label: 'Casier judiciaire', service: 'e-Justice', url: EJUSTICE_RECORD_URL,
    hint: /casier|bulletin[\s_.-]*(n[°o]?[\s_.-]*)?3|criminal[\s_.-]*record|police[\s_.-]*clearance|registo[\s_.-]*criminal|antecedentes[\s_.-]*penales/ },
] as const;

/**
 * LINKED: the dossier's own field points to an original of this business.
 * FOUND: no link, but an original of this business — in another dossier slot or in the vault — is named like the piece.
 * MISSING: neither; the online request link is offered.
 * Generated drafts (category « Formalisation ») never count.
 */
export function pieceRequests<D extends Doc>(country: string, data: Record<string, unknown>, documents: readonly D[]): PieceRequest<D>[] {
  if (country.toUpperCase() !== 'CI') return [];
  const originals = documents.filter(d => d.category !== 'Formalisation');
  return REQUESTS.map(r => {
    const base = { field: r.field, label: r.label, service: r.service, url: r.url };
    const linked = originals.find(d => d.id === data[r.field]);
    if (linked) return { ...base, state: 'LINKED' as const, doc: linked };
    const found = originals.find(d => r.hint.test(plain(d.name)));
    return found ? { ...base, state: 'FOUND' as const, doc: found } : { ...base, state: 'MISSING' as const };
  });
}
