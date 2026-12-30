// Le « jour » d'une entreprise est celui de son pays, pas celui de Greenwich. Browser-safe.
const ZONES: Record<string, string> = {
  CI: 'Africa/Abidjan', SN: 'Africa/Dakar', ML: 'Africa/Bamako', BF: 'Africa/Ouagadougou', TG: 'Africa/Lome', GH: 'Africa/Accra', GN: 'Africa/Conakry', GM: 'Africa/Banjul', SL: 'Africa/Freetown', LR: 'Africa/Monrovia', MR: 'Africa/Nouakchott', GW: 'Africa/Bissau', ST: 'Africa/Sao_Tome', CV: 'Atlantic/Cape_Verde',
  BJ: 'Africa/Porto-Novo', NE: 'Africa/Niamey', NG: 'Africa/Lagos', CM: 'Africa/Douala', GA: 'Africa/Libreville', CG: 'Africa/Brazzaville', CD: 'Africa/Kinshasa', CF: 'Africa/Bangui', TD: 'Africa/Ndjamena', GQ: 'Africa/Malabo', AO: 'Africa/Luanda', MA: 'Africa/Casablanca', DZ: 'Africa/Algiers', TN: 'Africa/Tunis',
  LY: 'Africa/Tripoli', EG: 'Africa/Cairo', SD: 'Africa/Khartoum', SS: 'Africa/Juba', RW: 'Africa/Kigali', BI: 'Africa/Bujumbura', MW: 'Africa/Blantyre', MZ: 'Africa/Maputo', ZM: 'Africa/Lusaka', ZW: 'Africa/Harare', BW: 'Africa/Gaborone', NA: 'Africa/Windhoek', ZA: 'Africa/Johannesburg', LS: 'Africa/Maseru', SZ: 'Africa/Mbabane',
  ET: 'Africa/Addis_Ababa', ER: 'Africa/Asmara', DJ: 'Africa/Djibouti', SO: 'Africa/Mogadishu', KE: 'Africa/Nairobi', UG: 'Africa/Kampala', TZ: 'Africa/Dar_es_Salaam', MG: 'Indian/Antananarivo', KM: 'Indian/Comoro', MU: 'Indian/Mauritius', SC: 'Indian/Mahe',
};

/** AAAA-MM-JJ dans le pays de l’entreprise (UTC si le pays est inconnu). */
export function businessDay(country: string | null | undefined, now: Date = new Date()): string {
  const timeZone = ZONES[country ?? ''] ?? 'UTC';
  try { return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now); }
  catch { return now.toISOString().slice(0, 10); }
}

/** Une vraie date du calendrier : « 2026-02-31 » est refusé, pas transformé en 3 mars. */
export function isCalendarDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
}
