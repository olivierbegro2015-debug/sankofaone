import { NATIONAL_DOCUMENTS } from './nationalDocuments';
import { NATIONAL_WORDS } from './countryPresentation';
import type { UiLang } from './i18n';

export function NationalRequirements({ country, lang }: { country: string; lang: UiLang }) {
  const entry = NATIONAL_DOCUMENTS[country];
  const w = NATIONAL_WORDS[lang];
  return <div className="cp-local"><h3>{w.documents}</h3><p>{w.pending}</p>{entry && <><p>{entry.scope}</p><ul>{entry.documents.map(d => <li key={d}>{d}</li>)}</ul><p><a href={entry.url} target="_blank" rel="noreferrer">{entry.authority}</a> · {entry.checkedOn}</p></>}</div>;
}