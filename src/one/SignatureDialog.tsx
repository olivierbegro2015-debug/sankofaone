import { useEffect, useRef, useState } from 'react';
import { PenLine, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { request } from './api';
import type { DocumentItem } from './types';
import { L } from './appI18n';

type Props = { businessId?: string; document: Pick<DocumentItem, 'id' | 'name'> | null; defaultName: string; onClose: () => void; onSigned: (d: DocumentItem) => void;
  /** Other signing endpoint (e.g. the partnership agreement); same body: signerName, consent, signaturePng. */
  endpoint?: string; consentText?: string };

export function SignatureDialog({ businessId, document, defaultName, onClose, onSigned, endpoint, consentText }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [drawn, setDrawn] = useState(false);
  const [name, setName] = useState(defaultName);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { setDrawn(false); setConsent(false); setError(''); setName(defaultName); }, [document, defaultName]);
  const ctx = () => canvas.current?.getContext('2d') ?? null;
  const point = (e: React.PointerEvent<HTMLCanvasElement>) => { const r = e.currentTarget.getBoundingClientRect(); return [(e.clientX - r.left) * (e.currentTarget.width / r.width), (e.clientY - r.top) * (e.currentTarget.height / r.height)] as const; };
  function down(e: React.PointerEvent<HTMLCanvasElement>) { const c = ctx(); if (!c) return; e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const [x, y] = point(e); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#0b1f4d'; c.beginPath(); c.moveTo(x, y); }
  function move(e: React.PointerEvent<HTMLCanvasElement>) { if (!drawing.current) return; const c = ctx(); if (!c) return; const [x, y] = point(e); c.lineTo(x, y); c.stroke(); setDrawn(true); }
  function clear() { const c = ctx(); if (c && canvas.current) c.clearRect(0, 0, canvas.current.width, canvas.current.height); setDrawn(false); }
  async function sign() {
    if (!document || !canvas.current) return;
    setBusy(true); setError('');
    try {
      const png = canvas.current.toDataURL('image/png').split(',')[1] ?? '';
      const signed = await request<DocumentItem>(endpoint ?? `/v2/businesses/${businessId}/documents/${document.id}/sign`, { method: 'POST', body: JSON.stringify({ signerName: name, consent, signaturePng: png }) });
      onSigned(signed);
    } catch (e) { setError(e instanceof Error ? e.message : L("Signature impossible.")); }
    finally { setBusy(false); }
  }
  return <Dialog open={Boolean(document)} onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent>
      <DialogHeader><DialogTitle>{L("Signer électroniquement")}</DialogTitle><DialogDescription>{document?.name}</DialogDescription></DialogHeader>
      <label className="grid gap-1 text-sm">{L("Nom du signataire")}<input className="rounded-md border border-input bg-background px-3 py-2" value={name} onChange={e => setName(e.target.value)} maxLength={120} /></label>
      <p className="text-sm">{L("Trace ta signature avec le doigt ou la souris :")}</p>
      <canvas ref={canvas} width={600} height={200} aria-label={L("Zone de signature")} className="w-full touch-none rounded-md border border-input bg-background" onPointerDown={down} onPointerMove={move} onPointerUp={() => { drawing.current = false; }} onPointerLeave={() => { drawing.current = false; }} />
      <Button type="button" variant="ghost" size="sm" onClick={clear}><RotateCcw />{L("Effacer")}</Button>
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /><span>{consentText ?? 'J’ai lu ce document et je consens à le signer électroniquement. Un certificat (date, heure, identité ONE ID, empreinte du document) sera ajouté.'}</span></label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button disabled={busy || !drawn || !consent || !name.trim()} onClick={() => void sign()}><PenLine />{busy ? L("Signature…") : L("Signer le document")}</Button>
    </DialogContent>
  </Dialog>;
}
