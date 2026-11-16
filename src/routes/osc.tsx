import { useLangRefresh } from '@/one/useUiLang';
import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { AlertTriangle, Building, Check, CheckCircle2, Church, FileText, FolderInput, Globe2, HeartHandshake, Landmark, Network } from 'lucide-react';
import { generateOscPack } from '@/one/osc.functions';
import { OSC_CATEGORIES, oscCategoryOffered, oscDocuments, oscProcedure, type OscCategory, type OscInput } from '@/one/osc';
import { NATIONAL_LAW, autoActsCountry, oscTemplateAvailable } from '@/one/nationalLaw';
import { OSC_STEPS, oscStepErrors, type OscStep } from '@/one/oscExpress';
import { OSC_DATA } from '@/one/osc.data';
import { L } from '@/one/appI18n';
import { PublicShell, useSignedIn, useUrlCountry } from '@/one/v5/PublicShell';
import { useVisitorPrefs } from '@/one/visitorPrefs';

export const Route = createFileRoute('/osc')({
  head: () => ({ meta: [
    { title: 'Créer une association, ONG ou fondation · Sankofa One' },
    { name: 'description', content: 'Parcours guidé en 4 étapes pour créer ton association ou ton ONG dans les pays de l’OHADA : contrôles automatiques et dossier Word et PDF adapté à ton pays.' },
    { property: 'og:title', content: 'Association, ONG, fondation : ton dossier OSC automatique' },
    { property: 'og:description', content: 'Choisis ton organisation, remplis tes infos et tes membres : Sankofa vérifie et prépare ton dossier.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: OscPage,
});

const ICON: Record<OscCategory, typeof Building> = {
  association: HeartHandshake, ong_nationale: Globe2, representation_etrangere: Globe2, culte_exclusif: Church, culte_mixte: Church, congregation: Church,
  reseau: Network, federation: Network, plateforme: Network, confederation: Network, fondation_rup: Landmark, fondation_entreprise: Building,
};
const HEAD: Record<OscStep, [string, string]> = {
  0: ['Quelle organisation veux-tu créer ?', 'Un seul choix : Sankofa adapte automatiquement les règles et les documents.'],
  1: ['Les informations de ton organisation', 'Son nom, son but et comment la joindre.'],
  2: ['Les membres de ton organisation', 'Écris un nom par ligne. Les règles de composition sont vérifiées automatiquement.'],
  3: ['Ton dossier est prêt à être préparé', 'Vérification automatique, liste des documents et génération en Word et PDF.'],
};

const lines = (s: string) => s.split('\n').map(x => x.trim()).filter(Boolean);
type Key = 'denomination' | 'objet' | 'adresse_siege' | 'adresse_postale' | 'telephone' | 'email' | 'date_agc' | 'fondateurs' | 'dirigeants' | 'commissaires' | 'pays' | 'membres' | 'autorite' | 'dotation' | 'sigle' | 'lieu_agc' | 'lieu_signature' | 'date_signature' | 'duree' | 'duree_mandat';
type Form = Partial<Record<Key, string>>;

function OscPage() {
  useLangRefresh();
  const signedIn = useSignedIn();
  const [step, setStep] = useState<OscStep>(0);
  const [furthest, setFurthest] = useState<OscStep>(0);
  const [cat, setCat] = useState<OscCategory | ''>('');
  const [f, setF] = useState<Form>({});
  const [ok, setOk] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const urlPays = useUrlCountry();
  const visitor = useVisitorPrefs();
  const [pays, setPays] = useState(urlPays && autoActsCountry(urlPays) ? urlPays : visitor.country && autoActsCountry(visitor.country) ? visitor.country : 'CI');
  useEffect(() => { try { const q = new URLSearchParams(window.location.search).get('pays')?.toUpperCase(); const c = q || sessionStorage.getItem('sankofa.country'); if (c && autoActsCountry(c)) setPays(c); } catch { /* ignore */ } }, []);
  const ci = pays === 'CI'; const countryName = NATIONAL_LAW[pays]?.name ?? 'Côte d’Ivoire';
  const set = (k: Key) => (e: { target: { value: string } }) => setF(x => ({ ...x, [k]: e.target.value }));
  const c: OscCategory = cat || 'association';
  const docs = useMemo(() => { const d = oscDocuments(c); return { ...d, generate: d.generate.filter(x => oscTemplateAvailable(x.code, pays)) }; }, [c, pays]);
  const proc = oscProcedure(c, pays);
  const input: OscInput = {
    categorie_osc: (cat || 'invalide') as OscCategory, denomination: f.denomination, objet: f.objet, adresse_siege: f.adresse_siege, adresse_postale: f.adresse_postale, telephone: f.telephone, email: f.email, date_agc: f.date_agc,
    fondateurs: lines(f.fondateurs ?? '').map(nom => ({ nom })), dirigeants: lines(f.dirigeants ?? '').map(l => { const [nom, fonction] = l.split(';').map(x => x.trim()); return fonction ? { nom: nom ?? '', fonction } : { nom: nom ?? '' }; }), commissaires: lines(f.commissaires ?? '').map(nom => ({ nom })),
    pays_intervention: lines(f.pays ?? ''), organisations_membres: lines(f.membres ?? ''), autorite_spirituelle: f.autorite,
    dotation_initiale: f.dotation ? Number(f.dotation.replace(/\s/g, '')) : undefined, modele_officiel_statuts_valide: ok, pays,
  };
  const finalErrors = cat ? oscStepErrors(input, 3) : [];
  const go = (s: OscStep) => { setErrors([]); setStep(s); setFurthest(x => (s > x ? s : x)); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const next = () => { const e = oscStepErrors(input, step); setErrors(e); if (!e.length && step < 3) go((step + 1) as OscStep); };

  const gen = useServerFn(generateOscPack);
  const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  async function generate() {
    setMsg(''); setErrors(finalErrors); if (finalErrors.length || !cat) return;
    setBusy(true);
    try {
      const extra = Object.fromEntries((['sigle', 'lieu_agc', 'lieu_signature', 'date_signature', 'duree', 'duree_mandat'] as const).map(k => [k, f[k]]).filter(([, v]) => v));
      const r = await gen({ data: { ...JSON.parse(JSON.stringify(input)), ...extra } });
      if (!r.ok) { setErrors(r.errors); return; }
      const bin = atob(r.zipBase64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([u8], { type: 'application/zip' })); const a = document.createElement('a'); a.href = url; a.download = `Dossier_OSC_${(f.denomination ?? 'projet').replace(/[^\p{L}\p{N}]+/gu, '_')}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
      setMsg(`${r.files.length} ${L('documents générés en Word modifiable et en PDF, téléchargés dans un fichier ZIP. Complète les champs « ____ » restants avant signature.')}`);
    } catch { setErrors([L('Connecte-toi à ton espace Sankofa One pour générer les documents.')]); } finally { setBusy(false); }
  }

  const T = (k: Key, label: string, opts: { area?: boolean; ph?: string; span?: boolean; type?: string } = {}) => <label className={`c5-field${opts.span ? ' c5-span' : ''}`}>{L(label)}{opts.area
    ? <textarea rows={3} placeholder={opts.ph ? L(opts.ph) : undefined} value={f[k] ?? ''} onChange={set(k)} maxLength={2000} />
    : <input type={opts.type ?? 'text'} placeholder={opts.ph ? L(opts.ph) : undefined} value={f[k] ?? ''} onChange={set(k)} maxLength={500} />}</label>;

  return <PublicShell active="create">
    <section className="c5-express" aria-labelledby="osc-title">
      <p className="c5-eyebrow">{L('Création d’OSC')} · {L(countryName)}{ci ? <> · {L('Ordonnance n° 2024-368')}</> : <> · OHADA</>} · {step + 1}/4</p>
      <h1 id="osc-title" className="c5-headline">{L(HEAD[step][0])}</h1>
      <p className="c5-sub">{L(HEAD[step][1])}</p>
      <ol className="c5-steps c5-express-steps" aria-label={L('Étapes de création de l’OSC')}>{OSC_STEPS.map((s, i) => {
        const state = i === step ? 'now' : i <= furthest ? 'done' : '';
        return <li key={s} className={state} aria-current={i === step ? 'step' : undefined}><button type="button" className={state} disabled={busy || i > furthest} onClick={() => go(i as OscStep)}>{state === 'done' && <Check size={13} />}{L(s)}</button></li>;
      })}</ol>

      {signedIn === false && step === 0 && <p className="c5-note"><a className="c5-link-inline" href="/?mode=signin&next=/osc#acces">{L('Connecte-toi d’abord')}</a> {L('pour recevoir tes documents à la fin du parcours.')}</p>}

      <div className="c5-panel c5-express-card pg-flow">
        {step === 0 && <div className="pg-opts">{(Object.keys(OSC_CATEGORIES) as OscCategory[]).filter(k => oscCategoryOffered(k, pays)).map(k => { const I = ICON[k]; return <button key={k} type="button" className="c5-opt" aria-pressed={cat === k} onClick={() => { setCat(k); setErrors([]); }}><I size={20} /><span>{L(OSC_CATEGORIES[k])}</span></button>; })}</div>}

        {step === 1 && <div className="c5-form">
          {T('denomination', 'Nom de l’organisation')}{T('sigle', 'Sigle (facultatif)')}
          {T('objet', 'But de l’organisation (sans recherche de profit)', { area: true, span: true })}
          {T('adresse_siege', 'Adresse du siège', { ph: 'Commune, quartier, rue et repère' })}{T('adresse_postale', 'Adresse postale', { ph: 'BP…' })}
          {T('telephone', 'Téléphone', { type: 'tel' })}{T('email', 'E-mail', { type: 'email' })}
          {T('date_agc', 'Date de l’assemblée constitutive', { type: 'date' })}{T('lieu_agc', 'Lieu de l’assemblée constitutive')}
        </div>}

        {step === 2 && <div className="c5-form">
          {T('fondateurs', 'Fondateurs', { area: true, ph: 'Un nom par ligne' })}
          {T('dirigeants', 'Bureau / organe exécutif', { area: true, ph: ci ? 'Nom ; Fonction — un par ligne (2 minimum)' : 'Nom ; Fonction — un par ligne' })}
          {T('commissaires', 'Organe de contrôle', { area: true, ph: 'Un nom par ligne' })}
          {(c === 'ong_nationale' || c === 'representation_etrangere') && T('pays', 'Pays d’intervention', { area: true, ph: 'Un pays par ligne (2 minimum)' })}
          {['reseau', 'federation', 'plateforme', 'confederation'].includes(c) && T('membres', 'Organisations membres', { area: true, ph: 'Une organisation par ligne (5 minimum)' })}
          {['culte_exclusif', 'culte_mixte', 'congregation'].includes(c) && T('autorite', 'Autorité spirituelle de rattachement')}
          {c.startsWith('fondation_') && <>{T('dotation', 'Dotation initiale (FCFA)')}<label className="c5-check c5-span"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)} /><span>{L('J’ai obtenu le modèle de statuts approuvé par le ministère (art. 101 et 115).')}</span></label></>}
        </div>}

        {step === 3 && <>
          {finalErrors.length ? <ul role="alert" className="pg-list">{finalErrors.map(x => <li key={x} className="pg-check ko"><AlertTriangle size={16} />{L(x)}</li>)}</ul>
            : <p role="status" className="pg-check ok" style={{ fontWeight: 800 }}><CheckCircle2 size={18} />{ci ? L('Vérification automatique réussie : toutes les règles de l’ordonnance sont respectées.') : L('Vérification automatique réussie.')}</p>}
          <dl className="pg-summary">
            <dt>{L('Organisation')}</dt><dd>{L(OSC_CATEGORIES[c])}</dd>
            <dt>{L('Nom')}</dt><dd>{f.denomination}{f.sigle ? ` · ${f.sigle}` : ''}</dd>
            <dt>{L('Procédure')}</dt><dd>{L(proc.regime)}</dd>
            <dt>{L('À la fin')}</dt><dd>{L(proc.outcome)}</dd>
          </dl>
          <div className="pg-two">
            <div><h3 className="c5-panel-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><FileText size={18} />{L('Documents préparés par Sankofa')} · {docs.generate.length}</h3>
              <ul className="pg-list">{docs.generate.map(x => <li key={x.code}><Check size={15} /><span><b>{x.code}</b> · {x.title}</span></li>)}</ul>
              {!docs.generate.length && <p className="c5-note">{L('Les statuts de fondation suivent obligatoirement le modèle ministériel.')}</p>}</div>
            <div><h3 className="c5-panel-title" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><FolderInput size={18} />{L('Pièces à obtenir auprès des autorités')}</h3>
              <ul className="pg-list">{docs.collect.map(x => <li key={x.key}><Check size={15} /><span>{L(x.title)}</span></li>)}</ul></div>
          </div>
          <details className="c5-more"><summary>{L('Détails des statuts (facultatif)')}</summary><div className="c5-form">
            {T('duree', 'Durée de l’organisation', { ph: 'Ex. 99 ans' })}{T('duree_mandat', 'Durée des mandats', { ph: 'Ex. 3 ans' })}{T('lieu_signature', 'Lieu de signature')}{T('date_signature', 'Date de signature', { type: 'date' })}
          </div></details>
          {msg && <p role="status" className="pg-check ok"><CheckCircle2 size={16} />{msg}</p>}
        </>}

        {errors.length > 0 && step < 3 && <ul role="alert" className="pg-list">{errors.map(x => <li key={x} className="pg-check ko"><AlertTriangle size={16} />{L(x)}</li>)}</ul>}
        {errors.length > 0 && step === 3 && !finalErrors.length && <ul role="alert" className="pg-list">{errors.map(x => <li key={x} className="pg-check ko"><AlertTriangle size={16} />{x}</li>)}</ul>}

        <div className="c5-actions">
          {step < 3 && <button className="c5-btn" disabled={step === 0 && !cat} onClick={next}>{L('Continuer')} →</button>}
          {step === 3 && (signedIn === false
            ? <a className="c5-btn" href="/?mode=signin&next=/osc#acces">{L('Me connecter pour générer mon dossier')} →</a>
            : <button className="c5-btn" disabled={busy || finalErrors.length > 0} onClick={() => void generate()}>{busy ? L('Génération…') : L('Générer mon dossier Word et PDF')} →</button>)}
          {step > 0 && <button className="c5-btn secondary" disabled={busy} onClick={() => go((step - 1) as OscStep)}>{L('Retour')}</button>}
        </div>
      </div>
    </section>

    <p className="c5-note"><AlertTriangle size={14} style={{ display: 'inline', verticalAlign: '-2px' }} /> {ci ? <>{L('Documents préparatoires privés, pas les imprimés originaux de la DGAT. Récépissés, légalisations, attestations bancaires et décrets proviennent uniquement des autorités. Les droits de dépôt sont à confirmer dans les décrets d’application publiés.')} {L('Sources')} : {OSC_DATA.sources.map((s, i) => <a key={s} href={s} target="_blank" rel="noreferrer" className="c5-link-inline">[{i + 1}]</a>)}</> : L('Documents préparatoires privés adaptés à ton pays, pas les imprimés originaux de l’administration. La demande de déclaration, les récépissés et les légalisations proviennent uniquement de l’autorité nationale compétente.')}</p>
  </PublicShell>;
}
