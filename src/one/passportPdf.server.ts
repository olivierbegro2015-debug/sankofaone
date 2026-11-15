// PDF of a shared business passport (F03-06): the same view as the public page, plus a manifest page with the dates,
// the SHA-256 fingerprint of the shared content and the verification warnings. Server-only (pdf-lib).
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { PASSPORT_EXPORT_WARNINGS, PASSPORT_NOTICE, PROOF_LABEL, REASON_LABEL, type PassportReason, type PassportView } from './businessPassport';
import { countryName } from './countries';

type Input = { recipient: string; reason: PassportReason | null; expiresAt: string; passport: PassportView; fingerprint: string };
const clean = (x: string) => x.replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/[^\x20-\x7E\u00A0-\u00FF]/g, '?');
const fr = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export async function passportPdf(o: Input, now = new Date()): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(clean(`Passeport entreprise - ${o.passport.business.name}`)); pdf.setProducer('Sankofa One'); pdf.setCreator('Sankofa One');
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const W = 595.28, H = 841.89, M = 56;
  let page = pdf.addPage([W, H]); let y = H - M;
  const ink = rgb(0.12, 0.1, 0.08), soft = rgb(0.4, 0.36, 0.3);
  const wrap = (t: string, size: number, f = font) => {
    const words = clean(t).split(/\s+/), lines: string[] = []; let cur = '';
    for (const w of words) { const next = cur ? `${cur} ${w}` : w; if (f.widthOfTextAtSize(next, size) > W - 2 * M && cur) { lines.push(cur); cur = w; } else cur = next; }
    if (cur) lines.push(cur); return lines;
  };
  const line = (t: string, size = 10.5, f = font, color = ink) => {
    for (const l of wrap(t, size, f)) { if (y < M + 20) { page = pdf.addPage([W, H]); y = H - M; } page.drawText(l, { x: M, y, size, font: f, color }); y -= size * 1.45; }
  };
  const gap = (n = 8) => { y -= n; };
  const p = o.passport;
  line('SANKOFA ONE · PASSEPORT ENTREPRISE', 9, bold, soft); gap(4);
  line(p.business.name, 20, bold); line(`${p.business.legalForm} · ${countryName(p.business.country)}${p.business.city ? ` · ${p.business.city}` : ''}`, 11, font, soft); gap();
  line(p.registered ? 'Entreprise immatriculée' : 'Entreprise en cours de création', 11, bold);
  if (p.business.activity) line(p.business.activity);
  if (p.officialId) line(`Numéro officiel (RCCM) : ${p.officialId}${p.officialDate ? ` · délivré le ${fr(p.officialDate)}` : ''}`, 11, bold);
  if (p.pendingRecheck) line('Papier officiel lu automatiquement, en cours de vérification par l’équipe.', 10, font, soft);
  if (p.items.length) {
    gap(); line('Ce que l’entreprise a prouvé', 13, bold);
    for (const i of p.items) {
      line(`${i.label} : ${PROOF_LABEL[i.proof]}`, 10.5, bold);
      line(`Source : ${i.source}${i.asOf ? ` · au ${fr(i.asOf)}` : ''}${i.stale ? ' · à mettre à jour' : ''}`, 9.5, font, soft);
    }
  }
  if (p.documents) { gap(); line('Documents (nombre par statut, sans les fichiers)', 13, bold); if (!p.documents.length) line('Aucun document.'); for (const d of p.documents) line(`${d.label} : ${d.count}`); }
  if (p.history) { gap(); line('Étapes du dossier', 13, bold); if (!p.history.length) line('Aucune étape datée.'); for (const h of p.history) line(`${fr(h.date)} · ${h.label}`); }
  gap(); line(PASSPORT_NOTICE, 9, font, soft);

  page = pdf.addPage([W, H]); y = H - M;
  line('Manifeste du dossier', 16, bold); gap(4);
  line(`Partagé avec : ${o.recipient}`);
  if (o.reason) line(`Finalité : ${REASON_LABEL[o.reason]}`);
  line(`Lien valable jusqu’au : ${fr(o.expiresAt)}`);
  line(`Téléchargé le : ${fr(now.toISOString())} à ${now.toISOString().slice(11, 16)} UTC`);
  line(`Version des règles : ${p.version}`); gap();
  line('Empreinte SHA-256 du contenu partagé :', 10.5, bold);
  line(o.fingerprint.slice(0, 32), 10, font); line(o.fingerprint.slice(32), 10, font); gap();
  line('À savoir', 12, bold);
  for (const w of PASSPORT_EXPORT_WARNINGS) line(`- ${w}`, 10);
  return new Uint8Array(await pdf.save());
}
