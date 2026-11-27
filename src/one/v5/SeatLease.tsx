// « Mon local » (Côte d'Ivoire) : informations du bail, pièce du bailleur, facture CIE / SODECI et plan de localisation dit manuscrit.
// Les valeurs lues par l'IA sont des propositions que le client confirme ; le plan est un croquis indicatif, jamais un document officiel.
import '@/one/v5/plainTerms';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Check, Download, FileText, LoaderCircle, LocateFixed, MapPinned, Receipt } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { IdentityScan } from '../IdentityScan';
import { readUtilityBill, type BillOcr } from '../utilityBill.functions';
import { lotLabel, mapsEmbedAllowed, mapsLink, seatFieldsError, seatPlanBlockers, UTILITY_PROVIDERS } from '../seatPlan';
import type { Business, DocumentItem, RecordItem } from '../types';
import { readFileBase64 as toB64 } from '../fileBase64';

const LEASE_KEYS = ['lessorName', 'lessorPhone', 'lessorAddress', 'monthlyRent', 'leaseStart', 'leaseDurationMonths', 'leaseDeposit', 'premisesArea'] as const;
const BILL_LABELS: [keyof BillOcr, string][] = [['holder', 'Titulaire de la facture'], ['contract', 'Référence client / contrat'], ['commune', 'Commune'], ['quartier', 'Quartier'], ['lot', 'Lot'], ['ilot', 'Îlot'], ['street', 'Rue'], ['landmark', 'Repère']];
type Bill = Omit<BillOcr, 'readable'>;
const EMPTY_BILL: Bill = { provider: '', holder: '', contract: '', commune: '', quartier: '', lot: '', ilot: '', street: '', landmark: '' };

async function downloadDoc(businessId: string, doc: DocumentItem) {
  const file = await request<{ contentBase64: string; mimeType: string }>(`/v2/businesses/${businessId}/documents/${doc.id}/download`);
  const bytes = Uint8Array.from(atob(file.contentBase64), c => c.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: file.mimeType }));
  const a = document.createElement('a'); a.href = url; a.download = doc.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function SeatLease({ business, record, documents, onRefresh }: { business: Business; record: RecordItem; documents: DocumentItem[]; onRefresh: () => Promise<void> }) {
  const d = record.data;
  const s = (k: string) => String(d[k] ?? '');
  const read = useServerFn(readUtilityBill);
  const [landlord, setLandlord] = useState(s('hasLandlord'));
  const [lease, setLease] = useState<Record<string, string>>(() => Object.fromEntries(LEASE_KEYS.map(k => [k, s(k)])));
  const [bill, setBill] = useState<Bill | null>(null);
  const [billFile, setBillFile] = useState<{ b64: string; mime: string; name: string } | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [embedOk, setEmbedOk] = useState(false);
  useEffect(() => { setEmbedOk(mapsEmbedAllowed(window.location.hostname)); }, []);

  const patch = (data: Record<string, unknown>) => request<RecordItem>(`/v2/businesses/${business.id}/formalizations/${record.id}`, { method: 'PATCH', body: JSON.stringify({ data }) });
  async function run(key: string, task: () => Promise<void>) {
    setBusy(key); setError(''); setNotice('');
    try { await task(); } catch (e) { setError(e instanceof Error ? e.message : L('Enregistrement impossible. Réessaie.')); }
    finally { setBusy(''); }
  }
  const doc = (id: unknown) => documents.find(x => x.id === id);
  const lessorDoc = doc(d['lessorIdDocumentId']);
  const billDoc = doc(d['utilityBillDocumentId']);
  const planPdf = doc(d['seatPlanDocumentId']), planWord = doc(d['seatPlanWordDocumentId']);
  const point = d['seatLatitude'] !== undefined && d['seatLatitude'] !== '' ? { lat: Number(d['seatLatitude']), lng: Number(d['seatLongitude']) } : null;
  const blockers = seatPlanBlockers(d);
  const browserKey = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY'] as string | undefined;

  const chooseLandlord = (v: string) => { setLandlord(v); void run('landlord', async () => { await patch({ hasLandlord: v }); await onRefresh(); }); };
  const saveLease = () => { const values = Object.fromEntries(Object.entries(lease).map(([k, v]) => [k, v.trim()])); const err = seatFieldsError(values); if (err) { setError(L(err)); return; } void run('lease', async () => { await patch(values); await onRefresh(); setNotice(L('Informations du bail enregistrées.')); }); };

  async function pickBill(f?: File) {
    if (!f) return;
    const mime = ['image/jpeg', 'image/png', 'application/pdf'].includes(f.type) ? f.type as 'image/jpeg' | 'image/png' | 'application/pdf' : null;
    if (!mime) { setError(L('Choisis une photo ou un PDF de ta facture.')); return; }
    if (f.size > 5 * 1024 * 1024) { setError(L('Fichier trop lourd (5 Mo maximum).')); return; }
    await run('read', async () => {
      const b64 = await toB64(f); setBillFile({ b64, mime, name: f.name });
      const r = await read({ data: { mimeType: mime, contentBase64: b64 } });
      if (!r.ok) { setError(r.message); setBill({ ...EMPTY_BILL }); return; }
      const { readable, ...values } = r.result;
      if (!readable) setError(L('Facture difficile à lire : complète ou corrige en dessous.'));
      setBill(values);
    });
  }
  const confirmBill = () => { if (!bill) return; void run('bill', async () => {
    let id = s('utilityBillDocumentId');
    if (billFile) {
      const provider = bill.provider ? `${bill.provider} ` : '';
      const stored = await request<DocumentItem>(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name: `Facture ${provider}— ${bill.holder || business.name}`.slice(0, 170), category: 'Juridique', mimeType: billFile.mime, contentBase64: billFile.b64 }) });
      id = stored.id;
    }
    const data = { utilityProvider: bill.provider, billHolder: bill.holder, billContract: bill.contract, seatCommune: bill.commune, seatQuartier: bill.quartier, seatLot: bill.lot, seatIlot: bill.ilot, seatStreet: bill.street, seatLandmark: bill.landmark, ...(id ? { utilityBillDocumentId: id } : {}) };
    const err = seatFieldsError(data); if (err) throw new Error(L(err));
    await patch(data); setBill(null); setBillFile(null); await onRefresh(); setNotice(L('Facture ajoutée : lot et îlot enregistrés.'));
  }); };
  const useDevice = () => {
    if (!('geolocation' in navigator)) { setError(L('Ton téléphone ne donne pas sa position.')); return; }
    setBusy('gps'); setError('');
    navigator.geolocation.getCurrentPosition(
      pos => { void run('gps', async () => { await patch({ seatDeviceLatitude: Number(pos.coords.latitude.toFixed(6)), seatDeviceLongitude: Number(pos.coords.longitude.toFixed(6)) }); await onRefresh(); setNotice(L('Position du local enregistrée.')); }); },
      () => { setBusy(''); setError(L('Position non disponible. Autorise la localisation, ou utilise seulement la facture.')); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };
  const makePlan = () => void run('plan', async () => { await request<RecordItem>(`/v2/businesses/${business.id}/formalizations/${record.id}/seat-plan`, { method: 'POST', body: '{}' }); await onRefresh(); setNotice(L('Plan de localisation prêt, en PDF et en Word.')); });
  const spin = (k: string) => busy === k ? <LoaderCircle size={16} className="one-r-spin" /> : null;

  // Rendu dans le formulaire « Documents » : la touche Entrée ne doit pas envoyer ce formulaire parent.
  const keepEnter = (e: KeyboardEvent<HTMLDivElement>) => { if (e.key === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT') e.preventDefault(); };
  return <div className="c5-seat" onKeyDown={keepEnter}>
    <h3 className="c5-panel-title"><MapPinned size={18} /> {L('Mon local')}</h3>
    <div className="c5-choice" role="radiogroup" aria-label={L('Mon local')}>
      <label className={`c5-check ${landlord === 'oui' ? 'on' : ''}`}><input type="radio" name="landlord" checked={landlord === 'oui'} onChange={() => chooseLandlord('oui')} disabled={Boolean(busy)} /><span>{L('Je loue mon local : j’ai un bailleur')}</span></label>
      <label className={`c5-check ${landlord === 'non' ? 'on' : ''}`}><input type="radio" name="landlord" checked={landlord === 'non'} onChange={() => chooseLandlord('non')} disabled={Boolean(busy)} /><span>{L('Je ne loue pas : propriétaire, hébergé ou domicilié')}</span></label>
    </div>

    {landlord === 'non' && <div className="c5-choice" role="radiogroup" aria-label={L('Mon local est')}>{([['PROPRIETAIRE', 'Je suis propriétaire'], ['HEBERGE', 'Je suis hébergé(e) gratuitement'], ['DOMICILIE', 'Je suis domicilié(e)']] as const).map(([k, label]) => <label key={k} className={`c5-check ${record.data['seatTenure'] === k ? 'on' : ''}`}><input type="radio" name="seatTenure" checked={record.data['seatTenure'] === k} disabled={Boolean(busy)} onChange={() => void run('tenure', async () => { await request(`/v2/businesses/${business.id}/formalizations/${record.id}`, { method: 'PATCH', body: JSON.stringify({ data: { seatTenure: k }, expectedRevision: record.revision }) }); await onRefresh(); })} /><span>{L(label)}</span></label>)}</div>}
    {landlord === 'oui' && <>
      <div className="c5-seat-block">
        <h4>{L('Mon bail')}</h4>
        <div className="c5-form">
          <label className="c5-field">{L('Nom du bailleur')}<input value={lease['lessorName']} maxLength={160} onChange={e => setLease(v => ({ ...v, lessorName: e.target.value }))} /></label>
          <label className="c5-field">{L('Téléphone du bailleur')}<input value={lease['lessorPhone']} maxLength={30} inputMode="tel" onChange={e => setLease(v => ({ ...v, lessorPhone: e.target.value }))} /></label>
          <label className="c5-field c5-span">{L('Adresse du bailleur')}<input value={lease['lessorAddress']} maxLength={160} onChange={e => setLease(v => ({ ...v, lessorAddress: e.target.value }))} /></label>
          <label className="c5-field">{L('Loyer mensuel (FCFA)')}<input value={lease['monthlyRent']} inputMode="numeric" onChange={e => setLease(v => ({ ...v, monthlyRent: e.target.value.replace(/\D/g, '').slice(0, 12) }))} /></label>
          <label className="c5-field">{L('Dépôt de garantie (FCFA)')}<input value={lease['leaseDeposit']} inputMode="numeric" onChange={e => setLease(v => ({ ...v, leaseDeposit: e.target.value.replace(/\D/g, '').slice(0, 12) }))} /></label>
          <label className="c5-field">{L('Début du bail')}<input type="date" value={lease['leaseStart']} onChange={e => setLease(v => ({ ...v, leaseStart: e.target.value }))} /></label>
          <label className="c5-field">{L('Durée (mois)')}<input value={lease['leaseDurationMonths']} inputMode="numeric" onChange={e => setLease(v => ({ ...v, leaseDurationMonths: e.target.value.replace(/\D/g, '').slice(0, 3) }))} /></label>
          <label className="c5-field c5-span">{L('Surface ou description du local')}<input value={lease['premisesArea']} maxLength={160} placeholder={L('Ex. boutique de 20 m²')} onChange={e => setLease(v => ({ ...v, premisesArea: e.target.value }))} /></label>
        </div>
        <div className="c5-actions"><button className="c5-btn secondary small" type="button" onClick={saveLease} disabled={Boolean(busy)}>{spin('lease')}{L('Enregistrer le bail')}</button></div>
      </div>
      <div className="c5-seat-block">
        <h4>{L('Pièce d’identité du bailleur')}</h4>
        {lessorDoc ? <p className="c5-note ok"><Check size={15} /> {L('Pièce du bailleur rattachée')} : {s('lessorName')}{s('lessorIdNumber') ? ` · n° ${s('lessorIdNumber')}` : ''}</p>
          : <IdentityScan role="lessor" businessId={business.id} recordId={record.id} onDone={names => { setLease(v => ({ ...v, lessorName: v['lessorName']?.trim() ? v['lessorName'] : `${names.givenNames} ${names.surname}`.trim() })); void onRefresh(); setNotice(L('Pièce du bailleur rattachée à ton dossier.')); }} />}
      </div>
    </>}

    <div className="c5-seat-block">
      <h4><Receipt size={16} /> {L('Ma facture CIE ou SODECI')}</h4>
      
      {billDoc && !bill && <p className="c5-note ok"><Check size={15} /> {UTILITY_PROVIDERS[s('utilityProvider')] ? L(UTILITY_PROVIDERS[s('utilityProvider')]!) : L('Facture')} · {[s('seatCommune'), s('seatQuartier'), lotLabel(d)].filter(Boolean).join(' · ') || billDoc.name}</p>}
      {!bill && <div className="c5-actions">
        <label className="c5-btn secondary small c5-file">{busy === 'read' ? <LoaderCircle size={16} className="one-r-spin" /> : <Receipt size={16} />}{busy === 'read' ? L('Lecture en cours…') : billDoc ? L('Changer de facture') : L('Photographier ou ajouter ma facture')}<input type="file" accept="image/jpeg,image/png,application/pdf" capture="environment" disabled={Boolean(busy)} onChange={e => { void pickBill(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <button type="button" className="c5-link-inline" disabled={Boolean(busy)} onClick={() => setBill({ provider: (s('utilityProvider') as Bill['provider']) || '', holder: s('billHolder'), contract: s('billContract'), commune: s('seatCommune'), quartier: s('seatQuartier'), lot: s('seatLot'), ilot: s('seatIlot'), street: s('seatStreet'), landmark: s('seatLandmark') })}>{L('Saisir ou corriger à la main')}</button>
      </div>}
      {bill && <div className="c5-scan-result" aria-live="polite">
        <p className="c5-note">{L('Vérifie et corrige si besoin. Rien n’est gardé sans ton accord.')}</p>
        <div className="c5-form">
          <label className="c5-field">{L('Fournisseur')}<select value={bill.provider} onChange={e => setBill({ ...bill, provider: e.target.value as Bill['provider'] })}><option value="">—</option>{Object.entries(UTILITY_PROVIDERS).map(([k, v]) => <option key={k} value={k}>{L(v)}</option>)}</select></label>
          {BILL_LABELS.map(([k, label]) => <label key={k} className="c5-field">{L(label)}<input value={String(bill[k as keyof Bill] ?? '')} maxLength={80} onChange={e => setBill({ ...bill, [k]: e.target.value })} /></label>)}
        </div>
        <div className="c5-actions"><button type="button" className="c5-btn small" disabled={Boolean(busy)} onClick={confirmBill}>{spin('bill')}<Check size={16} />{L('Confirmer ces informations')}</button><button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={() => { setBill(null); setBillFile(null); }}>{L('Annuler')}</button></div>
      </div>}
    </div>

    <div className="c5-seat-block">
      <h4><FileText size={16} /> {L('Mon plan de localisation')}</h4>
      
      <div className="c5-actions">
        <button type="button" className="c5-btn secondary small" disabled={Boolean(busy)} onClick={useDevice}>{busy === 'gps' ? <LoaderCircle size={16} className="one-r-spin" /> : <LocateFixed size={16} />}{d['seatDeviceLatitude'] !== undefined && d['seatDeviceLatitude'] !== '' ? L('Position du local enregistrée · mettre à jour') : L('Je suis dans mon local : utiliser ma position')}</button>
        <button type="button" className="c5-btn small" disabled={Boolean(busy) || blockers.length > 0} onClick={makePlan}>{spin('plan')}<MapPinned size={16} />{planPdf ? L('Mettre à jour mon plan') : L('Créer mon plan de localisation')}</button>
      </div>
      {blockers.length > 0 && <p className="c5-hint">{blockers.map(L).join(' ')}</p>}
      {point && planPdf && <>
        {embedOk && browserKey ? <iframe className="c5-seat-map" title={L('Position du local sur Google Maps')} src={`https://www.google.com/maps/embed/v1/place?key=${browserKey}&q=${point.lat},${point.lng}&zoom=17&language=fr`} loading="lazy" referrerPolicy="strict-origin-when-cross-origin" allowFullScreen /> : null}
        <p className="c5-note">{s('seatLocationSource') === 'GPS' ? L('Position prise dans ton local avec ton téléphone.') : L('Position du quartier, à peu près. Pour être précis, utilise ta position dans ton local.')} <a href={mapsLink(point)} target="_blank" rel="noopener noreferrer">{L('Voir sur Google Maps')} ↗</a></p>
        <div className="c5-actions">
          <button type="button" className="c5-btn secondary small" onClick={() => void downloadDoc(business.id, planPdf).catch(e => setError(e.message))}><Download size={15} />{L('Plan manuscrit (PDF)')}</button>
          {planWord && <button type="button" className="c5-btn secondary small" onClick={() => void downloadDoc(business.id, planWord).catch(e => setError(e.message))}><Download size={15} />{L('Plan modifiable (Word)')}</button>}
        </div>
      </>}
    </div>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {notice && <p className="c5-note ok" role="status"><Check size={15} /> {notice}</p>}
  </div>;
}
