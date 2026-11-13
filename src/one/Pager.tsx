import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { L } from './appI18n';
import { PAGE_SIZE, clampPage, pageCount, pageSlice } from './pagination';
import './pager.css';

/** Page state for a filtered list: back to page 1 whenever the filters change. */
export function usePaged<T>(items: readonly T[], resetKey: string) {
  const [page, setPage] = useState(1);
  useEffect(() => { setPage(1); }, [resetKey]);
  const current = clampPage(page, items.length);
  return { page: current, setPage, visible: pageSlice(items, current), total: items.length };
}

export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  if (total <= PAGE_SIZE) return null;
  const pages = pageCount(total);
  const from = (page - 1) * PAGE_SIZE + 1, to = Math.min(total, page * PAGE_SIZE);
  return <nav className="one-pager" aria-label={L('Pages de la liste')}>
    <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1}><ChevronLeft size={16} />{L('Précédent')}</button>
    <span aria-live="polite">{from}–{to} / {total} · {L('Page')} {page}/{pages}</span>
    <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages}>{L('Suivant')}<ChevronRight size={16} /></button>
  </nav>;
}
