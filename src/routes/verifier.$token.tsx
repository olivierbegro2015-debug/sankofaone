import { useLangRefresh } from '@/one/useUiLang';
import { useState } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { BadgeCheck, FileSearch, ShieldAlert, ShieldCheck } from 'lucide-react';
import { C5Head } from '@/one/v5/Shell';
import { PublicShell } from '@/one/v5/PublicShell';
import { L, appLocale } from '@/one/appI18n';
import { checkDocumentFile, getDocumentVerification } from '@/one/verification.functions';
import { MATCH_TEXT, sha256OfFile, type FileMatch } from '@/one/verification';

export const Route = createFileRoute('/verifier/$token')({
  loader: ({ params }) => getDocumentVerification({ data: { token: params.token } }),
  head: () => ({ meta: [
    { title: 'Vérifier un document signé — SANKOFA ONE' },
    { name: 'description', content: 'Vérifie qu’un document signé sur SANKOFA ONE est authentique et n’a pas été modifié.' },
    { property: 'og:title', content: 'Vérifier un document signé — SANKOFA ONE' },
    { property: 'og:description', content: 'Scanne le QR code d’un document signé pour vérifier son authenticité.' },
    { property: 'og:type', content: 'website' },
    { name: 'twitter:card', content: 'summary' },
    { name: 'robots', content: 'noindex, nofollow' },
  ] }),
  component: Verify,
});

function Verify() {
  useLangRefresh();
  const r = Route.useLoaderData();
  const { token } = Route.useParams();
  const [match, setMatch] = useState<FileMatch | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const date = (x: string) => new Date(x).toLocaleString(appLocale(), { dateStyle: 'long', timeStyle: 'short' });
  const check = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setError(''); setMatch(null);
    try {
      if (file.size > 30 * 1024 * 1024) throw new Error(L('Fichier trop lourd (30 Mo maximum).'));
      const res = await checkDocumentFile({ data: { token, sha256: await sha256OfFile(file) } });
      if (!res.ok) throw new Error(L('Ce QR code n’est pas valide ou le document n’existe plus.'));
      setMatch(res.match);
    } catch (e) { setError(e instanceof Error ? e.message : L('Vérification impossible. Réessaie.')); }
    finally { setBusy(false); }
  };
  return <PublicShell>
    <C5Head eyebrow={L('SANKOFA ONE · Vérification')} title={L('Vérifier un document signé')} />
    <section className="c5-panel pg-narrow pg-verify">
      {!r.ok ? <p role="alert" className="pg-error"><ShieldAlert size={18} /> {L('Ce QR code n’est pas valide ou le document n’existe plus.')}</p> : <>
        <p className={`pg-verify-badge ${r.signed ? 'ok' : ''}`}>{r.signed ? <BadgeCheck size={20} /> : <ShieldCheck size={20} />} {r.signed ? L('Ce document a bien été signé sur SANKOFA ONE.') : L('Ce document est enregistré sur SANKOFA ONE, sans signature pour l’instant.')}</p>
        <dl className="pg-summary">
          <dt>{L('Document')}</dt><dd>{r.title}</dd>
          {r.issuer && <><dt>{r.kind === 'p' ? L('Parties') : L('Entreprise')}</dt><dd>{r.issuer}</dd></>}
          <dt>{L('Signé le')}</dt><dd>{date(r.signedAt)}</dd>
          <dt>{L('Signatures')}</dt><dd>{r.signatures}</dd>
          <dt>{L('Empreinte')}</dt><dd><code>{r.fingerprint}…</code></dd>
        </dl>
        <div className="pg-verify-file">
          <h2><FileSearch size={18} /> {L('Ton fichier est-il le bon ?')}</h2>
          <p>{L('Choisis le fichier PDF que tu as reçu. Il est vérifié dans ton téléphone ou ton ordinateur : il n’est envoyé nulle part.')}</p>
          <label className="c5-btn">{busy ? L('Vérification…') : L('Choisir le fichier PDF')}<input type="file" accept="application/pdf,.pdf" hidden disabled={busy} onChange={e => void check(e.target.files?.[0])} /></label>
          {match && <p role="status" className={`pg-verify-result ${match === 'none' ? 'bad' : 'ok'}`}>{match === 'none' ? <ShieldAlert size={18} /> : <BadgeCheck size={18} />} {L(MATCH_TEXT[match])}</p>}
          {error && <p role="alert" className="pg-error">{error}</p>}
        </div>
        <p className="c5-note">{L('Cette vérification prouve que le fichier n’a pas été modifié depuis sa signature sur SANKOFA ONE. Elle ne remplace pas un acte officiel délivré par une autorité.')}</p>
      </>}
    </section>
  </PublicShell>;
}
