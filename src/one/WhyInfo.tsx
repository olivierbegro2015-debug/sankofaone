// Cahier UX ASS-01 : « Pourquoi cette information ? » — une phrase et, si utile, un exemple, sans quitter le champ.
import { L } from './appI18n';
import './lotBTerms';

export function WhyInfo({ why, example }: { why: string; example?: string }) {
  return <details className="c5-why"><summary>{L('Pourquoi cette information ?')}</summary><p>{L(why)}{example && <> <em>{L('Exemple')} : {L(example)}</em></>}</p></details>;
}
