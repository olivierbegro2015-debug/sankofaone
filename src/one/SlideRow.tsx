// Bandes glissantes : une rangée d'onglets ou de rubriques reste sur une seule ligne et glisse
// (doigt, souris, molette, flèches) quand elle dépasse la largeur. Présentation seulement : aucun choix ni droit n'en dépend.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import './slideRow.css';

const SELECTED = '[aria-selected="true"], [aria-pressed="true"], [aria-current="page"], .on, .active, .is-active';

/** Visible edges that still hide items, in physical directions (works in RTL too). */
export function hiddenEdges(scrollLeft: number, scrollWidth: number, clientWidth: number, rtl: boolean) {
  const max = scrollWidth - clientWidth;
  if (max <= 2) return { left: false, right: false };
  // RTL rows start at the right: scrollLeft goes from 0 down to -max.
  const fromStart = rtl ? -scrollLeft : scrollLeft;
  const atStart = fromStart <= 2, atEnd = fromStart >= max - 2;
  return rtl ? { left: !atEnd, right: !atStart } : { left: !atStart, right: !atEnd };
}

/** Wraps one row element (its single child) and makes it slide. */
export function SlideRow({ children, className }: { children: ReactNode; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ left: false, right: false });
  const [dragging, setDragging] = useState(false);
  const row = () => (wrap.current?.firstElementChild as HTMLElement | null) ?? null;

  const measure = useCallback(() => {
    const el = row(); if (!el) return;
    const next = hiddenEdges(el.scrollLeft, el.scrollWidth, el.clientWidth, getComputedStyle(el).direction === 'rtl');
    setEdge(e => e.left === next.left && e.right === next.right ? e : next);
  }, []);

  useEffect(() => {
    const el = row(); if (!el) return;
    let shown: Element | null = null;
    // The chosen tab is always brought into view (on opening and when the choice changes).
    const reveal = (smooth: boolean) => {
      const sel = el.querySelector(SELECTED);
      if (!sel || sel === shown) return;
      shown = sel;
      const r = sel.getBoundingClientRect(), b = el.getBoundingClientRect();
      const behavior: ScrollBehavior = smooth ? 'smooth' : 'auto';
      if (r.left < b.left + 24) el.scrollBy({ left: r.left - b.left - 40, behavior });
      else if (r.right > b.right - 24) el.scrollBy({ left: r.right - b.right + 40, behavior });
    };
    reveal(false); measure();
    const onScroll = () => measure();
    el.addEventListener('scroll', onScroll, { passive: true });
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    const mo = new MutationObserver(() => { reveal(true); measure(); });
    mo.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'aria-selected', 'aria-pressed', 'aria-current'] });
    // Mouse wheel: a vertical turn slides the row while it still has hidden items on that side.
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const max = el.scrollWidth - el.clientWidth; if (max <= 2) return;
      const rtl = getComputedStyle(el).direction === 'rtl';
      const pos = rtl ? -el.scrollLeft : el.scrollLeft;
      if ((e.deltaY < 0 && pos <= 0) || (e.deltaY > 0 && pos >= max - 1)) return;
      e.preventDefault();
      el.scrollLeft += rtl ? -e.deltaY : e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    // Mouse drag: grab and slide; a real drag never counts as a click on a tab.
    let start: { x: number; left: number; id: number } | null = null, moved = false;
    const down = (e: PointerEvent) => { if (e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth - el.clientWidth <= 2) return; start = { x: e.clientX, left: el.scrollLeft, id: e.pointerId }; moved = false; };
    const move = (e: PointerEvent) => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.x;
      if (!moved && Math.abs(dx) < 6) return;
      if (!moved) { moved = true; setDragging(true); try { el.setPointerCapture(e.pointerId); } catch { /* ignore */ } }
      el.scrollLeft = start.left - dx;
    };
    const up = () => { if (!start) return; start = null; if (moved) setTimeout(() => setDragging(false), 0); };
    const click = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('scroll', onScroll); el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
      ro.disconnect(); mo.disconnect();
    };
  }, [measure]);

  const slide = (dir: -1 | 1) => { const el = row(); if (el) el.scrollBy({ left: dir * Math.max(120, el.clientWidth * 0.7), behavior: 'smooth' }); };
  const cls = ['slide-row', className, edge.left && 'fade-l', edge.right && 'fade-r', dragging && 'is-dragging'].filter(Boolean).join(' ');
  return <div ref={wrap} className={cls}>
    {children}
    {/* Keyboard users reach every tab with Tab (focus slides the row); the arrows are a pointer shortcut. */}
    <button type="button" className={`slide-row-arrow left ${edge.left ? 'show' : ''}`} aria-hidden tabIndex={-1} onClick={() => slide(-1)}><span><ChevronLeft size={16} /></span></button>
    <button type="button" className={`slide-row-arrow right ${edge.right ? 'show' : ''}`} aria-hidden tabIndex={-1} onClick={() => slide(1)}><span><ChevronRight size={16} /></span></button>
  </div>;
}
