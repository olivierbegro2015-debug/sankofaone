import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { generateOscPack } from '@/one/osc.functions';
import { CheckCircle2, AlertTriangle, FileText, FolderInput } from 'lucide-react';
import { SiteFooter } from '@/one/SiteFooter';
import { OSC_CATEGORIES, oscDocuments, oscErrors, oscProcedure, type OscCategory, type OscInput } from '@/one/osc';
import { OSC_DATA } from '@/one/osc.data';
import logo from '@/assets/sankofa-one-logo-bright.png';
import '@/one/noir.css';
import '@/one/v5.css';
import '@/one/partners.css';

export const Route = createFileRoute('/osc')({
  head: () => ({ meta: [
    { title: 'Créer une association, ONG ou fondation · Sankofa One' },
    { name: 'description', content: 'Qualifie ton OSC en Côte d’Ivoire, vérifie les règles de l’ordonnance 2024-368 et obtiens la liste exacte des documents à préparer.' },
    { property: 'og:title', content: 'Association, ONG, fondation : ton dossier OSC' },
    { property: 'og:description', content: 'Contrôles automatiques et liste des pièces pour créer une OSC en Côte d’Ivoire.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: OscPage,
});

const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean);
type Form = Partial<Record<'denomination' | 'objet' | 'adresse_siege' | 'adresse_postale' | 'telephone' | 'email' | 'date_agc' | 'fondateurs' | 'dirigeants' | 'commissaires' | 'pays' | 'membres' | 'autorite' | 'dotation' | 'sigle' | 'lieu_agc' | 'lieu_signature' | 'date_signature' | 'duree' | 'duree_mandat', string>>;
const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground';

function OscPage() {
  const [cat, setCat] = useState<OscCategory>('association');
  const [f, setF] = useState<Form>({});
  const [ok, setOk] = useState(false); const [checked, setChecked] = useState(false);
  const set = (k: keyof Form) => (e: { target: { value: string } }) => setF(x => ({ ...x, [k]: e.target.value }));
  const docs = useMemo(() => oscDocuments(cat), [cat]);
  const proc = oscProcedure(cat);
  const input: OscInput = {
    categorie_osc: cat, denomination: f.denomination, objet: f.objet, adresse_siege: f.adresse_siege, adresse_postale: f.adresse_postale, telephone: f.telephone, email: f.email, date_agc: f.date_agc,
    fondateurs: lines(f.fondateurs ?? '').map(nom => ({ nom })), dirigeants: lines(f.dirigeants ?? '').map(l => { const [nom, fonction] = l.split(';').map(x => x.trim()); return fonction ? { nom: nom ?? '', fonction } : { nom: nom ?? '' }; }), commissaires: lines(f.commissaires ?? '').map(nom => ({ nom })),
    pays_intervention: lines(f.pays ?? ''), organisations_membres: lines(f.membres ?? ''), autorite_spirituelle: f.autorite,
    dotation_initiale: f.dotation ? Number(f.dotation.replace(/\s/g, '')) : undefined, modele_officiel_statuts_valide: ok,
  };
  const errors = oscErrors(input);
  const gen = useServerFn(generateOscPack);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [genErr, setGenErr] = useState('');
  async function generate() {
    setChecked(true); setMsg(''); setGenErr(''); if (errors.length) return;
    setBusy(true);
    try {
      const extra = Object.fromEntries((['sigle', 'lieu_agc', 'lieu_signature', 'date_signature', 'duree', 'duree_mandat'] as const).map(k => [k, f[k]]).filter(([, v]) => v));
      const r = await gen({ data: { ...JSON.parse(JSON.stringify(input)), ...extra } });
      if (!r.ok) { setGenErr(r.errors.join(' ')); return; }
      const bin = atob(r.zipBase64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u8], { type: 'application/zip' })); const a = document.createElement('a'); a.href = url; a.download = `Dossier_OSC_${(f.denomination ?? 'projet').replace(/[^\p{L}\p{N}]+/gu, '_')}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg(`${r.files.length} documents Word générés et téléchargés (ZIP). Vérifie les champs « ____ » restant à compléter.`);
    } catch { setGenErr('Connecte-toi à ton espace Sankofa One pour générer les documents.'); } finally { setBusy(false); }
  }
  const T = (k: keyof Form, label: string, area = false, ph = '') => <label className="grid gap-1 text-sm"><span>{label}</span>{area ? <textarea className={field} rows={3} placeholder={ph} value={f[k] ?? ''} onChange={set(k)} /> : <input className={field} type={k === 'date_agc' || k === 'date_signature' ? 'date' : k === 'email' ? 'email' : 'text'} value={f[k] ?? ''} onChange={set(k)} />}</label>;

  return <div className="noir-page min-h-screen bg-background text-foreground">
    <header className="mx-auto flex max-w-5xl items-center justify-between p-4"><Link to="/"><img src={logo} alt="Sankofa One" className="h-12 w-auto" /></Link><Link to="/simulateur" className="text-sm underline">Simule ton entreprise</Link></header>
    <main className="mx-auto grid max-w-5xl gap-6 p-4">
      <section><p className="text-sm text-muted-foreground">Côte d’Ivoire · Ordonnance n° 2024-368 du 12 juin 2024</p><h1 className="text-3xl font-bold">Crée ton association, ton ONG ou ta fondation</h1><p className="mt-2 max-w-3xl">Choisis la nature de ton organisation, remplis le questionnaire : Sankofa vérifie les règles légales et te donne la liste exacte des documents à préparer et des pièces à réunir.</p></section>

      <section className="grid gap-4 rounded-xl border border-border p-4 md:grid-cols-2">
        <label className="grid gap-1 text-sm md:col-span-2"><span>Nature juridique</span><select className={field} value={cat} onChange={e => setCat(e.target.value as OscCategory)}>{Object.entries(OSC_CATEGORIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        {T('denomination', 'Dénomination')}{T('sigle', 'Sigle (facultatif)')}{T('date_agc', 'Date de l’AG constitutive')}{T('lieu_agc', 'Lieu de l’AG constitutive')}
        <div className="md:col-span-2">{T('objet', 'Objet non lucratif', true)}</div>
        {T('adresse_siege', 'Adresse du siège')}{T('adresse_postale', 'Adresse postale')}{T('telephone', 'Téléphone')}{T('email', 'E-mail')}
        {T('fondateurs', 'Fondateurs', true, 'Un nom par ligne')}{T('dirigeants', 'Organe exécutif', true, 'Un par ligne : Nom ; Fonction (2 minimum)')}{T('commissaires', 'Organe de contrôle', true, 'Un nom par ligne')}
        {(cat === 'ong_nationale' || cat === 'representation_etrangere') && T('pays', 'Pays d’intervention', true, 'Un pays par ligne (2 minimum)')}
        {['reseau', 'federation', 'plateforme', 'confederation'].includes(cat) && T('membres', 'Organisations membres', true, 'Une organisation par ligne (5 minimum)')}
        {['culte_exclusif', 'culte_mixte', 'congregation'].includes(cat) && T('autorite', 'Autorité spirituelle')}
        {cat.startsWith('fondation_') && <>{T('dotation', 'Dotation initiale (FCFA)')}<label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} />J’ai obtenu le modèle de statuts approuvé par le ministère (art. 101 et 115).</label></>}
        {T('duree', 'Durée de l’organisation (ex. 99 ans)')}{T('duree_mandat', 'Durée des mandats (ex. 3 ans)')}{T('lieu_signature', 'Lieu de signature')}{T('date_signature', 'Date de signature')}
        <div className="flex flex-wrap gap-2 md:col-span-2"><button className="one-button" onClick={() => setChecked(true)}>Vérifier mon dossier</button><button className="one-button primary" disabled={busy} onClick={() => void generate()}>{busy ? 'Génération…' : 'Générer les documents Word'}</button></div>
        {msg && <p role="status" className="text-sm md:col-span-2">{msg}</p>}{genErr && <p role="alert" className="text-sm text-destructive md:col-span-2">{genErr}</p>}
        {checked && (errors.length ? <ul role="alert" className="grid gap-1 text-sm text-destructive md:col-span-2">{errors.map(x => <li key={x} className="flex gap-2"><AlertTriangle size={16} className="shrink-0" />{x}</li>)}</ul>
          : <p role="status" className="flex gap-2 text-sm md:col-span-2"><CheckCircle2 size={16} />Questionnaire complet : ton dossier peut passer en préparation des documents.</p>)}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-border p-4"><h2 className="mb-2 flex items-center gap-2 font-semibold"><FileText size={18} />Documents préparés par Sankofa ({docs.generate.length})</h2><ul className="grid gap-1 text-sm">{docs.generate.map(d => <li key={d.code}><b>{d.code}</b> · {d.title}</li>)}</ul>{!docs.generate.length && <p className="text-sm">Les statuts de fondation suivent obligatoirement le modèle ministériel.</p>}</div>
        <div className="rounded-xl border border-border p-4"><h2 className="mb-2 flex items-center gap-2 font-semibold"><FolderInput size={18} />Pièces à réunir auprès des autorités ou émetteurs</h2><ul className="grid gap-1 text-sm">{docs.collect.map(d => <li key={d.key}>• {d.title}</li>)}</ul>
          <h3 className="mt-4 font-semibold">Procédure</h3><p className="text-sm">{proc.regime}</p><p className="text-sm">Issue : {proc.outcome}</p></div>
      </section>
      <p className="flex gap-2 rounded-md border border-border bg-muted p-3 text-xs"><AlertTriangle size={16} className="shrink-0" />Documents préparatoires privés, pas les imprimés originaux de la DGAT. Récépissés, légalisations, attestations bancaires et décrets proviennent uniquement des autorités. Les droits de dépôt sont à confirmer dans les décrets d’application publiés. Sources : {OSC_DATA.sources.map((s, i) => <a key={s} href={s} target="_blank" rel="noreferrer" className="underline">{i ? ', ' : ''}[{i + 1}]</a>)}</p>
    </main>
    <SiteFooter />
  </div>;
}
