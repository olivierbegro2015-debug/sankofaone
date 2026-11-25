import { useLangRefresh } from '@/one/useUiLang';
import type { ReactNode } from 'react';
import { C5Head } from './v5/Shell';
import { PublicShell } from './v5/PublicShell';
import { appLocale, L } from './appI18n';

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** « 3 novembre 2026 » in the interface language (left as written when it is not a French date). */
function localDate(fr: string): string {
  const m = /^(\d{1,2}) (\p{L}+) (\d{4})$/u.exec(fr.trim()); const month = m ? MONTHS.indexOf((m[2] ?? '').toLowerCase()) : -1;
  if (!m || month < 0) return fr;
  return new Intl.DateTimeFormat(appLocale(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(Date.UTC(Number(m[3]), month, Number(m[1])));
}

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  useLangRefresh();
  return <PublicShell>
    <C5Head eyebrow={`Sankofa One · ${L('Informations')}`} title={title} sub={`${L('Dernière mise à jour')} : ${localDate(updated)}`} />
    <article className="c5-panel pg-legal">{children}</article>
  </PublicShell>;
}
