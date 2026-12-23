import './lotBTerms';
// Carnet · photo jointe à une opération : choix, lecture automatique facultative, consultation.
// The photo is reduced in the browser before sending, so it also goes through on a weak network.
import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { Camera, LoaderCircle, ScanLine, Trash2, X, RotateCw } from 'lucide-react';
import { rotatePhoto } from './rotatePhoto';
import { request } from './api';
import { L } from './appI18n';
import { readCarnetPhoto } from './carnetPhoto.functions';
import { MAX_PHOTO_BYTES, PHOTO_MAX_SIDE, PHOTO_TYPES, PHOTO_TYPE_LABEL, type PhotoReading, type PhotoRef, type PhotoType } from './carnetPhoto';
import './documentPhotoTerms';

export type PickedPhoto = { b64: string; mime: 'image/jpeg' | 'image/png'; docType: PhotoType; ref: string; read: boolean };

const blobBase64 = (blob: Blob) => new Promise<string>((ok, ko) => {
  const r = new FileReader();
  r.onerror = () => ko(new Error(L('Ce fichier n’est pas une photo lisible.')));
  r.onload = () => ok(String(r.result).split(',')[1] ?? '');
  r.readAsDataURL(blob);
});

/** Reduces the photo to PHOTO_MAX_SIDE and JPEG; refuses what the browser cannot decode as an image. */
export async function shrinkPhoto(file: File): Promise<{ b64: string; mime: 'image/jpeg' }> {
  if (!file.type.startsWith('image/')) throw new Error(L('Choisis une photo (image).'));
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); } catch { throw new Error(L('Ce fichier n’est pas une photo lisible.')); }
  const scale = Math.min(1, PHOTO_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const g = canvas.getContext('2d');
  if (!g) throw new Error(L('Ce fichier n’est pas une photo lisible.'));
  g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.drawImage(bitmap, 0, 0, canvas.width, canvas.height); bitmap.close();
  const blob = await new Promise<Blob | null>(done => canvas.toBlob(done, 'image/jpeg', 0.82));
  if (!blob || blob.size > MAX_PHOTO_BYTES) throw new Error(L('Photo trop lourde. Reprends-la de plus près.'));
  return { b64: await blobBase64(blob), mime: 'image/jpeg' };
}

/** Optional photo of a form. `onRead` receives what the automatic reading proposes; the caller decides what to fill. */
export function PhotoField({ businessId, value, onChange, onRead, disabled = false }: { businessId: string; value: PickedPhoto | null; onChange: (p: PickedPhoto | null) => void; onRead?: (r: PhotoReading) => void; disabled?: boolean }) {
  const read = useServerFn(readCarnetPhoto);
  const [busy, setBusy] = useState<'' | 'pick' | 'read'>('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  async function pick(file?: File) {
    if (!file) return; setError(''); setInfo(''); setBusy('pick');
    try { const p = await shrinkPhoto(file); onChange({ ...p, docType: 'OTHER', ref: crypto.randomUUID(), read: false }); }
    catch (e) { setError(e instanceof Error ? e.message : L('Ce fichier n’est pas une photo lisible.')); }
    finally { setBusy(''); }
  }
  async function scan() {
    if (!value) return; setError(''); setInfo(''); setBusy('read');
    try {
      const r = await read({ data: { mimeType: value.mime, contentBase64: value.b64, businessId } });
      if (!r.ok) setError(L(r.message));
      else {
        onChange({ ...value, docType: r.result.docType, read: true });
        setInfo(r.result.readable ? `${L('Document reconnu')} : ${L(PHOTO_TYPE_LABEL[r.result.docType])}. ${L('Vérifie ce qui a été rempli avant d’enregistrer.')}` : L('Photo difficile à lire. Tu peux la garder et remplir toi-même.'));
        if (r.result.readable) onRead?.(r.result);
      }
    } catch (e) { setError(e instanceof Error ? e.message : L('Lecture impossible.')); }
    finally { setBusy(''); }
  }
  async function turn() {
    if (!value) return;
    setBusy('pick'); setError(''); setInfo('');
    try { onChange({ ...value, b64: await rotatePhoto(value.b64, value.mime, MAX_PHOTO_BYTES), read: false }); }
    catch (e) { setError(L(e instanceof Error ? e.message : 'Rotation impossible sur ce téléphone. Tu peux envoyer la photo telle quelle.')); }
    finally { setBusy(''); }
  }
  return <div className="cn-photo">
    {!value && <div className="cn-actions" role="group" aria-label={L('Joindre une photo (facultatif)')}>
      <label className={`c5-btn secondary cn-photo-pick${disabled || busy ? ' is-busy' : ''}`}>{busy === 'pick' ? <LoaderCircle size={18} className="one-r-spin" aria-hidden /> : <Camera size={18} aria-hidden />} {L('Prendre une photo')}<input type="file" accept="image/jpeg,image/png" capture="environment" className="aux-visually-hidden" disabled={disabled || busy !== ''} onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
      <label className={`c5-btn secondary cn-photo-pick${disabled || busy ? ' is-busy' : ''}`}>{L('Choisir un fichier')}<input type="file" accept="image/jpeg,image/png" className="aux-visually-hidden" disabled={disabled || busy !== ''} onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
      <small>{L('Photo facultative (JPEG ou PNG). Cadre les quatre coins, sans reflet.')}</small>
    </div>}
    {value && <div className="cn-photo-box">
      <img src={`data:${value.mime};base64,${value.b64}`} alt={L('Photo jointe')} />
      <div className="cn-photo-side">
        <p className="cn-hint">{L('Fichier choisi — pas encore envoyé')}</p>
        <p className="cn-hint">{L('Vérifie que les quatre coins sont visibles et que le texte se lit. Sinon, reprends la photo.')}</p>
        <label>{L('Type de document')}<select value={value.docType} disabled={disabled} onChange={e => onChange({ ...value, docType: e.target.value as PhotoType })}>{PHOTO_TYPES.map(t => <option key={t} value={t}>{L(PHOTO_TYPE_LABEL[t])}</option>)}</select></label>
        <div className="cn-actions">
          <button type="button" className="c5-btn secondary small" disabled={disabled || busy !== ''} onClick={() => void turn()}><RotateCw size={14} aria-hidden /> {L('Tourner la photo')}</button>
          <button type="button" className="c5-btn secondary small" disabled={disabled || busy !== ''} onClick={() => void scan()}>{busy === 'read' ? <LoaderCircle size={14} className="one-r-spin" aria-hidden /> : <ScanLine size={14} aria-hidden />} {busy === 'read' ? L('Lecture en cours…') : L('Lecture automatique')}</button>
          <button type="button" className="c5-btn secondary small" disabled={disabled || busy !== ''} onClick={() => { onChange(null); setInfo(''); setError(''); }}><Trash2 size={14} aria-hidden /> {L('Retirer la photo')}</button>
        </div>
      </div>
    </div>}
    {info && <p className="cn-hint" role="status">{info}</p>}
    {error && <p className="one-r-error" role="alert">{error}</p>}
  </div>;
}

/** Sends one picked photo for an operation. The same reference is reused on retry, so it is stored once. */
export const sendPhoto = (businessId: string, opId: string, p: PickedPhoto) =>
  request<{ photo: PhotoRef; replayed: boolean }>(`/v2/businesses/${businessId}/carnet/photos`, { method: 'POST', body: JSON.stringify({ clientRef: p.ref, opId, docType: p.docType, mimeType: p.mime, contentBase64: p.b64 }) });

/** Shows a stored photo, fetched only when asked. */
export function PhotoViewer({ businessId, photo, onClose }: { businessId: string; photo: { id: string; docType: string }; onClose: () => void }) {
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    request<{ mimeType: string; contentBase64: string }>(`/v2/businesses/${businessId}/carnet/photos/${photo.id}`)
      .then(r => { if (live) setSrc(`data:${r.mimeType === 'image/png' ? 'image/png' : 'image/jpeg'};base64,${r.contentBase64}`); })
      .catch(e => { if (live) setError(e instanceof Error ? e.message : L('La photo n’a pas pu être ouverte. Réessaie.')); });
    return () => { live = false; };
  }, [businessId, photo.id]);
  const label = L(PHOTO_TYPE_LABEL[photo.docType as PhotoType] ?? PHOTO_TYPE_LABEL.OTHER);
  return <div className="cn-viewer" role="group" aria-label={`${L('Photo jointe')} · ${label}`}>
    <div className="cn-viewer-head"><b>{label}</b><button type="button" className="c5-btn secondary small" onClick={onClose}><X size={14} aria-hidden /> {L('Fermer la photo')}</button></div>
    {error ? <p className="one-r-error" role="alert">{error}</p> : src ? <img src={src} alt={`${L('Photo jointe')} · ${label}`} /> : <p className="cn-hint" role="status"><LoaderCircle size={14} className="one-r-spin" aria-hidden /> {L('Ouverture de la photo…')}</p>}
  </div>;
}
