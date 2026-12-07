import { useLangRefresh } from '@/one/useUiLang';
import { useRef, useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { Download, PenLine, RotateCcw } from 'lucide-react';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { downloadSigningDocument, getSigningSession, submitSeriesSignature } from '@/one/signing.functions';

export const Route = createFileRoute('/signer/$token')({
  loader: ({ params }) => /^[0-9a-f]{64}$/.test(params.token) ? getSigningSession({ data: { token: params.token } }) : { ok: false as const },
  head: () => ({ meta: [
    { title: 'Signature électronique — SANKOFA ONE' },
    { name: 'description', content: 'Signe un document qui t’a été envoyé via SANKOFA ONE, à ton tour dans l’ordre prévu.' },
    { property: 'og:title', content: 'Signature électronique — SANKOFA ONE' },
    { property: 'og:description', content: 'Lien personnel de signature électronique SANKOFA ONE.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' }, { name: 'robots', content: 'noindex' },
  ] }),
  component: Signer,
});

function Signer() {
  useLangRefresh();
  const r = Route.useLoaderData(); const { token } = Route.useParams();
  const canvas = useRef<HTMLCanvasElement>(null); const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false); const [consent, setConsent] = useState(false); const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [done, setDone] = useState<null | { done: number; total: number; completed: boolean }>(null);
  if (!r.ok) return <PublicShell><C5Head eyebrow="SANKOFA ONE" title="Signature électronique" /><section className="c5-panel pg-narrow"><p role="alert" className="pg-error">{'reason' in r && r.reason === 'EXPIRED' ? 'Ce lien de signature a expiré. Demande un nouveau lien à l’entreprise.' : 'reason' in r && r.reason === 'REVOKED' ? 'Ce lien de signature a été retiré par l’entreprise. Demande-lui un nouveau lien si besoin.' : 'Ce lien de signature n’est pas valide ou a été remplacé par un nouveau lien.'}</p></section></PublicShell>;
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
  return <PublicShell>
    <C5Head eyebrow="SANKOFA ONE · Signature" title="Signature électronique" sub={`${r.business} · ${r.title}`} />
    <section className="c5-panel pg-narrow" style={{ display: 'grid', gap: 14 }}>
    <ol className="pg-list">{r.signers.map(s => <li key={s.position}>{s.signed ? '✓' : '·'} {s.position}. {s.name}{s.position === r.me.position ? ' (toi)' : ''}</li>)}</ol>
    {done ? <p role="status" className="pg-check ok" style={{ fontWeight: 800 }}>Merci {r.me.name}, ta signature est enregistrée ({done.done}/{done.total}). {done.completed ? 'Toutes les signatures sont réunies.' : 'Le signataire suivant peut maintenant signer.'}</p>
      : r.status === 'CANCELLED' ? <p role="alert">Cette demande de signature a été annulée.</p>
      : r.me.signed ? <p>Tu as déjà signé ce document.</p>
      : !r.myTurn ? <p>Ce n’est pas encore ton tour : un signataire précédent doit d’abord signer. Rouvre ce lien plus tard.</p>
      : <div style={{ display: 'grid', gap: 12 }}>
        <button className="c5-btn secondary" onClick={() => void download()}><Download size={17} />Lire le document (PDF)</button>
        <p className="c5-note">Bonjour {r.me.name}, trace ta signature avec le doigt ou la souris :</p>
        <canvas ref={canvas} width={600} height={200} aria-label="Zone de signature" className="pg-canvas"
          onPointerDown={e => { const c = ctx(); if (!c) return; e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const [x, y] = pt(e); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#0b1f4d'; c.beginPath(); c.moveTo(x, y); }}
          onPointerMove={e => { if (!drawing.current) return; const c = ctx(); if (!c) return; const [x, y] = pt(e); c.lineTo(x, y); c.stroke(); setDrawn(true); }}
          onPointerUp={() => { drawing.current = false; }} onPointerLeave={() => { drawing.current = false; }} />
        <button className="c5-btn secondary small" onClick={() => { const c = ctx(); if (c && canvas.current) c.clearRect(0, 0, 600, 200); setDrawn(false); }}><RotateCcw size={15} />Effacer</button>
        <label className="c5-check"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>J’ai lu ce document et je consens à le signer électroniquement. Un certificat (nom, e-mail déclaré, date, empreinte du document) est ajouté au PDF.</span></label>
        {!read && <p className="c5-note">Lis d’abord le document avant de signer.</p>}
        {err && <p role="alert" className="pg-error">{err}</p>}
        <button className="c5-btn" disabled={busy || !drawn || !consent || !read} onClick={() => void sign()}><PenLine size={17} />{busy ? 'Signature…' : 'Signer le document'}</button>
      </div>}
    </section>
  </PublicShell>;
}
