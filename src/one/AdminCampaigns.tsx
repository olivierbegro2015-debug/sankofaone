// Omnicanal lot 2 : liens et QR codes de campagne (back-office › Pilotage › Entonnoir).
// Olivier crée et coupe partout ; un admin pays seulement dans son pays. Les chiffres viennent du serveur.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Download, LoaderCircle, Megaphone } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { countryName } from './countries';
import { userErrorText } from './userError';
import { CAMPAIGN_CHANNELS, CAMPAIGN_CHANNEL_LABEL, type CampaignChannel } from './campaigns';

type Campaign = { id: string; code: string; name: string; country: string; channel: CampaignChannel; channelLabel: string; active: boolean; createdAt: string; revision: number; link: string; stats: { signups: number; dossiers: number; paid: number } };
type List = { items: Campaign[]; countries: string[]; windowDays: number };

export function AdminCampaigns() {
  const [data, setData] = useState<List | null>(null);
  const [err, setErr] = useState('');
  const [name, setName] = useState('');
  const [country, setCountry] = useState('');
  const [channel, setChannel] = useState<CampaignChannel | ''>('');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => request<List>('/v2/admin/campaigns', { fresh: true }).then(d => { setData(d); setErr(''); setCountry(c => c || (d.countries.includes('CI') ? 'CI' : d.countries[0] ?? '')); }).catch(e => setErr(userErrorText(e, L('Les campagnes n’ont pas pu être chargées.'))));
  useEffect(() => { void load(); }, []);

  async function create() {
    if (!name.trim() || !country || !channel || busy) return;
    setBusy('new'); setMsg('');
    try { await request('/v2/admin/campaigns', { method: 'POST', body: JSON.stringify({ name: name.trim(), country, channel }) }); setName(''); setChannel(''); setMsg(L('Campagne créée. Télécharge son QR code ci-dessous.')); await load(); }
    catch (e) { setMsg(userErrorText(e, L('La campagne n’a pas pu être créée. Réessaie.'))); }
    finally { setBusy(''); }
  }
  async function toggle(c: Campaign) {
    setBusy(c.id); setMsg('');
    try { await request(`/v2/admin/campaigns/${c.id}/active`, { method: 'POST', body: JSON.stringify({ active: !c.active, revision: c.revision }) }); await load(); }
    catch (e) { setMsg(userErrorText(e, L('Le changement n’a pas pu être enregistré. Réessaie.'))); }
    finally { setBusy(''); }
  }
  async function qr(c: Campaign) {
    try {
      const url = await QRCode.toDataURL(c.link, { margin: 2, width: 720, errorCorrectionLevel: 'M' });
      const a = document.createElement('a'); a.href = url; a.download = `QR-${c.country}-${c.code}.png`; a.click();
    } catch { setMsg(L('Le QR code n’a pas pu être créé. Réessaie.')); }
  }
  async function copy(c: Campaign) {
    try { await navigator.clipboard.writeText(c.link); setMsg(L('Lien copié.')); } catch { setMsg(L('Sélectionne et copie le lien.')); }
  }

  if (err) return <section className="c5-panel"><h2 className="c5-panel-title"><Megaphone size={18} /> {L('Liens et QR codes de campagne')}</h2><p className="one-r-error" role="alert">{err}</p></section>;
  return <section className="c5-panel" aria-labelledby="camp-title">
    <h2 className="c5-panel-title" id="camp-title"><Megaphone size={18} /> {L('Liens et QR codes de campagne')}</h2>
    <p className="c5-note">{L('Le lien mène à la page du pays, dans sa langue. Il ne contient qu’un code : aucun nom, téléphone ni document.')} {data ? `${L('Une inscription compte pour la première campagne vue, pendant')} ${data.windowDays} ${L('jours')}.` : ''}</p>
    {!data ? <p className="c5-note">{L('Chargement…')}</p> : <>
      <div className="c5-form" style={{ marginTop: 10 }}>
        <label className="c5-field">{L('Nom de la campagne')}<input value={name} maxLength={80} onChange={e => setName(e.target.value)} placeholder={L('Affiches marché d’Adjamé')} /></label>
        <label className="c5-field">{L('Pays')}<select value={country} onChange={e => setCountry(e.target.value)}>{data.countries.map(c => <option key={c} value={c}>{countryName(c)}</option>)}</select></label>
        <label className="c5-field">{L('Canal')}<select value={channel} onChange={e => setChannel(e.target.value as CampaignChannel)}><option value="">{L('Choisis…')}</option>{CAMPAIGN_CHANNELS.map(c => <option key={c} value={c}>{L(CAMPAIGN_CHANNEL_LABEL[c])}</option>)}</select></label>
      </div>
      <div className="c5-actions"><button type="button" className="c5-btn" disabled={!name.trim() || !country || !channel || busy === 'new'} onClick={() => void create()}>{busy === 'new' ? <LoaderCircle size={16} className="animate-spin" /> : null}{L('Créer le lien')}</button></div>
      {msg && <p className="c5-note" role="status">{msg}</p>}
      {!data.items.length ? <p className="c5-note">{L('Aucune campagne pour le moment.')}</p> : <div className="c5-table-wrap"><table className="c5-table">
        <thead><tr><th>{L('Campagne')}</th><th>{L('Pays')}</th><th>{L('Inscriptions')}</th><th>{L('Dossiers')}</th><th>{L('Payés')}</th><th>{L('État')}</th><th>{L('Actions')}</th></tr></thead>
        <tbody>{data.items.map(c => <tr key={c.id}>
          <td><strong>{c.name}</strong><br /><small>{L(c.channelLabel)} · <code>{c.code}</code></small></td>
          <td>{countryName(c.country)}</td>
          <td>{c.stats.signups}</td><td>{c.stats.dossiers}</td><td>{c.stats.paid}</td>
          <td>{c.active ? L('Active') : L('Coupée')}</td>
          <td><div className="c5-actions" style={{ marginTop: 0 }}>
            <button type="button" className="c5-btn secondary small" onClick={() => void qr(c)}><Download size={14} />{L('QR code')}</button>
            <button type="button" className="c5-btn secondary small" onClick={() => void copy(c)} aria-label={`${L('Copier le lien')} ${c.name}`}><Copy size={14} />{L('Lien')}</button>
            <button type="button" className="c5-btn secondary small" disabled={busy === c.id} onClick={() => void toggle(c)}>{c.active ? L('Couper') : L('Réactiver')}</button>
          </div></td>
        </tr>)}</tbody>
      </table></div>}
      <p className="c5-note">{L('Un lien coupé mène toujours à la page normale du pays, sans rien compter. Les comptes qui existaient avant l’arrivée par le lien ne comptent pas.')}</p>
    </>}
  </section>;
}
