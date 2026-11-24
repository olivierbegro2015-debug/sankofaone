import { NATIONAL_DOCUMENTS } from './nationalDocuments';
import { NATIONAL_FEES, NOTICES_NATIVE_REVIEWED, feeAmount, feeTargetLabel } from './nationalFees';
import { NATIONAL_WORDS } from './countryPresentation';
import { NATIONAL_FORMALIZATION } from './countries';
import type { UiLang } from './i18n';
import { L } from './appI18n';
import { useCountryTranslation } from './useCountryTranslation';
import './nationalFeesTerms';

/** Pieces and official fees of the country's formalization body: official-source lists first, never a quote. */
export function NationalRequirements({ country, lang, showFees = true }: { country: string; lang: UiLang; showFees?: boolean }) {
  useCountryTranslation(country, lang);
  const entry = NATIONAL_DOCUMENTS[country];
  const fees = NATIONAL_FEES[country];
  const w = NATIONAL_WORDS[lang];
  const authority = NATIONAL_FORMALIZATION[country]?.authority ?? entry?.authority;
  const documents = fees?.documents.length ? fees.documents : entry?.documents ?? [];
  const docsUrl = fees?.documents.length ? fees.documentsUrl ?? fees.url : entry?.url;
  const verified = fees?.status === 'VERIFIED' && fees.fees.length > 0;
  return <section className="c5-national-req">
    <h3 className="c5-panel-title">{w.documents}</h3>
    {NOTICES_NATIVE_REVIEWED && fees?.notice && <p className="c5-note">{L(fees.notice)}</p>}
    {documents.length > 0 && <><ul className="c5-reasons">{documents.map(d => <li className="break-words" key={d}>{L(d)}</li>)}</ul>
      {docsUrl && authority && <p className="c5-note"><a href={docsUrl} target="_blank" rel="noreferrer">{L(authority)}</a></p>}</>}
    {showFees && <>
    <h3 className="c5-panel-title">{L('Frais de l’organisme')}</h3>
    {verified ? <ul className="c5-reasons c5-fees">{fees.fees.map(f => <li className="break-words" key={f.label}>
      <span>{L(f.label)} <small>· {L(feeTargetLabel[f.appliesTo])}</small></span> <b>{feeAmount(f) === 'Gratuit' ? L('Gratuit') : feeAmount(f) ?? L(f.note ?? '')}</b>{f.note && feeAmount(f) ? <small> · {L(f.note)}</small> : null}
    </li>)}</ul> : <p className="c5-note">{L('Frais à confirmer auprès de l’organisme : aucun barème officiel fiable n’est publié en ligne.')}</p>}
    {fees?.url && <p className="c5-note">{verified ? L('Barème officiel, il peut changer :') : L('Source :')} <a href={fees.url} target="_blank" rel="noreferrer">{L(authority ?? 'Organisme officiel')}</a> · {L('Les honoraires Sankofa One s’ajoutent.')}</p>}
    </>}
  </section>;
}
