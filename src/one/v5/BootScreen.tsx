// Loading screen shown while the app or the client space downloads: the gold Sankofa One logo always sits on the
// country's top-band colour (never on white, where the gold logo is hard to see), at the same size everywhere.
import logo from '@/assets/sankofa-one-logo-bright.webp';
import logo700 from '@/assets/sankofa-one-logo-bright-700.webp';
import { countryTheme } from '../countryTheme';

export function BootScreen({ country = 'CI' }: { country?: string | undefined }) {
  const code = /^[A-Z]{2}$/.test(country ?? '') ? country! : 'CI';
  return <div className="c5 c5-boot" role="status" aria-label="Sankofa One" aria-busy="true"
    style={{ ...countryTheme(code), minHeight: '100vh', display: 'grid', placeContent: 'center', justifyItems: 'center', background: 'var(--c5-top)' }}>
    <img src={logo} srcSet={`${logo700} 700w, ${logo} 1146w`} sizes="240px" alt="Sankofa One, par Legalis Africa" width={1146} height={226} style={{ width: 'min(240px, 70vw)', height: 'auto' }} />
  </div>;
}
