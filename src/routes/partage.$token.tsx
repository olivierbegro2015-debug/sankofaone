import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Download, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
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
  if (!r.ok) return <main className="mx-auto min-h-screen max-w-xl bg-background p-6 text-foreground"><h1 className="mb-3 text-2xl font-bold">Document partagé</h1><p role="alert" className="text-destructive">Ce lien de partage n’est pas valide.</p></main>;
  async function download() {
    setBusy(true); setErr(''); setMsg('');
    try {
      const f = await downloadSharedDocument({ data: { token } });
      const u8 = Uint8Array.from(atob(f.base64), c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([u8], { type: f.mimeType })); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMsg('Téléchargement effectué. L’entreprise voit ce téléchargement dans son journal.');
    } catch (e) { setErr(e instanceof Error ? e.message : 'Téléchargement impossible.'); } finally { setBusy(false); }
  }
  return <main className="mx-auto min-h-screen max-w-xl bg-background p-6 text-foreground">
    <h1 className="mb-1 text-2xl font-bold">Document partagé</h1>
    {r.state === 'ACTIVE' && <><p className="mb-4 text-muted-foreground">{r.business} partage ce document avec {r.recipient}.</p>
    <div className="mb-4 grid gap-1 rounded-lg border border-border p-4 text-sm">
      <strong className="text-base">{r.name}</strong>
      <span>Version {r.version} · {Math.max(1, Math.round(r.size / 1024))} Ko</span>
      <span>Valable jusqu’au {new Date(r.expiresAt).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })} · {r.remaining} téléchargement{r.remaining > 1 ? 's' : ''} restant{r.remaining > 1 ? 's' : ''}</span>
      <span className="flex items-center gap-1 break-all text-muted-foreground"><ShieldCheck size={14} />Empreinte : {r.checksum.slice(0, 16)}…</span>
    </div></>}
    {r.state === 'ACTIVE' ? <Button onClick={download} disabled={busy}><Download size={16} />{busy ? 'Téléchargement…' : 'Télécharger'}</Button> : <p role="alert" className="text-destructive">{STATE[r.state]}</p>}
    {msg && <p role="status" className="mt-3 text-sm">{msg}</p>}{err && <p role="alert" className="mt-3 text-sm text-destructive">{err}</p>}
    <p className="mt-6 text-xs text-muted-foreground">Accès confidentiel réservé au destinataire. Ce partage ne vaut ni certification ni validation officielle du document.</p>
  </main>;
}
