import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, Download, FileSignature, LoaderCircle, PenLine } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { countryName } from './countries';
import { SignatureDialog } from './SignatureDialog';
import type { ContractLang, ContractStatus } from './partnerContract';

export type ContractSummary = { status: ContractStatus; version: string; lang: ContractLang; basis: 'OHADA' | 'NATIONAL'; country: string; title: string; refs: string; draftId: string | null; signedId: string | null; countersignedId: string | null; signedAt: string | null; signerName: string | null; countersignedAt: string | null; defaultSigner?: string };

const LANG_NAME: Partial<Record<ContractLang, string>> = { en: 'English', pt: 'Português', ar: 'العربية' };
const day = (iso: string | null) => iso ? new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date(iso)) : '';

async function save(path: string) {
  const f = await request<{ contentBase64: string; mimeType: string; name: string }>(path);
  const bin = atob(f.contentBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: f.mimeType }));
  const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** The partner's standard agreement: read, sign, download (produced automatically after the application). */
export function PartnerContractCard({ onStatus, onlyIfToSign = false }: { onStatus?: (s: ContractStatus) => void; onlyIfToSign?: boolean }) {
  const [c, setC] = useState<ContractSummary | null | undefined>(undefined);
  const [signing, setSigning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(() => { setError(''); setC(undefined); return request<ContractSummary>('/v2/partner/contract', { fresh: true }).then(r => { setC(r); onStatus?.(r.status); }).catch(e => { setC(null); setError(e instanceof Error ? e.message : L('Convention indisponible.')); }); }, [onStatus]);
  useEffect(() => { void load(); }, [load]);
  async function get(id: string | null) {
    if (!id) return; setBusy(true); setError('');
    try { await save(`/v2/partner/contract/file/${id}`); } catch (e) { setError(e instanceof Error ? e.message : L('Téléchargement impossible.')); } finally { setBusy(false); }
  }
  if (c === undefined) return onlyIfToSign ? null : <p className="pc-loading"><LoaderCircle className="animate-spin" size={16} /> {L('Préparation de ta convention…')}</p>;
  if (c === null) return onlyIfToSign ? null : <><p role="alert" className="pv-error">{error}</p><button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></>;
  if (onlyIfToSign && c.status !== 'TO_SIGN') return null;
  const law = c.basis === 'OHADA' ? `${L('Droit OHADA et droit national')} · ${countryName(c.country)}` : `${L('Droit national')} · ${countryName(c.country)}`;
  const done = c.status === 'COUNTERSIGNED';
  return <section className={`pc ${c.status === 'TO_SIGN' ? 'todo' : ''}`} aria-label={L('Convention de partenariat')}>
    <span className={`pc-icon ${done ? 'ok' : ''}`} aria-hidden>{done ? <BadgeCheck size={22} /> : <FileSignature size={22} />}</span>
    <div className="pc-body">
      <p className="pc-eyebrow">{L('Convention de partenariat')}</p>
      <h4>{c.status === 'TO_SIGN' ? L('Ta convention est prête : relis-la et signe-la') : c.status === 'SIGNED' ? L('Convention signée, en attente de la contresignature de Legalis Africa') : done ? L('Convention signée par les deux parties') : L('Préparation de ta convention…')}</h4>
      <p className="pc-meta">{law}{LANG_NAME[c.lang] ? ` · ${LANG_NAME[c.lang]}` : ''}</p>
      {c.signedAt && <p className="pc-meta">{L('Signée le')} {day(c.signedAt)}{c.signerName ? ` · ${c.signerName}` : ''}{c.countersignedAt ? ` · ${L('contresignée le')} ${day(c.countersignedAt)}` : ''}</p>}
      {error && <p role="alert" className="pv-error">{error}</p>}
    </div>
    <div className="pc-actions">
      {c.status === 'TO_SIGN' && <>
        <button type="button" className="c5-btn small secondary" disabled={busy} onClick={() => void get(c.draftId)}><Download size={15} />{L('Relire')}</button>
        <button type="button" className="c5-btn small" onClick={() => setSigning(true)}><PenLine size={15} />{L('Signer la convention')}</button>
      </>}
      {(c.status === 'SIGNED' || done) && <button type="button" className="c5-btn small secondary" disabled={busy} onClick={() => void get(c.countersignedId ?? c.signedId)}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : <Download size={15} />}{L('Télécharger')}</button>}
    </div>
    <SignatureDialog document={signing && c.draftId ? { id: c.draftId, name: c.title } : null} defaultName={c.defaultSigner ?? ''} endpoint="/v2/partner/contract/sign"
      consentText={L('J’ai lu la convention de partenariat et je consens à la signer électroniquement. Un certificat (date, heure, compte, empreinte du document) sera ajouté.')}
      onClose={() => setSigning(false)} onSigned={() => { setSigning(false); void load(); }} />
  </section>;
}
