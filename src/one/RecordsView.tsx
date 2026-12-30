import './lotBTerms';
import { byUrgency, dueLabel } from './dueLabel';
import './v5/homeSectionsTerms';
import { AMENDMENTS, amendmentSpec, type AmendmentType } from './amendments';
import { recordFieldLabel } from './recordLabels';
import { ETribComRequest } from './ETribComRequest';
import { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowRight, Check, ChevronDown, ClipboardList, FileText, LoaderCircle, LockKeyhole, Pencil, Plus, Search , ShieldCheck } from 'lucide-react';
import { request } from './api';
import { KIND_LABELS, STATUS_LABELS, type Business, type DocumentItem, type RecordItem, type ResourceKind } from './types';
import './records.css';
import { FormalizationJourney } from './FormalizationJourney';
import { FneCard } from './FneInvoice';
import { Pager, usePaged } from './Pager';
import { L, appLocale } from './appI18n';
import { KORA_TEMPLATES } from './kora';
import { contractReview, exportNotice, recordStatusLabel } from './reviewStatus';
import './uxLotFTerms';
import { InvoiceCarnet, QuoteActions } from './InvoiceChain';
import { isQuote, quoteConverted } from './salesChain';
import { HIDDEN_AMOUNT, useHideAmounts } from './amountPrivacy';

interface Props { kind: ResourceKind; business: Business; items: RecordItem[]; documents: DocumentItem[]; onRefresh: () => void; onCreate: () => void; onEdit: (item: RecordItem) => void; /** Devis (FAC-02) : ouvre le même formulaire en mode devis. */ onCreateQuote?: () => void; }
const labels: Record<ResourceKind, { title: string; description: string; add: string; empty: string }> = {
  formalizations: { title: 'Mes démarches de création', description: 'Prépare ton entreprise, une étape à la fois.', add: 'Nouvelle démarche', empty: "Ton projet commence ici" },
  invoices: { title: 'Devis & factures', description: 'Prépare tes factures et suis leur validation interne.', add: 'Nouvelle facture', empty: "Ta première facture, en quelques instants" },
  contracts: { title: 'Contrats & vie juridique', description: 'Centralise tes projets de contrats et leurs revues.', add: 'Nouveau contrat', empty: "Donne un cadre à tes engagements" },
  permits: { title: 'Mes agréments', description: 'Prépare les autorisations propres à ton activité et suis les renouvellements.', add: 'Préparer un agrément', empty: "Identifie les autorisations de ton métier" },
  obligations: { title: 'Mes échéances', description: 'Anticipe tes obligations et conserve leurs justificatifs.', add: 'Ajouter une échéance', empty: "Garde une longueur d’avance" },
  financing: { title: 'Mes dossiers de financement', description: 'Structure ton besoin et prépare les pièces à réunir.', add: 'Préparer un dossier', empty: "Prépare la prochaine étape de ton croissance" },
  opportunities: { title: 'Mes opportunités', description: 'Transforme tes échanges en prochaines actions concrètes.', add: 'Nouvelle opportunité', empty: "Fais grandir ton activité" },
  registry: { title: 'Registre légal', description: 'Associés, répartition du capital et décisions de la société.', add: 'Nouvelle inscription', empty: 'Inscris tes associés et tes décisions' },
  tickets: { title: 'Mes demandes d’assistance', description: 'Retrouve tes échanges et le suivi de tes demandes.', add: 'Nouvelle demande', empty: "Besoin d’un coup de main ?" },
};
const dataLabels: Record<string, string> = { companyName: 'Entreprise', legalForm: 'Forme juridique', activity: 'Activité', address: 'Siège', client: 'Client / prospect', validUntil: 'Valable jusqu’au', quoteReference: 'Devis d’origine', convertedReference: 'Facture créée', quantity: 'Quantité', unitPrice: 'Prix unitaire (FCFA)', amount: 'Montant (FCFA)', description: 'Description', type: 'Type', counterparty: 'Cocontractant', sector: 'Secteur d’activité', authority: 'Administration', expiryDate: 'Échéance à vérifier', notes: 'Notes', dueDate: 'Échéance', responsible: 'Responsable', source: 'Source à vérifier', proofDocumentId: 'Justificatif', purpose: 'Objet du financement', consent: 'Intention de partage', category: 'Sujet', message: L("Message"), template: 'Modèle de contrat', ...Object.fromEntries(KORA_TEMPLATES.flatMap(t => t.fields.map(f => [f.key, f.label]))) };
const currency = (value: unknown) => `${new Intl.NumberFormat(appLocale()).format(Number(value) || 0)} FCFA`;
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
/** « 30 juin 2027 · dans 3 jours » : l'écart n'est jamais montré sans la date complète. */
function DueText({ due, closed }: { due: string; closed: boolean }) {
  const d = dueLabel(due, todayIso());
  const full = new Date(`${due}T12:00:00`).toLocaleDateString(appLocale(), { day: 'numeric', month: 'long', year: 'numeric' });
  if (!d || closed) return <>{full}</>;
  const n = Math.abs(d.days);
  const gap = d.days === 0 ? L('aujourd’hui') : d.days === 1 ? L('demain') : d.overdue ? `${L('en retard de')} ${n} ${L(n > 1 ? 'jours' : 'jour')}` : `${L('dans')} ${n} ${L('jours')}`;
  return <>{full} · <b className={d.overdue ? 'one-r-overdue' : undefined}>{gap}</b></>;
}
const date = (value: string) => new Date(value).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
const transitions = (kind: ResourceKind, item: RecordItem): { status: string; label: string }[] => {
  if (kind === 'invoices' && isQuote(item.data)) return []; // un devis ne se soumet pas : il se transforme en facture
  if (kind === 'invoices' || kind === 'contracts') return item.status === 'DRAFT' ? [{ status: 'IN_REVIEW', label: L("Soumettre à la revue") }] : item.status === 'IN_REVIEW' ? [{ status: 'DRAFT', label: L("Reprendre le brouillon") }] : [];
  // Brouillon : l'envoi passe uniquement par l'étape « Validation » du dossier express (confirmation explicite).
  if (kind === 'formalizations') return item.status === 'IN_REVIEW' ? [{ status: 'DRAFT', label: L("Reprendre le brouillon") }] : [];
  if (kind === 'permits') return item.status === 'DRAFT' ? [{ status: 'IN_REVIEW', label: L("Demander la revue") }] : item.status === 'IN_REVIEW' ? [{ status: 'DRAFT', label: L("Reprendre le brouillon") }] : [];
  if (kind === 'financing') return item.status === 'DRAFT' ? [{ status: 'PREPARED', label: L("Marquer comme préparé") }] : [];
  if (kind === 'opportunities') return item.status === 'DRAFT' ? [{ status: 'IN_PROGRESS', label: L("Démarrer le suivi") }] : item.status === 'IN_PROGRESS' ? [{ status: 'WON', label: L("Marquer comme gagnée") }, { status: 'LOST', label: L("Marquer comme perdue") }] : [];
  // Cahier UX ECH-03 : verbes de la tâche ; lire un rappel ne termine jamais la démarche.
  if (kind === 'obligations') return item.status === 'OPEN' ? [{ status: 'IN_PROGRESS', label: L("Préparer") }] : item.status === 'IN_PROGRESS' ? [{ status: 'CLOSED', label: L("Terminer avec mon justificatif") }] : [];
  if (kind === 'registry') return item.status === 'OPEN' ? [{ status: 'CLOSED', label: L("Archiver") }] : [];
  return item.status === 'OPEN' ? [{ status: 'IN_PROGRESS', label: L("Prendre en charge") }] : item.status === 'IN_PROGRESS' ? [{ status: 'CLOSED', label: L("Clôturer") }] : [];
};
const gateNote: Partial<Record<ResourceKind, string>> = {
  formalizations: 'Dépôt administratif fermé : mandat, pièces contrôlées et canal CEPICI habilité requis. Aucun numéro d’immatriculation ne sera créé sans preuve officielle.',
  // Cahier UX FAC-03 : la note générale ne dit jamais l'inverse du statut d'une facture ; la certification se lit sur la facture elle-même.
  invoices: 'Un brouillon ou une validation interne n’est ni une facture certifiée ni un paiement confirmé. La certification s’affiche sur chaque facture, seulement avec la réponse de l’administration fiscale.',
  contracts: 'Signature électronique simple disponible dans Mes documents. Les signatures qualifiées et les actes soumis à des formalités particulières nécessitent un prestataire habilité.',
  permits: 'Dépôt et approbation administratifs fermés. Un agrément ne peut être déclaré obtenu sans autorisation officielle vérifiée. La source, les critères et les dates restent soumis à revue.',
  registry: 'Registre interne de préparation. Les cessions de parts et décisions soumises à formalités (enregistrement, publicité au RCCM) doivent être accomplies auprès des autorités compétentes.',
  financing: 'Transmission bancaire fermée. Un consentement spécifique, un partenaire habilité et une durée d’accès seront requis avant tout partage.',
};

export function RecordsView({ kind, business, items, documents, onRefresh, onCreate, onEdit, onCreateQuote }: Props) {
  // Cahier du 17 déc., UX-05 : montants des factures et dossiers masqués sur un téléphone partagé.
  const hideAmounts = useHideAmounts();
  const shownAmount = (value: unknown) => hideAmounts ? HIDDEN_AMOUNT : currency(value);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [proof, setProof] = useState<Record<string, string>>({});
  const copy = labels[kind];
  // PER-04 (10 000 lignes) : le texte de recherche est préparé une seule fois, pas à chaque lettre tapée.
  const scoped = useMemo(() => items.filter((item) => item.kind === kind), [items, kind]);
  const index = useMemo(() => (kind === 'obligations' ? [...scoped].sort(byUrgency(todayIso())) : scoped).map((item) => ({ item, text: `${item.title} ${Object.values(item.data).join(' ')} ${item.id}`.toLocaleLowerCase('fr') })), [scoped, kind]);
  const filtered = useMemo(() => { const needle = query.toLocaleLowerCase('fr'); return index.filter(({ item, text }) => (!filter || item.status === filter) && text.includes(needle)).map(({ item }) => item); }, [index, filter, query]);
  const statuses = useMemo(() => [...new Set(scoped.map((item) => item.status))], [scoped]);
  const paged = usePaged(filtered, `${kind}|${filter}|${query}`);
  const update = async (item: RecordItem, status: string, extra?: Record<string, string | boolean>) => {
    setPending(item.id); setError(''); setNotice('');
    try {
      const data = extra ?? (kind === 'obligations' && status === 'CLOSED' && proof[item.id] ? { proofDocumentId: proof[item.id] } : undefined);
      await request(`/v2/businesses/${business.id}/${kind}/${item.id}`, { method: 'PATCH', body: JSON.stringify({ status, ...(data ? { data } : {}) }) });
      setNotice(`${item.title} : ${L(STATUS_LABELS[status] ?? String(status)) ?? status}.`); onRefresh();
    } catch (err) { setError(err instanceof Error ? err.message : L("Impossible de mettre à jour ce dossier.")); }
    finally { setPending(null); }
  };
  const revokeConsent = async (item: RecordItem) => {
    setPending(item.id); setError(''); setNotice('');
    try {
      await request(`/v2/businesses/${business.id}/${kind}/${item.id}`, { method: 'PATCH', body: JSON.stringify({ data: { consent: false } }) });
      setNotice('L’intention de partage a été retirée. Aucun partage externe n’a eu lieu.'); onRefresh();
    } catch (err) { setError(err instanceof Error ? err.message : L("Impossible de retirer le consentement.")); }
    finally { setPending(null); }
  };
  const exportRecord = (item: RecordItem) => {
    const payload = JSON.stringify({ notice: L(exportNotice(kind, business.country)), business: business.name, reference: item.id, title: item.title, status: L(recordStatusLabel({ ...item, kind })), data: item.data, updatedAt: item.updatedAt }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: L("application/json;charset=utf-8") }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${kind}-${item.id}.json`; anchor.click(); URL.revokeObjectURL(url);
  };
  return <section className="one-r-section" aria-label={L(copy.title)}>
    <div className="one-r-section-head"><div><h2>{L(copy.title)}</h2><p>{L(copy.description)}</p></div><div className="one-r-head-actions">{kind === 'invoices' && onCreateQuote && <button className="one-r-btn" onClick={onCreateQuote}><Plus size={17} />{L('Nouveau devis')}</button>}<button className="one-r-btn one-r-primary" onClick={onCreate}><Plus size={17} />{L(copy.add)}</button></div></div>
    <div className="one-r-toolbar"><label className="one-r-search"><Search size={17} /><input aria-label={L("Rechercher dans les dossiers")} placeholder={L("Rechercher un dossier, un client…")} value={query} onChange={(e) => setQuery(e.target.value)} /></label><label className="one-r-filter"><span className="one-r-sr">{L("Filtrer par statut")}</span><select value={filter} onChange={(e) => setFilter(e.target.value)}><option value="">{L("Tous les statuts")}</option>{statuses.map((status) => <option key={status} value={status}>{L(STATUS_LABELS[status] ?? String(status)) ?? status}</option>)}</select></label><span className="one-r-count">{filtered.length} {L(filtered.length !== 1 ? 'dossiers' : 'dossier')}</span></div>
    {error && <div className="one-r-error" role="alert">{error}</div>}{notice && <div className="one-r-success" role="status"><Check size={16} />{notice}</div>}
    {!filtered.length ? <div className="one-r-empty"><div><ClipboardList size={30} /></div><h3>{query || filter ? L("Aucun dossier ne correspond") : L(copy.empty)}</h3><p>{query || filter ? L("Essaie un autre mot ou réinitialise les filtres.") : L("Tes dossiers sont enregistrés pour cette entreprise et accessibles depuis ton espace.")}</p><button className="one-r-btn one-r-primary" onClick={query || filter ? () => { setQuery(''); setFilter(''); } : onCreate}>{query || filter ? L("Réinitialiser les filtres") : copy.add}<ArrowRight size={16} /></button></div> : <div className="one-r-records">
      <div className="one-r-table-head"><span>{L("Dossier")}</span><span>{L("Dernière mise à jour")}</span><span>{L("Statut")}</span><span>{L("Actions")}</span></div>
      {paged.visible.map((item) => {
        const open = expanded === item.id;
        const locked = !['DRAFT', 'OPEN', 'INCOMPLETE'].includes(item.status) || (kind === 'invoices' && quoteConverted(item.data));
        const actions = transitions(kind, item);
        return <article className={`one-r-record ${open ? 'one-r-record-open' : ''}`} key={item.id}>
          <div className="one-r-record-row"><button className="one-r-record-name" aria-expanded={open} aria-controls={`detail-${item.id}`} onClick={() => setExpanded(open ? null : item.id)}><div className="one-r-record-icon"><FileText size={18} /></div><span><strong>{item.title}</strong><small>{kind === 'invoices' || kind === 'opportunities' || kind === 'financing' ? shownAmount(item.data['amount'] ?? (Number(item.data['quantity']) * Number(item.data['unitPrice']))) + (kind === 'opportunities' && (item.status === 'DRAFT' || item.status === 'IN_PROGRESS') ? ` · ${L('Prochaine action')} : ${String(item.data['notes'] ?? '').trim().slice(0, 120) || L('à écrire')}` : '') : kind === 'obligations' && dueLabel(item.data['dueDate'], todayIso()) ? <DueText due={String(item.data['dueDate'])} closed={item.status === 'CLOSED'} /> : String(item.data['counterparty'] || item.data['companyName'] || item.data['responsible'] || L(KIND_LABELS[kind] ?? String(kind)))}</small></span><ChevronDown size={16} className={open ? 'one-r-rotated' : ''} /></button><span className="one-r-record-date">{date(item.updatedAt)}</span><span><span className={`one-r-status one-r-status-${item.status.toLowerCase()}`}>{L(recordStatusLabel({ ...item, kind }))}</span></span><div className="one-r-record-actions">{!locked && <button className="one-r-icon" onClick={() => onEdit(item)} aria-label={`Modifier ${item.title}`}><Pencil size={16} /></button>}<button className="one-r-icon" onClick={() => exportRecord(item)} aria-label={`Exporter le dossier de travail ${item.title}`}><ArrowDownToLine size={16} /></button></div></div>
          {open && <div className="one-r-detail" id={`detail-${item.id}`}>{(kind === 'contracts' || kind === 'invoices') && item.status === 'DRAFT' && item.data['spotCheckResult'] === 'RETURNED' && <p className="one-r-error" role="status"><strong>{L('À corriger')} :</strong> {String(item.data['reviewNote'] ?? '')}</p>}<div className="one-r-detail-grid">{Object.entries(item.data).filter(([key, value]) => recordFieldLabel(kind, key, dataLabels, item.data) && value !== '' && value !== undefined).map(([key, value]) => <div key={key}><dt>{recordFieldLabel(kind, key, dataLabels, item.data)}</dt><dd>{typeof value === 'boolean' ? value ? L("Oui — aucun partage effectué") : L("Non") : key === 'amount' || key === 'unitPrice' || (kind === 'contracts' && key === 'price') ? shownAmount(value) : typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? date(`${value}T12:00:00`) : key === 'template' ? L(KORA_TEMPLATES.find(t => t.id === value)?.label ?? String(value)) : String(value)}</dd></div>)}{kind === 'contracts' && (() => { const rv = contractReview(item); return <><div><dt>{L('Relecture')}</dt><dd>{L(rv.label)}</dd></div>{rv.reviewer && <div><dt>{L('Relu par')}</dt><dd>{rv.reviewer}{rv.reviewedAt ? ` · ${date(rv.reviewedAt)}` : ''}{rv.version !== undefined ? ` · ${L('version')} ${rv.version}` : ''}</dd></div>}</>; })()}<div><dt>{L("Référence")}</dt><dd className="one-r-reference">{item.id}</dd></div><div><dt>{L("Création")}</dt><dd>{date(item.createdAt)}</dd></div></div>
            {kind === 'obligations' && item.status === 'IN_PROGRESS' && <label className="one-r-field one-r-proof"><span>{L("Ajouter mon justificatif (obligatoire pour terminer)")}</span><select value={proof[item.id] ?? String(item.data['proofDocumentId'] ?? '')} onChange={(e) => setProof((current) => ({ ...current, [item.id]: e.target.value }))}><option value="">{L("Choisir une pièce…")}</option>{documents.map((doc) => <option value={doc.id} key={doc.id}>{doc.name}</option>)}</select></label>}
            {kind === 'registry' && item.data['entryType'] === 'AMENDMENT' && amendmentSpec(item.data['amendmentType']) && <ETribComRequest business={business} recordId={item.id} amendmentType={String(item.data['amendmentType']) as AmendmentType} />}
            {kind === 'registry' && item.data['entryType'] === 'AMENDMENT' && amendmentSpec(item.data['amendmentType']) && (() => { const a = amendmentSpec(item.data['amendmentType']); if (!a) return null; return <div className="one-r-note"><ShieldCheck size={17} /><span><b>{L(a.label)}</b> — {L("Organe compétent")} : {L(a.body)}.<br /><b>{L("Pièces à préparer")} :</b> {a.documents.map(L).join(' · ')}.<br /><b>{L("Formalités")} :</b> {a.formalities.map(L).join(' · ')}.</span></div>; })()}
            {kind === 'invoices' && item.status === 'APPROVED' && typeof item.data['creditFor'] !== 'string' && business.role === 'OWNER' && <div className="one-r-actions"><button type="button" className="one-r-btn" onClick={async () => { if (!window.confirm(L('Faire un avoir qui annule toute cette facture ?'))) return; try { const { creditFor: _c, reference: _r, amount: _a, taxStatus: _t, spotCheckResult: _s, reviewNote: _n, ...rest } = item.data as Record<string, unknown>; await request(`/v2/businesses/${business.id}/invoices`, { method: 'POST', body: JSON.stringify({ title: `${L('Avoir')} — ${item.title}`.slice(0, 160), data: { client: rest['client'], description: rest['description'], quantity: rest['quantity'], unitPrice: rest['unitPrice'], creditFor: item.id } }) }); onRefresh(); } catch (e) { window.alert(e instanceof Error ? e.message : L('Avoir impossible.')); } }}>{L('Faire un avoir')}</button></div>}
            {kind === 'invoices' && <QuoteActions business={business} item={item} records={items} onRefresh={onRefresh} />}
            {kind === 'invoices' && <InvoiceCarnet business={business} item={item} />}
            {kind === 'invoices' && business.country === 'CI' && !isQuote(item.data) && <FneCard item={item} businessName={business.name} businessId={business.id} isOwner={business.role === 'OWNER'} />}
            {kind === 'formalizations' && <FormalizationJourney business={business} item={item} documents={documents} onRefresh={onRefresh} onContinue={() => onEdit(item)} />}
            <div className="one-r-detail-foot"><span>{locked ? <><LockKeyhole size={14} /> {L("État conservé dans le journal d’activité")}</> : L("Les actions sont vérifiées côté serveur.")}</span><div>{!locked && kind !== 'formalizations' && <button className="one-r-btn one-r-small" onClick={() => onEdit(item)}><Pencil size={15} />{L("Ouvrir pour relire et modifier")}</button>}{actions.map((action) => <button key={action.status} className="one-r-btn one-r-small" disabled={pending === item.id || (action.status === 'APPROVED' && business.role !== 'OWNER')} title={action.status === 'APPROVED' && business.role !== 'OWNER' ? L("Validation réservée au dirigeant") : undefined} onClick={() => update(item, action.status)}>{pending === item.id ? <LoaderCircle size={15} className="one-r-spin" /> : <ArrowRight size={15} />}{action.label}</button>)}{kind === 'financing' && item.data['consent'] === true && item.status !== 'REVOKED' && <button className="one-r-btn one-r-small" disabled={pending === item.id} onClick={() => revokeConsent(item)}>{L("Retirer l’intention de partage")}</button>}</div></div>
          </div>}
        </article>;
      })}
      <Pager page={paged.page} total={paged.total} onPage={paged.setPage} />
    </div>}
    {gateNote[kind] && <div className="one-r-gate"><LockKeyhole size={18} /><p>{gateNote[kind]}</p><span>{L("Démarche officielle à part")}</span></div>}
  </section>;
}
