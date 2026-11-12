import { NATIONAL_DOCUMENTS } from './nationalDocuments';
import { NATIONAL_WORDS } from './countryPresentation';
import { COUNTRIES } from './countries';
import type { UiLang } from './i18n';
import { L } from './appI18n';
import { useCountryTranslation } from './useCountryTranslation';

export function NationalRequirements({ country, lang }: { country: string; lang: UiLang }) {
  useCountryTranslation(country, lang);
  const entry = NATIONAL_DOCUMENTS[country];
  const w = NATIONAL_WORDS[lang];
  return <section className="c5-national-req"><h3 className="c5-panel-title">{w.documents}</h3>{entry && <><ul className="c5-reasons">{entry.documents.map(d => <li className="break-words" key={d}>{L(d)}</li>)}</ul><p className="c5-note"><a href={entry.url} target="_blank" rel="noreferrer">{L(entry.authority)}</a> · {entry.checkedOn}</p></>}</section>;
}