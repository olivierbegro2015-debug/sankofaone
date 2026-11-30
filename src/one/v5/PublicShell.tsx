// Shared frame for public pages (partners, founder, OSC, directory, legal, links): same C5Shell, country colours and footer
// as the home page. Presentation only.
import { useEffect, useState, type ReactNode } from 'react';
import { useUrlCountry } from '../useUrlCountry';
import { supabase } from '@/integrations/supabase/client';
import { COUNTRIES } from '../countries';
import { SiteFooter } from '../SiteFooter';
import { useUiLang } from '../useUiLang';
import { C5Shell, publicNav, signedInNav, type C5Nav, type C5Page } from './Shell';
import './pages.css';
import { useVisitorPrefs } from '../visitorPrefs';
import { useLocation, useNavigate } from '@tanstack/react-router';
import { isUiLang } from '../i18n';

export { useUrlCountry };

export function usePublicCountry(): string {
  // The country in the address wins from the first render, so the page is sent in that country's official language.
  const fromUrl = useUrlCountry();
  const visitor = useVisitorPrefs();
  const [country, setCountry] = useState(fromUrl ?? visitor.country ?? 'CI');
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
  const navigate = useNavigate();
  const country = usePublicCountry();
  const search = useLocation({ select: location => location.searchStr });
  const waLang = new URLSearchParams(search).get('wa_lang');
  const { lang, setLang } = useUiLang(undefined, country, isUiLang(waLang) ? waLang : undefined);
  const signedIn = useSignedIn();
  const onNav = (id: C5Nav) => { const move = (href: string) => { void navigate({ href }); }; if (id === 'home' || id === 'countries' || (id === 'partner' && !signedIn)) publicNav(id, country, move); else if (signedIn) signedInNav(id, country, move); else publicNav(id, country, move); };
  return <C5Shell active={active} country={country} onNav={onNav} lang={lang} setLang={setLang} signedIn={signedIn} footer={<div className="c5-footer-wrap"><SiteFooter /></div>}>
    {children}
  </C5Shell>;
}
