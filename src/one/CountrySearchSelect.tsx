// Reusable, accessible, searchable country picker (ISO 3166-1 alpha-2). Data is bundled locally: works offline.
// Desktop: dropdown under the field. Phones: bottom sheet. Combobox + listbox keyboard pattern.
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { FlagImage } from './FlagImage';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { L, addTranslations, currentAppLang } from './appI18n';
import { countryLabel, findCountry, readRecent, rememberCountry, scopeCountries, searchCountries, sortAlpha, toIso2, type CountryScope, type WorldCountry } from './countrySearch';
import './countryPicker.css';

addTranslations({
  'Rechercher un pays, un code ou un indicatif': ['Search a country, code or dialling code', 'Pesquisar país, código ou indicativo', 'Buscar país, código o prefijo', 'ابحث عن بلد أو رمز أو مفتاح الاتصال'],
  'Pays, code ou indicatif': ['Country, code or dialling code', 'País, código ou indicativo', 'País, código o prefijo', 'بلد أو رمز أو مفتاح الاتصال'],
  'Récemment choisis': ['Recently chosen', 'Escolhidos recentemente', 'Elegidos recientemente', 'المختارة مؤخرًا'],
  'Pays OHADA': ['OHADA countries', 'Países OHADA', 'Países OHADA', 'دول منظمة أوهادا'],
  'Autres pays': ['Other countries', 'Outros países', 'Otros países', 'بلدان أخرى'],
  'Tous les pays': ['All countries', 'Todos os países', 'Todos los países', 'كل البلدان'],
  'Résultats': ['Results', 'Resultados', 'Resultados', 'النتائج'],
  'Aucun pays trouvé': ['No country found', 'Nenhum país encontrado', 'Ningún país encontrado', 'لم يتم العثور على أي بلد'],
  'Essaie le nom, le code (CI) ou l’indicatif (+225).': ['Try the name, the code (CI) or the dialling code (+225).', 'Tente o nome, o código (CI) ou o indicativo (+225).', 'Prueba el nombre, el código (CI) o el prefijo (+225).', 'جرّب الاسم أو الرمز (CI) أو مفتاح الاتصال (+225).'],
  'Effacer la recherche': ['Clear search', 'Limpar pesquisa', 'Borrar búsqueda', 'مسح البحث'],
  'Fermer': ['Close', 'Fechar', 'Cerrar', 'إغلاق'],
  'Terminé': ['Done', 'Concluído', 'Listo', 'تم'],
  'Tout désélectionner': ['Clear selection', 'Limpar seleção', 'Quitar selección', 'إلغاء التحديد'],
  'résultats': ['results', 'resultados', 'resultados', 'نتائج'],
  'Choisir un pays': ['Choose a country', 'Escolher um país', 'Elegir un país', 'اختر بلدًا'],
  'Pays de résidence': ['Country of residence', 'País de residência', 'País de residencia', 'بلد الإقامة'],
  'Pays d’immatriculation': ['Country of registration', 'País de registo', 'País de registro', 'بلد التسجيل'],
  'Indicatif téléphonique': ['Dialling code', 'Indicativo telefónico', 'Prefijo telefónico', 'مفتاح الاتصال'],
});

/** residence = where the person lives (all countries); registration = where the business is registered (platform countries);
 *  phone = dialling code of a number; operating/filter = platform country choice. Each kind remembers its own choices. */
export type CountryPickerKind = 'residence' | 'registration' | 'phone' | 'operating' | 'filter';
const DEFAULT_SCOPE: Record<CountryPickerKind, CountryScope> = { residence: 'world', registration: 'sankofa', phone: 'sankofa', operating: 'sankofa', filter: 'sankofa' };
export const KIND_LABEL: Record<CountryPickerKind, string> = { residence: 'Pays de résidence', registration: 'Pays d’immatriculation', phone: 'Indicatif téléphonique', operating: 'Choisir un pays', filter: 'Choisir un pays' };

type Common = {
  label?: string; kind?: CountryPickerKind; scope?: CountryScope; name?: string; id?: string; disabled?: boolean;
  /** Existing data compatibility: 'lower' emits lower-case codes (legacy values). Stored values stay ISO alpha-2. */
  valueCase?: 'upper' | 'lower';
  /** Label of an extra "no country" option (value ''), e.g. « Tous les pays » for filters. */
  allLabel?: string;
  /** Restrict to these ISO codes (still searchable). */
  only?: readonly string[];
  variant?: 'field' | 'pill';
  className?: string; triggerClassName?: string; align?: 'start' | 'end' | 'center';
};
type Single = Common & { multiple?: false; value: string; onChange: (code: string) => void };
type Multi = Common & { multiple: true; value: string[]; onChange: (codes: string[]) => void };

function Flag({ code, className = 'csp-flag', eager }: { code: string; className?: string | undefined; eager?: boolean | undefined }) {
  return <FlagImage code={code} className={className} eager={eager} />;
}

type Item = { id: string; code: string; group: number };
const SHEET_QUERY = '(max-width: 640px)';

export function CountrySearchSelect(props: Single | Multi) {
  const { kind = 'operating', disabled, name, allLabel, variant = 'field', align = 'start' } = props;
  const scope = props.scope ?? DEFAULT_SCOPE[kind];
  const label = props.label ?? L(KIND_LABEL[kind]);
  const lang = currentAppLang();
  const uid = useId().replace(/:/g, '');
  const listId = `csp-list-${uid}`;
  const out = (code: string) => (props.valueCase === 'lower' ? code.toLowerCase() : code);
  const selected = useMemo(() => (props.multiple ? props.value : [props.value]).map(toIso2).filter(Boolean), [props.multiple, props.value]);

  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [active, setActive] = useState(0);
  const [recent, setRecent] = useState<string[]>([]);
  const [themeVars, setThemeVars] = useState<CSSProperties>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const pool = useMemo(() => {
    const all = scopeCountries(scope);
    const only = props.only;
    return only ? all.filter(c => only.includes(c.code)) : all;
  }, [scope, props.only]);
  const alpha = useMemo(() => (open ? sortAlpha(pool, lang) : []), [open, pool, lang]);

  const groups = useMemo((): { title: string; list: WorldCountry[] }[] => {
    if (!open) return [];
    if (deferred.trim()) return [{ title: 'Résultats', list: searchCountries(pool, deferred, lang) }];
    const inPool = (c: string) => pool.some(p => p.code === c);
    const rec = recent.filter(inPool).map(c => findCountry(c)).filter((c): c is WorldCountry => Boolean(c));
    const ohada = alpha.filter(c => c.ohada);
    const others = alpha.filter(c => !c.ohada);
    return [
      rec.length ? { title: 'Récemment choisis', list: rec } : null,
      ohada.length ? { title: 'Pays OHADA', list: ohada } : null,
      { title: ohada.length ? 'Autres pays' : 'Tous les pays', list: others },
    ].filter((g): g is { title: string; list: WorldCountry[] } => Boolean(g && g.list.length));
  }, [open, deferred, pool, lang, recent, alpha]);

  const items = useMemo(() => {
    const flat: Item[] = [];
    if (allLabel && !deferred.trim()) flat.push({ id: `${uid}-all`, code: '', group: -1 });
    groups.forEach((g, gi) => g.list.forEach(c => flat.push({ id: `${uid}-${gi}-${c.code}`, code: c.code, group: gi })));
    return flat;
  }, [groups, allLabel, deferred, uid]);

  // Keep the highlighted option valid and visible.
  useEffect(() => { setActive(0); }, [deferred]);
  useEffect(() => {
    if (!open) return;
    const el = document.getElementById(items[active]?.id ?? '');
    el?.scrollIntoView({ block: 'nearest' });
  }, [active, open, items]);

  function openPicker(initial = '') {
    if (disabled) return;
    setSheet(window.matchMedia(SHEET_QUERY).matches);
    setRecent(readRecent(kind));
    const cs = triggerRef.current ? getComputedStyle(triggerRef.current) : null;
    const vars: Record<string, string> = {};
    for (const v of ['--c5-paper', '--c5-ink', '--c5-line', '--c5-muted', '--c5-accent', '--c5-canvas']) { const x = cs?.getPropertyValue(v).trim(); if (x) vars[v] = x; }
    setThemeVars(vars as CSSProperties);
    setQuery(initial);
    setActive(0);
    setOpen(true);
    // Start on the current choice in the full list.
    requestAnimationFrame(() => {
      const first = selected[0];
      if (!first || initial) return;
      const list = listRef.current;
      const el = list?.querySelector<HTMLElement>(`[data-code="${first}"][data-main="true"]`);
      if (el) { el.scrollIntoView({ block: 'center' }); const idx = Number(el.dataset['index']); if (Number.isFinite(idx)) setActive(idx); }
    });
  }

  function choose(code: string) {
    if (props.multiple) {
      const next = selected.includes(code) ? selected.filter(c => c !== code) : [...selected, code];
      if (code) rememberCountry(kind, code);
      props.onChange(next.map(out));
      return;
    }
    if (code) rememberCountry(kind, code);
    props.onChange(out(code));
    setOpen(false);
  }

  function onInputKey(e: KeyboardEvent<HTMLInputElement>) {
    const last = items.length - 1;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(last, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'PageDown') { e.preventDefault(); setActive(a => Math.min(last, a + 8)); }
    else if (e.key === 'PageUp') { e.preventDefault(); setActive(a => Math.max(0, a - 8)); }
    else if ((e.key === 'Home' || e.key === 'End') && e.ctrlKey) { e.preventDefault(); setActive(e.key === 'Home' ? 0 : last); }
    else if (e.key === 'Enter') { e.preventDefault(); const it = items[active]; if (it) choose(it.code); }
    else if (e.key === 'Tab' && !props.multiple) setOpen(false);
  }

  function onTriggerKey(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openPicker(); }
    else if (e.key.length === 1 && /\S/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openPicker(e.key); }
  }

  const names = selected.map(c => findCountry(c)).filter((c): c is WorldCountry => Boolean(c));
  const summary = props.multiple
    ? (names.length ? `${names.slice(0, 2).map(c => countryLabel(c, lang)).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}` : (allLabel ?? label))
    : names[0] ? countryLabel(names[0], lang) : (allLabel ?? label);

  const trigger = <button
    ref={triggerRef} type="button" id={props.id} disabled={disabled}
    className={props.triggerClassName ?? (variant === 'pill' ? 'c5-pill c5-country-menu' : 'csp-trigger')}
    aria-haspopup="dialog" aria-expanded={open} aria-label={`${label} : ${summary}`}
    onClick={() => (open ? setOpen(false) : openPicker())} onKeyDown={onTriggerKey}
  >
    {!props.multiple && names[0] ? <Flag code={names[0].code} className={variant === 'pill' ? 'c5-flag-sm' : 'csp-flag'} eager /> : null}
    {variant === 'pill' ? <span className="c5-pill-name">{summary}</span> : <span className={`csp-value${names.length ? '' : ' csp-placeholder'}`}>{kind === 'phone' && names[0] ? `+${names[0].dial} · ` : ''}{summary}</span>}
    {variant === 'field' && <ChevronDown size={14} className="csp-chev" aria-hidden />}
  </button>;

  let index = -1;
  const option = (code: string, text: string, dial: string | null, groupIdx: number, isLastGroup: boolean) => {
    index += 1;
    const i = index;
    const it = items[i];
    const isSel = code ? selected.includes(code) : selected.length === 0;
    return <div key={it?.id ?? i} id={it?.id} role="option" aria-selected={isSel} data-active={i === active} data-code={code} data-index={i} data-group={isLastGroup ? 'last' : String(groupIdx)} data-main={groups[groupIdx]?.title !== 'Récemment choisis' ? 'true' : undefined}
      className="csp-option" onMouseMove={() => { if (active !== i) setActive(i); }} onMouseDown={e => e.preventDefault()} onClick={() => choose(code)}>
      {code ? <Flag code={code} /> : <span className="csp-flag" aria-hidden />}
      <span className="csp-name">{text}</span>
      {dial && <span className="csp-dial">+{dial}</span>}
      {isSel ? <Check size={14} className="csp-check" aria-hidden /> : <span style={{ width: 14 }} aria-hidden />}
    </div>;
  };

  const count = items.filter(i => i.code).length;
  const panelBody = <>
    {sheet && <p className="csp-title">{label}</p>}
    <div className="csp-head">
      <label className="csp-search"><Search size={14} aria-hidden /><span className="csp-sr">{L('Rechercher un pays, un code ou un indicatif')}</span>
        <input ref={inputRef} type="search" role="combobox" aria-expanded aria-controls={listId} aria-autocomplete="list" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="search"
          aria-activedescendant={items[active]?.id} placeholder={L('Pays, code ou indicatif')} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={onInputKey} />
      </label>
      {query && <button type="button" className="csp-icon-btn" aria-label={L('Effacer la recherche')} onClick={() => { setQuery(''); inputRef.current?.focus(); }}><X size={14} /></button>}
      {sheet && <DialogPrimitive.Close className="csp-icon-btn" aria-label={L('Fermer')}><X size={16} /></DialogPrimitive.Close>}
    </div>
    <span className="csp-sr" role="status" aria-live="polite">{deferred.trim() ? `${count} ${L('résultats')}` : ''}</span>
    <div ref={listRef} id={listId} role="listbox" aria-label={label} aria-multiselectable={props.multiple || undefined} className="csp-list">
      {allLabel && !deferred.trim() && option('', allLabel, null, -1, false)}
      {groups.map((g, gi) => g.list.length ? <div key={g.title} role="group" aria-labelledby={`${uid}-g${gi}`}>
        <p id={`${uid}-g${gi}`} className="csp-group-label" role="presentation">{L(g.title)}</p>
        {g.list.map(c => option(c.code, countryLabel(c, lang), kind === 'phone' || deferred.trim().match(/^[+0-9\s]+$/) ? c.dial : null, gi, gi === groups.length - 1))}
      </div> : null)}
      {deferred.trim() && count === 0 && <div className="csp-empty" role="presentation"><strong>{L('Aucun pays trouvé')} « {deferred.trim()} »</strong>{L('Essaie le nom, le code (CI) ou l’indicatif (+225).')}<p><button type="button" className="csp-btn" onClick={() => { setQuery(''); inputRef.current?.focus(); }}>{L('Effacer la recherche')}</button></p></div>}
    </div>
    {props.multiple && <div className="csp-foot"><button type="button" className="csp-btn" onClick={() => props.onChange([])} disabled={!selected.length}>{L('Tout désélectionner')}</button><button type="button" className="csp-btn primary" onClick={() => setOpen(false)}>{L('Terminé')}</button></div>}
  </>;

  const hidden = name ? (props.multiple ? selected.map(c => <input key={c} type="hidden" name={name} value={out(c)} />) : <input type="hidden" name={name} value={selected[0] ? out(selected[0]) : ''} />) : null;
  const dir = lang === 'ar' ? 'rtl' : undefined;

  if (sheet) return <span className={props.className} style={{ display: variant === 'pill' ? 'inline-flex' : 'block' }}>
    {trigger}{hidden}
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="csp-overlay" />
        <DialogPrimitive.Content className="csp-panel csp-sheet" style={themeVars} dir={dir} aria-describedby={undefined}
          onOpenAutoFocus={e => { e.preventDefault(); inputRef.current?.focus(); }} onCloseAutoFocus={e => { e.preventDefault(); triggerRef.current?.focus(); }}>
          <DialogPrimitive.Title className="csp-sr">{label}</DialogPrimitive.Title>
          {panelBody}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  </span>;

  return <PopoverPrimitive.Root open={open} onOpenChange={o => (o ? openPicker() : setOpen(false))}>
    <PopoverPrimitive.Anchor asChild><span className={props.className} style={{ display: variant === 'pill' ? 'inline-flex' : 'block' }}>{trigger}{hidden}</span></PopoverPrimitive.Anchor>
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content className="csp-panel csp-pop" style={themeVars} dir={dir} align={align} sideOffset={6} collisionPadding={12} aria-label={label}
        onOpenAutoFocus={e => { e.preventDefault(); inputRef.current?.focus(); }}
        onCloseAutoFocus={e => { e.preventDefault(); if (!document.activeElement || document.activeElement === document.body) triggerRef.current?.focus(); }}
        onInteractOutside={e => { if (triggerRef.current?.contains(e.target as Node)) e.preventDefault(); }}>
        {panelBody}
      </PopoverPrimitive.Content>
    </PopoverPrimitive.Portal>
  </PopoverPrimitive.Root>;
}
