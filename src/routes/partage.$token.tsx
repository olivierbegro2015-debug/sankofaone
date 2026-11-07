import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Download, ShieldCheck } from 'lucide-react';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { downloadSharedDocument, getSharedDocument } from '@/one/sharing.functions';

export const Route = createFileRoute('/partage/$token')({
  loader: ({ params }) => /^[0-9a-f]{64}$/.test(params.token) ? getSharedDocument({ data: { token: params.token } }) : { ok: false as const },
  head: () => ({ meta: [
    { title: 'Document partagé — Sankofa One' },
    { name: 'description', content: 'Accès sécurisé et limité dans le temps à un document partagé depuis un coffre Sankofa One.' },
    { property: 'og:title', content: 'Document partagé — Sankofa One' },
    { property: 'og:description', content: 'Lien de partage sécurisé Sankofa One.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex' },
  ] }),
  component: Shared,
});

const STATE: Record<string, string> = { EXPIRED: 'Ce lien a expiré.', REVOKED: 'Ce lien a été révoqué par l’entreprise.', EXHAUSTED: 'Le nombre maximal de téléchargements est atteint.' };

function Shared() {
  const r = Route.useLoaderData(); const { token } = Route.useParams();
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [err, setErr] = useState('');
  if (!r.ok) return <PublicShell><C5Head eyebrow="Sankofa One" title="Document partagé" /><section className="c5-panel pg-narrow"><p role="alert" className="pg-error">Ce lien de partage n’est pas valide.</p></section></PublicShell>;
  async function download() {
    setBusy(true); setErr(''); setMsg('');
    try {
      const f = await downloadSharedDocument({ data: { token } });
      const u8 = Uint8Array.from(atob(f.base64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([u8], { type: f.mimeType })); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg('Téléchargement effectué. L’entreprise voit ce téléchargement dans son journal.');
    } catch (e) { setErr(e instanceof Error ? e.message : 'Téléchargement impossible.'); } finally { setBusy(false); }
  }
  return <PublicShell>
    <C5Head eyebrow="Sankofa One · Coffre" title="Document partagé" sub={r.state === 'ACTIVE' ? `${r.business} partage ce document avec ${r.recipient}.` : undefined} />
    <section className="c5-panel pg-narrow" style={{ display: 'grid', gap: 12 }}>
    {r.state === 'ACTIVE' && <div style={{ display: 'grid', gap: 4, fontSize: 14 }}>
      <strong style={{ fontSize: 16 }}>{r.name}</strong>
      <span>Version {r.version} · {Math.max(1, Math.round(r.size / 1024))} Ko</span>
      <span>Valable jusqu’au {new Date(r.expiresAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })} · {r.remaining} téléchargement{r.remaining > 1 ? 's' : ''} restant{r.remaining > 1 ? 's' : ''}</span>
      <span className="c5-note" style={{ display: 'flex', gap: 4, alignItems: 'center', overflowWrap: 'anywhere' }}><ShieldCheck size={14} />Empreinte : {r.checksum.slice(0, 16)}…</span>
    </div>}
    {r.state === 'ACTIVE' ? <button className="c5-btn" onClick={() => void download()} disabled={busy}><Download size={16} />{busy ? 'Téléchargement…' : 'Télécharger'}</button> : <p role="alert" className="pg-error">{STATE[r.state]}</p>}
    {msg && <p role="status" className="pg-check ok">{msg}</p>}{err && <p role="alert" className="pg-error">{err}</p>}
    <p className="c5-note">Accès confidentiel réservé au destinataire. Ce partage ne vaut ni certification ni validation officielle du document.</p>
    </section>
  </PublicShell>;
}
