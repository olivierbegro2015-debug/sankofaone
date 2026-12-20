import '@/one/legalPagesTerms';
import { OHADA_STATES } from '@/one/legalStructures';
import '@/one/v5/homeSectionsTerms';
import { useLangRefresh } from '@/one/useUiLang';
import { createFileRoute } from '@tanstack/react-router';
import { loginHref } from '@/one/loginLink';
import { useEffect, useState } from 'react';
import { AlertTriangle, BadgeCheck, Download, FlaskConical, Banknote, Briefcase, Plane, Users, Calculator, Check, CheckCircle2, Clock3, FileSignature, Gavel, Landmark, Mail, MessageCircle, Scale, ShieldCheck, Store, XCircle, Code, Cpu, KeyRound, Wallet } from 'lucide-react';
import { COMPANY } from '@/one/legal';
import { countryName, countryPack } from '@/one/countries';
import { request } from '@/one/api';
import { L } from '@/one/appI18n';
import { CI_ONLY_PROFESSIONS, PARTNER_STEPS, PUBLIC_DESK_PROFESSIONS, TECH_PROFESSIONS, PROFESSION_LABELS, partnerDraftErrors, professionTitle, registrationHintFor, type PartnerDraft } from '@/one/partnerProfessions';
import '@/one/techPartnerTerms';
import { PublicShell, usePublicCountry, useSignedIn } from '@/one/v5/PublicShell';
import { CountrySearchSelect } from '@/one/CountrySearchSelect';
import { clearRememberedNext } from '@/one/nextPath';
import '@/one/v5/digitalTerms';
import '@/one/testModeTerms';
import { YouthCardPath } from '@/one/YouthCardPath';

export const Route = createFileRoute('/partenaires')({
  head: () => ({ meta: [
    { title: 'Partenaires · SANKOFA ONE' },
    { name: 'description', content: 'Notaires, avocats, experts-comptables, banques, fintechs, éditeurs de logiciels, agences de voyages, FENACCI, UCCI, courtiers et marketplaces : rejoins SANKOFA ONE en 5 étapes guidées.' },
    { property: 'og:title', content: 'Deviens partenaire de SANKOFA ONE' },
    { property: 'og:description', content: 'Parcours partenaire guidé : compte, profession, cabinet, envoi, vérification par Legalis Africa.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
  ] }),
  component: Partners,
});

const PROFILES = [
  { key: 'notaire', icon: FileSignature, role: 'Actes authentiques', text: 'Statuts notariés, déclarations de souscription et de versement, cessions de parts : reçois des dossiers déjà préparés.' },
  { key: 'avocat', icon: Scale, role: 'Conseil et contentieux', text: 'Forme juridique, pactes d’associés, contrats commerciaux : propose tes services aux entrepreneurs suivis.' },
  { key: 'conseiller_juridique', icon: Briefcase, role: 'Formalités et conformité', text: 'Créations et modifications d’entreprises avec les modèles et contrôles SANKOFA ONE.' },
  { key: 'cabinet_juridique_fiscal_comptable', icon: Briefcase, role: 'Droit, fiscalité et comptabilité', text: 'Création d’entreprise, conseil juridique et fiscal, tenue comptable : accompagne tes clients de la création à la gestion avec SANKOFA ONE.' },
  { key: 'commissaire_justice', icon: Gavel, role: 'Constats et significations', text: 'Constats, significations et recouvrement à partir de pièces centralisées et horodatées.' },
  { key: 'expert_comptable', icon: Calculator, role: 'Comptabilité et fiscalité', text: 'Tenue comptable, déclarations fiscales et sociales : factures et échéances de tes clients au même endroit.' },
  { key: 'cabinet_gestion', icon: Landmark, role: 'Gestion des TPE et PME', text: 'Accompagne la gestion courante des petites entreprises avec leur tableau de bord.' },
  { key: 'marketplace', icon: Store, role: 'Points de vente', text: 'Offre aux entreprises créées un lieu pour vendre leurs produits et services.' },
  { key: 'courtier_assurance', icon: ShieldCheck, role: 'Protection de l’activité', text: 'Responsabilité civile, multirisque, santé : des garanties dès la création.' },
  { key: 'banque', icon: Banknote, role: 'Comptes et financement', text: 'Ouverture de compte, dépôt du capital et financement : reçois, avec l’accord de l’entrepreneur, un dossier d’entreprise déjà constitué.' },
  { key: 'agence_voyage', icon: Plane, role: 'Billets pour les missions', text: 'Reçois les demandes de billets d’avion des entreprises de ton pays, envoie ton devis et indique la référence du billet émis.' },
  { key: 'carte_jeunes', icon: BadgeCheck, role: 'Programme Carte Jeunes CIV', text: 'Agent habilité Business Pro : vérifie la Carte Jeune des entrepreneurs pour leur ouvrir les avantages SANKOFA ONE.' },
  { key: 'fenacci', icon: Users, role: 'Organisation des acteurs du commerce', text: 'Accompagne les commerçants membres de la FENACCI vers la formalisation et la gestion de leur entreprise.' },
  { key: 'ucci', icon: Users, role: 'Union des commerçants', text: 'Accompagne les commerçants membres de l’UCCI vers la formalisation et la gestion de leur entreprise.' },
  { key: 'gude_pme', icon: Landmark, role: 'Guichet numérique', text: 'Formalise et préformalise les entrepreneurs et le secteur informel avec le guichet numérique SANKOFA ONE.' },
  { key: 'cepici', icon: Landmark, role: 'Guichet numérique', text: 'Guichet unique de création d’entreprise : formalise et préformalise les entrepreneurs avec le guichet numérique SANKOFA ONE.' },
  { key: 'agence_pme', icon: Landmark, role: 'Guichet numérique', text: 'Agence de formalisation ou de développement des PME : formalise et préformalise les entrepreneurs avec le guichet numérique de ton pays.' },
  { key: 'administration', icon: Landmark, role: 'Guichet numérique de l’État', text: 'Offre aux habitants de ton pays la création d’entreprise en ligne : SANKOFA ONE reçoit les dossiers, ton administration les valide et délivre les documents officiels.' },
  { key: 'editeur_logiciel', icon: Code, role: 'Logiciels et applications', text: 'Propose aux entreprises suivies tes logiciels de gestion, de caisse ou de facturation, avec leur accord.' },
  { key: 'services_numeriques', icon: Cpu, role: 'Services numériques', text: 'Sites internet, informatique, hébergement et maintenance : accompagne les entreprises dans leur passage au numérique.' },
  { key: 'prestataire_confiance', icon: KeyRound, role: 'Signature électronique', text: 'Signature électronique, cachet et horodatage : propose tes services de confiance sous ton propre agrément.' },
  { key: 'fintech', icon: Wallet, role: 'Paiement mobile et monnaie électronique', text: 'Encaissement, paiement mobile et monnaie électronique : propose tes solutions agréées aux entreprises de ton pays.' },
] as const;

/** Partner categories. Public administrations and formalization agencies are not partners: they join through the digital desk. */
const familiesFor = (country: string): { title: string; keys: string[] }[] => [
  // FENACCI and UCCI are Ivorian organisations: listed on the Côte d'Ivoire page only.
  { title: 'Institutionnel', keys: country.toUpperCase() === 'CI' ? ['fenacci', 'ucci', 'carte_jeunes'] : [] },
  { title: 'Juridique', keys: ['notaire', 'avocat', 'conseiller_juridique', 'cabinet_juridique_fiscal_comptable', 'commissaire_justice'] },
  { title: 'Comptable', keys: ['expert_comptable', 'cabinet_gestion'] },
  { title: 'Financier', keys: ['banque', 'courtier_assurance'] },
  { title: 'Commercial', keys: ['marketplace', 'agence_voyage'] },
  { title: 'Technologique', keys: TECH_PROFESSIONS },
].filter(f => f.keys.length > 0);
/** Profession title for a country, with the licensing authority for regulated technology activities (BCEAO, COBAC, ARTCI…). */
const titleFor = (k: string, c: string) => professionTitle(k, c, countryPack(c)?.currency, L);
const SHORT: Partial<Record<string, string>> = { fenacci: 'FENACCI', ucci: 'UCCI', gude_pme: 'GUDE-PME', cepici: 'CEPICI', administration: 'Administration publique' };

const BENEFIT_DOCS = 'Les modèles d’actes et les pièces centralisés dans un espace sécurisé';
const BENEFIT_DOCS_OHADA = 'Les modèles d’actes conformes aux Actes uniformes OHADA et les pièces centralisés dans un espace sécurisé';
const BENEFITS = [
  'Des dossiers clients préparés et vérifiés avant de t’arriver',
  'Les modèles d’actes et les pièces centralisés dans un espace sécurisé',
  'Un suivi en temps réel de chaque étape, avec traces horodatées',
  'Une visibilité auprès des entrepreneurs de 54 pays africains',
];

// Former storage key of the preset profession: removed so an old choice can no longer hijack « Partenaires ».
const LEGACY_PRESET_KEY = 'sankofa.partnerProfession';

type TestRun = { saved: false; contract: { title: string; lang: string; basis: string; version: string }; file: { contentBase64: string; mimeType: string; name: string } };

type Application = (PartnerDraft & { message: string | null; status: 'PENDING' | 'APPROVED' | 'REJECTED'; reviewNote: string | null }) | null;

function Partners() {
  useLangRefresh();
  const country = usePublicCountry();
  const signedIn = useSignedIn();
  const [app, setApp] = useState<Application | undefined>(undefined);
  const [step, setStep] = useState(1);
  const [d, setD] = useState<PartnerDraft>({ profession: '', organization: '', country: 'CI', registrationNumber: '', phone: '', message: '' });
  const [certified, setCertified] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  useEffect(() => { setD(x => x.organization || CI_ONLY_PROFESSIONS.includes(x.profession) ? x : { ...x, country }); }, [country]);
  // « Proposer une convention » from /guichet-numerique opens the flow with the profession already chosen.
  // The choice comes only from the address; it survives sign-up through the ?next= return address.
  const [preset, setPreset] = useState('');
  // Test mode (?test=1, Legalis Africa team only, checked by the server): same steps, nothing is saved.
  const [testMode, setTestMode] = useState(false);
  const [testRun, setTestRun] = useState<TestRun | null>(null);
  // Back from the account-creation test (?compte=1): the account step counts as done.
  const [accountTested, setAccountTested] = useState(false);
  // « Parcours Carte Jeunes » : opened directly by /partenaires?carte=1 (return address after sign-in).
  const [youthOpen, setYouthOpen] = useState(false);
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    setTestMode(qs.get('test') === '1');
    setAccountTested(qs.get('compte') === '1');
    setYouthOpen(qs.get('carte') === '1');
    const p = qs.get('profession');
    try { localStorage.removeItem(LEGACY_PRESET_KEY); } catch { /* storage unavailable */ }
    if (p && PROFESSION_LABELS[p]) { const v = p; setPreset(v); setD(x => x.profession ? x : { ...x, profession: v, country: CI_ONLY_PROFESSIONS.includes(v) ? 'CI' : x.country }); }
  }, []);
  useEffect(() => {
    if (!signedIn) { if (signedIn === false) setApp(null); setStep(0); return; }
    clearRememberedNext();
    // An agency arriving from its country's digital desk skips the profession choice.
    const first = () => (d.profession && preset === d.profession ? 2 : 1);
    // In test mode an existing application is ignored and never touched.
    if (testMode) { setApp(null); setStep(accountTested ? first() : 0); return; }
    // A slower earlier answer must not overwrite a later state (e.g. the test mode read from the address).
    let live = true;
    request<Application>('/v2/partner/me').then(a => { if (!live) return; setApp(a); setStep(a ? 4 : first()); }).catch(() => { if (!live) return; setApp(null); setStep(first()); });
    return () => { live = false; };
  }, [signedIn, preset, testMode, accountTested]);
  const set = (k: keyof PartnerDraft) => (e: { target: { value: string } }) => setD(x => ({ ...x, [k]: e.target.value }));
  const next = (kind: 'profession' | 'cabinet') => { const e = partnerDraftErrors(d, kind); setErrors(e); if (!e.length) setStep(s => s + 1); };
  async function send() {
    const e = partnerDraftErrors(d, 'envoi', certified); setErrors(e); if (e.length) return;
    setBusy(true);
    if (testMode) {
      try { setTestRun(await request<TestRun>('/v2/partner/apply-test', { method: 'POST', body: JSON.stringify(d) })); setStep(4); }
      catch (err) { setErrors([err instanceof Error ? err.message : 'Test impossible.']); }
      finally { setBusy(false); }
      return;
    }
    try { setApp(await request<Application>('/v2/partner/apply', { method: 'POST', body: JSON.stringify(d) })); setStep(4); window.location.assign('/?espace=1#partner'); }
    catch (err) { setErrors([err instanceof Error ? err.message : 'Envoi impossible.']); }
    finally { setBusy(false); }
  }
  function downloadTest() {
    if (!testRun) return;
    const bin = atob(testRun.file.contentBase64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: testRun.file.mimeType })); const a = document.createElement('a'); a.href = url; a.download = testRun.file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  function restartTest() { setTestRun(null); setCertified(false); setErrors([]); setD(x => ({ ...x, organization: '', registrationNumber: '', phone: '', message: '' })); setStep(preset && preset === d.profession ? 2 : 1); }
  // Return address after sign-up or sign-in, keeping the agency choice (and the test mode is never carried over).
  const back = encodeURIComponent(preset ? `/partenaires?profession=${preset}&pays=${(CI_ONLY_PROFESSIONS.includes(preset) ? 'CI' : country).toLowerCase()}` : '/partenaires');
  const mail = `mailto:${COMPANY.email}?subject=${encodeURIComponent('Candidature partenaire SANKOFA ONE')}`;

  // An agency arriving from its country's digital desk gets a short, focused page.
  const agencyFlow = PUBLIC_DESK_PROFESSIONS.includes(preset);
  return <PublicShell active={agencyFlow ? 'digital' : 'partners'}>
    <section className="pg-hero">
      {agencyFlow ? <>
        <a className="dd-back" href={`/guichet-numerique?pays=${(CI_ONLY_PROFESSIONS.includes(preset) ? 'CI' : country).toLowerCase()}`}>← {L('Guichet numérique')}</a>
        <p className="c5-eyebrow">{L('Guichet numérique')} · {countryName(CI_ONLY_PROFESSIONS.includes(preset) ? 'CI' : country)}</p>
        <h1>{preset === 'gude_pme' ? <>{L('Le GUDE-PME ouvre son espace')}</> : preset === 'cepici' ? <>{L('Le CEPICI ouvre son espace')}</> : preset === 'administration' ? <>{L('Mon administration ouvre son espace')}</> : <>{L('Mon agence ouvre son espace')}</>}</h1>
        <p>{preset === 'administration' ? L('Ton compte, ton administration, puis la vérification par Legalis Africa. Ensuite, tu reçois les dossiers.') : L('Ton compte, ton agence, puis la vérification par Legalis Africa. Ensuite, tu inscris les entrepreneurs.')}</p>
      </> : <>
      <p className="c5-eyebrow">{L('Réseau de partenaires')}</p>
      <h1>{L('Deviens')} <em>{L('partenaire')}</em> {L('de SANKOFA ONE')}</h1>
      <p>{L('Un parcours réservé aux professionnels, distinct de celui des clients : ton compte, ta profession, ton cabinet, puis la vérification de ton agrément par Legalis Africa.')}</p>
      </>}
      <div className="v31-hero-actions"><a href={mail} className="v31-cta secondary"><Mail size={18} />{L('Nous écrire')}</a><a href={COMPANY.whatsapp} target="_blank" rel="noreferrer" className="v31-cta secondary"><MessageCircle size={18} />WhatsApp</a></div>
    </section>

    {!agencyFlow && !testMode && (country.toUpperCase() === 'CI' || youthOpen) && <YouthCardPath signedIn={signedIn} startOpen={youthOpen} />}

    <section className="c5-express" aria-labelledby="pt-flow">
      <p className="c5-eyebrow">{L('Parcours partenaire')} · {Math.min(step, 4) + 1}/5</p>
      <h2 id="pt-flow" className="c5-panel-title">{L(PARTNER_STEPS[Math.min(step, 4)]!)}</h2>
      <ol className="c5-steps c5-steps-5 c5-express-steps" aria-label={L('Étapes du parcours partenaire')}>{PARTNER_STEPS.map((s, i) => {
        const state = i === step ? 'now' : i < step ? 'done' : '';
        return <li key={s} className={state} aria-current={i === step ? 'step' : undefined}><button type="button" className={state} disabled={busy || !(i >= 1 && i <= 3 && signedIn && !app && i <= step)} onClick={() => { setErrors([]); setStep(i); }}>{state === 'done' && <Check size={13} />}{L(s)}</button></li>;
      })}</ol>

      <div className="c5-panel c5-express-card pg-flow">
        {testMode && accountTested && step > 0 && step < 4 && <p className="c5-note ok">{L('Le compte de test est prêt : continue avec ton agence.')}</p>}
        {testMode && <p className="pg-test" role="status"><FlaskConical size={18} aria-hidden /><span><strong>{L('Mode test')}</strong> · {L('Rien n’est enregistré : aucune candidature, aucune convention, aucun message.')}</span></p>}
        {signedIn === undefined || (signedIn && app === undefined) ? <p className="c5-note">{L('Chargement…')}</p>

        : step === 0 && testMode && signedIn ? <>
          <p className="c5-note">{L('Commence par la création du compte, comme une vraie agence.')}</p>
          <div className="c5-actions"><a className="c5-btn" href={`/pays/${(CI_ONLY_PROFESSIONS.includes(preset) ? 'CI' : country).toLowerCase()}?mode=signup&test=1&next=${back}`}>{L('Tester la création du compte')} →</a><button type="button" className="c5-btn secondary" onClick={() => setStep(preset && preset === d.profession ? 2 : 1)}>{L('Passer cette étape')}</button></div>
        </>

        : step === 0 ? <>
          <p className="c5-note">{L('Ton accès partenaire est rattaché à ton compte personnel SANKOFA ONE. Crée-le ou connecte-toi : tu reviens ensuite directement ici.')}</p>
          <div className="c5-actions"><a className="c5-btn" href={loginHref(CI_ONLY_PROFESSIONS.includes(preset) ? 'CI' : country, 'signup', { next: decodeURIComponent(back) })}>{L('Créer mon compte partenaire')} →</a><a className="c5-btn secondary" href={loginHref(CI_ONLY_PROFESSIONS.includes(preset) ? 'CI' : country, 'signin', { next: decodeURIComponent(back) })}>{L('J’ai déjà un compte')}</a></div>
        </>

        : step === 1 ? <>
          <p className="c5-note">{L('Choisis ta profession.')}</p>
          <div className="pg-opts">{PUBLIC_DESK_PROFESSIONS.includes(d.profession) && <button type="button" className="c5-opt" aria-pressed><Landmark size={20} /><span>{L(PROFESSION_LABELS[d.profession]!)}<small>{L('Guichet numérique')}</small></span></button>}{PROFILES.filter(p => !PUBLIC_DESK_PROFESSIONS.includes(p.key)).map(p => <button key={p.key} type="button" className="c5-opt" aria-pressed={d.profession === p.key} onClick={() => { setD(x => ({ ...x, profession: p.key })); setErrors([]); }}><p.icon size={20} /><span>{titleFor(p.key, d.country || country)}<small>{L(p.role)}</small></span></button>)}</div>
          <Errors list={errors} />
          <div className="c5-actions"><button className="c5-btn" onClick={() => next('profession')}>{L('Continuer')} →</button></div>
        </>

        : step === 2 ? <>
          {preset === d.profession && <p className="c5-note"><strong>{d.profession ? titleFor(d.profession, d.country || country) : ''}</strong> · <button type="button" className="c5-linkbtn" onClick={() => { setPreset(''); setStep(1); }}>{L('Changer')}</button></p>}
          <div className="c5-form">
            <label className="c5-field">{L(preset === 'administration' ? 'Nom de l’administration' : agencyFlow ? 'Nom de l’agence' : 'Cabinet ou entreprise')}<input value={d.organization} onChange={set('organization')} maxLength={160} required /></label>
            {CI_ONLY_PROFESSIONS.includes(d.profession) ? <p className="c5-field">{L('Pays d’exercice')}<strong>{countryName('CI')}</strong></p> : <label className="c5-field">{L('Pays d’exercice')}<CountrySearchSelect kind="operating" label={L('Pays d’exercice')} value={d.country} onChange={c => setD(x => ({ ...x, country: c }))} /></label>}
            <label className="c5-field">{registrationHintFor(d.profession, d.country || country, Boolean(countryPack(d.country || country)?.ohada), countryPack(d.country || country)?.currency, L)}<input value={d.registrationNumber} onChange={set('registrationNumber')} maxLength={80} required /></label>
            <label className="c5-field">{L('Téléphone')}<input type="tel" value={d.phone} onChange={set('phone')} maxLength={30} required autoComplete="tel" /></label>
            <label className="c5-field c5-span">{L('Message (facultatif)')}<textarea rows={3} maxLength={1000} value={d.message} onChange={set('message')} /></label>
          </div>
          <Errors list={errors} />
          <div className="c5-actions"><button className="c5-btn" onClick={() => next('cabinet')}>{L('Continuer')} →</button><button className="c5-btn secondary" onClick={() => setStep(1)}>{L('Retour')}</button></div>
        </>

        : step === 3 ? <>
          <dl className="pg-summary">
            <dt>{L('Profession')}</dt><dd>{d.profession ? titleFor(d.profession, d.country) : '—'}</dd>
            <dt>{L('Cabinet')}</dt><dd>{d.organization}</dd>
            <dt>{L('Pays')}</dt><dd>{countryName(d.country)}</dd>
            <dt>{L('N° d’agrément')}</dt><dd>{d.registrationNumber}</dd>
            <dt>{L('Téléphone')}</dt><dd>{d.phone}</dd>
          </dl>
          <label className="c5-check"><input type="checkbox" checked={certified} onChange={e => setCertified(e.target.checked)} /><span>{L('Je certifie l’exactitude de ces informations et j’accepte que Legalis Africa vérifie mon inscription à l’ordre ou mon agrément avant toute activation.')}</span></label>
          <Errors list={errors} />
          <div className="c5-actions"><button className="c5-btn" disabled={busy} onClick={() => void send()}>{busy ? L('Envoi…') : testMode ? L('Tester l’envoi') : L('Envoyer ma candidature')} →</button><button className="c5-btn secondary" onClick={() => setStep(2)}>{L('Retour')}</button></div>
        </>

        : testRun ? <>
          <p className="pg-check ok" style={{ fontSize: 16, fontWeight: 800 }}><BadgeCheck size={22} />{L('Test réussi : la candidature serait acceptée')}</p>
          <ul className="pg-list">
            <li className="pg-check ok"><Check size={16} />{L('Toutes les vérifications du serveur passent')}</li>
            <li className="pg-check ok"><Check size={16} />{L('La convention est produite')} · {testRun.contract.title}</li>
            <li className="pg-check ok"><Check size={16} />{L('Rien n’a été enregistré')}</li>
          </ul>
          <p className="c5-note">{L('Pour une vraie agence, la suite est : signature de la convention, vérification par Legalis Africa, puis « Mes entrepreneurs ».')}</p>
          <div className="c5-actions"><button className="c5-btn" onClick={downloadTest}><Download size={18} />{L('Voir la convention de test')}</button><button className="c5-btn secondary" onClick={restartTest}>{L('Refaire le test')}</button></div>
        </>

        : app ? <>
          <p className="pg-check ok" style={{ fontSize: 16, fontWeight: 800 }}>{app.status === 'APPROVED' ? <BadgeCheck size={22} /> : app.status === 'PENDING' ? <Clock3 size={22} /> : <XCircle size={22} />}
            {app.status === 'APPROVED' ? L('Accès partenaire actif') : app.status === 'PENDING' ? L('Candidature en cours de vérification') : L('Candidature non retenue')}</p>
          <p className="c5-note">{titleFor(app.profession, app.country)} · {app.organization} · {countryName(app.country)}</p>
          <p className="c5-note">{app.status === 'APPROVED' ? L('Retrouve tes clients, rendez-vous et prestations dans ton espace partenaire, depuis « Partenaires » dans le menu.') : app.status === 'PENDING' ? L('Legalis Africa vérifie ton inscription à l’ordre ou ton agrément. Tu es activé dès la validation, puis une convention fixe ton rôle et la confidentialité.') : (app.reviewNote || L('Contacte Legalis Africa pour en savoir plus.'))}</p>
          <div className="c5-actions"><a className="c5-btn" href="/?espace=1#partner">{L('Ouvrir mon espace partenaire')} →</a>{app.status !== 'APPROVED' && <button className="c5-btn secondary" onClick={() => { setD({ profession: app.profession, organization: app.organization, country: app.country, registrationNumber: app.registrationNumber, phone: app.phone, message: app.message ?? '' }); setCertified(false); setApp(null); setStep(1); }}>{L('Modifier ma candidature')}</button>}</div>
        </> : null}
      </div>
    </section>

    {!agencyFlow && <>
    <h2 className="c5-section-title">{L('Les professionnels que nous accueillons')}</h2>
    <div className="pg-families">{familiesFor(country).map(f => <section key={f.title} className="pg-family" aria-labelledby={`pg-f-${f.keys[0]}`}>
      <h3 id={`pg-f-${f.keys[0]}`}>{L(f.title)}</h3>
      <ul>{f.keys.map(k => { const p = PROFILES.find(x => x.key === k)!; return <li key={k} title={L(p.text)}>
        <span className="pg-ico" aria-hidden><p.icon size={17} /></span>
        <span className="pg-txt"><strong>{SHORT[k] ?? titleFor(k, country)}</strong><small>{L(p.role)}</small></span>
      </li>; })}</ul>
    </section>)}</div>

    <section className="c5-panel">
      <h2 className="c5-panel-title">{L('Ce que tu y gagnes')}</h2>
      <ul className="pg-list">{BENEFITS.map(b0 => { const b = b0 === BENEFIT_DOCS && OHADA_STATES.includes(country) ? BENEFIT_DOCS_OHADA : b0; return <li key={b}><CheckCircle2 size={18} aria-hidden />{L(b)}</li>; })}</ul>
    </section>
    </>}
  </PublicShell>;
}

function Errors({ list }: { list: string[] }) {
  if (!list.length) return null;
  return <ul role="alert" className="pg-list">{list.map(x => <li key={x} className="pg-check ko"><AlertTriangle size={16} />{L(x)}</li>)}</ul>;
}
