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

export function StaffFormalization({ item, onRefresh }: { item: AdminReviewItem; onRefresh: () => void }) {
  const country = item.business?.country ?? 'CI';
  const pack = NATIONAL_FORMALIZATION[country];
  const ent = item.data['origin'] === ENTREPRENANT_ORIGIN;
  const entCfg = ent ? NATIONAL_CONFIGS[country] : undefined;
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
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
    void request<DocumentItem[]>(`/v2/admin/dossier-documents/${item.businessId}`).then(rows => { if (live) setDocuments(rows); }).catch(e => { if (live) setError(e.message); });
    return () => { live = false; };
  }, [item.businessId]);
  async function send(action: string) {
    setBusy(true); setError(''); setNotice('');
    try {
      if (action === 'APPROVED' || action === 'DRAFT') await request('/v2/admin/review', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, kind: item.kind, id: item.id, action, note, source, nationalValidation: confirmed }) });
      else await request('/v2/admin/dossier', { method: 'POST', body: JSON.stringify({ businessId: item.businessId, id: item.id, action, documentId, reference, date, authority, note, source, mandateConfirmed: confirmed, authenticityConfirmed: confirmed, conflictResolved: disputeResolved, mandateChecked }) });
      setNotice('Étape enregistrée et client notifié.'); onRefresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'Enregistrement impossible.'); }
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
  const fetchFile = async (doc: DocumentItem) => {
    const file = await request<{ contentBase64: string; mimeType: string }>(`/v2/admin/dossier-documents/${item.businessId}/${doc.id}/download`);
    return { bytes: Uint8Array.from(atob(file.contentBase64), c => c.charCodeAt(0)), mimeType: file.mimeType };
  };
  const save = (blob: Blob, name: string) => { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); };
  async function download(doc: DocumentItem) {
    setError('');
    try { const f = await fetchFile(doc); save(new Blob([f.bytes], { type: f.mimeType }), doc.name); }
    catch (e) { setError(e instanceof Error ? e.message : 'Téléchargement impossible.'); }
  }
  const [zipping, setZipping] = useState('');
  /** Tout le dossier en un seul fichier : téléchargements en parallèle (chacun journalisé côté serveur), puis ZIP. */
  async function downloadAll(groups: [string, DocumentItem[]][]) {
    const all = groups.flatMap(([folder, docs]) => docs.map(doc => ({ folder, doc })));
    if (!all.length) return;
    setError(''); setNotice(''); setZipping(`0 / ${all.length}`);
    try {
      const { default: PizZip } = await import('pizzip');
      const zip = new PizZip(); const used = new Set<string>(); let done = 0;
      const queue = [...all];
      await Promise.all(Array.from({ length: Math.min(4, queue.length) }, async () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
          const f = await fetchFile(next.doc);
          const clean = next.doc.name.replace(/[\\/:*?"<>|]/g, '-');
          let path = `${next.folder}/${clean}`;
          if (used.has(path)) path = `${next.folder}/v${next.doc.version}-${next.doc.id.slice(0, 6)}-${clean}`;
          used.add(path); zip.file(path, f.bytes); setZipping(`${++done} / ${all.length}`);
        }
      }));
      save(zip.generate({ type: 'blob', compression: 'DEFLATE' }) as Blob, `${dossierReference(item.id)} - ${item.title}.zip`.replace(/[\\/:*?"<>|]/g, '-'));
      setNotice(`${all.length} document${all.length > 1 ? 's' : ''} réuni${all.length > 1 ? 's' : ''} dans un seul fichier.`);
    } catch (e) { setError(e instanceof Error ? e.message : 'Téléchargement impossible.'); }
    finally { setZipping(''); }
  }
  const d = item.data;
  const v = (k: string) => String(d[k] ?? '').trim();
  // Les projets générés portent le titre du dossier ; ceux des autres dossiers de l'entreprise restent hors de cette revue.
  const linkedIds = new Set(Object.entries(d).filter(([k, val]) => /DocumentId$/.test(k) && typeof val === 'string').map(([, val]) => String(val)));
  const generated = documents.filter(doc => doc.category === 'Formalisation' && (linkedIds.has(doc.id) || doc.name.includes(`— ${item.title}`))).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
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
    {country === 'CI' && !ent && (() => { const routeId = resolveRoute(String(item.data['legalForm'] ?? item.business?.legalForm ?? ''), (item.data['circuit'] as Circuit) || 'ssp', (item.data['contributionType'] as Contribution) || 'numeraire'); const r = routeId ? LIBRARY_ROUTES[routeId] : undefined; return <div className="one-library-pack"><h4>Pack CEPICI du dossier · {routeId ?? 'parcours à confirmer'}{r ? ` · ${AUTHORITY_LABELS[r.authority] ?? r.authority}` : ''}</h4><CepiciOfficialList routeId={routeId} /><p className="one-journey-note">Les projets Word non officiels du parcours sont générés automatiquement dans les documents du client à l’envoi en revue ; contrôle et compléter les champs vides avant dépôt.</p></div>; })()}
    {country === 'CI' && !ent && item.status === 'APPROVED' && <Button type="button" variant="outline" disabled={busy} onClick={() => void cepici()}>Déposer via l’API CEPICI</Button>}
    {country === 'CI' && item.data['depositAuthority'] === 'CEPICI (API)' && <Button type="button" variant="outline" disabled={busy} onClick={() => void cepiciFollow()}>Suivre le dépôt CEPICI</Button>}
    {generated.length + originals.length > 0 && <Button type="button" variant="outline" disabled={Boolean(zipping)} onClick={() => void downloadAll([['Documents produits', generated], ['Pièces du client', originals]])}><Download size={14} />{zipping ? `Préparation ${zipping}…` : `Tout le dossier en un fichier (${generated.length + originals.length})`}</Button>}
    <div className="one-library-pack">
      <h4>Documents produits automatiquement · {generated.length}</h4>
      {generated.length ? <ul className="c5-doclist">{generated.map(docRow)}</ul> : <p className="one-journey-note">Aucun projet généré.</p>}
      <p className="one-journey-note">Projets non officiels : contrôle chaque document et complète les champs vides avant tout dépôt.</p>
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
    {item.status === 'OFFICIAL_PROOF_RECORDED' ? <><p>Référence externe : {item.data['officialReference']}</p><p>Vérification : {item.data['officialVerificationNote']} · {item.data['officialRecordedBy']}</p></> : <form onSubmit={e => { e.preventDefault(); void send(claim ? next ?? '' : item.status === 'IN_REVIEW' ? 'APPROVED' : next ?? ''); }}>
      <div className="one-journey-fields">
        <label>Compte rendu / compléments demandés<textarea required value={note} onChange={e => setNote(e.target.value)} maxLength={2000} rows={3} /></label>
        <label>Source nationale / source du contrôle<input type="url" required value={source} onChange={e => setSource(e.target.value)} /></label>
        {next && <><label>Référence émise par l’autorité<input required value={reference} onChange={e => setReference(e.target.value)} maxLength={160} /></label><label>Autorité émettrice<input required value={authority} onChange={e => setAuthority(e.target.value)} maxLength={200} /></label><label>Date de la pièce<input type="date" required value={date} onChange={e => setDate(e.target.value)} /></label><label>Pièce source du coffre<select required value={documentId} onChange={e => setDocumentId(e.target.value)}><option value="">Sélectionner</option>{documents.filter(document => document.category !== 'Formalisation').map(document => <option key={document.id} value={document.id}>{document.name}</option>)}</select></label></>}
      </div>
      <label className="one-journey-confirm"><input type="checkbox" required checked={confirmed} onChange={e => setConfirmed(e.target.checked)} /><span>{item.status === 'IN_REVIEW' && !claim ? 'J’ai examiné les pièces, les règles nationales actuelles et la situation du déclarant ; validation interne uniquement.' : ent && next === 'OFFICIAL_PROOF_RECORDED' ? 'J’ai vérifié l’accusé d’enregistrement et le numéro de déclaration d’activité auprès de l’autorité émettrice ; cette vérification ne constitue pas une certification automatique.' : next === 'DEPOSIT_REPORTED' ? 'J’ai contrôlé le mandat, l’habilitation du déposant et le récépissé d’un dépôt réellement effectué hors plateforme.' : 'J’ai vérifié l’authenticité et la référence auprès de l’autorité émettrice ; cette vérification ne constitue pas une certification automatique.'}</span></label>
      <div className="one-journey-actions"><Button disabled={busy || !next && item.status !== 'IN_REVIEW'} type="submit"><Check />{item.status === 'IN_REVIEW' && !claim ? 'Valider la revue interne' : next === 'DEPOSIT_REPORTED' ? 'Enregistrer le dépôt documenté' : 'Conserver le contrôle de preuve'}</Button>{item.status === 'IN_REVIEW' && <Button type="button" variant="outline" disabled={busy || !note.trim()} onClick={() => void send('DRAFT')}><RotateCcw />Demander des compléments</Button>}</div>
    </form>}
    {error && <p role="alert" className="one-r-error">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}