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
  return <section><h3>{w.documents}</h3>{!COUNTRIES.find(c => c.code === country)?.ohada && <p>{w.pending}</p>}{entry && <><p>{L(entry.scope)}</p><div className="flex flex-col gap-3" role="list">{entry.documents.map(d => <p className="break-words" role="listitem" key={d}>{L(d)}</p>)}</div><p><a href={entry.url} target="_blank" rel="noreferrer">{L(entry.authority)}</a> · {entry.checkedOn}</p></>}</section>;
}