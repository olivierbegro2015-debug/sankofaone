// Back-office › Au quotidien › Administrations (Côte d'Ivoire). Team-only list of the institutional accesses:
// a known portal opens in a new tab, anything else stays an internal procedure. Each access has a fiche whose
// journal is an internal trace only: nothing is filed, paid or sent to the client from here.
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Search } from 'lucide-react';
import { L } from './appI18n';
import { request } from './api';
import { useLangRefresh } from './useUiLang';
import './institutionsTerms';
import { INSTITUTIONS, MODULES, MODULE_LABEL, OP_ACTIONS, OP_BUTTON, OP_LABEL, connectionLevel, filterInstitutions, openReminders, operationError, paidTotal,
  type Institution, type InstitutionFilter, type InternalTool, type OpAction, type Operation } from './institutions';

type OpenTab = Extract<InternalTool, { tab: string }>['tab'] | 'ops' | 'conversations';
const today = () => new Date().toISOString().slice(0, 10);
const fcfa = (n: number) => `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} FCFA`;
const day = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
/** Where the team does the work behind an action, when SANKOFA ONE already has the tool. */
const ACTION_TAB: Partial<Record<OpAction, [string, OpenTab]>> = {
  PREPARE: ['Ouvrir la file des dossiers', 'queue'], RETRIEVE: ['Ouvrir les documents', 'docs'], INFORM: ['Ouvrir WhatsApp Business Center', 'conversations'],
};
const HINT: Record<OpAction, string> = {
  PREPARE: 'Note que les pièces du client sont réunies.', TRANSMIT: 'Note le dépôt fait auprès de l’administration et son numéro.',
  TRACK: 'Note l’état d’avancement lu sur le portail ou au guichet.', RETRIEVE: 'Note le document délivré ; range-le ensuite dans le dossier du client.',
  PAYMENT: 'Note les frais payés à l’administration et la référence du reçu.', REMINDER: 'Choisis la date à laquelle il faudra relancer.',
  INFORM: 'Note que le client a été prévenu ; le message s’envoie depuis WhatsApp Business Center.',
};

function Portal({ x }: { x: Institution }) {
  if (!x.url) return <span className="c5-badge warm">{L('Procédure interne · portail à confirmer')}</span>;
  return <>
    <a className="c5-btn small" href={x.url} target="_blank" rel="noopener noreferrer">{L('Ouvrir le portail')} <ExternalLink size={14} aria-hidden /></a>
    {x.more && <a className="c5-btn secondary small" href={x.more.url} target="_blank" rel="noopener noreferrer">{x.more.label} <ExternalLink size={14} aria-hidden /></a>}
  </>;
}
function Tool({ x, onOpenTab }: { x: Institution; onOpenTab: (tab: OpenTab) => void }) {
  if (!x.tool) return null;
  return 'tab' in x.tool
    ? <button type="button" className="c5-btn secondary small" onClick={() => onOpenTab((x.tool as { tab: OpenTab }).tab)}>{L(x.toolLabel ?? 'Ouvrir')}</button>
    : <a className="c5-btn secondary small" href={x.tool.href} target="_blank" rel="noopener noreferrer">{L(x.toolLabel ?? 'Ouvrir')}</a>;
}
const levelText = (x: Institution) => connectionLevel(x) === 'REDIRECT'
  ? (x.confirmed ? 'Niveau 1 : adresse officielle confirmée par la direction' : 'Niveau 1 : redirection vers le portail officiel')
  : 'Niveau 2 : traité dans SANKOFA ONE';

function Fiche({ x, onBack, onOpenTab, onChanged }: { x: Institution; onBack: () => void; onOpenTab: (tab: OpenTab) => void; onChanged: () => void }) {
  const [ops, setOps] = useState<Operation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [action, setAction] = useState<OpAction | null>(null);
  const [form, setForm] = useState({ subject: '', reference: '', note: '', amount: '', dueOn: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => { setFailed(false); return request<{ operations: Operation[] }>(`/v2/admin/institution-ops/${x.id}`, { fresh: true }).then(r => setOps(r.operations)).catch(() => setFailed(true)); }, [x.id]);
  useEffect(() => { void load(); }, [load]);
  const set = (k: keyof typeof form, v: string) => setForm(f => ({ ...f, [k]: v }));
  const save = async () => {
    if (!action) return;
    const input = { action, subject: form.subject.trim(), reference: form.reference.trim(), note: form.note.trim(), amountFcfa: action === 'PAYMENT' ? Number(form.amount.replace(/\s/g, '')) : null, dueOn: action === 'REMINDER' ? form.dueOn || null : null };
    const problem = operationError(input, today());
    if (problem) { setError(problem); return; }
    setBusy(true); setError('');
    try {
      await request(`/v2/admin/institution-ops/${x.id}`, { method: 'POST', body: JSON.stringify(input) });
      setAction(null); setForm({ subject: '', reference: '', note: '', amount: '', dueOn: '' }); await load(); onChanged();
    } catch (e) { setError(e instanceof Error ? e.message : 'Enregistrement impossible.'); } finally { setBusy(false); }
  };
  const done = async (id: string) => {
    setBusy(true); setError('');
    try { await request(`/v2/admin/institution-ops/${x.id}`, { method: 'POST', body: JSON.stringify({ closes: id }) }); await load(); onChanged(); }
    catch (e) { setError(e instanceof Error ? e.message : 'Enregistrement impossible.'); } finally { setBusy(false); }
  };
  const reminders = ops ? openReminders(ops, today()) : [];
  const shortcut = action ? ACTION_TAB[action] : undefined;
  return <section className="c5-panel" data-testid="institution-fiche">
    <button type="button" className="c5-btn secondary small" onClick={onBack}><ArrowLeft size={14} aria-hidden /> {L('Toutes les administrations')}</button>
    <div className="inst-fiche-head">
      <p className="inst-meta"><span>{L(MODULE_LABEL[x.module])}</span>{x.priority === 'HIGH' && <span className="inst-prio">{L('Prioritaire')}</span>}{x.launch !== undefined && <span>{L('Lancement')} {String(x.launch).padStart(2, '0')}</span>}</p>
      <h2 className="c5-panel-title">{x.button}</h2>
      <p className="inst-org">{x.institution}</p>
      <p>{L(x.use)}</p>
      <p className="inst-level">{L(levelText(x))}</p>
    </div>
    <h3 className="inst-sub">{L('Accéder au portail')}</h3>
    <div className="inst-actions"><Portal x={x} /><Tool x={x} onOpenTab={onOpenTab} /></div>
    <h3 className="inst-sub">{L('Noter une opération')}</h3>
    <div className="inst-chips" role="group" aria-label={L('Noter une opération')}>{OP_ACTIONS.map(a => <button key={a} type="button" className="inst-chip" aria-pressed={action === a} onClick={() => { setAction(action === a ? null : a); setError(''); }}>{L(OP_BUTTON[a])}</button>)}</div>
    {action && <form className="inst-form" onSubmit={e => { e.preventDefault(); void save(); }}>
      <p className="c5-note">{L(HINT[action])}</p>
      {shortcut && <button type="button" className="c5-btn secondary small" onClick={() => onOpenTab(shortcut[1])}>{L(shortcut[0])}</button>}
      <div className="c5-form">
        <label className="c5-field">{L('Entreprise ou dossier concerné')}<input value={form.subject} maxLength={120} required onChange={e => set('subject', e.target.value)} /></label>
        <label className="c5-field">{L(action === 'PAYMENT' ? 'Référence du reçu' : 'Référence (facultatif)')}<input value={form.reference} maxLength={120} onChange={e => set('reference', e.target.value)} /></label>
        {action === 'PAYMENT' && <label className="c5-field">{L('Montant payé (FCFA)')}<input value={form.amount} inputMode="numeric" maxLength={11} onChange={e => set('amount', e.target.value.replace(/[^\d\s]/g, ''))} /></label>}
        {action === 'REMINDER' && <label className="c5-field">{L('Date de relance')}<input type="date" value={form.dueOn} min={today()} onChange={e => set('dueOn', e.target.value)} /></label>}
        <label className="c5-field inst-wide">{L('Note (facultatif)')}<textarea value={form.note} maxLength={600} rows={2} onChange={e => set('note', e.target.value)} /></label>
      </div>
      <div className="inst-actions"><button type="submit" className="c5-btn small" disabled={busy}>{L('Enregistrer dans l’historique')}</button><button type="button" className="c5-btn secondary small" onClick={() => setAction(null)}>{L('Annuler')}</button></div>
    </form>}
    {error && <p role="alert" className="inst-error">{L(error)}</p>}
    {reminders.length > 0 && <><h3 className="inst-sub">{L('Relances à faire')}</h3>
      <ul className="inst-log">{reminders.map(r => <li key={r.id}><div><strong>{r.subject}</strong> · {day(r.dueOn ?? '')}{r.late && <span className="c5-badge warm">{L('En retard')}</span>}{r.note && <p>{r.note}</p>}</div>
        <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void done(r.id)}>{L('Relance faite')}</button></li>)}</ul></>}
    <h3 className="inst-sub">{L('Historique')}</h3>
    {failed ? <p role="alert">{L('Chargement impossible.')} <button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></p>
      : !ops ? <p role="status" className="c5-note">{L('Chargement…')}</p>
      : ops.length === 0 ? <p className="c5-note">{L('Aucune opération notée pour cette administration.')}</p>
      : <>{paidTotal(ops) > 0 && <p className="c5-note">{L('Frais notés')} : <strong>{fcfa(paidTotal(ops))}</strong></p>}
        <ul className="inst-log">{ops.map(o => <li key={o.id}><div><strong>{L(OP_LABEL[o.action])}</strong> · {o.subject}
          <p className="inst-level">{day(o.at)}{o.by && ` · ${o.by}`}{o.reference && ` · ${o.reference}`}{o.amountFcfa !== null && ` · ${fcfa(o.amountFcfa)}`}{o.action === 'REMINDER' && o.dueOn && ` · ${day(o.dueOn)}`}</p>
          {o.note && <p>{o.note}</p>}</div></li>)}</ul></>}
    <p className="c5-note">{L('Cet historique est une trace interne de l’équipe. Il ne dépose rien, ne paie rien et n’envoie aucun message au client.')}</p>
  </section>;
}

export function AdminInstitutions({ onOpenTab }: { onOpenTab: (tab: OpenTab) => void }) {
  useLangRefresh();
  const [filter, setFilter] = useState<InstitutionFilter>('LAUNCH');
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [reminders, setReminders] = useState<Operation[]>([]);
  const loadReminders = useCallback(() => { void request<{ operations: Operation[] }>('/v2/admin/institution-ops', { fresh: true }).then(r => setReminders(r.operations)).catch(() => setReminders([])); }, []);
  useEffect(loadReminders, [loadReminders]);
  const current = INSTITUTIONS.find(x => x.id === open);
  if (current) return <Fiche x={current} onBack={() => setOpen(null)} onOpenTab={onOpenTab} onChanged={loadReminders} />;
  const pending = openReminders(reminders, today());
  const list = filterInstitutions(filter, search);
  const chips: [InstitutionFilter, string, number][] = [['LAUNCH', 'Les 12 du lancement', filterInstitutions('LAUNCH').length], ['ALL', 'Toutes', INSTITUTIONS.length], ...MODULES.map(m => [m, MODULE_LABEL[m], filterInstitutions(m).length] as [InstitutionFilter, string, number])];
  return <section className="c5-panel" data-testid="admin-institutions">
    <div className="c5-panel-head"><div><h2 className="c5-panel-title">{L('Administrations de Côte d’Ivoire')}</h2>
      <p className="c5-note">{L('Accès réservés à l’équipe. Le portail officiel s’ouvre dans un nouvel onglet ; chaque fiche garde l’historique de ce que l’équipe a fait. Aucune liaison automatique sans convention signée.')}</p></div></div>
    <label className="bo-search"><Search size={16} aria-hidden /><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder={L('Chercher une administration')} aria-label={L('Chercher une administration')} /></label>
    <div className="inst-chips" role="group" aria-label={L('Filtrer')}>{chips.map(([id, label, n]) => <button key={id} type="button" aria-pressed={filter === id} className="inst-chip" onClick={() => setFilter(id)}>{L(label)} <span>{n}</span></button>)}</div>
    {list.length === 0 ? <p className="c5-note">{L('Aucune administration ne correspond.')}</p> : <ul className="inst-grid">{list.map(x => {
      const due = pending.filter(r => r.institutionId === x.id).length;
      return <li key={x.id} className="inst-card">
        <p className="inst-meta"><span>{L(MODULE_LABEL[x.module])}</span>{x.priority === 'HIGH' && <span className="inst-prio">{L('Prioritaire')}</span>}{x.launch !== undefined && <span>{L('Lancement')} {String(x.launch).padStart(2, '0')}</span>}</p>
        <h3>{x.button}</h3>
        <p className="inst-org">{x.institution}</p>
        <p className="inst-use">{L(x.use)}</p>
        <div className="inst-actions"><Portal x={x} />
          <button type="button" className="c5-btn secondary small" onClick={() => setOpen(x.id)}>{L('Ouvrir la fiche')}{due > 0 && <span className="inst-due">{due}</span>}</button></div>
        <p className="inst-level">{L(levelText(x))}</p>
      </li>;
    })}</ul>}
  </section>;
}
