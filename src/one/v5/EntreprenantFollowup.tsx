// CDC e-Entreprenant WEB/MOBILE 05: Sankofa status, channel and official status shown separately (§ 7.1).
// Mode A: the official site opens in a new tab and the dossier becomes « redirigé », never « déposé ».
import '@/one/apiTerms';
import '../entreprenantTerms';
import { useState } from 'react';
import { ExternalLink, LoaderCircle, Upload } from 'lucide-react';
import { request } from '../api';
import { L } from '../appI18n';
import { NATIONAL_CONFIGS, entreprenantStatus } from '../entrepreneurStatus';
import { EntreprenantSources } from '../EntreprenantSources';
import type { Business, DocumentItem, RecordItem } from '../types';
import { dossierReference } from './track';

const toB64 = (f: File) => new Promise<string>((ok, ko) => { const r = new FileReader(); r.onerror = () => ko(new Error('Lecture du fichier impossible.')); r.onload = () => ok(String(r.result).split(',')[1] ?? ''); r.readAsDataURL(f); });

export function EntreprenantFollowup({ business, record, onRefresh }: { business: Business; record: RecordItem; onRefresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const st = entreprenantStatus(record.status, record.data);
  const cfg = NATIONAL_CONFIGS[business.country];
  const base = `/v2/businesses/${business.id}/entreprenant/${record.id}`;
  async function run(task: () => Promise<void>) { setBusy(true); setError(''); try { await task(); } catch (e) { setError(e instanceof Error ? e.message : L('Action impossible. Réessaie.')); } finally { setBusy(false); } }
  // The link opens the verified official site itself (no popup blocker); the redirection is then recorded server-side.
  const recordRedirect = () => { void run(async () => { await request(`${base}/redirect`, { method: 'POST', body: '{}' }); await onRefresh(); }); };
  const upload = (file?: File) => { if (!file) return; if (!['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) { setError(L('Choisis une photo (JPEG, PNG) ou un PDF.')); return; } if (file.size > 5 * 1024 * 1024) { setError(L('Fichier trop lourd (5 Mo maximum).')); return; }
    void run(async () => {
      const doc = await request<DocumentItem>(`/v2/businesses/${business.id}/documents`, { method: 'POST', body: JSON.stringify({ name: file.name.slice(0, 170), category: 'Juridique', mimeType: file.type, contentBase64: await toB64(file) }) });
      await request(`${base}/receipt`, { method: 'POST', body: JSON.stringify({ documentId: doc.id }) });
      await onRefresh();
    }); };
  return <section className="c5-panel ent-followup" aria-label={L('Mes démarches')}>
    <p className="c5-eyebrow">{L('Mes démarches')} · {dossierReference(record.id)}</p>
    <h2 className="c5-panel-title">{L('Déclaration d’entreprenant')}</h2>
    <div className="c5-rows">
      <div className="c5-row"><span>{L('Statut SANKOFA')}</span><span className="c5-badge">{L(st.sankofa)}</span></div>
      <div className="c5-row"><span>{L('Canal')}</span><span className="c5-badge">{L(st.channel)}</span></div>
      <div className="c5-row"><span>{L('Justificatif officiel')}</span><span className={`c5-badge ${st.official === 'VERIFIED' ? '' : 'warm'}`}>{L(st.officialLabel)}</span></div>
      <div className="c5-row"><span>{L('Prochaine action')}</span><span className="c5-badge">{L(st.next)}</span></div>
    </div>
    <EntreprenantSources country={business.country} />
    {st.official !== 'VERIFIED' && <p className="c5-note">{L('Ton dossier est prêt dans SANKOFA ONE. Aucune déclaration officielle n’a encore été confirmée par l’autorité compétente.')}</p>}
    {record.status === 'APPROVED' && cfg && <>
      <p className="c5-note">{L(business.country === 'CI' ? 'La déclaration est gratuite (décret n° 2017-409, art. 3). Dépose-la auprès de Côte d’Ivoire PME avec ton récapitulatif et tes pièces, puis ajoute ici l’attestation de déclaration reçue.' : 'La déclaration est sans frais. Dépose-la auprès de l’autorité compétente avec ton récapitulatif et tes pièces, puis ajoute ici l’accusé ou la carte reçue.')} {L(cfg.officialLabel)} · {L('lien vérifié le')} {new Date(cfg.verifiedAt).toLocaleDateString('fr-FR')} · {L('si le site ne répond pas')} : <a href={cfg.fallbackUrl} target="_blank" rel="noopener noreferrer">{L(cfg.fallbackLabel)}</a>.</p>
      <div className="c5-actions">
        <a className="c5-btn" href={cfg.officialUrl} target="_blank" rel="noopener noreferrer" onClick={recordRedirect}>{busy ? <LoaderCircle size={16} className="one-r-spin" /> : <ExternalLink size={16} />}{L('Ouvrir le site officiel')}</a>
        {st.official === 'NONE' && <label className="c5-btn secondary c5-file"><Upload size={16} />{L('Ajouter mon justificatif reçu')}<input type="file" accept="image/jpeg,image/png,application/pdf" disabled={busy} onChange={e => { upload(e.target.files?.[0]); e.target.value = ''; }} /></label>}
      </div>
    </>}
    {error && <p className="one-r-error" role="alert">{error}</p>}
  </section>;
}
