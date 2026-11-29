// Lot C1 : le juriste local de Legalis Africa lit chaque modèle d'actes (toutes les variantes) puis le valide ou demande une correction.
// Les variantes sont rendues ici par le même code que les vrais actes ; le serveur contrôle l'empreinte avant d'enregistrer.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Scale } from 'lucide-react';
import { request } from './api';
import { L, appLocale } from './appI18n';
import { templateVariants } from './actTemplates';
import { COMMENT_MAX, OPINION_MAX, checklistFor } from './actChecklist';
import type { ChangeType } from './corporateChange';
import { openLegalQuestions } from './legalReferentialCI';
import { ciQuestionRules } from './legalRulesCI';

type Item = { country: string; type: ChangeType; label: string; fingerprint: string; validated: boolean; last: { decision: string; reviewerName: string; comment: string; createdAt: string } | null };

function Template({ item, onDone, endpoint }: { item: Item; onDone: () => Promise<void>; endpoint: string }) {
  const [open, setOpen] = useState(false);
  const [comment, setComment] = useState('');
  const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checked, setChecked] = useState<string[]>([]);
  const [opinions, setOpinions] = useState<Record<string, string>>({});
  const variants = useMemo(() => open ? templateVariants(item.country, item.type) : [], [open, item.country, item.type]);
  const list = useMemo(() => checklistFor(item.country, item.type), [item.country, item.type]);
  const allChecked = list.points.every(p => checked.includes(p.id));
  const allAnswered = list.opinions.every(q => (opinions[q.id] ?? '').trim().length >= 3);
  const toggle = (id: string) => setChecked(c => c.includes(id) ? c.filter(x => x !== id) : [...c, id]);
  const decide = async (decision: 'APPROVED' | 'CHANGES_REQUESTED') => {
    setBusy(true); setError('');
    try { await request(endpoint, { method: 'POST', body: JSON.stringify({ country: item.country, type: item.type, fingerprint: item.fingerprint, decision, comment, confirmed: read, checklist: { checked, opinions } }) }); setComment(''); setRead(false); setChecked([]); setOpinions({}); await onDone(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <details className="cc-card" onToggle={e => setOpen((e.target as HTMLDetailsElement).open)}>
    <summary className="c5-row"><span><b>{L(item.label)}</b><small className={item.validated ? 'c5-review-ok' : 'c5-td-sub'}>{item.validated ? `${L('Validé par')} ${item.last?.reviewerName} · ${new Date(item.last?.createdAt ?? '').toLocaleDateString(appLocale())}` : item.last ? `${L('Correction demandée')} : ${item.last.comment}` : L('À valider')} · {L('empreinte')} {item.fingerprint.slice(0, 12)}</small></span></summary>
    {variants.map(v => <div key={v.label} className="cc-sub">
      <p><b>{L(v.label)}</b></p>
      {v.acts.map(a => <div key={a.key}>
        <p><b>{a.heading}</b><br /><small>{a.refs}</small></p>
        {a.sections.map(([h, b]) => <p key={h}><b>{h}</b><br />{b.split('\n').map((t, i) => <span key={i}>{t}<br /></span>)}</p>)}
        <p><small>{L('Signatures')} : {a.signers.join(' · ')}</small></p>
      </div>)}
    </div>)}
    {open && <div className="cc-step">
      {openLegalQuestions(item.country, item.type).map(q => <details key={q.id} className="cc-sub"><summary>{q.id} · {q.question}</summary>{ciQuestionRules(q.id).map(r => <p key={r.id}><b>{r.status} · {r.jurisdiction}</b><br />{r.text}<br /><small>{r.source}{r.article ? ` — ${r.article}` : ''} · {r.checkedOn}</small></p>)}</details>)}
      {error && <p className="one-r-error" role="alert">{error}</p>}
      <fieldset className="cc-sub">
        <legend><b>{L('Points à vérifier')}</b> ({checked.filter(id => list.points.some(p => p.id === id)).length}/{list.points.length})</legend>
        {list.points.map(p => <label key={p.id} className="cc-consent"><input type="checkbox" checked={checked.includes(p.id)} onChange={() => toggle(p.id)} /> <span>{L(p.text)} {p.refs !== '—' && <small>({p.refs})</small>}</span></label>)}
      </fieldset>
      <fieldset className="cc-sub">
        <legend><b>{L('Avis juridiques requis')}</b> ({list.opinions.filter(q => (opinions[q.id] ?? '').trim().length >= 3).length}/{list.opinions.length})</legend>
        {list.opinions.map(q => <label key={q.id} className="c5-field">{L(q.question)}<small className="c5-td-sub">{L(q.why)}</small><textarea rows={2} maxLength={OPINION_MAX} value={opinions[q.id] ?? ''} onChange={e => setOpinions(o => ({ ...o, [q.id]: e.target.value }))} /></label>)}
      </fieldset>
      <label className="c5-field">{L('Ton avis de juriste (réserves, corrections, références)')}<textarea value={comment} onChange={e => setComment(e.target.value)} rows={3} maxLength={COMMENT_MAX} /></label>
      <label className="cc-consent"><input type="checkbox" checked={read} onChange={e => setRead(e.target.checked)} /> {L('J’ai relu toutes les variantes au regard de l’OHADA et du droit national de ce pays.')}</label>
      <div className="c5-actions">
        <button className="c5-btn small" disabled={busy || !read || !allChecked || !allAnswered || comment.trim().length < 3} onClick={() => void decide('APPROVED')}>{L('Valider ce modèle')}</button>
        <button className="c5-btn secondary small" disabled={busy || comment.trim().length < 3} onClick={() => void decide('CHANGES_REQUESTED')}>{L('Demander une correction')}</button>
      </div>
    </div>}
  </details>;
}

/** endpoint : espace Relecture du juriste désigné, ou back-office pour l'administrateur juriste local (son périmètre de pays). */
export function ActTemplatesReview({ endpoint = '/v2/review/acts', onChange }: { endpoint?: string; onChange?: () => void } = {}) {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState('');
  const load = useCallback(() => request<{ items: Item[] }>(endpoint, { fresh: true }).then(r => { setItems(r.items); setError(''); }).catch(e => setError((e as Error).message)), [endpoint]);
  useEffect(() => { void load(); }, [load]);
  return <section className="c5-panel cc" aria-labelledby="atr-title">
    <h2 className="c5-panel-title" id="atr-title"><Scale size={18} /> {L('Modèles d’actes à valider')}{items ? ` (${items.filter(i => i.validated).length}/${items.length})` : ''}</h2>
    <p className="c5-td-sub">{L('Aucun acte n’est préparé pour un vrai client tant que tu n’as pas validé son modèle. Pour valider : relis chaque exemple, coche chaque point, réponds à chaque question. Si le texte change, une nouvelle validation est demandée.')}</p>
    {error && <p className="one-r-error" role="alert">{error}</p>}
    {(items ?? []).map(i => <Template key={`${i.country}${i.type}${i.fingerprint}`} item={i} onDone={async () => { await load(); onChange?.(); }} endpoint={endpoint} />)}
  </section>;
}
