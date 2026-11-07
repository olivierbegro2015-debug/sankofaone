import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Check, LoaderCircle, ScanLine } from 'lucide-react';
import { request } from './api';
import { readIdentityDocument, type IdentityOcr } from './identity.functions';
import type { DocumentItem } from './types';
import { L } from './appI18n';

const LABELS: [keyof IdentityOcr, string][] = [['surname', 'Nom'], ['givenNames', 'Prénoms'], ['birthDate', 'Date de naissance'], ['documentNumber', 'Numéro de la pièce'], ['expiryDate', 'Date d’expiration'], ['nationality', 'Nationalité']];
const toB64 = (f: File) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onerror = () => ko(new Error('Lecture du fichier impossible.')); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(f); });

/** Reads a national ID card or passport photo, lets the client correct the values, then files it in the vault and links it. */
export function IdentityScan({ businessId, recordId, onDone }: { businessId: string; recordId: string; onDone: (names: { surname: string; givenNames: string }) => void }) {
  const read = useServerFn(readIdentityDocument);
  const [file, setFile] = useState<{ f: File; b64: string; mime: 'image/jpeg' | 'image/png' } | null>(null);
  const [ocr, setOcr] = useState<IdentityOcr | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function pick(f?: File) {
    if (!f) return; setError(''); setOcr(null);
    const mime = f.type === 'image/png' ? 'image/png' : f.type === 'image/jpeg' ? 'image/jpeg' : null;
    if (!mime) { setError(L('Prends une photo (JPEG ou PNG) de ta CNI ou passeport.')); return; }
    if (f.size > 5 * 1024 * 1024) { setError(L('Photo trop lourde (5 Mo maximum).')); return; }
    setBusy(true);
    try {
      const b64 = await toB64(f); setFile({ f, b64, mime });
      const r = await read({ data: { mimeType: mime, contentBase64: b64 } });
      if (!r.ok) setError(r.message);
      else if (!r.result.readable) setError(L('Pièce illisible. Reprends la photo à plat, bien éclairée, sans reflet.'));
      else setOcr(r.result);
    } catch (e) { setError(e instanceof Error ? e.message : L('Lecture impossible.')); }
    finally { setBusy(false); }
  }
  async function confirm() {
    if (!file || !ocr) return; setBusy(true); setError('');
    try {
      const doc = await request<DocumentItem>(`/v2/businesses/${businessId}/documents`, { method: 'POST', body: JSON.stringify({ name: `${ocr.documentType === 'PASSEPORT' ? 'Passeport' : 'CNI'} — ${ocr.surname} ${ocr.givenNames}`.trim().slice(0, 170), category: 'Identité', mimeType: file.mime, contentBase64: file.b64 }) });
      await request(`/v2/businesses/${businessId}/formalizations/${recordId}`, { method: 'PATCH', body: JSON.stringify({ data: { identityDocumentId: doc.id, idDocumentType: ocr.documentType, idSurname: ocr.surname, idGivenNames: ocr.givenNames, idBirthDate: ocr.birthDate, idNumber: ocr.documentNumber, idExpiryDate: ocr.expiryDate, idNationality: ocr.nationality } }) });
      const names = { surname: ocr.surname, givenNames: ocr.givenNames };
      setOcr(null); setFile(null); onDone(names);
    } catch (e) { setError(e instanceof Error ? e.message : L('Enregistrement impossible.')); }
    finally { setBusy(false); }
  }
  return <div className="c5-scan">
    <label className={`c5-btn secondary c5-file${busy ? ' is-busy' : ''}`}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : <ScanLine size={16} />}{busy ? L('Lecture en cours…') : L('Scanner une pièce')}<input type="file" accept="image/jpeg,image/png" capture="environment" disabled={busy} onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
    {ocr && <div className="c5-scan-result" aria-live="polite">
      <p className="c5-note ok"><strong>{ocr.documentType === 'PASSEPORT' ? L('Passeport lu.') : ocr.documentType === 'CNI' ? L('Carte d’identité lue.') : L('Pièce lue.')}</strong> {L('Vérifie chaque information et corrige si besoin : rien n’est enregistré sans ta confirmation.')}</p>
      <div className="c5-form">{LABELS.map(([k, l]) => <label key={k} className="c5-field">{L(l)}<input value={String(ocr[k] ?? '')} onChange={e => setOcr({ ...ocr, [k]: e.target.value })} maxLength={80} /></label>)}</div>
      {ocr.expired && <p role="alert" className="one-r-error">{L('Cette pièce semble expirée : une pièce en cours de validité est obligatoire.')}</p>}
      <div className="c5-actions"><button type="button" className="c5-btn" disabled={busy || ocr.expired || !ocr.surname || !ocr.documentNumber} onClick={() => void confirm()}><Check size={16} />{L('Confirmer et rattacher au dossier')}</button><button type="button" className="c5-btn secondary" disabled={busy} onClick={() => { setOcr(null); setFile(null); }}>{L('Annuler')}</button></div>
    </div>}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}
