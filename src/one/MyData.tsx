import './lotBTerms';
// « Mes données » (Mon compte): what is kept, optional consents, JSON export and account deletion.
import '@/one/lot12Terms';
import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Download, FileLock2, ListChecks, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { L, appLocale } from './appI18n';
import { CONSENTS, DATA_REGISTER, REGISTER_RECIPIENTS, REGISTER_TERRITORIES } from './privacy';
import { exportMyData, myDataSummary, setConsent } from './privacy.functions';
import { DELETE_CONFIRMATION, deleteMyAccount } from './account.functions';

type Summary = Awaited<ReturnType<typeof myDataSummary>>;

export function MyDataPanel() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const load = () => void myDataSummary().then(setSummary).catch(() => setError(L('Chargement impossible. Réessaie.')));
  useEffect(load, []);

  async function toggle(purpose: (typeof CONSENTS)[number]['id'], granted: boolean) {
    setBusy(purpose); setError(''); setNotice('');
    try { const r = await setConsent({ data: { purpose, granted } }); if (r.ok) { setNotice(L('Ton choix est enregistré.')); load(); } else setError(r.message); }
    catch { setError(L('Enregistrement impossible. Réessaie.')); }
    finally { setBusy(''); }
  }
  async function download() {
    setBusy('export'); setError(''); setNotice('');
    try {
      const r = await exportMyData();
      if (!r.ok) { setError(r.message); return; }
      const url = URL.createObjectURL(new Blob([r.json], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = `sankofa-one-mes-donnees-${new Date().toISOString().slice(0, 10)}.json`; a.click(); URL.revokeObjectURL(url);
      setNotice(L('Export téléchargé.'));
    } catch { setError(L('L’export n’a pas pu être préparé. Réessaie.')); }
    finally { setBusy(''); }
  }
  async function remove() {
    setBusy('delete'); setError(''); setNotice('');
    try {
      const r = await deleteMyAccount({ data: { confirm: DELETE_CONFIRMATION } });
      if (!r.ok) { setError(r.message); return; }
      await supabase.auth.signOut().catch(() => {});
      location.assign('/');
    } catch { setError(L('La suppression n’a pas pu aboutir. Réessaie.')); }
    finally { setBusy(''); }
  }

  return <div className="aux-settings-grid c5-mydata">
    {error && <p role="alert" className="one-error">{error}</p>}
    {notice && <p role="status" className="c5-note ok">{notice}</p>}

    <div className="aux-panel aux-padded">
      <div className="aux-section-title"><ListChecks size={20} /><h3>{L('Mes choix')}</h3></div>
      {!summary ? <p className="c5-note">{L('Chargement…')}</p> : <ul className="c5-consents">
        {summary.consents.map(c => { const def = CONSENTS.find(x => x.id === c.id); if (!def) return null; return <li key={c.id}>
          <label className="c5-check"><input type="checkbox" checked={c.granted} disabled={busy !== '' || !c.available} onChange={e => void toggle(c.id, e.target.checked)} /> <b>{L(def.title)}</b></label>
          <p className="c5-note">{L(def.detail)}{!c.available ? ` ${L('Relie d’abord ton numéro WhatsApp.')}` : ''}{c.updatedAt ? ` · ${L('modifié le')} ${new Date(c.updatedAt).toLocaleDateString(appLocale())}` : ''}</p>
        </li>; })}
      </ul>}
    </div>

    <div className="aux-panel aux-padded">
      <div className="aux-section-title"><Download size={20} /><h3>{L('Télécharger mes données')}</h3></div>
      <p className="aux-body-copy">{L('Un fichier avec ton compte, tes entreprises, dossiers, paiements, notifications, choix et historique de sécurité.')}</p>
      <button type="button" className="c5-btn" disabled={busy !== ''} onClick={() => void download()}><Download size={16} /> {busy === 'export' ? L('Préparation…') : L('Télécharger mes données')}</button>
    </div>

    <div className="aux-panel aux-padded">
      <div className="aux-section-title"><FileLock2 size={20} /><h3>{L('Ce que SANKOFA ONE garde')}</h3></div>
      <div style={{ overflowX: 'auto' }}><table className="c5-usage"><thead><tr><th>{L('Données')}</th><th>{L('Pourquoi')}</th><th>{L('Durée')}</th><th>{L('Qui la reçoit')}</th><th>{L('Où')}</th></tr></thead><tbody>
        {DATA_REGISTER.map(r => <tr key={r.data}><td>{L(r.data)}</td><td>{L(r.purpose)}</td><td>{L(r.retention)}</td><td>{r.recipients.map(x => L(REGISTER_RECIPIENTS[x])).join(' ; ')}</td><td>{L(REGISTER_TERRITORIES[r.territory])}</td></tr>)}
      </tbody></table></div>
      <p className="c5-note"><Link to="/confidentialite">{L('Lire la politique de confidentialité')}</Link></p>
    </div>

    <div className="aux-panel aux-padded c5-danger">
      <div className="aux-section-title"><Trash2 size={20} /><h3>{L('Supprimer mon compte')}</h3></div>
      <p className="aux-body-copy">{L('Ton compte, tes accès, tes numéros de sécurité et tes choix sont effacés. Les dossiers d’entreprise, documents signés et paiements restent archivés le temps imposé par la loi, sans accès possible.')}</p>
      <label className="c5-field"><span>{L('Écris')} <b>{DELETE_CONFIRMATION}</b> {L('pour confirmer')}</span><input value={confirmText} onChange={e => setConfirmText(e.target.value.toUpperCase())} autoComplete="off" /></label>
      <button type="button" className="c5-btn c5-btn-danger" disabled={busy !== '' || confirmText !== DELETE_CONFIRMATION} onClick={() => void remove()}><Trash2 size={16} /> {busy === 'delete' ? L('Suppression…') : L('Supprimer définitivement mon compte')}</button>
    </div>
  </div>;
}
