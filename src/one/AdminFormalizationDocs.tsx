import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, FileText, LoaderCircle, Search } from 'lucide-react';
import { L, appLocale } from './appI18n';
import { request } from './api';
import { STATUS_LABELS, type AdminReviewItem, type DocumentItem } from './types';
import { CountryFlag } from './v5/Shell';
import { countryName } from './countries';
import { dossierReference } from './v5/track';
import { CountrySearchSelect } from './CountrySearchSelect';
import { CepiciOfficialList } from './CepiciOfficialList';
import { resolveRoute, type Circuit, type Contribution } from './cepiciLibrary';
import { ENTREPRENANT_ORIGIN } from './entrepreneurStatus';
import { dossierChecks } from './compliance';
import { DOC_PAGE_SIZE, DOSSIER_STATUSES, SOURCE_LABELS, fieldLabel, groupDossierDocuments, type DossierLink, type LinkedDocument } from './dossierDocuments';
import { downloadAdminFile, zipAdminFiles } from './adminFiles';

type ListItem = { id: string; title: string; status: string; updatedAt: string; businessId: string; businessName: string; country: string; legalForm: string; counts: { generated: number; pieces: number; proofs: number } };
type ListResult = { page: number; pageSize: number; total: number; counters: Record<string, number>; items: ListItem[] };
type Unlinked = DocumentItem & { businessName: string; country: string };
type UnlinkedResult = { page: number; total: number; items: Unlinked[] };
type Detail = { item: AdminReviewItem; links: DossierLink[]; documents: DocumentItem[] };

const STATUS_SHORT: Record<string, string> = { DRAFT: 'Brouillons', IN_REVIEW: 'En revue', APPROVED: 'Validés', DEPOSIT_REPORTED: 'Déposés', OFFICIAL_PROOF_RECORDED: 'Immatriculés' };
const day = (v: string) => new Date(v).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
const kind = (m: string) => m === 'application/pdf' ? 'PDF' : m.includes('word') ? 'Word' : (m.split('/')[1] ?? '').toUpperCase();

function PageNav({ page, total, onPage }: { page: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / DOC_PAGE_SIZE));
  if (total <= DOC_PAGE_SIZE) return null;
  return <nav className="one-pager" aria-label={L('Pages de la liste')}>
    <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1}><ChevronLeft size={16} />{L('Précédent')}</button>
    <span aria-live="polite">{(page - 1) * DOC_PAGE_SIZE + 1}–{Math.min(total, page * DOC_PAGE_SIZE)} / {total} · {L('Page')} {page}/{pages}</span>
    <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages}>{L('Suivant')}<ChevronRight size={16} /></button>
  </nav>;
}

function DocRow({ d, onError }: { d: LinkedDocument | { doc: DocumentItem; fields?: string[]; sources?: string[] }; onError: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  const extra = [...(d.fields ?? []).map(fieldLabel), ...((d.sources ?? []) as (keyof typeof SOURCE_LABELS)[]).map(s => SOURCE_LABELS[s] ?? s)];
  return <li><span>{d.doc.name}<small className="c5-td-sub">{kind(d.doc.mimeType)} · v{d.doc.version} · {day(d.doc.createdAt)}{extra.length ? ` · ${extra.join(' · ')}` : ''}</small></span>
    <button type="button" className="c5-btn secondary small" disabled={busy} aria-label={`${L('Télécharger')} ${d.doc.name}`} onClick={async () => { setBusy(true); try { await downloadAdminFile(d.doc); } catch (e) { onError((e as Error).message); } finally { setBusy(false); } }}>{busy ? <LoaderCircle size={14} className="one-r-spin" /> : <Download size={14} />}{L('Ouvrir')}</button></li>;
}

function DossierDetail({ id }: { id: string }) {
  const [detail, setDetail] = useState<Detail | null>(null);
  const [error, setError] = useState('');
  const [zip, setZip] = useState('');
  useEffect(() => { let live = true; request<Detail>(`/v2/admin/formalization-documents/${id}`).then(d => { if (live) setDetail(d); }).catch(e => { if (live) setError((e as Error).message); }); return () => { live = false; }; }, [id]);
  if (error && !detail) return <p role="alert" className="one-r-error">{error}</p>;
  if (!detail) return <p className="c5-td-sub"><LoaderCircle size={14} className="one-r-spin" /> {L('Chargement…')}</p>;
  const { item, links, documents } = detail;
  const g = groupDossierDocuments(links, documents, item.data);
  const country = item.business?.country ?? '';
  const ent = item.data['origin'] === ENTREPRENANT_ORIGIN;
  const routeId = country === 'CI' && !ent ? resolveRoute(String(item.data['legalForm'] ?? item.business?.legalForm ?? ''), (item.data['circuit'] as Circuit) || 'ssp', (item.data['contributionType'] as Contribution) || 'numeraire') : null;
  const checks = item.business && item.data['origin'] !== 'EXISTING_REGISTRATION' ? dossierChecks(item.business, item, documents) : [];
  const current = [...g.generated, ...g.clientPieces, ...g.proofs];
  const section = (title: string, list: LinkedDocument[], empty: string) => <div className="one-library-pack"><h4>{L(title)} · {list.length}</h4>{list.length ? <ul className="c5-doclist">{list.map(d => <DocRow key={d.doc.id + d.fields.join()} d={d} onError={setError} />)}</ul> : <p className="one-journey-note">{L(empty)}</p>}</div>;
  return <div className="c5-split">
    <div className="c5-panel">
      <p className="c5-eyebrow">{dossierReference(item.id)} · {STATUS_LABELS[item.status] ?? item.status}</p>
      <h2 className="c5-panel-title">{item.title}</h2>
      {current.length > 0 && <button type="button" className="c5-btn secondary" disabled={Boolean(zip)} onClick={async () => { setError(''); try { await zipAdminFiles([['Documents produits', g.generated.map(x => x.doc)], ['Pièces du client', g.clientPieces.map(x => x.doc)], ['Preuves', g.proofs.map(x => x.doc)]], `${dossierReference(item.id)} - ${item.title}.zip`, (d, t) => setZip(`${d} / ${t}`)); } catch (e) { setError((e as Error).message); } finally { setZip(''); } }}><Download size={14} />{zip ? `${L('Préparation')} ${zip}…` : `${L('Tout le dossier en un fichier')} (${current.length})`}</button>}
      {section('Documents produits par Sankofa', g.generated, item.status === 'DRAFT' ? 'Produits automatiquement à l’envoi du dossier.' : 'Aucun document produit rattaché.')}
      {section('Pièces fournies par le client', g.clientPieces, 'Aucune pièce rattachée.')}
      {section('Preuves de dépôt et d’immatriculation', g.proofs, 'Aucune preuve enregistrée.')}
      {g.previous.length > 0 && <details className="one-library-pack"><summary>{L('Versions précédentes conservées')} · {g.previous.length}</summary><ul className="c5-doclist">{g.previous.map(d => <DocRow key={d.doc.id + d.fields.join()} d={d} onError={setError} />)}</ul></details>}
      {error && <p role="alert" className="one-r-error">{error}</p>}
    </div>
    <div className="c5-panel">
      <h2 className="c5-panel-title">{L('Pièces attendues')}</h2>
      {checks.length ? <ul className="one-journey-checks">{checks.map(c => <li key={c.key}><span>{c.ok ? '✓' : '○'}</span>{c.label}</li>)}</ul> : <p className="one-journey-note">{L('Contrôle du certificat déclaré auprès de l’autorité.')}</p>}
      {routeId && <div className="one-library-pack"><h4>{L('Modèles officiels CEPICI')} · {routeId}</h4><CepiciOfficialList routeId={routeId} /></div>}
    </div>
  </div>;
}

export function AdminFormalizationDocs() {
  const [status, setStatus] = useState<string>('');
  const [country, setCountry] = useState('');
  const [typed, setTyped] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [view, setView] = useState<'dossiers' | 'unlinked'>('dossiers');
  const [list, setList] = useState<ListResult | null>(null);
  const [unlinked, setUnlinked] = useState<UnlinkedResult | null>(null);
  const [unlinkedPage, setUnlinkedPage] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { const t = setTimeout(() => setSearch(typed.trim()), 300); return () => clearTimeout(t); }, [typed]);
  useEffect(() => { setPage(1); }, [status, country, search]);
  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const [l, u] = await Promise.all([
        request<ListResult>('/v2/admin/formalization-documents', { body: JSON.stringify({ page, status: status || null, country: country || null, search }) }),
        request<UnlinkedResult>('/v2/admin/formalization-documents/unlinked', { body: JSON.stringify({ page: unlinkedPage }) }),
      ]);
      setList(l); setUnlinked(u);
    } catch (e) { setError((e as Error).message); }
    finally { setLoading(false); }
  }, [page, status, country, search, unlinkedPage]);
  useEffect(() => { void load(); }, [load]);
  const totalAll = useMemo(() => list ? Object.values(list.counters).reduce((a, b) => a + b, 0) : 0, [list]);

  return <section aria-label={L('Documents de formalisation')}>
    <div className="c5-cards c5-counters">
      <button type="button" className={`c5-card c5-counter ${view === 'dossiers' && !status ? 'active' : ''}`} onClick={() => { setView('dossiers'); setStatus(''); }}><span>{L('Tous les dossiers')}</span><strong>{totalAll}</strong></button>
      {DOSSIER_STATUSES.map(s => <button type="button" key={s} className={`c5-card c5-counter ${view === 'dossiers' && status === s ? 'active' : ''}`} onClick={() => { setView('dossiers'); setStatus(status === s ? '' : s); }}><span>{L(STATUS_SHORT[s]!)}</span><strong>{list?.counters[s] ?? '—'}</strong></button>)}
      <button type="button" className={`c5-card c5-counter ${view === 'unlinked' ? 'active' : ''}`} onClick={() => setView(view === 'unlinked' ? 'dossiers' : 'unlinked')}><span>{L('Non attribués')}</span><strong>{unlinked?.total ?? '—'}</strong></button>
    </div>
    {error && <div className="one-r-error" role="alert">{error}</div>}
    {view === 'dossiers' ? <>
      <div className="c5-docs-filters">
        <label className="c5-field"><span><Search size={14} /> {L('Rechercher')}</span><input type="search" value={typed} onChange={e => setTyped(e.target.value)} placeholder={L('Référence SNK, dossier ou entreprise')} maxLength={80} /></label>
        <CountrySearchSelect kind="filter" label={L('Pays')} allLabel={L('Tous les pays')} value={country} onChange={setCountry} />
        {loading && <LoaderCircle size={16} className="one-r-spin" aria-label={L('Chargement…')} />}
      </div>
      {list && !list.items.length ? <div className="c5-panel"><h2 className="c5-panel-title">{L('Aucun dossier pour ces filtres')}</h2></div> : list && <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Dossier')}</th><th>{L('Pays')}</th><th>{L('Statut')}</th><th>{L('Documents')}</th><th>{L('Action')}</th></tr></thead>
        <tbody>{list.items.map(r => <Fragment key={r.id}><tr>
          <td><strong>{dossierReference(r.id)}</strong><small className="c5-td-sub">{r.title} · {r.businessName} · {day(r.updatedAt)}</small></td>
          <td>{r.country ? <span className="c5-td-country"><CountryFlag code={r.country} className="c5-flag-sm" />{countryName(r.country)}</span> : '—'}</td>
          <td><span className={`c5-badge ${r.status === 'DRAFT' ? 'warm' : ''}`}>{L(STATUS_LABELS[r.status] ?? r.status)}</span></td>
          <td><span className="c5-td-sub"><FileText size={13} /> {r.counts.generated} {L('produits')} · {r.counts.pieces} {L('pièces')} · {r.counts.proofs} {L('preuves')}</span>{r.status !== 'DRAFT' && r.counts.generated === 0 && <small className="c5-prio-high"> {L('Aucun document produit rattaché')}</small>}</td>
          <td><button type="button" className="c5-btn small secondary" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? L('Fermer') : L('Voir')}</button></td>
        </tr>{open === r.id && <tr className="c5-td-detail"><td colSpan={5}><DossierDetail id={r.id} /></td></tr>}</Fragment>)}</tbody>
      </table></div>}
      {list && <PageNav page={list.page} total={list.total} onPage={setPage} />}
    </> : <>
      <p className="one-journey-note">{L('Documents produits par Sankofa qu’aucun lien enregistré ne rattache à un dossier. Ils restent dans le coffre de l’entreprise, rien n’est supprimé.')}</p>
      {unlinked && !unlinked.items.length ? <div className="c5-panel"><h2 className="c5-panel-title">{L('Aucun document non attribué')}</h2></div> : unlinked && <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Document')}</th><th>{L('Entreprise')}</th><th>{L('Action')}</th></tr></thead>
        <tbody>{unlinked.items.map(d => <tr key={d.id}><td><strong>{d.name}</strong><small className="c5-td-sub">{kind(d.mimeType)} · v{d.version} · {day(d.createdAt)}</small></td><td>{d.country && <span className="c5-td-country"><CountryFlag code={d.country} className="c5-flag-sm" />{d.businessName}</span>}</td><td><ul className="c5-doclist"><DocRow d={{ doc: d }} onError={setError} /></ul></td></tr>)}</tbody>
      </table></div>}
      {unlinked && <PageNav page={unlinked.page} total={unlinked.total} onPage={setUnlinkedPage} />}
    </>}
  </section>;
}
