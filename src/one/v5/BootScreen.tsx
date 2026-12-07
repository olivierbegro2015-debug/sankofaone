// Loading frame shown while the client space downloads or the session is read (after a click from another page):
// it mirrors the real top bar (country band, logo at its usual place and size) and the menu, so moving from one
// page to another never shows a separate full-screen logo page — only the content area fills in.
import logo from '@/assets/sankofa-one-logo-bright.webp';
import logo700 from '@/assets/sankofa-one-logo-bright-700.webp';
import { countryTheme } from '../countryTheme';

const FRAME_CSS = `.c5-bootframe{min-height:100vh;display:grid;grid-template-rows:72px 1fr;background:#fff}
.c5-bootframe>header{display:flex;align-items:center;padding:0 26px;background:var(--c5-top)}
.c5-bootframe>header img{height:46px;width:auto;max-width:240px;display:block}
.c5-bootframe>div{display:grid;grid-template-columns:220px minmax(0,1fr);gap:20px;padding:20px}
.c5-bootframe nav,.c5-bootframe main{display:grid;gap:12px;align-content:start}
.c5-bootframe span{display:block;border-radius:12px;background:rgba(0,0,0,.05)}
@media (max-width:760px){.c5-bootframe{grid-template-rows:62px 1fr}.c5-bootframe>header{padding:0 14px 0 56px}.c5-bootframe>header img{height:auto;max-height:34px;max-width:60vw}.c5-bootframe>div{grid-template-columns:minmax(0,1fr)}.c5-bootframe nav{display:none}}`;

export function BootScreen({ country = 'CI' }: { country?: string | null | undefined }) {
  const code = country && /^[A-Z]{2}$/.test(country) ? country : 'CI';
  return <div className="c5 c5-bootframe" role="status" aria-label="SANKOFA ONE" aria-busy="true" style={countryTheme(code)}>
    <style dangerouslySetInnerHTML={{ __html: FRAME_CSS }} />
    <header><img src={logo} srcSet={`${logo700} 700w, ${logo} 1146w`} sizes="240px" alt="SANKOFA ONE, par Legalis Africa" width={1146} height={226} /></header>
    <div aria-hidden="true">
      <nav>{[0, 1, 2, 3, 4, 5].map(i => <span key={i} style={{ height: 38 }} />)}</nav>
      <main><span style={{ height: 220, borderRadius: 20 }} />{[0, 1].map(i => <span key={i} style={{ height: 110, borderRadius: 16 }} />)}</main>
    </div>
  </div>;
}
