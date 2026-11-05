import { useState } from 'react';
import { Check, Circle, Download, ExternalLink, LockKeyhole, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from './api';
import { countryName } from './countries';
import { dossierChecks, EVIDENCE_FIELDS, evidenceLabels, FORMALIZATION_STAGES, formalizationStageLabels, submissionDelay } from './compliance';
import type { Business, DocumentItem, RecordItem } from './types';
import { PartnerLinks } from './PartnerLinks';
import { DOMICILIATION_DURATIONS, EDFE_URL } from './simulator';
import { IdentityScan } from './IdentityScan';
import { L } from './appI18n';
import { countryPack, NATIONAL_FORMALIZATION } from './countries';
import { NationalRequirements } from './NationalRequirements';
import { AUTHORITY_LABELS, CEPICI_OFFICIAL, LIBRARY_ROUTES, resolveRoute, templateTitle, type Circuit, type Contribution } from './cepiciLibrary';

type Props = { business: Business; item: RecordItem; documents: DocumentItem[]; onRefresh: () => void };
export function FormalizationJourney({ business, item, documents, onRefresh }: Props) {
  const [links, setLinks] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const checks = dossierChecks(business, item, documents);
  const delay = submissionDelay({ ...item.data, ...links });
  async function save() {
    setBusy(true); setError(''); setNotice('');
    try {
      await request(`/v2/businesses/${business.id}/formalizations/${item.id}`, { method: 'PATCH', body: JSON.stringify({ data: links }) });
      setLinks({}); setNotice('Pièces rattachées au dossier.'); onRefresh();
    } catch (e) { setError(e instanceof Error ? e.message : L("Enregistrement impossible.")); }
    finally { setBusy(false); }
  }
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
      <ol>{FORMALIZATION_STAGES.map((stage, index) => { const state = index < cur ? 'done' : index === cur ? 'now' : 'next'; return <li key={stage} className={state} aria-current={state === 'now' ? 'step' : undefined}><span className="dot">{state === 'done' ? <Check size={14} /> : index + 1}</span><span className="lbl">{L(formalizationStageLabels[stage] ?? stage)}</span>{state === 'now' && <small>{L("Étape en cours")}</small>}</li>; })}</ol>
      <p className="one-tracker-pct"><b>{Math.round((cur / (FORMALIZATION_STAGES.length - 1)) * 100)} %</b> {cur < FORMALIZATION_STAGES.length - 1 ? <>· {L("Prochaine étape")} : {L(formalizationStageLabels[FORMALIZATION_STAGES[cur + 1] ?? ""] ?? "")}</> : <>· {L("Dossier terminé")}</>}</p>
    </div>; })()}
    <p className="one-journey-note">{L("Contrôles de préparation Sankofa One, non exhaustifs. Le droit OHADA commun ne remplace pas les exigences nationales, sectorielles ou liées à ton situation.")}</p>
    <ul className="one-journey-checks">{checks.map(check => <li key={check.key}>{check.ok ? <Check size={16} /> : <Circle size={16} />}<span>{check.label}</span></li>)}</ul>
    <p>Monnaie du pays : {countryPack(business.country)?.currency}. Organisme : {NATIONAL_FORMALIZATION[business.country]?.authority}.</p>
    {business.country !== 'CI' && <NationalRequirements country={business.country} lang="fr" />}
    {business.country === 'CI' ? <div className="one-journey-delay"><p><strong>Délai de dépôt estimé : {delay.label}</strong></p><p>Seule la CNI ou le passeport est obligatoire. Sankofa prépare le reste : 12 h si tout est fourni, 1 jour s’il manque des pièces non personnelles, 3 jours s’il manque des pièces personnelles.</p>{delay.missing.length > 0 && <p>À préparer par Sankofa : {delay.missing.map((key, i) => <span key={key}>{i > 0 && ', '}<a href={`#piece-${key}`}>{evidenceLabels[key]}</a></span>)}.</p>}</div> : <p>Pièces, intitulés officiels et délai à confirmer selon les exigences nationales et la forme juridique. La pièce d’identité permet de démarrer la préparation ; elle ne constitue pas à elle seule un dossier officiel complet.</p>}
    {item.status === 'DRAFT' && (item.data['idNumber'] ? <p><Check size={16} /> Pièce lue : {String(item.data['idSurname'] ?? '')} {String(item.data['idGivenNames'] ?? '')} · n° {String(item.data['idNumber'])}</p> : <IdentityScan businessId={business.id} recordId={item.id} onDone={onRefresh} />)}
    {item.status === 'DRAFT' && <><div className="one-journey-fields">{EVIDENCE_FIELDS.filter(key => business.country !== 'CI' ? key === 'identityDocumentId' : key !== 'constitutionDocumentId' || item.data['legalForm'] !== 'EI').map(key => <label key={key} id={`piece-${key}`}>{evidenceLabels[key]}<select value={links[key] ?? String(item.data[key] ?? '')} onChange={e => setLinks(previous => ({ ...previous, [key]: e.target.value }))}><option value="">{L("Choisir une pièce du coffre")}</option>{documents.filter(document => document.category !== 'Formalisation').map(document => <option key={document.id} value={document.id}>{document.name}</option>)}</select></label>)}</div><Button variant="outline" disabled={busy || !Object.keys(links).length} onClick={() => void save()}><Save />{L("Enregistrer pièces et options")}</Button></>}
    {item.status === 'DRAFT' && business.country === 'CI' && <div className="one-journey-fields">
      <label>Option domiciliation d’entreprise (25 000 FCFA / mois)<select value={links['domiciliationMonths'] ?? String(item.data['domiciliationMonths'] ?? '')} onChange={e => setLinks(p => ({ ...p, domiciliationMonths: e.target.value }))}><option value="">Pas de domiciliation (j’ai mon local)</option>{DOMICILIATION_DURATIONS.map(m => <option key={m} value={String(m)}>{m} mois · {(25000 * m).toLocaleString('fr-FR')} FCFA</option>)}</select></label>
      <label>Option Déclaration fiscale d’existence (DFE) · 25 000 FCFA<select value={links['dfeRequested'] ?? String(item.data['dfeRequested'] ?? '')} onChange={e => setLinks(p => ({ ...p, dfeRequested: e.target.value }))}><option value="">{L("Je la ferai moi-même")}</option><option value="oui">{L("Oui, à préparer par Sankofa")}</option></select></label>
      <label>Option code import-export · 30 000 FCFA<select value={links['importExportRequested'] ?? String(item.data['importExportRequested'] ?? '')} onChange={e => setLinks(p => ({ ...p, importExportRequested: e.target.value }))}><option value="">{L("Je le ferai moi-même")}</option><option value="oui">{L("Oui, à préparer par Sankofa")}</option></select></label>
      <a className="one-edfe-point" href={EDFE_URL} target="_blank" rel="noopener noreferrer">{L("Point e-DFE : faire ma déclaration fiscale d’existence en ligne")} <ExternalLink size={15} /></a>
    </div>}
    {business.country === 'CI' && (() => {
      const v = (k: string) => links[k] ?? String(item.data[k] ?? '');
      const form = String(item.data['legalForm'] ?? business.legalForm);
      const routeId = resolveRoute(form, (v('circuit') || 'ssp') as Circuit, (v('contributionType') || 'numeraire') as Contribution);
      const route = routeId ? LIBRARY_ROUTES[routeId] : undefined;
      const society = !['EI', 'ASSOCIATION', 'ONG', 'FONDATION'].includes(form);
      return <section className="one-library-pack" aria-label={L("Pack de création automatique")}>
        <h3>{L("Pack de création automatique")}</h3>
        {item.status === 'DRAFT' && society && <div className="one-journey-fields">
          {(form === 'SARL' || form === 'SARLU') && <label>{L("Nature des apports")}<select value={v('contributionType')} onChange={e => setLinks(p => ({ ...p, contributionType: e.target.value }))}><option value="">{L("En numéraire (argent)")}</option><option value="nature">{L("En nature (biens)")}</option><option value="mixte">{L("Mixtes")}</option></select></label>}
          {form === 'SARL' && <label>{L("Circuit des actes")}<select value={v('circuit')} onChange={e => setLinks(p => ({ ...p, circuit: e.target.value }))}><option value="">{L("Sous seing privé")}</option><option value="notarie">{L("Par notaire")}</option></select></label>}
          <label>{L("Capital social (FCFA)")}<input inputMode="numeric" value={v('capital')} onChange={e => setLinks(p => ({ ...p, capital: e.target.value.replace(/\D/g, '').slice(0, 13) }))} /></label>
          <label>{L("Ville de signature")}<input value={v('city')} maxLength={80} onChange={e => setLinks(p => ({ ...p, city: e.target.value }))} placeholder="Abidjan" /></label>
        </div>}
        {route ? <>
          <p className="one-journey-note">{L("Autorité :")} {AUTHORITY_LABELS[route.authority] ?? route.authority}. {L("À l’envoi en revue, Sankofa remplit automatiquement les projets ci-dessous avec les données du dossier ; les champs manquants restent à compléter, rien n’est inventé.")}</p>
          <div className="one-library-cols">
            <div><h4>{L("Formulaires officiels CEPICI")}</h4><ul>{route.official.map(id => { const o = CEPICI_OFFICIAL[id]; return o ? <li key={id}><a href={o.url} target="_blank" rel="noopener noreferrer">{o.label} <small>({o.format})</small> <ExternalLink size={13} /></a></li> : null; })}</ul></div>
            <div><h4>{L("Projets préparés par Sankofa (non officiels)")}</h4><ul>{route.private.map(stem => <li key={stem}>{templateTitle(stem)}{documents.some(d => d.name.includes(templateTitle(stem))) && <Check size={14} />}</li>)}</ul></div>
          </div>
        </> : <p className="one-journey-note">{L("Parcours documentaire à confirmer pour cette forme juridique.")}</p>}
      </section>;
    })()}
    {item.data['reviewNote'] && <p><strong>{L("Revue Legalis Africa :")}</strong> {item.data['reviewNote']}</p>}
    {item.data['nationalSource'] && <p><strong>{L("Source nationale examinée :")}</strong> {item.data['nationalSource']}</p>}
    {item.data['depositReference'] ? <p><strong>{L("Dépôt effectué :")}</strong> {item.data['depositReference']} · {item.data['depositAuthority']} · {item.data['depositDate']}</p> : <p className="one-journey-note"><LockKeyhole size={16} />{L("Dépôt par un canal habilité, après vérification du mandat et validation du dossier.")}</p>}
    {item.data['officialReference'] ? <><p><strong>{L("Référence de la preuve externe :")}</strong> {item.data['officialReference']} · {item.data['officialDate']}</p><p>Vérification : {item.data['officialRecordedBy']} · {item.data['officialVerificationNote']}</p><p className="one-journey-note">{L("Cette trace atteste du contrôle effectué par l’équipe, pas d’une certification automatique ni d’une réponse directe du registre.")}</p><Button variant="outline" disabled={busy} onClick={() => void download(String(item.data['officialDocumentId']))}><Download />{L("Télécharger la preuve conservée")}</Button></> : <p className="one-journey-note">{L("La preuve émise par l’administration devra être conservée au coffre puis contrôlée auprès de l’émetteur.")}</p>}
    {business.country === 'CI' && <PartnerLinks />}
    {error && <p role="alert" className="one-r-error">{error}</p>}{notice && <p role="status">{notice}</p>}
  </section>;
}