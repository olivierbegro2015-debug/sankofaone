// Browser-safe national flag colours used for the band under headers (main colours, left to right / top to bottom).
export const FLAG_COLORS: Record<string, string[]> = {
  CI: ['#F77F00', '#FFFFFF', '#009E60'], SN: ['#00853F', '#FDEF42', '#E31B23'], ML: ['#14B53A', '#FCD116', '#CE1126'], BF: ['#EF2B2D', '#009E49'],
  NE: ['#E05206', '#FFFFFF', '#0DB02B'], BJ: ['#008751', '#FCD116', '#E8112D'], TG: ['#006A4E', '#FFCE00', '#D21034'], GW: ['#CE1126', '#FCD116', '#009E49'],
  CM: ['#007A5E', '#CE1126', '#FCD116'], GA: ['#009E60', '#FCD116', '#3A75C4'], CG: ['#009543', '#FBDE4A', '#DC241F'], CD: ['#007FFF', '#F7D618', '#CE1021'],
  CF: ['#003082', '#FFFFFF', '#289728', '#FFCE00', '#D21034'], TD: ['#002664', '#FECB00', '#C60C30'], GQ: ['#3E9A00', '#FFFFFF', '#E32118'], GN: ['#CE1126', '#FCD116', '#009460'],
  KM: ['#FFC61E', '#FFFFFF', '#CE1126', '#3A75C4'], MA: ['#C1272D', '#006233'], DZ: ['#006633', '#FFFFFF', '#D21034'], TN: ['#E70013', '#FFFFFF'],
  LY: ['#E70013', '#000000', '#239E46'], EG: ['#CE1126', '#FFFFFF', '#000000'], MR: ['#D01C1F', '#00A95C', '#FFD700'], NG: ['#008751', '#FFFFFF', '#008751'],
  GH: ['#CE1126', '#FCD116', '#006B3F'], LR: ['#BF0A30', '#FFFFFF', '#002868'], SL: ['#1EB53A', '#FFFFFF', '#0072C6'], GM: ['#CE1126', '#0C1C8C', '#3A7728'],
  CV: ['#003893', '#FFFFFF', '#CF2027'], ST: ['#12AD2B', '#FFCE00', '#D21034'], KE: ['#000000', '#BB0000', '#006600'], TZ: ['#1EB53A', '#FCD116', '#000000', '#00A3DD'],
  UG: ['#000000', '#FCDC04', '#D90000'], RW: ['#00A1DE', '#FAD201', '#20603D'], BI: ['#CE1126', '#FFFFFF', '#1EB53A'], ET: ['#078930', '#FCDD09', '#DA121A'],
  ER: ['#4189DD', '#12AD2B', '#EA0437'], DJ: ['#6AB2E7', '#FFFFFF', '#12AD2B'], SO: ['#4189DD', '#FFFFFF'], SS: ['#000000', '#DA121A', '#0F47AF', '#078930'],
  SD: ['#D21034', '#FFFFFF', '#000000', '#007229'], AO: ['#CC092F', '#000000', '#FFCB00'], ZM: ['#198A00', '#DE2010', '#000000', '#EF7D00'], ZW: ['#319208', '#FFD200', '#DE2010', '#000000'],
  MW: ['#000000', '#CE1126', '#339E35'], MZ: ['#009A44', '#000000', '#FCE100', '#D21034'], NA: ['#003580', '#D21034', '#009543'], BW: ['#75AADB', '#FFFFFF', '#000000'],
  ZA: ['#007A4D', '#FFB612', '#DE3831', '#002395'], LS: ['#00209F', '#FFFFFF', '#009543'], SZ: ['#3E5EB9', '#FFD900', '#B10C0C'], MG: ['#FFFFFF', '#FC3D32', '#007E3A'],
  MU: ['#EA2839', '#1A206D', '#FFD500', '#00A551'], SC: ['#003F87', '#FCD856', '#D62828', '#007A3D'],
};
export function flagBand(code: string): string {
  const c = FLAG_COLORS[code] ?? FLAG_COLORS['CI']!;
  const w = 100 / c.length;
  return `linear-gradient(90deg, ${c.map((col, i) => `${col} ${(i * w).toFixed(2)}% ${((i + 1) * w).toFixed(2)}%`).join(', ')})`;
}
