// « Économie de données »: lighter pages for slow or limited connections (small photos instead of big ones, no animations, system
// fonts, no background preloading, fewer refreshes). The visitor's choice lives in a small functional cookie read
// by the server, so the very first page is already light; without a choice it follows the phone's data saver
// (Save-Data header / navigator.connection) or a very slow network. Browser-safe except readDataSaver's server side.
import { createIsomorphicFn } from '@tanstack/react-start';
import { useRouter } from '@tanstack/react-router';
import { useEffect, useState } from 'react';

export const DATA_SAVER_COOKIE = 'sk_lite';
export const DATA_SAVER_ATTR = 'data-lite';
export const DATA_SAVER_EVENT = 'sankofa:lite';
export type DataSaverChoice = 'on' | 'off' | 'auto';
export type DataSaverState = { choice: DataSaverChoice; active: boolean };
export type NetInfo = { saveData?: boolean; effectiveType?: string };

export const parseDataSaverChoice = (raw: string | null | undefined): DataSaverChoice => (raw === '1' ? 'on' : raw === '0' ? 'off' : 'auto');

/** Slow or limited connection: the phone's data saver, or a 2G / slow 3G network. */
export function slowConnection(conn: NetInfo | undefined): boolean {
  if (!conn) return false;
  return Boolean(conn.saveData) || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g';
}

/** An explicit choice always wins; « auto » follows the Save-Data header or the connection. */
export function dataSaverActive(choice: DataSaverChoice, signals: { saveDataHeader?: boolean; conn?: NetInfo | undefined }): boolean {
  if (choice === 'on') return true;
  if (choice === 'off') return false;
  return Boolean(signals.saveDataHeader) || slowConnection(signals.conn);
}

const cookieValue = () => { try { return document.cookie.split('; ').find(x => x.startsWith(`${DATA_SAVER_COOKIE}=`))?.slice(DATA_SAVER_COOKIE.length + 1); } catch { return undefined; } };

/** Server: cookie + Save-Data header. Browser: the cookie and the state the server already wrote on <html>. */
export const readDataSaver = createIsomorphicFn()
  .server(async (): Promise<DataSaverState> => {
    const { getCookie, getRequestHeader } = await import('@tanstack/react-start/server');
    const choice = parseDataSaverChoice(getCookie(DATA_SAVER_COOKIE));
    return { choice, active: dataSaverActive(choice, { saveDataHeader: /^on$/i.test(getRequestHeader('save-data') ?? '') }) };
  })
  .client(async (): Promise<DataSaverState> => {
    const choice = parseDataSaverChoice(cookieValue());
    return { choice, active: choice === 'auto' ? document.documentElement.hasAttribute(DATA_SAVER_ATTR) : choice === 'on' };
  });

const connection = (): NetInfo | undefined => (typeof navigator === 'undefined' ? undefined : (navigator as Navigator & { connection?: NetInfo }).connection);

/** Current state in the browser (attribute on <html>). */
export const isDataSaverOn = (): boolean => typeof document !== 'undefined' && document.documentElement.hasAttribute(DATA_SAVER_ATTR);

function apply(active: boolean) {
  const el = document.documentElement;
  if (active === el.hasAttribute(DATA_SAVER_ATTR)) return;
  if (active) el.setAttribute(DATA_SAVER_ATTR, ''); else el.removeAttribute(DATA_SAVER_ATTR);
  dispatchEvent(new Event(DATA_SAVER_EVENT));
}

/** Without an explicit choice, switch on automatically when the connection is slow (and follow its changes). */
export function watchConnection(): () => void {
  if (typeof window === 'undefined') return () => undefined;
  const run = () => { if (parseDataSaverChoice(cookieValue()) === 'auto') apply(dataSaverActive('auto', { conn: connection() }) || isDataSaverOn()); };
  run();
  const c = connection() as (NetInfo & EventTarget) | undefined;
  c?.addEventListener?.('change', run);
  return () => c?.removeEventListener?.('change', run);
}

/** Saves the visitor's choice for one year and applies it at once. */
export function setDataSaver(on: boolean): void {
  try { document.cookie = `${DATA_SAVER_COOKIE}=${on ? '1' : '0'}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`; } catch { /* cookies blocked */ }
  apply(on);
}

/** True when pages must stay light. First render = server value (no hydration mismatch), then live. */
export function useDataSaver(): boolean {
  const router = useRouter({ warn: false });
  const initial = (router?.state.matches[0]?.context as { lite?: DataSaverState } | undefined)?.lite?.active ?? false;
  const [on, setOn] = useState(initial);
  useEffect(() => {
    const sync = () => setOn(isDataSaverOn());
    sync(); addEventListener(DATA_SAVER_EVENT, sync);
    return () => removeEventListener(DATA_SAVER_EVENT, sync);
  }, []);
  return on;
}
