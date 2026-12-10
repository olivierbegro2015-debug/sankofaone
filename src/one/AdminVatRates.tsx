// TVA des honoraires Sankofa par pays (administrateurs globaux). 0 % tant qu'aucun taux n'est réglé.
import { useCallback, useEffect, useState } from 'react';
import { Percent } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { COUNTRIES, countryName } from './countries';
import { parseVatPercent, vatPercentLabel } from './vat';

type Rate = { country: string; rateBp: number; updatedAt: string | null };

export function AdminVatRates() {
  const [rates, setRates] = useState<Rate[] | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [country, setCountry] = useState('CI');
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { request<{ rates: Rate[] }>('/v2/admin/vat-rates', { fresh: true }).then(r => { setError(''); setRates(r.rates); }).catch(e => setError(e instanceof Error ? e.message : L('Chargement impossible.'))); }, []);
  useEffect(load, [load]);
  const current = rates?.find(r => r.country === country)?.rateBp ?? 0;
  async function save() {
    const bp = parseVatPercent(value);
    if (bp === null) { setError(L('Taux de TVA invalide (0 à 50 %).')); return; }
    setBusy(true); setError(''); setNotice('');
    try { await request(`/v2/admin/vat-rates/${country}`, { method: 'POST', body: JSON.stringify({ rateBp: bp }) }); setValue(''); setNotice(`${countryName(country)} : ${vatPercentLabel(bp)}`); load(); }
    catch (e) { setError(e instanceof Error ? e.message : L('Changement impossible.')); }
    finally { setBusy(false); }
  }
  const set = (rates ?? []).filter(r => r.rateBp > 0);
  return <section className="c5-panel" aria-labelledby="vat-title">
    <h2 id="vat-title" className="c5-panel-title"><Percent size={18} /> {L('TVA sur les honoraires par pays')}</h2>
    <p className="c5-note">{L('Le taux s’ajoute au prix payé par les clients de ce pays, après remise. 0 % par défaut.')}</p>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {notice && <p className="c5-note" role="status">{L('Enregistré')} — {notice}</p>}
    <div className="c5-row" style={{ flexWrap: 'wrap', gap: '.5rem' }}>
      <label className="c5-field">{L('Pays')}<select value={country} onChange={e => setCountry(e.target.value)}>{COUNTRIES.map(c => <option key={c.code} value={c.code}>{countryName(c.code)}</option>)}</select></label>
      <label className="c5-field">{L('Nouveau taux (%)')}<input inputMode="decimal" placeholder={String(current / 100)} value={value} onChange={e => setValue(e.target.value)} /></label>
      <button type="button" className="c5-btn small" disabled={busy || !value.trim()} onClick={() => void save()}>{L('Enregistrer')}</button>
    </div>
    <p className="c5-note">{L('Taux actuel')} : {vatPercentLabel(current)}</p>
    {set.length > 0 && <ul>{set.map(r => <li key={r.country}>{countryName(r.country)} · {vatPercentLabel(r.rateBp)}{r.updatedAt ? ` · ${new Date(r.updatedAt).toLocaleString(appLocale())}` : ''}</li>)}</ul>}
  </section>;
}
