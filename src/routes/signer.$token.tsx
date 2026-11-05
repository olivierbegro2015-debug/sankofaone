import { useRef, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Download, PenLine, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { downloadSigningDocument, getSigningSession, submitSeriesSignature } from '@/one/signing.functions';

export const Route = createFileRoute('/signer/$token')({
  loader: ({ params }) => /^[0-9a-f]{64}$/.test(params.token) ? getSigningSession({ data: { token: params.token } }) : { ok: false as const },
  head: () => ({ meta: [
    { title: 'Signature électronique — Sankofa One' },
    { name: 'description', content: 'Signe un document qui t’a été envoyé via Sankofa One, à ton tour dans l’ordre prévu.' },
    { property: 'og:title', content: 'Signature électronique — Sankofa One' },
    { property: 'og:description', content: 'Lien personnel de signature électronique Sankofa One.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex' },
  ] }),
  component: Signer,
});

function Signer() {
  const r = Route.useLoaderData(); const { token } = Route.useParams();
  const canvas = useRef<HTMLCanvasElement>(null); const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false); const [consent, setConsent] = useState(false); const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState<null | { done: number; total: number; completed: boolean }>(null);
  if (!r.ok) return <main className="mx-auto min-h-screen max-w-xl bg-background p-6 text-foreground"><h1 className="mb-3 text-2xl font-bold">Signature Sankofa One</h1><p role="alert" className="text-destructive">Ce lien de signature n’est pas valide ou a été remplacé par un nouveau lien.</p></main>;
  const pt = (e: React.PointerEvent<HTMLCanvasElement>) => { const b = e.currentTarget.getBoundingClientRect(); return [(e.clientX - b.left) * (e.currentTarget.width / b.width), (e.clientY - b.top) * (e.currentTarget.height / b.height)] as const; };
  const ctx = () => canvas.current?.getContext('2d') ?? null;
  async function download() {
    try { const f = await downloadSigningDocument({ data: { token } }); const bin = atob(f.base64); const u8 = Uint8Array.from(bin, c => c.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([u8], { type: 'application/pdf' })); const a = document.createElement('a'); a.href = url; a.download = f.name; a.click(); URL.revokeObjectURL(url); setRead(true);
    } catch (e) { setErr(e instanceof Error ? e.message : 'Téléchargement impossible.'); }
  }
  async function sign() {
    if (!canvas.current) return; setBusy(true); setErr('');
    try { setDone(await submitSeriesSignature({ data: { token, consent: true, signaturePng: canvas.current.toDataURL('image/png').split(',')[1] ?? '' } })); }
    catch (e) { setErr(e instanceof Error ? e.message : 'Signature impossible.'); } finally { setBusy(false); }
  }
  return <main className="mx-auto min-h-screen max-w-xl bg-background p-6 text-foreground">
    <h1 className="mb-1 text-2xl font-bold">Signature électronique</h1>
    <p className="mb-4 text-muted-foreground">{r.business} · {r.title}</p>
    <ol className="mb-4 grid gap-1 rounded-lg border border-border p-3 text-sm">{r.signers.map(s => <li key={s.position}>{s.signed ? '✓' : '·'} {s.position}. {s.name}{s.position === r.me.position ? ' (toi)' : ''}</li>)}</ol>
    {done ? <p role="status" className="font-semibold">Merci {r.me.name}, ta signature est enregistrée ({done.done}/{done.total}). {done.completed ? 'Toutes les signatures sont réunies.' : 'Le signataire suivant peut maintenant signer.'}</p>
      : r.status === 'CANCELLED' ? <p role="alert">Cette demande de signature a été annulée.</p>
      : r.me.signed ? <p>Tu as déjà signé ce document.</p>
      : !r.myTurn ? <p>Ce n’est pas encore ton tour : un signataire précédent doit d’abord signer. Rouvre ce lien plus tard.</p>
      : <div className="grid gap-3">
        <Button variant="outline" onClick={() => void download()}><Download />Lire le document (PDF)</Button>
        <p className="text-sm">Bonjour {r.me.name}, trace ta signature avec le doigt ou la souris :</p>
        <canvas ref={canvas} width={600} height={200} aria-label="Zone de signature" className="w-full touch-none rounded-md border border-input bg-card"
          onPointerDown={e => { const c = ctx(); if (!c) return; e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const [x, y] = pt(e); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#0b1f4d'; c.beginPath(); c.moveTo(x, y); }}
          onPointerMove={e => { if (!drawing.current) return; const c = ctx(); if (!c) return; const [x, y] = pt(e); c.lineTo(x, y); c.stroke(); setDrawn(true); }}
          onPointerUp={() => { drawing.current = false; }} onPointerLeave={() => { drawing.current = false; }} />
        <Button variant="ghost" size="sm" onClick={() => { const c = ctx(); if (c && canvas.current) c.clearRect(0, 0, 600, 200); setDrawn(false); }}><RotateCcw />Effacer</Button>
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>J’ai lu ce document et je consens à le signer électroniquement. Un certificat (nom, e-mail déclaré, date, empreinte du document) est ajouté au PDF.</span></label>
        {!read && <p className="text-xs text-muted-foreground">Lis d’abord le document avant de signer.</p>}
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <Button disabled={busy || !drawn || !consent || !read} onClick={() => void sign()}><PenLine />{busy ? 'Signature…' : 'Signer le document'}</Button>
      </div>}
    <p className="mt-6 text-xs text-muted-foreground">Signature électronique simple. Les actes exigeant une forme particulière (acte notarié, signature qualifiée) relèvent d’un professionnel habilité.</p>
  </main>;
}
