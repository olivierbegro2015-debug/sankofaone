import { useState } from 'react';
import { Check, Circle, Download, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { countryName } from './countries';
import { completeness, dossierChecks, evidenceLabels, FORMALIZATION_STAGES, formalizationStageLabels, stageEstimate, submissionDelay, THIRD_PARTY_NOTE } from './compliance';
import type { Business, DocumentItem, RecordItem } from './types';
import { PartnerLinks } from './PartnerLinks';
import { L, appLang } from './appI18n';
import './lotBTerms';
import { countryPack, NATIONAL_FORMALIZATION } from './countries';
import { NationalRequirements } from './NationalRequirements';
import { regulatedRequirements } from './regulatedActivities';
import { formalizationOffered } from './serviceLevel';
import { AUTHORITY_LABELS, LIBRARY_ROUTES, resolveRoute, templateTitle, type Circuit, type Contribution } from './cepiciLibrary';
import { CEPICI_FORM_LABEL, officialFormsForRoute, privateStemsForRoute } from './cepiciForms';
import { OSC_CATEGORY_BY_FORM, oscDocuments } from './osc';
import { PostCreationSteps } from './PostCreationSteps';

type Props = { business: Business; item: RecordItem; documents: DocumentItem[]; onRefresh: () => void; onContinue?: () => void };
export function FormalizationJourney({ business, item, documents, onContinue }: Props) {
  const links: Record<string, string> = {};
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const checks = dossierChecks(business, item, documents);
  const delay = submissionDelay({ ...item.data, ...links }, business.country);
  const ci = business.country === 'CI';
  const offered = formalizationOffered(business.country);
  const nationalActs = documents.filter(d => d.category === 'Formalisation' && d.name.startsWith('Projet non officiel') && d.name.endsWith('.pdf'));
  async function download(documentId: string) {
    setError(''); setBusy(true);
    try {
      const file = await request<{ name: string; mimeType: string; contentBase64: string }>(`/v2/businesses/${business.id}/documents/${documentId}/download`);
      const bytes = Uint8Array.from(atob(file.contentBase64), character => character.charCodeAt(0));
      const url = URL.createObjectURL(new Blob([bytes], { type: file.mimeType }));
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.name; anchor.click(); URL.revokeObjectURL(url);
    } catch (e) { setError(e instanceof Error ? e.message : L("Document indisponible.")); }
    finally { setBusy(false); }
  }
  return <section className="one-journey" aria-label={`Parcours de ${item.title}`}>
    <h3>Parcours de formalisation · {countryName(business.country)}</h3>
    {(() => { const cur = Math.max(0, FORMALIZATION_STAGES.indexOf(item.status as typeof FORMALIZATION_STAGES[number])); return <div className="one-tracker" aria-label={L("Suivi du dossier")}>
      <ol>{FORMALIZATION_STAGES.map((stage, index) => { const state = index < cur ? 'done' : index === cur ? 'now' : 'next'; return <li key={stage} className={state} aria-current={state === 'now' ? 'step' : undefined}><span className="dot">{state === 'done' ? <Check size={14} /> : index + 1}</span><span className="lbl">{L(formalizationStageLabels[stage] ?? stage)}</span>{state === 'now' && <small>{L("Étape en cours")} · {L(stageEstimate(item.status, item.data, business.country))}</small>}</li>; })}</ol>
      <p className="one-tracker-pct"><b>{Math.round((cur / (FORMALIZATION_STAGES.length - 1)) * 100)} %</b> {cur < FORMALIZATION_STAGES.length - 1 ? <>· {L("Prochaine étape")} : {L(formalizationStageLabels[FORMALIZATION_STAGES[cur + 1] ?? ""] ?? "")}</> : <>· {L("Dossier terminé")}</>}</p>
    </div>; })()}
    <p className="one-journey-note">{L("Contrôles de préparation SANKOFA ONE, non exhaustifs. Le droit OHADA commun ne remplace pas les exigences nationales, sectorielles ou liées à ton situation.")}</p>
    {(() => { const c = completeness(checks); return <p className="one-journey-rate" role="status">{c.needsReview ? L('Aucun point à vérifier automatiquement : ton dossier sera relu par l’équipe.') : <>{L('Points remplis :')} <strong>{c.done} / {c.total}</strong> ({c.pct} %)</>}</p>; })()}
    <ul className="one-journey-checks">{checks.map(check => <li key={check.key}>{check.ok ? <Check size={16} /> : <Circle size={16} />}<span>{check.label}</span></li>)}</ul>
    <p>Monnaie du pays : {countryPack(business.country)?.currency}. Organisme : {NATIONAL_FORMALIZATION[business.country]?.authority}.</p>
    {(() => { const reqs = regulatedRequirements(String(item.data['activity'] ?? business.activity ?? ''), business.country, String(item.data['legalForm'] ?? business.legalForm ?? '')); return reqs.length > 0 && <section className="c5-national-req" aria-label={L('Pièces pour activité réglementée')}>
      <h3 className="c5-panel-title">{L('Pièces pour activité réglementée')}</h3>
      {reqs.map(r => <div key={r.category}><h4>{L(r.label)}</h4>{r.formError && <p className="c5-note" role="alert">{L(r.formError)}</p>}<ul className="c5-reasons">{r.pieces.map(p => <li className="break-words" key={p}>{L(p)}</li>)}</ul></div>)}
    </section>; })()}
    {business.country !== 'CI' && <NationalRequirements country={business.country} lang={appLang()} />}
    {offered ? <div className="one-journey-delay"><p><strong>Délai de dépôt estimé : {delay.label}{delay.indicative ? ' environ' : ''}</strong></p><p>Seule la CNI ou le passeport est obligatoire. Sankofa prépare le reste : dossier prêt en 1 h si tout est fourni, 12 h s’il manque des papiers administratifs, 24 à 72 h s’il manque des papiers personnels et administratifs.</p>{!ci && <p>{L("Les pièces demandées sont celles de la liste officielle de ton pays ; l’organisme national peut en demander d’autres.")}</p>}{delay.indicative && <p>{THIRD_PARTY_NOTE}</p>}{delay.missing.length > 0 && <p>À préparer par Sankofa : {delay.missing.map((key, i) => <span key={key}>{i > 0 && ', '}<a href={`#piece-${key}`}>{evidenceLabels[key]}</a></span>)}.</p>}</div> : <p>Pièces, intitulés officiels et délai à confirmer selon les exigences nationales et la forme juridique. La pièce d’identité permet de démarrer la préparation ; elle ne constitue pas à elle seule un dossier officiel complet.</p>}
    {item.status === 'DRAFT' && onContinue && <div className="c5-actions"><button type="button" className="c5-btn" onClick={onContinue}>{L("Continuer mon dossier express")} →</button></div>}
    {!ci && offered && <section className="one-library-pack" aria-label={L("Pack de création automatique")}>
      <h3>{L("Pack de création automatique")}</h3>
      <p className="one-journey-note">{L("Autorité :")} {NATIONAL_FORMALIZATION[business.country]?.authority}. {L(countryPack(business.country)?.ohada ? "Actes préparés selon le droit OHADA et les textes nationaux du pays." : "Actes préparés selon la loi nationale du pays.")}</p>
      {nationalActs.length > 0 ? <div><h4>{L("Actes préparés par SANKOFA ONE")}</h4><ul>{nationalActs.map(d => <li key={d.id}>{d.name.replace(/^Projet non officiel — /, '').replace(/ — [^—]*\.pdf$/, '')}<Check size={14} /></li>)}</ul></div> : <p className="one-journey-note">{L("Les actes de création de ton pays sont préparés dès que tu demandes le contrôle de ton dossier.")}</p>}
      <p className="one-journey-note">{L("Ce sont des projets à signer, pas des documents officiels : seul l’organisme national délivre l’immatriculation.")}</p>
    </section>}
    {ci && (() => {
      const v = (k: string) => links[k] ?? String(item.data[k] ?? '');
      const form = String(item.data['legalForm'] ?? business.legalForm);
      const routeId = resolveRoute(form, (v('circuit') || 'ssp') as Circuit, (v('contributionType') || 'numeraire') as Contribution);
      const route = routeId ? LIBRARY_ROUTES[routeId] : undefined;
      return <section className="one-library-pack" aria-label={L("Pack de création automatique")}>
        <h3>{L("Pack de création automatique")}</h3>
        {route ? <>
          <p className="one-journey-note">{L("Autorité :")} {AUTHORITY_LABELS[route.authority] ?? route.authority}.</p>
          {(() => {
            const official = officialFormsForRoute(routeId);
            const osc = OSC_CATEGORY_BY_FORM[form];
            const acts = osc ? [] : privateStemsForRoute(routeId, official);
            const done = (label: string) => documents.some(d => d.name.includes(label)) && <Check size={14} />;
            return <>
              {official.length > 0 && <div><h4>{L("Formulaires officiels CEPICI remplis avec ton dossier")}</h4><ul>{official.map(k => <li key={k}>{L(CEPICI_FORM_LABEL[k])}{done(CEPICI_FORM_LABEL[k])}</li>)}</ul></div>}
              {osc && <div><h4>{L("Formulaires OSC remplis avec ton dossier")}</h4><ul>{oscDocuments(osc).generate.map(g => <li key={g.code}>{g.title}{done(g.title)}</li>)}</ul></div>}
              {acts.length > 0 && <div><h4>{L("Actes préparés par SANKOFA ONE")}</h4><ul>{acts.map(stem => <li key={stem}>{templateTitle(stem)}{done(templateTitle(stem))}</li>)}</ul></div>}
            </>;
          })()}
        </> : <p className="one-journey-note">{L("Parcours documentaire à confirmer pour cette forme juridique.")}</p>}
      </section>;
    })()}
    {item.data['reviewNote'] && <p><strong>{L("Revue Legalis Africa :")}</strong> {item.data['reviewNote']}</p>}
    {item.data['nationalSource'] && <p><strong>{L("Source nationale examinée :")}</strong> {item.data['nationalSource']}</p>}
    {item.data['depositReference'] ? <p><strong>{L("Dépôt effectué :")}</strong> {item.data['depositReference']} · {item.data['depositAuthority']} · {item.data['depositDate']}</p> : <p className="one-journey-note"><LockKeyhole size={16} />{L("Dépôt par un canal habilité, après vérification du mandat et validation du dossier.")}</p>}
    {item.data['officialReference'] ? <><p><strong>{L("Référence de la preuve externe :")}</strong> {item.data['officialReference']} · {item.data['officialDate']}</p><p>Vérification : {item.data['officialRecordedBy']} · {item.data['officialVerificationNote']}</p><p className="one-journey-note">{L("Cette trace atteste du contrôle effectué par l’équipe, pas d’une certification automatique ni d’une réponse directe du registre.")}</p><Button variant="outline" disabled={busy} onClick={() => void download(String(item.data['officialDocumentId']))}><Download />{L("Télécharger la preuve conservée")}</Button></> : <p className="one-journey-note">{L("La preuve émise par l’administration devra être conservée au coffre puis contrôlée auprès de l’émetteur.")}</p>}
    {business.country === 'CI' && <PartnerLinks />}
    {business.country === 'CI' && item.status === 'OFFICIAL_PROOF_RECORDED' && <PostCreationSteps record={item} businessId={business.id} />}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </section>;
}