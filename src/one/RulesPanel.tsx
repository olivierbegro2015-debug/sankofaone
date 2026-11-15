// Lot B (F21) : règles versionnées, partagé par le back-office et l'espace « Relecture » du second relecteur.
import { useCallback, useEffect, useState } from 'react';
import { Plus, RotateCcw, Scale } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { RULE_CATEGORIES, RULE_CATEGORY_LABEL, RULE_STATUS_LABEL, majorityText, type CaseResult, type RuleCase, type RuleStatus, type RuleVersion } from './regulatoryRules';
import './rules.css';

type Version = RuleVersion & { authorName: string; approvedName: string | null; publishedName: string | null; publishedAt: string | null; retiredNote: string | null; aiAssisted: boolean; createdAt: string; results: CaseResult[] };
type Rule = { id: string; key: string; country: string; authority: string; category: string; legalForm: string | null; title: string; currentVersionId: string | null; versions: Version[]; events: { action: string; actorName: string; note: string; createdAt: string }[] };
type Data = { me: string; today: string; rules: Rule[] };

const day = (v: string) => new Date(`${v.slice(0, 10)}T12:00:00Z`).toLocaleDateString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
type CaseForm = { name: string; total: string; present: string; votesFor: string; adopted: boolean };
type Form = { key: string; title: string; country: string; authority: string; category: string; legalForm: string; organ: string; majority: 'fraction' | 'unanimity'; num: string; den: string; base: 'capital' | 'present'; strict: boolean; quorum: boolean; qNum: string; qDen: string; pieces: string; deadline: string; sourceTitle: string; sourceUrl: string; effectiveFrom: string; effectiveTo: string; aiAssisted: boolean; cases: CaseForm[] };
const EMPTY_CASE: CaseForm = { name: '', total: '', present: '', votesFor: '', adopted: true };
const emptyForm = (country: string, today: string): Form => ({ key: '', title: '', country, authority: '', category: 'corporate_change', legalForm: '', organ: '', majority: 'fraction', num: '', den: '', base: 'capital', strict: false, quorum: false, qNum: '', qDen: '', pieces: '', deadline: '', sourceTitle: '', sourceUrl: '', effectiveFrom: today, effectiveTo: '', aiAssisted: false, cases: [{ ...EMPTY_CASE }] });
const fromVersion = (r: Rule, v: Version, today: string): Form => {
  const m = v.body.majority;
  return { ...emptyForm(r.country, today), key: r.key, title: r.title, authority: r.authority, category: r.category, legalForm: r.legalForm ?? '', organ: v.body.organ,
    majority: m.type, num: m.type === 'fraction' ? String(m.num) : '', den: m.type === 'fraction' ? String(m.den) : '', base: m.type === 'fraction' ? m.base : 'capital', strict: m.type === 'fraction' ? m.strict : false,
    quorum: Boolean(v.body.quorum), qNum: v.body.quorum ? String(v.body.quorum.num) : '', qDen: v.body.quorum ? String(v.body.quorum.den) : '', pieces: v.body.pieces.join('\n'), deadline: v.body.deadlineDays ? String(v.body.deadlineDays) : '',
    sourceTitle: v.sourceTitle, sourceUrl: v.sourceUrl ?? '', effectiveFrom: v.status === 'DRAFT' ? v.effectiveFrom : today, effectiveTo: v.effectiveTo ?? '', aiAssisted: v.aiAssisted,
    cases: v.cases.map((c: RuleCase) => ({ name: c.name, total: String(c.input.total), present: String(c.input.present), votesFor: String(c.input.votesFor), adopted: c.expected.adopted })) };
};
const n = (s: string) => (s.trim() === '' ? NaN : Number(s));
const draftOf = (f: Form) => ({
  body: { organ: f.organ, majority: f.majority === 'unanimity' ? { type: 'unanimity' } : { type: 'fraction', num: n(f.num), den: n(f.den), base: f.base, strict: f.strict },
    quorum: f.quorum ? { num: n(f.qNum), den: n(f.qDen) } : null, pieces: f.pieces.split('\n').map(s => s.trim()).filter(Boolean), deadlineDays: f.deadline.trim() ? n(f.deadline) : null },
  cases: f.cases.filter(c => c.name.trim()).map(c => ({ name: c.name, input: { total: n(c.total), present: n(c.present), votesFor: n(c.votesFor) }, expected: { adopted: c.adopted } })),
  sourceTitle: f.sourceTitle, sourceUrl: f.sourceUrl || null, effectiveFrom: f.effectiveFrom, effectiveTo: f.effectiveTo || null, aiAssisted: f.aiAssisted,
});

function RuleForm({ initial, isNew, countries, busy, onCancel, onSave }: { initial: Form; isNew: boolean; countries: string[]; busy: boolean; onCancel: () => void; onSave: (f: Form) => void }) {
  const [f, setF] = useState(initial);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF(x => ({ ...x, [k]: v }));
  const setCase = (i: number, patch: Partial<CaseForm>) => setF(x => ({ ...x, cases: x.cases.map((c, j) => j === i ? { ...c, ...patch } : c) }));
  return <form className="rl-form" onSubmit={e => { e.preventDefault(); onSave(f); }}>
    {isNew && <div className="rl-grid">
      <label className="c5-field">{L('Identifiant stable')}<input value={f.key} onChange={e => set('key', e.target.value)} placeholder="ci.sarl.transfert-siege" required /></label>
      <label className="c5-field">{L('Titre')}<input value={f.title} onChange={e => set('title', e.target.value)} required /></label>
      <label className="c5-field">{L('Pays')}<select value={f.country} onChange={e => set('country', e.target.value)}>{countries.map(c => <option key={c} value={c}>{c}</option>)}</select></label>
      <label className="c5-field">{L('Autorité')}<input value={f.authority} onChange={e => set('authority', e.target.value)} placeholder={L('Greffe du tribunal de commerce')} required /></label>
      <label className="c5-field">{L('Catégorie')}<select value={f.category} onChange={e => set('category', e.target.value)}>{RULE_CATEGORIES.map(c => <option key={c} value={c}>{L(RULE_CATEGORY_LABEL[c])}</option>)}</select></label>
      <label className="c5-field">{L('Forme concernée')}<input value={f.legalForm} onChange={e => set('legalForm', e.target.value)} placeholder="SARL" /></label>
    </div>}
    <div className="rl-grid">
      <label className="c5-field rl-wide">{L('Organe qui décide')}<input value={f.organ} onChange={e => set('organ', e.target.value)} required /></label>
      <label className="c5-field">{L('Majorité')}<select value={f.majority} onChange={e => set('majority', e.target.value as Form['majority'])}><option value="fraction">{L('Fraction')}</option><option value="unanimity">{L('Unanimité')}</option></select></label>
      {f.majority === 'fraction' && <>
        <label className="c5-field">{L('Comparaison')}<select value={f.strict ? 'gt' : 'gte'} onChange={e => set('strict', e.target.value === 'gt')}><option value="gte">{L('Au moins')}</option><option value="gt">{L('Plus de')}</option></select></label>
        <label className="c5-field">{L('Fraction (haut / bas)')}<span className="rl-pair"><input inputMode="numeric" value={f.num} onChange={e => set('num', e.target.value)} aria-label={L('Numérateur')} /> / <input inputMode="numeric" value={f.den} onChange={e => set('den', e.target.value)} aria-label={L('Dénominateur')} /></span></label>
        <label className="c5-field">{L('Calculée sur')}<select value={f.base} onChange={e => set('base', e.target.value as Form['base'])}><option value="capital">{L('Les parts')}</option><option value="present">{L('Les voix présentes')}</option></select></label>
      </>}
      <label className="rl-check"><input type="checkbox" checked={f.quorum} onChange={e => set('quorum', e.target.checked)} /><span>{L('Quorum exigé')}</span></label>
      {f.quorum && <label className="c5-field">{L('Quorum (haut / bas)')}<span className="rl-pair"><input inputMode="numeric" value={f.qNum} onChange={e => set('qNum', e.target.value)} aria-label={L('Numérateur')} /> / <input inputMode="numeric" value={f.qDen} onChange={e => set('qDen', e.target.value)} aria-label={L('Dénominateur')} /></span></label>}
      <label className="c5-field">{L('Délai (jours)')}<input inputMode="numeric" value={f.deadline} onChange={e => set('deadline', e.target.value)} /></label>
      <label className="c5-field rl-wide">{L('Pièces (une par ligne)')}<textarea rows={3} value={f.pieces} onChange={e => set('pieces', e.target.value)} /></label>
      <label className="c5-field rl-wide">{L('Source officielle (texte et article)')}<input value={f.sourceTitle} onChange={e => set('sourceTitle', e.target.value)} required /></label>
      <label className="c5-field rl-wide">{L('Lien de la source')}<input value={f.sourceUrl} onChange={e => set('sourceUrl', e.target.value)} placeholder="https://" /></label>
      <label className="c5-field">{L('Date d’effet')}<input type="date" value={f.effectiveFrom} onChange={e => set('effectiveFrom', e.target.value)} required /></label>
      <label className="c5-field">{L('Date de fin (facultatif)')}<input type="date" value={f.effectiveTo} onChange={e => set('effectiveTo', e.target.value)} /></label>
      <label className="rl-check"><input type="checkbox" checked={f.aiAssisted} onChange={e => set('aiAssisted', e.target.checked)} /><span>{L('Rédigée avec l’aide de l’IA')}</span></label>
    </div>
    <fieldset className="rl-cases"><legend>{L('Cas témoins')}</legend>
      {f.cases.map((c, i) => <div className="rl-case" key={i}>
        <input value={c.name} onChange={e => setCase(i, { name: e.target.value })} placeholder={L('Nom du cas')} aria-label={L('Nom du cas')} />
        <input inputMode="numeric" value={c.total} onChange={e => setCase(i, { total: e.target.value })} placeholder={L('Total')} aria-label={L('Total des parts ou associés')} />
        <input inputMode="numeric" value={c.present} onChange={e => setCase(i, { present: e.target.value })} placeholder={L('Présents')} aria-label={L('Présents ou représentés')} />
        <input inputMode="numeric" value={c.votesFor} onChange={e => setCase(i, { votesFor: e.target.value })} placeholder={L('Voix pour')} aria-label={L('Voix pour')} />
        <select value={c.adopted ? 'yes' : 'no'} onChange={e => setCase(i, { adopted: e.target.value === 'yes' })} aria-label={L('Résultat attendu')}><option value="yes">{L('Adoptée')}</option><option value="no">{L('Refusée')}</option></select>
      </div>)}
      <button type="button" className="c5-btn secondary small" onClick={() => set('cases', [...f.cases, { ...EMPTY_CASE }])}><Plus size={14} />{L('Ajouter un cas')}</button>
    </fieldset>
    <div className="c5-actions"><button className="c5-btn small" disabled={busy}>{L('Enregistrer le brouillon')}</button><button type="button" className="c5-btn secondary small" onClick={onCancel}>{L('Annuler')}</button></div>
  </form>;
}

export function RulesPanel({ base, countries }: { base: string; countries: string[] }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ rule: Rule | null; form: Form } | null>(null);
  const load = useCallback(() => request<Data>(base, { fresh: true }).then(r => { setData(r); setError(''); }).catch(e => setError((e as Error).message)), [base]);
  useEffect(() => { void load(); }, [load]);
  const act = async (path: string, body: unknown, confirmText?: string) => {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(true); setError('');
    try { await request(`${base}${path}`, { method: 'POST', body: JSON.stringify(body) }); setEditing(null); await load(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const ask = (label: string) => { const v = prompt(L(label)); return v && v.trim().length >= 5 ? v.trim() : null; };
  const save = (f: Form) => {
    const draft = draftOf(f);
    if (editing?.rule) void act(`/${editing.rule.id}/draft`, draft);
    else void act('', { key: f.key, title: f.title, country: f.country, authority: f.authority, category: f.category, legalForm: f.legalForm, draft });
  };
  if (!data) return <section className="c5-panel">{error ? <p className="one-r-error" role="alert">{error} <button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></p> : <p role="status">{L('Chargement des règles…')}</p>}</section>;
  return <section className="c5-panel rl-panel" aria-labelledby="rl-title">
    <div className="c5-panel-head"><h2 className="c5-panel-title" id="rl-title"><Scale size={18} /> {L('Règles versionnées')}</h2>
      {!editing && <button type="button" className="c5-btn small" onClick={() => setEditing({ rule: null, form: emptyForm(countries[0] ?? 'CI', data.today) })}><Plus size={14} />{L('Nouvelle règle')}</button>}</div>
    <p className="c5-td-sub">{L('Celui qui écrit une règle ne peut ni l’approuver ni la publier. Seule une version publiée et en vigueur à la date du dossier sert à produire un acte.')}</p>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {editing && <RuleForm key={editing.rule?.id ?? 'new'} initial={editing.form} isNew={!editing.rule} countries={countries} busy={busy} onCancel={() => setEditing(null)} onSave={save} />}
    {!data.rules.length && !editing && <p className="c5-td-sub">{L('Aucune règle pour le moment.')}</p>}
    <ul className="rl-list">{data.rules.map(r => {
      const current = r.versions.find(v => v.id === r.currentVersionId);
      const published = r.versions.filter(v => v.status === 'PUBLISHED').length;
      const open = r.versions.find(v => v.status === 'DRAFT' || v.status === 'IN_REVIEW' || v.status === 'APPROVED');
      const latest = r.versions[r.versions.length - 1];
      return <li key={r.id} className="rl-rule">
        <div className="rl-rule-head"><span><b>{r.title}</b><small className="c5-td-sub">{r.key} · {r.country} · {L(RULE_CATEGORY_LABEL[r.category as keyof typeof RULE_CATEGORY_LABEL] ?? r.category)}{r.legalForm ? ` · ${r.legalForm}` : ''} · {r.authority}</small>
          <small className={current ? 'c5-review-ok' : 'c5-prio-high'}>{current ? `${L('En vigueur')} : v${current.version} ${L('depuis le')} ${day(current.effectiveFrom)}` : L('Aucune version en vigueur : aucun acte ne peut s’appuyer sur cette règle.')}</small></span>
          <span className="c5-act-actions">
            {!open && latest && !editing && <button type="button" className="c5-btn secondary small" onClick={() => setEditing({ rule: r, form: fromVersion(r, latest, data.today) })}>{L('Nouvelle version')}</button>}
            {current && published > 1 && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => { const note = ask('Raison du retour à la version précédente (5 caractères au moins)'); if (note) void act(`/${r.id}/rollback`, { note }); }}><RotateCcw size={14} />{L('Revenir à la version précédente')}</button>}
          </span></div>
        <ol className="rl-versions">{[...r.versions].reverse().map(v => {
          const mine = v.authorId === data.me;
          const ok = v.results.filter(x => x.pass).length;
          return <li key={v.id} className={`rl-v rl-${v.status.toLowerCase()}`}>
            <span><b>v{v.version} · {L(RULE_STATUS_LABEL[v.status as RuleStatus])}</b>
              <small className="c5-td-sub">{v.body.organ} · {L(majorityText(v.body.majority))}{v.body.quorum ? ` · ${L('quorum')} ${v.body.quorum.num}/${v.body.quorum.den}` : ''}{v.body.deadlineDays ? ` · ${v.body.deadlineDays} ${L('jours')}` : ''}</small>
              <small className="c5-td-sub">{L('Effet')} {day(v.effectiveFrom)}{v.effectiveTo ? ` → ${day(v.effectiveTo)}` : ''} · {v.sourceUrl ? <a href={v.sourceUrl} target="_blank" rel="noreferrer">{v.sourceTitle}</a> : v.sourceTitle}{v.aiAssisted ? ` · ${L('rédigée avec l’aide de l’IA')}` : ''}</small>
              <small className="c5-td-sub">{L('Écrite par')} {v.authorName || '—'}{v.approvedName ? ` · ${L('approuvée par')} ${v.approvedName}` : ''}{v.publishedName ? ` · ${L('publiée par')} ${v.publishedName}` : ''}{v.retiredNote ? ` · « ${v.retiredNote} »` : ''}</small>
              <small className={ok === v.results.length && ok > 0 ? 'c5-review-ok' : 'c5-prio-high'}>{L('Cas témoins')} : {ok}/{v.results.length} {L('conformes')}{v.results.filter(x => !x.pass).map(x => ` · « ${x.name} » ${L('donne')} ${x.got ? L('adoptée') : L('refusée')}`).join('')}</small></span>
            <span className="c5-act-actions">
              {v.status === 'DRAFT' && mine && !editing && <button type="button" className="c5-btn secondary small" onClick={() => setEditing({ rule: r, form: fromVersion(r, v, data.today) })}>{L('Modifier')}</button>}
              {v.status === 'DRAFT' && <button type="button" className="c5-btn small" disabled={busy} onClick={() => void act(`/${r.id}/versions/${v.id}/submit`, {})}>{L('Envoyer en relecture')}</button>}
              {v.status === 'IN_REVIEW' && !mine && <button type="button" className="c5-btn small" disabled={busy} onClick={() => void act(`/${r.id}/versions/${v.id}/approve`, {}, L('Approuver cette version ? Ton nom est noté.'))}>{L('Approuver')}</button>}
              {v.status === 'IN_REVIEW' && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => { const note = ask('Ce qu’il faut corriger (5 caractères au moins)'); if (note) void act(`/${r.id}/versions/${v.id}/send_back`, { note }); }}>{L('Renvoyer à l’auteur')}</button>}
              {v.status === 'IN_REVIEW' && mine && <small className="c5-td-sub">{L('Une autre personne doit l’approuver.')}</small>}
              {v.status === 'APPROVED' && !mine && <button type="button" className="c5-btn small" disabled={busy} onClick={() => void act(`/${r.id}/versions/${v.id}/publish`, {}, L('Publier cette version ? Elle s’appliquera aux dossiers à partir de sa date d’effet.'))}>{L('Publier')}</button>}
              {v.status === 'APPROVED' && mine && <small className="c5-td-sub">{L('Une autre personne doit la publier.')}</small>}
              {(v.status === 'PUBLISHED' || v.status === 'APPROVED' || v.status === 'DRAFT') && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => { const note = ask('Raison du retrait (5 caractères au moins)'); if (note) void act(`/${r.id}/versions/${v.id}/retire`, { note }); }}>{L('Retirer')}</button>}
            </span>
          </li>;
        })}</ol>
        {r.events.length > 0 && <details className="rl-events"><summary>{L('Journal')}</summary><ul>{r.events.map((e, i) => <li key={i}><small className="c5-td-sub">{new Date(e.createdAt).toLocaleString(appLocale())} · {e.action} · {e.actorName}{e.note ? ` · ${e.note}` : ''}</small></li>)}</ul></details>}
      </li>;
    })}</ul>
  </section>;
}
