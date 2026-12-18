import { useId, useMemo, useState, type FormEvent } from 'react';
import { ArrowDownToLine, ArrowRight, BookOpen, CheckCircle2, ChevronDown, FileText, LoaderCircle, Plus, Scale, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { request } from './api';
import { STATUS_LABELS, type Business, type DocumentItem, type LedgerEntry, type LedgerLine } from './types';
import './ledger.css';
import { SimpleAccounting } from './SimpleAccounting';
import { accountingFramework } from './accountingFramework';
import { Pager, usePaged } from './Pager';
import { L, appLocale, wholeNumber } from './appI18n';
import { awaitingValidation, validationSteps } from './ledgerQuick';

type Props = { business: Business; entries: LedgerEntry[]; documents: DocumentItem[]; onRefresh: () => void; /** Open straight on the expense form (cahier UX GER-01). */ startExpense?: boolean };
type DraftLine = { key: string; account: string; label: string; debit: string; credit: string };
const makeLine = (): DraftLine => ({ key: crypto.randomUUID(), account: '', label: '', debit: '', credit: '' });
const totalsFor = (lines: LedgerLine[]) => lines.reduce((sum, line) => ({ debit: sum.debit + line.debit, credit: sum.credit + line.credit }), { debit: 0, credit: 0 });

export function LedgerView({ business, entries, documents, onRefresh, startExpense = false }: Props) {
  const [creating, setCreating] = useState(false);
  const [label, setLabel] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [documentId, setDocumentId] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([makeLine(), makeLine()]);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const id = useId();
  const normalized = useMemo<LedgerLine[]>(() => lines.map((line) => ({ account: line.account.trim(), label: line.label.trim(), debit: Number(line.debit || 0), credit: Number(line.credit || 0) })), [lines]);
  const totals = totalsFor(normalized);
  const difference = totals.debit - totals.credit;
  const balanced = totals.debit > 0 && Number.isSafeInteger(difference) && difference === 0;
  const filtered = entries.filter((entry) => `${entry.label} ${entry.date} ${entry.lines.map((line) => `${line.account} ${line.label}`).join(' ')}`.toLocaleLowerCase('fr').includes(query.toLocaleLowerCase('fr')));
  const paged = usePaged(filtered, query);
  const updateLine = (key: string, field: 'account' | 'label' | 'debit' | 'credit', value: string) => setLines((previous) => previous.map((line) => line.key !== key ? line : { ...line, [field]: value }));

  const save = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setNotice('');
    if (!label.trim()) return setError('Donne un libellé à cette écriture.');
    if (!documentId || !documents.some((document) => document.id === documentId)) return setError('Choisis un justificatif appartenant à cette entreprise.');
    for (const [index, line] of normalized.entries()) {
      if (!/^\d{3,8}$/.test(line.account)) return setError(`Ligne ${index + 1} : indique un numéro de compte de 3 à 8 chiffres, à vérifier selon ton plan comptable.`);
      if (!line.label) return setError(`Ligne ${index + 1} : renseigne un libellé.`);
      if (![line.debit, line.credit].every((value) => Number.isSafeInteger(value) && value >= 0 && value <= 1e12) || (line.debit > 0) === (line.credit > 0)) return setError(`Ligne ${index + 1} : saisis un montant entier positif soit au débit, soit au crédit.`);
    }
    if (!balanced || !Number.isSafeInteger(totals.debit)) return setError('Le total des débits doit être égal au total des crédits.');
    setPending('create');
    try {
      await request(`/v2/businesses/${business.id}/journal`, { method: 'POST', body: JSON.stringify({ label: label.trim(), date, documentId, lines: normalized }) });
      setLabel(''); setDocumentId(''); setLines([makeLine(), makeLine()]); setCreating(false); setNotice('L’écriture équilibrée a été enregistrée en brouillon. Elle reste à examiner par ton comptable.'); onRefresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : L("Impossible d’enregistrer cette écriture.")); }
    finally { setPending(null); }
  };
  const changeStatus = async (entry: LedgerEntry, status: LedgerEntry['status']) => {
    setPending(entry.id); setError(''); setNotice('');
    try {
      await request(`/v2/businesses/${business.id}/journal/${entry.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
      setNotice(`${entry.label} : ${L(STATUS_LABELS[status] ?? String(status))}.`); onRefresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : L("Impossible de modifier le statut de cette écriture.")); }
    finally { setPending(null); }
  };
  const waiting = awaitingValidation(entries);
  const isOwner = business.role === 'OWNER';
  // Valide d'un clic toutes les écritures en attente (le dirigeant seulement ; chaque étape est contrôlée par le serveur).
  const validateAll = async () => {
    if (!window.confirm(L('Valider ces écritures ? Une fois validées, elles comptent dans tes chiffres et ne peuvent plus être modifiées.'))) return;
    setPending('all'); setError(''); setNotice('');
    let done = 0;
    try {
      for (const entry of waiting) {
        for (const status of validationSteps(entry.status, isOwner)) await request(`/v2/businesses/${business.id}/journal/${entry.id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
        done++;
      }
      setNotice(`${done} ${L('écriture(s) validée(s) : elles comptent dans tes chiffres.')}`);
    } catch (failure) { setError(`${done} ${L('écriture(s) validée(s).')} ${failure instanceof Error ? failure.message : ''}`.trim()); }
    finally { setPending(null); onRefresh(); }
  };
  if (accountingFramework(business.country).framework !== 'SYSCOHADA') return <section className="one-ledger" aria-label={L("Comptabilité et journal")}>
    <header className="one-ledger-heading"><div><span className="one-ledger-eyebrow">{L("Mon entreprise · Comptabilité")}</span><h2>{L("Journal comptable")}</h2><p>{L("Normes comptables nationales — en préparation")}</p></div></header>
    <div className="one-ledger-note"><ShieldCheck size={18} /><p>{L("Ton pays n’applique pas le SYSCOHADA (réservé aux 17 États OHADA). La comptabilité selon les normes de ton pays est en préparation : en attendant, garde tes pièces dans Mes documents et fais tenir tes comptes par un comptable local.")}</p></div>
  </section>;
  return <section className="one-ledger" aria-label={L("Comptabilité et journal")}>
    <header className="one-ledger-heading"><div><span className="one-ledger-eyebrow">{L("Mon entreprise · Comptabilité")}</span><h2>{L("Journal comptable")}</h2><p>{L("Prépare tes écritures et associe chaque opération à sa pièce source.")}</p></div><button className="one-ledger-button one-ledger-primary" onClick={() => { setCreating(!creating); setError(''); }} disabled={pending === 'create'}>{creating ? <X size={16} /> : <Plus size={16} />}{creating ? L("Fermer le formulaire") : L("Nouvelle écriture")}</button></header>
    <div className="one-ledger-note"><ShieldCheck size={18} /><p>{L("Les écritures sont des propositions internes. Un expert doit vérifier les comptes et leur adéquation au SYSCOHADA applicable à ton entreprise. Aucun plan de comptes validé ni certification comptable n’est fourni automatiquement.")}</p></div>
    {waiting.length > 0 && <div className="one-ledger-note" role="status"><Scale size={18} /><p>{waiting.length} {L('écriture(s) ne comptent pas encore dans tes chiffres : elles attendent d’être validées.')}</p>{isOwner && <button className="one-ledger-button one-ledger-primary" onClick={() => void validateAll()} disabled={pending !== null}>{pending === 'all' ? <LoaderCircle size={15} className="one-ledger-spin" /> : <CheckCircle2 size={15} />}{L('Tout valider')}</button>}</div>}
    <SimpleAccounting business={business} entries={entries} documents={documents} onRefresh={onRefresh} startExpense={startExpense} />
    {error && <p className="one-ledger-feedback one-ledger-error" role="alert">{error}</p>}{notice && <p className="one-ledger-feedback one-ledger-success" role="status"><CheckCircle2 size={17} />{notice}</p>}
    {creating && <form className="one-ledger-form" onSubmit={save}>
      <div className="one-ledger-form-title"><span><BookOpen size={19} />{L("Nouvelle écriture")}</span><small>Brouillon · {business.name}</small></div>
      <fieldset disabled={pending === 'create'}>
        <div className="one-ledger-fields"><label htmlFor={`${id}-label`}>{L("Libellé de l’écriture *")}<input id={`${id}-label`} required maxLength={160} value={label} onChange={(event) => setLabel(event.target.value)} placeholder={L("Ex. Achat de matières premières")} /></label><label htmlFor={`${id}-date`}>{L("Date de l’opération *")}<input id={`${id}-date`} required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><label htmlFor={`${id}-document`}>{L("Pièce justificative *")}<select id={`${id}-document`} required value={documentId} onChange={(event) => setDocumentId(event.target.value)}><option value="">{L("Choisir un document du coffre…")}</option>{documents.map((document) => <option value={document.id} key={document.id}>{document.name}</option>)}</select></label></div>
        {!documents.length && <div className="one-ledger-empty-doc"><FileText size={17} />{L("Ajoute d’abord un document source dans « Mes documents », puis reprends cette écriture.")}</div>}
        <div className="one-ledger-scroll"><table className="one-ledger-lines"><caption className="one-ledger-sr">{L("Lignes de l’écriture en francs CFA")}</caption><thead><tr><th>{L("Compte à vérifier")}</th><th>{L("Libellé de la ligne")}</th><th>Débit (FCFA)</th><th>Crédit (FCFA)</th><th><span className="one-ledger-sr">{L("Supprimer")}</span></th></tr></thead><tbody>{lines.map((line, index) => <tr key={line.key}><td><input required inputMode="numeric" pattern="[0-9]{3,8}" maxLength={8} value={line.account} onChange={(event) => updateLine(line.key, 'account', event.target.value)} placeholder={L("N° de compte")} aria-label={`Compte ligne ${index + 1}`} /></td><td><input required maxLength={200} value={line.label} onChange={(event) => updateLine(line.key, 'label', event.target.value)} placeholder={L("Libellé")} aria-label={`Libellé ligne ${index + 1}`} /></td><td><input type="number" min={0} step={1} max={1e12} value={line.debit} onChange={(event) => updateLine(line.key, 'debit', event.target.value)} placeholder="0" aria-label={`Débit ligne ${index + 1}`} /></td><td><input type="number" min={0} step={1} max={1e12} value={line.credit} onChange={(event) => updateLine(line.key, 'credit', event.target.value)} placeholder="0" aria-label={`Crédit ligne ${index + 1}`} /></td><td><button className="one-ledger-icon" type="button" onClick={() => setLines((previous) => previous.filter((value) => value.key !== line.key))} disabled={lines.length <= 2} aria-label={`Supprimer la ligne ${index + 1}`} title={lines.length <= 2 ? L("Deux lignes minimum") : L("Supprimer la ligne")}><Trash2 size={15} /></button></td></tr>)}</tbody><tfoot><tr><td colSpan={2}>{L("Totaux")}</td><td>{wholeNumber(totals.debit)}</td><td>{wholeNumber(totals.credit)}</td><td /></tr></tfoot></table></div>
        <div className="one-ledger-form-bottom"><button className="one-ledger-add" type="button" onClick={() => setLines((previous) => [...previous, makeLine()])} disabled={lines.length >= 50}><Plus size={15} />{L("Ajouter une ligne")}</button><div className={`one-ledger-balance ${balanced ? 'is-balanced' : ''}`} aria-live="polite"><Scale size={16} />{balanced ? L("Écriture équilibrée") : `Écart : ${wholeNumber(Math.abs(difference))} FCFA`}</div></div>
        <footer className="one-ledger-form-footer"><span>Montants entiers en FCFA. Deux lignes minimum ; débit = crédit.</span><button className="one-ledger-button one-ledger-primary" type="submit" disabled={pending === 'create' || !balanced || !documents.length}>{pending === 'create' ? <LoaderCircle size={16} className="one-ledger-spin" /> : <ArrowRight size={16} />}{pending === 'create' ? L("Enregistrement…") : L("Enregistrer le brouillon")}</button></footer>
      </fieldset>
    </form>}
    <div className="one-ledger-list"><div className="one-ledger-toolbar"><label><Search size={17} /><input aria-label={L("Rechercher une écriture")} value={query} onChange={(event) => setQuery(event.target.value)} placeholder={L("Rechercher un libellé, un compte…")} /></label><span>{filtered.length} écriture{filtered.length !== 1 ? 's' : ''}</span></div>
      {!filtered.length ? <div className="one-ledger-empty"><BookOpen size={30} /><h3>{entries.length ? L("Aucune écriture correspondante") : L("Un journal clair, des pièces reliées")}</h3><p>{entries.length ? L("Essaie un autre terme de recherche.") : L("Enregistre une première écriture équilibrée pour préparer ta comptabilité avec un expert.")}</p>{!creating && !entries.length && <button className="one-ledger-button" onClick={() => setCreating(true)}><Plus size={16} />{L("Préparer une écriture")}</button>}</div> : paged.visible.map((entry) => {
        const totals = totalsFor(entry.lines);
        const open = expanded === entry.id;
        const document = documents.find((value) => value.id === entry.documentId);
        return <article className="one-ledger-entry" key={entry.id}><button className="one-ledger-entry-heading" onClick={() => setExpanded(open ? null : entry.id)} aria-expanded={open} aria-controls={`ledger-${entry.id}`}><span className="one-ledger-entry-icon"><BookOpen size={18} /></span><span className="one-ledger-entry-label"><strong>{entry.label}</strong><small>{new Date(`${entry.date}T12:00:00Z`).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' })} · {entry.lines.length} lignes</small></span><strong className="one-ledger-amount">{wholeNumber(totals.debit)} <small>FCFA</small></strong><span className={`one-ledger-status one-ledger-status-${entry.status.toLowerCase()}`}>{L(STATUS_LABELS[entry.status] ?? String(entry.status))}</span><ChevronDown size={17} className={open ? 'one-ledger-rotated' : ''} /></button>
          {open && <div className="one-ledger-entry-detail" id={`ledger-${entry.id}`}><div className="one-ledger-scroll"><table className="one-ledger-lines one-ledger-read"><caption className="one-ledger-sr">Détail de l’écriture {entry.label}</caption><thead><tr><th>{L("Compte")}</th><th>{L("Libellé")}</th><th>Débit (FCFA)</th><th>Crédit (FCFA)</th></tr></thead><tbody>{entry.lines.map((line, index) => <tr key={index}><td><code>{line.account}</code></td><td>{line.label}</td><td>{line.debit ? wholeNumber(line.debit) : '—'}</td><td>{line.credit ? wholeNumber(line.credit) : '—'}</td></tr>)}</tbody><tfoot><tr><td colSpan={2}>{L("Totaux")}</td><td>{wholeNumber(totals.debit)}</td><td>{wholeNumber(totals.credit)}</td></tr></tfoot></table></div><div className="one-ledger-entry-source"><FileText size={15} /><span>Pièce source : {document?.name ?? L("Document associé")}</span><a href={`/v2/businesses/${business.id}/documents/${entry.documentId}/download`} download aria-label={`Télécharger le justificatif de ${entry.label}`}><ArrowDownToLine size={14} />{L("Télécharger")}</a></div><footer className="one-ledger-entry-footer"><small><ShieldCheck size={14} />{entry.status === 'APPROVED' ? L("Revue interne validée ; aucune certification officielle") : L("Contrôle requis avant validation interne")}</small><div>{entry.status === 'DRAFT' && <button className="one-ledger-button" onClick={() => changeStatus(entry, 'IN_REVIEW')} disabled={pending === entry.id}>{L("Demander la revue")}<ArrowRight size={15} /></button>}{entry.status === 'IN_REVIEW' && <><button className="one-ledger-button" onClick={() => changeStatus(entry, 'DRAFT')} disabled={pending === entry.id}>{L("Repasser en brouillon")}</button><button className="one-ledger-button one-ledger-primary" onClick={() => changeStatus(entry, 'APPROVED')} disabled={pending === entry.id || business.role !== 'OWNER'} title={business.role !== 'OWNER' ? L("Validation réservée au dirigeant") : L("Confirmer la revue interne")}>{pending === entry.id ? <LoaderCircle size={15} className="one-ledger-spin" /> : <CheckCircle2 size={15} />}Valider en interne</button></>}</div></footer></div>}
        </article>;
      })}
      <Pager page={paged.page} total={paged.total} onPage={paged.setPage} />
    </div>
  </section>;
}
