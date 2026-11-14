// Shared frame for public pages (partners, founder, OSC, directory, legal, links): same C5Shell, country colours and footer
// as the home page. Presentation only.
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { COUNTRIES } from '../countries';
import { SiteFooter } from '../SiteFooter';
import { useUiLang } from '../useUiLang';
import { C5Shell, publicNav, type C5Nav, type C5Page } from './Shell';
import './pages.css';

/** Platform country named in the address (?pays= or ?country=), read identically on the server and in the browser. */
export function useUrlCountry(): string | undefined {
  const raw = useLocation({ select: l => { const q = l.search as Record<string, unknown>; return q.pays ?? q.country; } });
  const code = typeof raw === 'string' ? raw.toUpperCase() : '';
  return COUNTRIES.some(c => c.code === code) ? code : undefined;
}

export function usePublicCountry(): string {
  // The country in the address wins from the first render, so the page is sent in that country's official language.
  const fromUrl = useUrlCountry();
  const [country, setCountry] = useState(fromUrl ?? 'CI');
  useEffect(() => { if (fromUrl) { setCountry(fromUrl); return; } try { const s = sessionStorage.getItem('sankofa.country'); if (s && COUNTRIES.some(c => c.code === s)) setCountry(s); } catch { /* ignore */ } }, [fromUrl]);
  return country;
}

/** True once a signed-in session is known in this browser (read after hydration). */
export function useSignedIn(): boolean | undefined {
  const [signed, setSigned] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSigned(Boolean(data.session)));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSigned(Boolean(s)));
    return () => data.subscription.unsubscribe();
  }, []);
  return signed;
}

export function PublicShell({ active = 'none', children }: { active?: C5Nav | C5Page; children: ReactNode }) {
  const country = usePublicCountry();
  const { lang, setLang } = useUiLang(undefined, country);
  const signedIn = useSignedIn();
  const onNav = (id: C5Nav) => { if (signedIn && id !== 'djeli' && id !== 'countries') { window.location.href = '/'; return; } publicNav(id, country); };
  return <C5Shell active={active} country={country} onNav={onNav} lang={lang} setLang={setLang} signedIn={Boolean(signedIn)} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    {children}
  </C5Shell>;
}
