import { useEffect, useState, type ReactNode } from 'react';
import { Check, Download, ExternalLink, Eye, LoaderCircle, MapPinned, RotateCcw, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { NATIONAL_FORMALIZATION, countryName } from './countries';
import { completeness, dossierChecks, formalizationNextAction } from './compliance';
import type { AdminReviewItem, DocumentItem } from './types';
import { PartnerLinks } from './PartnerLinks';
import { CepiciOfficialList } from './CepiciOfficialList';
import { lotLabel, mapsLink, seatCity, UTILITY_PROVIDERS } from './seatPlan';
import { AuthorityRoutes } from './AuthorityRoutes';
import { StaffRegionalDeposit } from './StaffRegionalDeposit';
import { resolveRoute, LIBRARY_ROUTES, AUTHORITY_LABELS, type Circuit, type Contribution } from './cepiciLibrary';
import { ENTREPRENANT_ORIGIN, NATIONAL_CONFIGS, entreprenantStatus, type Answers } from './entrepreneurStatus';
import { EntreprenantSources } from './EntreprenantSources';
import { dossierReference } from './v5/track';
import { parsePiecesLater } from './v5/express';
import { groupDossierDocuments, pairFormats, fieldLabel, type DocumentReview, type DossierLink, type LinkedDocument } from './dossierDocuments';
import { ActRow } from './AdminFormalizationDocs';
import { MAX_PIECE_REASON, PIECE_RETURN_LABEL, RETURNABLE_PIECES, REVIEW_NOTES, addReviewNote, idExpired, pendingPieceReturns, previewKind } from './staffReview';
import { pieceRequests } from './pieceRequests';
import { downloadAdminFile, fetchAdminFile, zipAdminFiles } from './adminFiles';
import { StateDeskTransmit } from './StateDeskTransmit';
import { atStateDesk } from './stateDesk';
import { isDraftLike } from './operatorQueue';
import { PostCreationSteps } from './PostCreationSteps';

export function StaffFormalization({ item, onRefresh }: { item: AdminReviewItem; onRefresh: () => void }) {
  const country = item.business?.country ?? 'CI';
  const pack = NATIONAL_FORMALIZATION[country];
  const ent = item.data['origin'] === ENTREPRENANT_ORIGIN;
  const entCfg = ent ? NATIONAL_CONFIGS[country] : undefined;
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [links, setLinks] = useState<DossierLink[]>([]);
  const [reviews, setReviews] = useState<DocumentReview[]>([]);
  const [producerKnown, setProducerKnown] = useState<string[]>([]);
  const [loaded, setLoaded] = useState(0);
  const [preview, setPreview] = useState<DocumentItem | null>(null);
  const [note, setNote] = useState('');
  const [source, setSource] = useState(entCfg?.officialUrl ?? pack?.source ?? '');
  const [confirmed, setConfirmed] = useState(false);
  // DOS-02 : motif écrit par papier à refaire (vide = papier non demandé).
  const [pieceAsks, setPieceAsks] = useState<Record<string, string>>({});
  const [reference, setReference] = useState(String(item.data['claimedReference'] ?? ''));
  const [authority, setAuthority] = useState(entCfg?.authority ?? pack?.authority ?? '');
  const [date, setDate] = useState('');
  const [documentId, setDocumentId] = useState(String(item.data['claimDocumentId'] ?? item.data['receiptDocumentId'] ?? ''));
  const [disputeResolved, setDisputeResolved] = useState(false);
  const [mandateChecked, setMandateChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    let live = true;
    // Liens enregistrés dossier ↔ documents (V6.0 P1) + tous les documents de l'entreprise pour choisir une pièce source.
    void request<{ links: DossierLink[]; documents: DocumentItem[]; reviews?: DocumentReview[]; producerKnown?: string[] }>(`/v2/admin/formalization-documents/${item.id}`).then(r => { if (live) { setDocuments(r.documents); setLinks(r.links); setReviews(r.reviews ?? []); setProducerKnown(r.producerKnown ?? []); } }).catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [item.id, loaded]);
  async function send(action: string) {
    setBusy(true); setError(''); setNotice('');
    try {
      if (action === 'APPROVED' || action === 'DRAFT') await request('/v2/admin/review', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, kind: item.kind, id: item.id, action, note, source, nationalValidation: confirmed, ...(action === 'DRAFT' ? { pieces: Object.entries(pieceAsks).filter(([, reason]) => reason.trim()).map(([key, reason]) => ({ key, reason: reason.trim() })) } : {}) }) });
      else await request('/v2/admin/dossier', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, id: item.id, action, documentId, reference, date, authority, note, source, mandateConfirmed: confirmed, authenticityConfirmed: confirmed, conflictResolved: disputeResolved, mandateChecked }) });
      setNotice('Étape enregistrée et client notifié.'); onRefresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Enregistrement impossible.'); }
    finally { setBusy(false); }
  }
  // Lecture automatique (OCR) de la pièce choisie : pré-remplit le formulaire ; si tous les contrôles passent, la preuve est enregistrée seule.
  const [scan, setScan] = useState<{ ok: boolean; checks: { key: string; label: string; ok: boolean }[]; ocr: { reference: string; issueDate: string; authority: string } } | null>((item.data['proofScan'] as never) ?? null);
  async function autoRead() {
    if (!documentId) { setError('Choisis d’abord la pièce source du coffre.'); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const r = await request<{ recorded: boolean; scan: NonNullable<typeof scan> }>('/v2/admin/proof-scan', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, id: item.id, documentId }) });
      setScan(r.scan);
      if (r.scan.ocr.reference) setReference(r.scan.ocr.reference);
      if (r.scan.ocr.issueDate) setDate(r.scan.ocr.issueDate);
      if (r.scan.ocr.authority) setAuthority(r.scan.ocr.authority);
      setNotice(r.recorded ? 'Tous les contrôles sont passés : preuve enregistrée automatiquement et client notifié.' : 'Pièce lue : vérifie les points marqués ✗ avant de conserver le contrôle.');
      if (r.recorded) onRefresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Lecture impossible.'); }
    finally { setBusy(false); }
  }
  async function cepici() {
    if (!confirm('Transmettre ce dossier validé au CEPICI par API ?')) return;
    setBusy(true); setError(''); setNotice('');
    try { await request('/v2/admin/cepici-deposit', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, id: item.id }) }); setNotice('Dossier déposé au CEPICI, client notifié.'); onRefresh(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Dépôt impossible.'); }
    finally { setBusy(false); }
  }
  async function cepiciFollow() {
    setBusy(true); setError(''); setNotice('');
    const labels: Record<string, string> = { RECEIVED: 'reçu', IN_PROGRESS: 'en cours de traitement', INCOMPLETE: 'incomplet, compléments demandés', REJECTED: 'refusé', COMPLETED: 'traité — pièce officielle à vérifier avant enregistrement', UNKNOWN: 'statut non reconnu' };
    try { const r = await request<{ status: string; updatedAt: string | null; message: string | null }>('/v2/admin/cepici-status', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, id: item.id }) }); setNotice(`Suivi CEPICI : ${labels[r.status] ?? r.status}${r.updatedAt ? ` (${r.updatedAt.slice(0, 10)})` : ''}${r.message ? ` — ${r.message}` : ''}. Information seulement, aucun statut modifié.`); }
    catch (e) { setError(e instanceof Error ? e.message : 'Suivi impossible.'); }
    finally { setBusy(false); }
  }
  async function download(doc: DocumentItem) {
    setError('');
    try { await downloadAdminFile(doc); }
    catch (e) { setError(e instanceof Error ? e.message : 'Téléchargement impossible.'); }
  }
  const [zipping, setZipping] = useState('');
  /** Tout le dossier en un seul fichier : téléchargements en parallèle (chacun journalisé côté serveur), puis ZIP. */
  async function downloadAll(groups: [string, DocumentItem[]][]) {
    setError(''); setNotice('');
    try {
      const n = await zipAdminFiles(groups, `${dossierReference(item.id)} - ${item.title}.zip`, (done, total) => setZipping(`${done} / ${total}`));
      if (n) setNotice(`${n} document${n > 1 ? 's' : ''} réuni${n > 1 ? 's' : ''} dans un seul fichier.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Téléchargement impossible.'); }
    finally { setZipping(''); }
  }
  const d = item.data;
  const v = (k: string) => String(d[k] ?? '').trim();
  // Lot 2 : seules les pièces rattachées à CE dossier (liens enregistrés), dernière version d'abord ; les anciennes restent repliées.
  const g = groupDossierDocuments(links, documents, d);
  const generated = g.generated.map(x => x.doc);
  const originals = g.clientPieces.map(x => x.doc);
  const proofs = g.proofs.map(x => x.doc);
  const point = v('seatLatitude') ? { lat: Number(v('seatLatitude')), lng: Number(v('seatLongitude')) } : null;
  const claim = item.data['origin'] === 'EXISTING_REGISTRATION';
  const next = formalizationNextAction(item.status, item.data['origin']);
  const draft = isDraftLike(item);
  const today = new Date().toISOString().slice(0, 10);
  const expired = idExpired(d['idExpiryDate'], today);
  const kindOf = (doc: DocumentItem) => doc.mimeType === 'application/pdf' ? 'PDF' : doc.mimeType.includes('word') ? 'Word' : doc.mimeType.split('/')[1]?.toUpperCase();
  const pieceRow = (x: LinkedDocument) => <li key={x.doc.id} className={preview?.id === x.doc.id ? 'staff-on' : ''}><span>{x.fields.length ? x.fields.map(fieldLabel).join(' · ') : x.doc.name}<small className="c5-td-sub">{x.doc.name} · {kindOf(x.doc)} · v{x.doc.version} · {new Date(x.doc.createdAt).toLocaleDateString('fr-FR')}</small></span><span className="c5-act-actions">{previewKind(x.doc.mimeType) && <button type="button" className="c5-btn small" aria-pressed={preview?.id === x.doc.id} onClick={() => setPreview(preview?.id === x.doc.id ? null : x.doc)}><Eye size={14} />Voir</button>}<button type="button" className="c5-btn secondary small" onClick={() => void download(x.doc)} aria-label={`Télécharger ${x.doc.name}`}><Download size={14} />Télécharger</button></span></li>;
  const docRow = (doc: DocumentItem) => <li key={doc.id}><span>{doc.name}<small className="c5-td-sub">{kindOf(doc)} · v{doc.version} · {new Date(doc.createdAt).toLocaleDateString('fr-FR')}</small></span><span className="c5-act-actions">{previewKind(doc.mimeType) && <button type="button" className="c5-btn small" onClick={() => setPreview(preview?.id === doc.id ? null : doc)}><Eye size={14} />Voir</button>}<button type="button" className="c5-btn secondary small" onClick={() => void download(doc)} aria-label={`Télécharger ${doc.name}`}><Download size={14} />Télécharger</button></span></li>;
  const fact = (label: string, value: string, warn = false) => <div key={label}><dt>{label}</dt><dd className={warn ? 'c5-prio-high' : ''}>{value || '—'}</dd></div>;
  // « Je ne l’ai pas encore » : seulement les papiers toujours absents du dossier.
  const laterPieces = parsePiecesLater(item.data['piecesLater']).filter(k => !item.data[k]);
  const decisionLabel = item.status === 'IN_REVIEW' && !claim ? 'Valider la revue interne' : next === 'DEPOSIT_REPORTED' ? 'Enregistrer le dépôt documenté' : 'Conserver le contrôle de preuve';
  const canDecide = !draft && item.status !== 'OFFICIAL_PROOF_RECORDED' && !atStateDesk(item.status, item.data);
  return <section className="one-journey staff-sheet" aria-label={`Revue de ${item.title}`}>
    <h3>{countryName(country)} · {pack?.authority ?? 'Autorité à confirmer'}</h3>
    {claim && item.data['conflict'] === true && <p className="one-journey-note" role="alert"><strong>Litige</strong> : ce numéro est revendiqué par une autre entreprise. Demande une preuve supplémentaire et arbitre avant de confirmer. <label><input type="checkbox" checked={disputeResolved} onChange={e => setDisputeResolved(e.target.checked)} /> Litige arbitré, preuve supplémentaire contrôlée</label></p>}
    {claim && item.data['relation'] && item.data['relation'] !== 'DIRIGEANT' && <p className="one-journey-note"><strong>Demande faite par un {item.data['relation'] === 'MANDATAIRE' ? 'mandataire' : 'salarié délégué'}</strong> : vérifie le mandat joint (pièce {String(item.data['mandateDocumentId'] ?? '').slice(0, 8)}). <label><input type="checkbox" checked={mandateChecked} onChange={e => setMandateChecked(e.target.checked)} /> Mandat vérifié</label></p>}
    {claim && <p className="one-journey-note"><strong>Entreprise déjà enregistrée</strong> · numéro déclaré : {v('claimedReference')} · déclaré le {v('claimedAt').slice(0, 10)}. Vérifie le certificat auprès de l’autorité émettrice (registre, guichet ou greffe) avant d’enregistrer la preuve ; en cas de doute, demande des compléments.</p>}

    {/* Lot 2 : l'essentiel d'abord — client et entreprise. */}
    <div className="staff-essentials">
      <div className="one-library-pack"><h4>Client</h4><dl className="one-r-detail-grid">
        {fact('Dirigeant', v('manager'))}
        {fact('Contact', v('contact'))}
        {fact('Nom sur la pièce', [v('idSurname'), v('idGivenNames')].filter(Boolean).join(' '))}
        {fact('Pièce n°', v('idNumber'))}
      </dl></div>
      <div className="one-library-pack"><h4>Entreprise</h4><dl className="one-r-detail-grid">
        {fact('Nom', v('companyName') || item.business?.name || '')}
        {fact('Forme', v('legalForm') || item.business?.legalForm || '')}
        {fact('Activité', v('activity') || item.business?.activity || '')}
        {fact('Siège', v('address'))}
        {v('capital') && fact('Capital', `${Number(v('capital')).toLocaleString('fr-FR')} FCFA`)}
      </dl></div>
    </div>

    {/* Étape 1 (lots 2–3) : les pièces de ce dossier, vues sur place à côté des informations saisies. */}
    <div className="one-library-pack">
      <h4>1. Pièces fournies par le client · {originals.length}</h4>
      {originals.length ? <ul className="c5-doclist">{g.clientPieces.map(pieceRow)}</ul> : <p className="one-journey-note">Aucune pièce rattachée à ce dossier.</p>}
      {!ent && (() => { const requests = pieceRequests(country, d, documents); return requests.length > 0 && <div className="grid gap-2" role="group" aria-label="Demandes en ligne des pièces manquantes">
        {requests.map(r => <div key={r.field} className="flex flex-wrap items-center gap-2">
          {r.state === 'MISSING' && <Button asChild variant="outline" className="h-auto max-w-full whitespace-normal text-left"><a href={r.url} target="_blank" rel="noopener noreferrer">{r.label} non fourni : le demander sur {r.service} <ExternalLink size={14} /></a></Button>}
          {r.state === 'LINKED' && <Button type="button" variant="outline" disabled>{r.label} fourni</Button>}
          {r.state === 'FOUND' && r.doc && <>
            <Button type="button" variant="outline" className="h-auto max-w-full whitespace-normal text-left" aria-pressed={preview?.id === r.doc.id} onClick={() => setPreview(preview?.id === r.doc!.id ? null : r.doc!)}><Eye size={14} />{r.label} déjà déposé à vérifier : {r.doc.name}</Button>
            <a className="text-sm underline" href={r.url} target="_blank" rel="noopener noreferrer">Ce n’est pas la bonne pièce ? Demander sur {r.service}</a>
          </>}
        </div>)}
      </div>; })()}
      {preview && <PiecePreview doc={preview} onClose={() => setPreview(null)} onError={setError} facts={!g.clientPieces.find(x => x.doc.id === preview.id)?.fields.some(f => f === 'identityDocumentId' || f === 'idDocumentId') ? <dl className="one-r-detail-grid">
        {fact('Nom de l’entreprise', v('companyName') || item.business?.name || '')}
        {fact('Forme', v('legalForm') || item.business?.legalForm || '')}
        {fact('Activité', v('activity') || item.business?.activity || '')}
        {fact('Siège', v('address'))}
        {fact('Dirigeant saisi', v('manager'))}
        {(v('claimedReference') || v('officialReference')) && fact('Numéro déclaré', v('claimedReference') || v('officialReference'))}
      </dl> : <dl className="one-r-detail-grid">
        {fact('Nom', v('idSurname'), Boolean(v('manager')) && Boolean(v('idSurname')) && !v('manager').toLowerCase().includes(v('idSurname').toLowerCase()))}
        {fact('Prénoms', v('idGivenNames'))}
        {fact('Date de naissance', v('idBirthDate'))}
        {fact('Numéro', v('idNumber'))}
        {fact('Expire le', v('idExpiryDate') + (expired ? ' · expirée' : ''), expired)}
        {fact('Nationalité', v('idNationality'))}
        {fact('Dirigeant saisi', v('manager'))}
      </dl>} />}
    </div>

    {/* Étape 2 (lot 4) : relecture des actes produits, juste avant la décision. */}
    <div className="one-library-pack">
      <h4>2. Actes produits automatiquement · {generated.length}</h4>
      {g.generated.length ? <ul className="c5-doclist">{pairFormats(g.generated).map(p => <ActRow key={p.key} label={p.label} items={p.items} reviews={reviews} reviewable={!draft} recordId={item.id} onError={setError} onDone={() => setLoaded(n => n + 1)} producerKnown={producerKnown} />)}</ul> : <p className="one-journey-note">{draft ? 'Produits automatiquement à l’envoi du dossier.' : 'Aucun projet généré.'}</p>}
      {g.previous.length > 0 && <details><summary>Versions précédentes conservées · {g.previous.length}</summary><ul className="c5-doclist">{g.previous.map(x => docRow(x.doc))}</ul></details>}
    </div>
    {proofs.length > 0 && <div className="one-library-pack"><h4>Preuves de dépôt et d’immatriculation · {proofs.length}</h4><ul className="c5-doclist">{proofs.map(docRow)}</ul></div>}
    {item.business && item.data['origin'] !== 'EXISTING_REGISTRATION' && <><p className="one-journey-rate">{(() => { const c = completeness(dossierChecks(item.business, item, documents)); return c.needsReview ? 'Aucun point automatique : relecture complète nécessaire.' : `Points remplis : ${c.done} / ${c.total} (${c.pct} %)`; })()}</p><ul className="one-journey-checks" aria-label="Pièces attendues">{dossierChecks(item.business, item, documents).map(check => <li key={check.key}><span>{check.ok ? '✓' : '○'}</span>{check.label}</li>)}</ul></>}
    {generated.length + originals.length > 0 && <Button type="button" variant="outline" disabled={Boolean(zipping)} onClick={() => void downloadAll([['Documents produits', generated], ['Pièces du client', originals], ['Preuves', proofs]])}><Download size={14} />{zipping ? `Préparation ${zipping}…` : `Tout le dossier en un fichier (${generated.length + originals.length + proofs.length})`}</Button>}

    {/* Lot 2 : le reste replié. */}
    {ent && (() => {
      const st = entreprenantStatus(item.status, item.data);
      const q = (item.data['qualification'] ?? {}) as { answers?: Answers; outcome?: string; reasons?: string[]; ruleset?: string; at?: string };
      const solo: Record<string, string> = { ALONE: 'seul(e)', PARTNERS: 'avec associés', UNSURE: 'ne sait pas' };
      const yn: Record<string, string> = { YES: 'oui', NO: 'non', UNSURE: 'ne sait pas' };
      return <details className="one-library-pack" open>
        <summary>Déclaration d’entreprenant · {dossierReference(item.id)} · mode A (redirection)</summary>
        <ul className="one-journey-checks">
          <li><span>•</span>Statut SANKOFA : {st.sankofa}</li>
          <li><span>•</span>Canal : {st.channel}{v('redirectedAt') ? ` · redirigé le ${v('redirectedAt').slice(0, 10)}` : ''}</li>
          <li><span>{st.official === 'VERIFIED' ? '✓' : '○'}</span>Statut officiel : {st.officialLabel}{v('receiptReceivedAt') ? ` · reçu le ${v('receiptReceivedAt').slice(0, 10)}` : ''}</li>
          <li><span>•</span>Dernier événement authentifié : {v('officialRecordedAt') ? `${v('officialRecordedAt').slice(0, 10)} · n° ${v('officialReference')} · vérifié par ${v('officialRecordedBy')}` : 'aucun'}</li>
          <li><span>•</span>Prochaine action : {st.next}</li>
          <li><span>•</span>Orientation {q.ruleset ?? '—'} du {String(q.at ?? '').slice(0, 10)} : {q.outcome === 'POTENTIAL' ? 'à confirmer' : 'vérification nécessaire'} · {q.answers ? `${solo[q.answers.solo] ?? ''} · CA ${q.answers.revenue === 'UNKNOWN' ? 'inconnu' : `${Number(q.answers.revenue).toLocaleString('fr-FR')} FCFA`} · autorisation : ${yn[q.answers.regulated] ?? ''}` : ''}</li>
          {(q.reasons ?? []).map(r => <li key={r}><span>–</span>{r}</li>)}
          <li><span>•</span>Transmission par LEGALIS AFRICA : {item.data['transmissionConsent'] === true ? `autorisée le ${v('transmissionConsentAt').slice(0, 10)}` : 'refusée : aucune transmission'} · récapitulatif {v('summaryVersion')} · empreinte {v('summaryHash').slice(0, 16)}</li>
        </ul>
        <p className="one-journey-note">Juriste référent : valide l’orientation (personne physique seule, activité, autorisation, plafond de CA selon les règles validées). Ne jamais enregistrer de numéro de déclaration sans l’accusé authentique de l’autorité{entCfg ? ` (${entCfg.receiptName})` : ''}. {entCfg?.note}</p>
        <EntreprenantSources country={country} open />
      </details>;
    })()}
    {(v('hasLandlord') || v('utilityBillDocumentId') || point) && <details className="one-library-pack">
      <summary><MapPinned size={15} /> Siège et bail</summary>
      <ul className="one-journey-checks">
        <li><span>•</span>Local : {v('hasLandlord') === 'oui' ? 'loué' : v('hasLandlord') === 'non' ? 'propriétaire, hébergé ou domiciliation' : 'non précisé'}</li>
        {v('hasLandlord') === 'oui' && <li><span>{d['lessorIdDocumentId'] ? '✓' : '○'}</span>Bailleur : {v('lessorName') || '—'}{v('lessorIdNumber') ? ` · pièce n° ${v('lessorIdNumber')}` : ''}{v('lessorPhone') ? ` · ${v('lessorPhone')}` : ''}</li>}
        {v('hasLandlord') === 'oui' && <li><span>•</span>Loyer : {v('monthlyRent') ? `${Number(v('monthlyRent')).toLocaleString('fr-FR')} FCFA / mois` : '—'} · début {v('leaseStart') || '—'} · {v('leaseDurationMonths') ? `${v('leaseDurationMonths')} mois` : 'durée —'}{v('leaseDeposit') ? ` · dépôt ${Number(v('leaseDeposit')).toLocaleString('fr-FR')} FCFA` : ''}</li>}
        <li><span>{d['utilityBillDocumentId'] ? '✓' : '○'}</span>Facture : {UTILITY_PROVIDERS[v('utilityProvider')] ?? '—'}{v('billContract') ? ` n° ${v('billContract')}` : ''}{v('billHolder') ? ` · ${v('billHolder')}` : ''}</li>
        <li><span>•</span>{[v('seatCommune'), v('seatQuartier'), lotLabel(d), v('seatStreet'), v('seatLandmark')].filter(Boolean).join(' · ') || 'Adresse du siège non lue'}</li>
        {point && <li><span>{v('seatLocationSource') === 'GPS' ? '✓' : '○'}</span>GPS {point.lat.toFixed(6)}, {point.lng.toFixed(6)} · {v('seatLocationSource') === 'GPS' ? 'relevé sur place' : 'approximatif (quartier)'} · <a href={mapsLink(point)} target="_blank" rel="noreferrer">Google Maps ↗</a></li>}
      </ul>
    </details>}
    <details className="one-library-pack">
      <summary>Guides du pays et modèles officiels</summary>
      <p className="one-journey-note">OHADA : <a href="https://www.ohada.org/droit-commercial-general/" target="_blank" rel="noreferrer">AUDCG / RCCM</a> · <a href="https://www.ohada.org/droit-des-societes-commerciales-et-du-gie/" target="_blank" rel="noreferrer">AUSCGIE / sociétés</a>. Listes nationales, frais et délais non validés automatiquement.</p>
      {pack?.source ? <p><a href={pack.source} target="_blank" rel="noreferrer">Consulter l’organisme national</a></p> : <p>Organisme et exigences nationales à confirmer avant toute revue positive.</p>}
      {country === 'CI' && !ent && <div><h4>Voie de dépôt</h4><AuthorityRoutes staff country={country} city={seatCity(String(item.data['seatCommune'] ?? '') || undefined, item.business?.city)} legalForm={String(item.data['legalForm'] ?? item.business?.legalForm ?? '')} /></div>}
      {country === 'CI' && !ent && <div><h4>Dépôt en région</h4><StaffRegionalDeposit recordId={item.id} /></div>}
      {country === 'CI' && !ent && <PartnerLinks staff />}
      {country === 'CI' && !ent && (() => { const routeId = resolveRoute(String(item.data['legalForm'] ?? item.business?.legalForm ?? ''), (item.data['circuit'] as Circuit) || 'ssp', (item.data['contributionType'] as Contribution) || 'numeraire'); const r = routeId ? LIBRARY_ROUTES[routeId] : undefined; return <div><h4>Pack CEPICI du dossier · {routeId ?? 'parcours à confirmer'}{r ? ` · ${AUTHORITY_LABELS[r.authority] ?? r.authority}` : ''}</h4><CepiciOfficialList routeId={routeId} /><p className="one-journey-note">Les formulaires officiels CEPICI (ou OSC) sont remplis automatiquement avec les données du dossier à l’envoi en revue, en Word et en PDF ; contrôle-les et complète les champs restés vides avant signature et dépôt.</p></div>; })()}
    </details>
    <StateDeskTransmit item={item} onRefresh={onRefresh} />
    {country === 'CI' && item.status === 'OFFICIAL_PROOF_RECORDED' && <PostCreationSteps record={item} businessId={item.businessId} staff onRefresh={onRefresh} />}

    {/* Étape 3 (lot 4) : la décision, avec phrases prêtes et boutons toujours visibles. */}
    {draft ? <p className="one-r-note" role="status">Brouillon : le client n’a pas encore envoyé ce dossier. Aucune décision possible pour l’instant.</p> : item.status === 'OFFICIAL_PROOF_RECORDED' ? <><p>Référence externe : {item.data['officialReference']}</p><p>Vérification : {item.data['officialVerificationNote']} · {item.data['officialRecordedBy']}</p>{item.data['officialAuto'] === true && <p className="one-r-note">{item.data['proofSpotCheck'] === 'PENDING' ? 'Enregistrée automatiquement · revérification par l’équipe demandée (onglet « Automatique »).' : item.data['proofSpotCheck'] === 'DONE' ? `Enregistrée automatiquement · revérifiée par ${String(item.data['proofSpotCheckBy'] ?? '')}.` : 'Enregistrée automatiquement après lecture et contrôle.'}</p>}</> : !canDecide ? null : <form className="one-library-pack" onSubmit={e => { e.preventDefault(); void send(claim ? next ?? '' : item.status === 'IN_REVIEW' ? 'APPROVED' : next ?? ''); }}>
      <h4>3. Décision</h4>
      <div className="staff-notes" role="group" aria-label="Phrases prêtes">{REVIEW_NOTES.map(n => <button key={n.id} type="button" className={`c5-chip${n.kind === 'ok' ? ' ok' : ''}`} onClick={() => setNote(cur => addReviewNote(cur, n.text))}>{(n.text.split(' : ')[0] ?? '').split('.')[0]}</button>)}</div>
      <div className="one-journey-fields">
        <label>Compte rendu / compléments demandés<textarea required value={note} onChange={e => setNote(e.target.value)} maxLength={2000} rows={3} /></label>
        <label>Source nationale / source du contrôle<input type="url" required value={source} onChange={e => setSource(e.target.value)} /></label>
        {next && <><label>Référence émise par l’autorité<input required value={reference} onChange={e => setReference(e.target.value)} maxLength={160} /></label><label>Autorité émettrice<input required value={authority} onChange={e => setAuthority(e.target.value)} maxLength={200} /></label><label>Date de la pièce<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label><label>Pièce source du coffre<select required value={documentId} onChange={e => setDocumentId(e.target.value)}><option value="">Sélectionner</option>{documents.filter(document => document.category !== 'Formalisation').map(document => <option key={document.id} value={document.id}>{document.name}</option>)}</select></label></>}
      </div>
      {item.status === 'IN_REVIEW' && !claim && <details className="c5-more"><summary>Papiers à refaire, un motif par papier (facultatif)</summary><p className="one-journey-note">Écris un motif seulement pour les papiers à refaire. Le client verra chaque motif à côté du papier ; ses autres papiers ne sont pas rouverts. Utilisé avec « Demander des compléments ».</p>{laterPieces.length > 0 && <p className="one-journey-note">Le client dit ne pas encore avoir : {laterPieces.map(k => PIECE_RETURN_LABEL[k] ?? fieldLabel(k)).join(', ')}.</p>}{pendingPieceReturns(item.data).length > 0 && <p className="one-journey-note">Déjà demandé et pas encore remplacé (gardé tel quel si tu n’écris rien) : {pendingPieceReturns(item.data).map(p => `${PIECE_RETURN_LABEL[p.key] ?? p.key} — ${p.reason}`).join(' ; ')}</p>}<div className="one-journey-fields">{RETURNABLE_PIECES.filter(key => typeof item.data[key] === 'string' && item.data[key] !== '' || key === 'identityDocumentId').map(key => <label key={key}>{PIECE_RETURN_LABEL[key] ?? key}<input value={pieceAsks[key] ?? ''} maxLength={MAX_PIECE_REASON} placeholder="Motif (ex. photo floue, verso manquant)" onChange={e => setPieceAsks(cur => ({ ...cur, [key]: e.target.value }))} /></label>)}</div></details>}
      {next === 'OFFICIAL_PROOF_RECORDED' && <div className="one-journey-actions"><Button type="button" variant="outline" disabled={busy || !documentId} onClick={() => void autoRead()}>Lire la pièce automatiquement</Button></div>}
      {scan?.checks && <ul className="one-journey-checks" aria-label="Contrôles automatiques">{scan.checks.map(c => <li key={c.key}><span>{c.ok ? '✓' : '✗'}</span>{c.label}</li>)}</ul>}
      <label className="one-journey-confirm"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>{item.status === 'IN_REVIEW' && !claim ? 'J’ai examiné les pièces, les règles nationales actuelles et la situation du déclarant ; validation interne uniquement.' : ent && next === 'OFFICIAL_PROOF_RECORDED' ? 'J’ai vérifié l’accusé d’enregistrement et le numéro de déclaration d’activité auprès de l’autorité émettrice ; cette vérification ne constitue pas une certification automatique.' : next === 'DEPOSIT_REPORTED' ? 'J’ai contrôlé le mandat, l’habilitation du déposant et le récépissé d’un dépôt réellement effectué hors plateforme.' : 'J’ai vérifié l’authenticité et la référence auprès de l’autorité émettrice ; cette vérification ne constitue pas une certification automatique.'}</span></label>
      <div className="one-journey-actions staff-sticky"><Button disabled={busy || !next && item.status !== 'IN_REVIEW'} type="submit"><Check />{decisionLabel}</Button>{item.status === 'IN_REVIEW' && <Button type="button" variant="outline" disabled={busy || !note.trim()} onClick={() => void send('DRAFT')}><RotateCcw />Demander des compléments</Button>}{country === 'CI' && !ent && item.status === 'APPROVED' && <Button type="button" variant="outline" disabled={busy} onClick={() => void cepici()}>Déposer via l’API CEPICI</Button>}</div>
    </form>}
    {country === 'CI' && item.data['depositAuthority'] === 'CEPICI (API)' && <Button type="button" variant="outline" disabled={busy} onClick={() => void cepiciFollow()}>Suivre le dépôt CEPICI</Button>}
    {error && <p role="alert" className="one-r-error">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}

/**
 * Lot 3 : aperçu sur place d'une pièce (image ou PDF), lue par le même accès journalisé que le téléchargement
 * (périmètre pays vérifié par le serveur). Rien n'est modifié ; l'aperçu disparaît à la fermeture.
 */
function PiecePreview({ doc, facts, onClose, onError }: { doc: DocumentItem; facts: ReactNode; onClose: () => void; onError: (m: string) => void }) {
  const [url, setUrl] = useState('');
  const kind = previewKind(doc.mimeType);
  useEffect(() => {
    let live = true, made = '';
    setUrl('');
    fetchAdminFile(doc).then(f => { if (!live) return; made = URL.createObjectURL(new Blob([f.bytes], { type: f.mimeType })); setUrl(made); }).catch(e => { if (live) { onError((e as Error).message); onClose(); } });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [doc.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="staff-preview" aria-label={`Aperçu de ${doc.name}`}>
    <div className="staff-preview-file">
      {!url ? <p className="c5-td-sub"><LoaderCircle size={14} className="one-r-spin" /> Ouverture de la pièce…</p>
        : kind === 'image' ? <img src={url} alt={doc.name} />
        : <iframe src={url} title={doc.name} />}
    </div>
    <div className="staff-preview-facts">
      <div className="staff-preview-head"><strong>Informations saisies</strong><button type="button" className="c5-iconbtn" aria-label="Fermer l’aperçu" onClick={onClose}><X size={16} /></button></div>
      {facts}
      <p className="c5-td-sub">Compare la pièce avec ces informations. L’aperçu ne modifie pas le fichier.</p>
    </div>
  </div>;
}
