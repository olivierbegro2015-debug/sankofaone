import { useEffect, useState } from 'react';
import { Check, Download, MapPinned, RotateCcw, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { NATIONAL_FORMALIZATION, countryName } from './countries';
import { dossierChecks, formalizationNextAction } from './compliance';
import type { AdminReviewItem, DocumentItem } from './types';
import { PartnerLinks } from './PartnerLinks';
import { CepiciOfficialList } from './CepiciOfficialList';
import { lotLabel, mapsLink, UTILITY_PROVIDERS } from './seatPlan';
import { resolveRoute, LIBRARY_ROUTES, AUTHORITY_LABELS, type Circuit, type Contribution } from './cepiciLibrary';
import { ENTREPRENANT_ORIGIN, NATIONAL_CONFIGS, entreprenantStatus, type Answers } from './entrepreneurStatus';
import { EntreprenantSources } from './EntreprenantSources';
import { dossierReference } from './v5/track';
import type { DossierLink } from './dossierDocuments';
import { downloadAdminFile, zipAdminFiles } from './adminFiles';
import { StateDeskTransmit } from './StateDeskTransmit';
import { atStateDesk } from './stateDesk';
import { isDraftLike } from './operatorQueue';

export function StaffFormalization({ item, onRefresh }: { item: AdminReviewItem; onRefresh: () => void }) {
  const country = item.business?.country ?? 'CI';
  const pack = NATIONAL_FORMALIZATION[country];
  const ent = item.data['origin'] === ENTREPRENANT_ORIGIN;
  const entCfg = ent ? NATIONAL_CONFIGS[country] : undefined;
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [links, setLinks] = useState<DossierLink[]>([]);
  const [note, setNote] = useState('');
  const [source, setSource] = useState(entCfg?.officialUrl ?? pack?.source ?? '');
  const [confirmed, setConfirmed] = useState(false);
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
    void request<{ links: DossierLink[]; documents: DocumentItem[] }>(`/v2/admin/formalization-documents/${item.id}`).then(r => { if (live) { setDocuments(r.documents); setLinks(r.links); } }).catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [item.id]);
  async function send(action: string) {
    setBusy(true); setError(''); setNotice('');
    try {
      if (action === 'APPROVED' || action === 'DRAFT') await request('/v2/admin/review', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, kind: item.kind, id: item.id, action, note, source, nationalValidation: confirmed }) });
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
  // Seuls les documents rattachés par un lien enregistré (production, champ du dossier, journal) appartiennent à ce dossier.
  const generatedIds = new Set(links.filter(l => l.role === 'GENERATED').map(l => l.documentId));
  const generated = documents.filter(doc => generatedIds.has(doc.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const originals = documents.filter(doc => doc.category !== 'Formalisation');
  const point = v('seatLatitude') ? { lat: Number(v('seatLatitude')), lng: Number(v('seatLongitude')) } : null;
  const docRow = (doc: DocumentItem) => <li key={doc.id}><span>{doc.name}<small className="c5-td-sub">{doc.mimeType === 'application/pdf' ? 'PDF' : doc.mimeType.includes('word') ? 'Word' : doc.mimeType.split('/')[1]?.toUpperCase()} · v{doc.version} · {new Date(doc.createdAt).toLocaleDateString('fr-FR')}</small></span><button type="button" className="c5-btn secondary small" onClick={() => void download(doc)} aria-label={`Télécharger ${doc.name}`}><Download size={14} />Ouvrir</button></li>;
  const claim = item.data['origin'] === 'EXISTING_REGISTRATION';
  const next = formalizationNextAction(item.status, item.data['origin']);
  return <section className="one-journey" aria-label={`Revue de ${item.title}`}>
    <h3>{countryName(country)} · {pack?.authority ?? 'Autorité à confirmer'}</h3>
    {claim && item.data['conflict'] === true && <p className="one-journey-note" role="alert"><strong>Litige</strong> : ce numéro est revendiqué par une autre entreprise. Demande une preuve supplémentaire et arbitre avant de confirmer. <label><input type="checkbox" checked={disputeResolved} onChange={e => setDisputeResolved(e.target.checked)} /> Litige arbitré, preuve supplémentaire contrôlée</label></p>}
    {claim && item.data['relation'] && item.data['relation'] !== 'DIRIGEANT' && <p className="one-journey-note"><strong>Demande faite par un {item.data['relation'] === 'MANDATAIRE' ? 'mandataire' : 'salarié délégué'}</strong> : vérifie le mandat joint (pièce {String(item.data['mandateDocumentId'] ?? '').slice(0, 8)}). <label><input type="checkbox" checked={mandateChecked} onChange={e => setMandateChecked(e.target.checked)} /> Mandat vérifié</label></p>}
    {claim && <p className="one-journey-note"><strong>Entreprise déjà enregistrée</strong> · numéro déclaré : {v('claimedReference')} · déclaré le {v('claimedAt').slice(0, 10)}. Vérifie le certificat auprès de l’autorité émettrice (registre, guichet ou greffe) avant d’enregistrer la preuve ; en cas de doute, demande des compléments.</p>}
    <p className="one-journey-note">OHADA : <a href="https://www.ohada.org/droit-commercial-general/" target="_blank" rel="noreferrer">AUDCG / RCCM</a> · <a href="https://www.ohada.org/droit-des-societes-commerciales-et-du-gie/" target="_blank" rel="noreferrer">AUSCGIE / sociétés</a>. Sources repérées le 03/11/2026 ; listes nationales, frais et délais non validés automatiquement.</p>
    {pack?.source ? <a href={pack.source} target="_blank" rel="noreferrer">Consulter l’organisme national</a> : <p>Guinée-Bissau : organisme et exigences nationales à confirmer avant toute revue positive.</p>}
    {ent && (() => {
      const st = entreprenantStatus(item.status, item.data);
      const q = (item.data['qualification'] ?? {}) as { answers?: Answers; outcome?: string; reasons?: string[]; ruleset?: string; at?: string };
      const solo: Record<string, string> = { ALONE: 'seul(e)', PARTNERS: 'avec associés', UNSURE: 'ne sait pas' };
      const yn: Record<string, string> = { YES: 'oui', NO: 'non', UNSURE: 'ne sait pas' };
      return <div className="one-library-pack">
        <h4>Déclaration d’entreprenant · {dossierReference(item.id)} · mode A (redirection)</h4>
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
      </div>;
    })()}
    {country === 'CI' && !ent && <PartnerLinks staff />}
    {country === 'CI' && !ent && (() => { const routeId = resolveRoute(String(item.data['legalForm'] ?? item.business?.legalForm ?? ''), (item.data['circuit'] as Circuit) || 'ssp', (item.data['contributionType'] as Contribution) || 'numeraire'); const r = routeId ? LIBRARY_ROUTES[routeId] : undefined; return <div className="one-library-pack"><h4>Pack CEPICI du dossier · {routeId ?? 'parcours à confirmer'}{r ? ` · ${AUTHORITY_LABELS[r.authority] ?? r.authority}` : ''}</h4><CepiciOfficialList routeId={routeId} /><p className="one-journey-note">Les formulaires officiels CEPICI (ou OSC) sont remplis automatiquement avec les données du dossier à l’envoi en revue, en Word et en PDF ; contrôle-les et complète les champs restés vides avant signature et dépôt.</p></div>; })()}
    {country === 'CI' && !ent && item.status === 'APPROVED' && <Button type="button" variant="outline" disabled={busy} onClick={() => void cepici()}>Déposer via l’API CEPICI</Button>}
    {country === 'CI' && item.data['depositAuthority'] === 'CEPICI (API)' && <Button type="button" variant="outline" disabled={busy} onClick={() => void cepiciFollow()}>Suivre le dépôt CEPICI</Button>}
    {generated.length + originals.length > 0 && <Button type="button" variant="outline" disabled={Boolean(zipping)} onClick={() => void downloadAll([['Documents produits', generated], ['Pièces du client', originals]])}><Download size={14} />{zipping ? `Préparation ${zipping}…` : `Tout le dossier en un fichier (${generated.length + originals.length})`}</Button>}
    <div className="one-library-pack">
      <h4>Documents produits automatiquement · {generated.length}</h4>
      {generated.length ? <ul className="c5-doclist">{generated.map(docRow)}</ul> : <p className="one-journey-note">Aucun projet généré.</p>}
      <p className="one-journey-note">Contrôle chaque document et complète les champs vides avant signature et dépôt.</p>
    </div>
    <div className="one-library-pack">
      <h4>Pièces fournies par le client · {originals.length}</h4>
      {originals.length ? <ul className="c5-doclist">{originals.map(docRow)}</ul> : <p className="one-journey-note">Aucune pièce fournie.</p>}
    </div>
    {(v('hasLandlord') || v('utilityBillDocumentId') || point) && <div className="one-library-pack">
      <h4><MapPinned size={15} /> Siège et bail</h4>
      <ul className="one-journey-checks">
        <li><span>•</span>Local : {v('hasLandlord') === 'oui' ? 'loué' : v('hasLandlord') === 'non' ? 'propriétaire, hébergé ou domiciliation' : 'non précisé'}</li>
        {v('hasLandlord') === 'oui' && <li><span>{d['lessorIdDocumentId'] ? '✓' : '○'}</span>Bailleur : {v('lessorName') || '—'}{v('lessorIdNumber') ? ` · pièce n° ${v('lessorIdNumber')}` : ''}{v('lessorPhone') ? ` · ${v('lessorPhone')}` : ''}</li>}
        {v('hasLandlord') === 'oui' && <li><span>•</span>Loyer : {v('monthlyRent') ? `${Number(v('monthlyRent')).toLocaleString('fr-FR')} FCFA / mois` : '—'} · début {v('leaseStart') || '—'} · {v('leaseDurationMonths') ? `${v('leaseDurationMonths')} mois` : 'durée —'}{v('leaseDeposit') ? ` · dépôt ${Number(v('leaseDeposit')).toLocaleString('fr-FR')} FCFA` : ''}</li>}
        <li><span>{d['utilityBillDocumentId'] ? '✓' : '○'}</span>Facture : {UTILITY_PROVIDERS[v('utilityProvider')] ?? '—'}{v('billContract') ? ` n° ${v('billContract')}` : ''}{v('billHolder') ? ` · ${v('billHolder')}` : ''}</li>
        <li><span>•</span>{[v('seatCommune'), v('seatQuartier'), lotLabel(d), v('seatStreet'), v('seatLandmark')].filter(Boolean).join(' · ') || 'Adresse du siège non lue'}</li>
        {point && <li><span>{v('seatLocationSource') === 'GPS' ? '✓' : '○'}</span>GPS {point.lat.toFixed(6)}, {point.lng.toFixed(6)} · {v('seatLocationSource') === 'GPS' ? 'relevé sur place' : 'approximatif (quartier)'} · <a href={mapsLink(point)} target="_blank" rel="noreferrer">Google Maps ↗</a></li>}
      </ul>
    </div>}
    {item.business && item.data['origin'] !== 'EXISTING_REGISTRATION' && <ul className="one-journey-checks">{dossierChecks(item.business, item, documents).map(check => <li key={check.key}><span>{check.ok ? '✓' : '○'}</span>{check.label}</li>)}</ul>}
    <StateDeskTransmit item={item} onRefresh={onRefresh} />
    {isDraftLike(item) ? <p className="one-r-note" role="status">Brouillon : le client n’a pas encore envoyé ce dossier. Aucune décision possible pour l’instant.</p> : item.status === 'OFFICIAL_PROOF_RECORDED' ? <><p>Référence externe : {item.data['officialReference']}</p><p>Vérification : {item.data['officialVerificationNote']} · {item.data['officialRecordedBy']}</p>{item.data['officialAuto'] === true && <p className="one-r-note">{item.data['proofSpotCheck'] === 'PENDING' ? 'Enregistrée automatiquement · revérification par l’équipe demandée (onglet « Automatique »).' : item.data['proofSpotCheck'] === 'DONE' ? `Enregistrée automatiquement · revérifiée par ${String(item.data['proofSpotCheckBy'] ?? '')}.` : 'Enregistrée automatiquement après lecture et contrôle.'}</p>}</> : atStateDesk(item.status, item.data) ? null : <form onSubmit={e => { e.preventDefault(); void send(claim ? next ?? '' : item.status === 'IN_REVIEW' ? 'APPROVED' : next ?? ''); }}>
      <div className="one-journey-fields">
        <label>Compte rendu / compléments demandés<textarea required value={note} onChange={e => setNote(e.target.value)} maxLength={2000} rows={3} /></label>
        <label>Source nationale / source du contrôle<input type="url" required value={source} onChange={e => setSource(e.target.value)} /></label>
        {next && <><label>Référence émise par l’autorité<input required value={reference} onChange={e => setReference(e.target.value)} maxLength={160} /></label><label>Autorité émettrice<input required value={authority} onChange={e => setAuthority(e.target.value)} maxLength={200} /></label><label>Date de la pièce<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label><label>Pièce source du coffre<select required value={documentId} onChange={e => setDocumentId(e.target.value)}><option value="">Sélectionner</option>{documents.filter(document => document.category !== 'Formalisation').map(document => <option key={document.id} value={document.id}>{document.name}</option>)}</select></label></>}
      </div>
      {next === 'OFFICIAL_PROOF_RECORDED' && <div className="one-journey-actions"><Button type="button" variant="outline" disabled={busy || !documentId} onClick={() => void autoRead()}>Lire la pièce automatiquement</Button></div>}
      {scan?.checks && <ul className="one-journey-checks" aria-label="Contrôles automatiques">{scan.checks.map(c => <li key={c.key}><span>{c.ok ? '✓' : '✗'}</span>{c.label}</li>)}</ul>}
      <label className="one-journey-confirm"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>{item.status === 'IN_REVIEW' && !claim ? 'J’ai examiné les pièces, les règles nationales actuelles et la situation du déclarant ; validation interne uniquement.' : ent && next === 'OFFICIAL_PROOF_RECORDED' ? 'J’ai vérifié l’accusé d’enregistrement et le numéro de déclaration d’activité auprès de l’autorité émettrice ; cette vérification ne constitue pas une certification automatique.' : next === 'DEPOSIT_REPORTED' ? 'J’ai contrôlé le mandat, l’habilitation du déposant et le récépissé d’un dépôt réellement effectué hors plateforme.' : 'J’ai vérifié l’authenticité et la référence auprès de l’autorité émettrice ; cette vérification ne constitue pas une certification automatique.'}</span></label>
      <div className="one-journey-actions"><Button disabled={busy || !next && item.status !== 'IN_REVIEW'} type="submit"><Check />{item.status === 'IN_REVIEW' && !claim ? 'Valider la revue interne' : next === 'DEPOSIT_REPORTED' ? 'Enregistrer le dépôt documenté' : 'Conserver le contrôle de preuve'}</Button>{item.status === 'IN_REVIEW' && <Button type="button" variant="outline" disabled={busy || !note.trim()} onClick={() => void send('DRAFT')}><RotateCcw />Demander des compléments</Button>}</div>
    </form>}
    {error && <p role="alert" className="one-r-error">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}