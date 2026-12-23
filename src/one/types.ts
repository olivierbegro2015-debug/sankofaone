export type Space = 'home' | 'create' | 'manage' | 'secure' | 'grow' | 'documents' | 'activity' | 'settings' | 'support' | 'admin' | 'partner' | 'djeli' | 'countries';
export type ResourceKind = 'formalizations' | 'invoices' | 'contracts' | 'obligations' | 'financing' | 'opportunities' | 'tickets' | 'permits' | 'registry';
export interface Business { id: string; name: string; legalForm: string; country: string; activity: string; city: string; status: string; role: 'OWNER' | 'ASSISTANT' | 'CASHIER'; publicProfile?: boolean; publicDescription?: string; publicPhone?: string; initialIntent?: 'ALREADY_OPERATING' | 'NEW_ACTIVITY' | 'ALREADY_REGISTERED' | null; /** Active, en fermeture ou fermée (radiée), d'après les modifications inscrites. */ lifeStage?: 'ACTIVE' | 'DISSOLVED' | 'CLOSED'; }
export interface User { id: string; name: string; email: string; }
export interface RecordItem { id: string; businessId: string; kind: ResourceKind; title: string; status: string; createdAt: string; updatedAt: string; data: Record<string, string | number | boolean>; /** Version serveur (contrôle des modifications concurrentes, V5.4). */ revision?: number; }
export interface DocumentItem { id: string; businessId: string; name: string; category: string; mimeType: string; size: number; checksum: string; version: number; createdAt: string; }
export interface AuditItem { id: string; businessId: string; actor: string; action: string; targetId: string; createdAt: string; hash: string; }
export interface Connector { id: string; name: string; description: string; status: 'BLOCKED'; requirement: string; }
export interface LedgerLine { account: string; label: string; debit: number; credit: number; }
export interface LedgerEntry { id: string; businessId: string; label: string; date: string; lines: LedgerLine[]; documentId: string; status: 'DRAFT' | 'IN_REVIEW' | 'APPROVED'; createdAt: string; }
export interface Workspace { business: Business; records: RecordItem[]; documents: DocumentItem[]; audit: AuditItem[]; connectors: Connector[]; journal: LedgerEntry[]; }
export interface Session { user: User; businesses: Business[]; mode: 'development'; isAdmin?: boolean; isPartner?: boolean; partnerStatus?: 'PENDING' | 'APPROVED' | 'REJECTED' | null; desk?: 'HEAD' | 'AGENT' | null; deskInvite?: { id: string; organization: string; country: string; expiresAt: string } | null; reviewer?: { countries: string[]; rights: string[] } | null; }
export interface NotificationItem { id: string; businessId: string | null; title: string; body: string; readAt: string | null; createdAt: string; }
export interface AdminReviewItem extends RecordItem { businessName: string; business?: Business; }
export interface AdminOverview { businesses: number; users: number; inReview: number; generated: number; }
export interface CreateInput { title: string; data: Record<string, string | number | boolean>; }
export const KIND_LABELS: Record<ResourceKind, string> = { formalizations: 'Formalisation', invoices: 'Facture', contracts: 'Contrat', obligations: 'Obligation', financing: 'Financement', opportunities: 'Opportunité', tickets: 'Assistance', permits: 'Agrément', registry: 'Registre légal' };
export const STATUS_LABELS: Record<string, string> = { DEPOSIT_REPORTED: 'Dépôt effectué', OFFICIAL_PROOF_RECORDED: 'Immatriculation réalisée', DRAFT: 'Brouillon', INCOMPLETE: 'À compléter', IN_REVIEW: 'En revue', APPROVED: 'Validé en interne', PREPARED: 'Dossier préparé', OPEN: 'Ouvert', IN_PROGRESS: 'En cours', WON: 'Gagnée', LOST: 'Perdue', CLOSED: 'Clôturé', REVOKED: 'Consentement révoqué' };
