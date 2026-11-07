import type { ReactNode } from 'react';
import { C5Head } from './v5/Shell';
import { PublicShell } from './v5/PublicShell';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return <PublicShell>
    <C5Head eyebrow="Sankofa One · Informations" title={title} sub={`Dernière mise à jour : ${updated}`} />
    <article className="c5-panel pg-legal">{children}</article>
  </PublicShell>;
}
