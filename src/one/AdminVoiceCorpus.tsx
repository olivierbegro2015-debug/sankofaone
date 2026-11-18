// Back-office « Voix natives » : import d'un corpus Common Voice (CC0) puis sélection et traduction par un locuteur natif.
// Aucun clip importé n'est joué dans Djeli ; un clip gardé entre dans la bibliothèque, où une autre personne le valide.
import { useCallback, useEffect, useState } from 'react';
import { Check, FileUp, LoaderCircle, Play, X } from 'lucide-react';
import { L } from './appI18n';
import { SlideRow } from './SlideRow';
import { request } from './api';
import { PHRASE_ROLES, VOICE_INTENTS, nativeLangName } from './nativeVoice';
import { CLIP_STATE_LABEL, CORPUS_LICENCE_LABEL, CORPUS_VERSION_RE, EXCLUSION_LABEL, importPlan, parseCommonVoiceTsv, type ClipState, type CommonVoiceRow, type CorpusLang } from './voiceCorpus';

type Clip = { id: string; corpusVersion: string; sourcePath: string; sentence: string; contributor: string; age: string; upVotes: number; downVotes: number; durationMs: number | null; importedByName: string; state: ClipState; review: { decision: string; intent: string | null; role: string | null; translationFr: string | null; comment: string; reviewedByName: string; createdAt: string; phraseId: string | null } | null };
type Corpus = { lang: string; licences: { corpusVersion: string; path: string; sha256: string; recordedAt: string; recordedBy: string }[]; counts: { total: number; toReview: number; selected: number; discarded: number; contributors: number }; clips: Clip[] };
const PAGE = 20;
const base64 = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };

export function VoiceCorpusPanel({ lang, onChanged }: { lang: CorpusLang; onChanged: () => void }) {
  const [data, setData] = useState<Corpus | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<ClipState>('TO_REVIEW');
  const [page, setPage] = useState(0);
  const load = useCallback(() => request<Corpus>(`/v2/admin/native-voices/corpus/${lang}`, { fresh: true }).then(setData).catch(e => setError((e as Error).message)), [lang]);
  useEffect(() => { void load(); }, [load]);
  if (error && !data) return <p role="alert" className="one-r-error">{error}</p>;
  if (!data) return <p className="c5-note"><LoaderCircle size={14} className="animate-spin" /> {L('Chargement…')}</p>;
  const list = data.clips.filter(c => c.state === tab);
  const shown = list.slice(page * PAGE, page * PAGE + PAGE);
  return <section className="c5-panel" aria-label={L('Corpus importé')}>
    <h3 className="c5-panel-title">{L('Corpus importé')} · {nativeLangName(lang)} · Common Voice</h3>
    <p className="c5-note">{L('Ces clips ne sont jamais joués dans Djeli. Un locuteur natif écoute chaque clip, le garde ou l’écarte et écrit la traduction française. Un clip gardé entre dans la bibliothèque ci-dessous, où une autre personne doit encore le valider.')}</p>
    <div className="nv-counts"><span><b>{data.counts.total}</b> {L('importés')}</span><span><b>{data.counts.toReview}</b> {L('à écouter')}</span><span><b>{data.counts.selected}</b> {L('gardés')}</span><span><b>{data.counts.discarded}</b> {L('écartés')}</span><span><b>{data.counts.contributors}</b> {L('contributeurs anonymes')}</span></div>
    {data.licences.map(l => <small key={l.corpusVersion} className="c5-td-sub">{l.corpusVersion} · {L(CORPUS_LICENCE_LABEL)} · {L('fiche enregistrée par')} {l.recordedBy}</small>)}
    <CorpusImport lang={lang} onDone={() => { void load(); onChanged(); }} />
    {data.counts.total > 0 && <>
      <SlideRow><div className="c5-auth-tabs" role="tablist" aria-label={L('Clips du corpus')}>{(['TO_REVIEW', 'SELECTED', 'DISCARDED'] as ClipState[]).map(s => <button key={s} role="tab" aria-selected={tab === s} className={tab === s ? 'on' : ''} onClick={() => { setTab(s); setPage(0); }}>{L(s === 'TO_REVIEW' ? 'À écouter' : s === 'SELECTED' ? 'Gardés' : 'Écartés')} · {data.clips.filter(c => c.state === s).length}</button>)}</div></SlideRow>
      <div role="list" className="nv-list">{shown.map(c => <ClipCard key={c.id} clip={c} onSaved={() => { void load(); onChanged(); }} />)}</div>
      {list.length > PAGE && <div className="c5-actions"><button type="button" className="c5-btn small secondary" disabled={page === 0} onClick={() => setPage(p => p - 1)}>← {L('Précédents')}</button><small className="c5-td-sub">{page * PAGE + 1}–{Math.min(list.length, (page + 1) * PAGE)} / {list.length}</small><button type="button" className="c5-btn small secondary" disabled={(page + 1) * PAGE >= list.length} onClick={() => setPage(p => p + 1)}>{L('Suivants')} →</button></div>}
    </>}
  </section>;
}

function CorpusImport({ lang, onDone }: { lang: CorpusLang; onDone: () => void }) {
  const [readme, setReadme] = useState<{ text: string; version: string } | null>(null);
  const [rows, setRows] = useState<CommonVoiceRow[] | null>(null);
  const [durations, setDurations] = useState<Map<string, number>>(new Map());
  const [files, setFiles] = useState<Map<string, File>>(new Map());
  const [licence, setLicence] = useState(false);
  const [anon, setAnon] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; added: number; duplicates: number; failed: string[] } | null>(null);
  const [error, setError] = useState('');
  const pick = async (list: FileList | null) => {
    setError('');
    for (const f of Array.from(list ?? [])) {
      try {
        if (/readme\.md$/i.test(f.name)) { const text = await f.text(); const version = /cv-corpus-[0-9.]+-\d{4}-\d{2}-\d{2}/.exec(text)?.[0] ?? ''; setReadme({ text, version }); }
        else if (/^validated\.tsv$/i.test(f.name)) setRows(parseCommonVoiceTsv(await f.text()));
        else if (/^clip_durations\.tsv$/i.test(f.name)) setDurations(new Map((await f.text()).split('\n').slice(1).map(l => l.split('\t')).filter(c => c.length >= 2).map(c => [c[0]!, Number(c[1])])));
        else if (/\.mp3$/i.test(f.name)) setFiles(m => new Map(m).set(f.name, f));
      } catch (e) { setError((e as Error).message); }
    }
  };
  const plan = rows ? importPlan(rows, lang) : null;
  const ready = plan ? plan.eligible.filter(r => files.has(r.path)) : [];
  const run = async () => {
    if (!readme || !CORPUS_VERSION_RE.test(readme.version) || !plan) return;
    setError('');
    try { await request(`/v2/admin/native-voices/corpus/licence`, { method: 'POST', body: JSON.stringify({ lang, corpusVersion: readme.version, readmeText: readme.text, licenceConfirmed: licence, noReidentification: anon }) }); }
    catch (e) { setError((e as Error).message); return; }
    const p = { done: 0, total: ready.length, added: 0, duplicates: 0, failed: [] as string[] };
    setProgress({ ...p });
    const queue = [...ready];
    const worker = async () => {
      for (let r = queue.shift(); r; r = queue.shift()) {
        try {
          const bytes = new Uint8Array(await files.get(r.path)!.arrayBuffer());
          const d = durations.get(r.path);
          const out = await request<{ duplicate: boolean }>(`/v2/admin/native-voices/corpus/clips`, { method: 'POST', body: JSON.stringify({ lang, corpusVersion: readme.version, path: r.path, sentenceId: r.sentence_id, sentence: r.sentence, clientId: r.client_id, age: r.age, upVotes: Number(r.up_votes), downVotes: Number(r.down_votes), ...(d && Number.isFinite(d) ? { durationMs: d } : {}), licenceConfirmed: licence, noReidentification: anon, contentBase64: base64(bytes) }) });
          if (out.duplicate) p.duplicates++; else p.added++;
        } catch (e) { p.failed.push(`${r.path} : ${(e as Error).message}`); }
        p.done++; setProgress({ ...p, failed: [...p.failed] });
      }
    };
    await Promise.all([worker(), worker(), worker()]);
    onDone();
  };
  return <details className="c5-advanced"><summary><FileUp size={14} /> {L('Importer un corpus Common Voice')}</summary>
    <p className="c5-note">{L('Choisis ensemble le fichier README.md, validated.tsv, clip_durations.tsv et les fichiers MP3 du dossier clips. Seuls les clips validés par la communauté et lus par des personnes ayant déclaré un âge adulte sont importés.')}</p>
    <input type="file" multiple accept=".md,.tsv,.mp3,audio/mpeg" aria-label={L('Fichiers du corpus')} onChange={e => void pick(e.target.files)} />
    <ul className="pg-list">
      <li>{readme ? <><Check size={14} /> README.md · {readme.version || L('version introuvable')}</> : <><X size={14} /> README.md</>}</li>
      <li>{plan ? <><Check size={14} /> validated.tsv · {rows!.length} {L('lignes')} · <b>{plan.eligible.length}</b> {L('importables')} ({plan.contributors} {L('contributeurs')})</> : <><X size={14} /> validated.tsv</>}</li>
      {plan && Object.entries(plan.excluded).filter(([, n]) => n > 0).map(([k, n]) => <li key={k}><small className="c5-td-sub">{L('Exclus')} · {L(EXCLUSION_LABEL[k as keyof typeof EXCLUSION_LABEL])} : {n}</small></li>)}
      <li>{files.size ? <><Check size={14} /> {files.size} MP3 · {ready.length} {L('correspondent aux clips importables')}</> : <><X size={14} /> {L('Fichiers MP3')}</>}</li>
    </ul>
    <label className="c5-td-sub"><input type="checkbox" checked={licence} onChange={e => setLicence(e.target.checked)} /> {L('J’ai vérifié que ce corpus est publié sous licence CC0.')}</label>
    <label className="c5-td-sub"><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} /> {L('Personne ne cherchera à identifier les locuteurs du corpus.')}</label>
    <div className="c5-actions"><button type="button" className="c5-btn small" disabled={!readme?.version || !ready.length || !licence || !anon || Boolean(progress && progress.done < progress.total)} onClick={() => void run()}><FileUp size={14} />{L('Importer')} {ready.length} {L('clips')}</button></div>
    {progress && <p className="c5-note" role="status">{progress.done} / {progress.total} · {progress.added} {L('ajoutés')} · {progress.duplicates} {L('déjà présents')}{progress.failed.length ? ` · ${progress.failed.length} ${L('en erreur')}` : ''}</p>}
    {progress?.failed.slice(0, 5).map(f => <small key={f} className="c5-td-sub">{f}</small>)}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </details>;
}

function ClipCard({ clip, onSaved }: { clip: Clip; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [f, setF] = useState({ nativeDeclared: false, audioMatchesText: null as boolean | null, decision: 'SELECTED' as 'SELECTED' | 'DISCARDED', intent: '', role: 'DJELI', dialect: '', translationFr: '', comment: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const listen = async () => { try { const r = await request<{ url: string }>(`/v2/admin/native-voices/corpus/clips/${clip.id}/audio`, { fresh: true }); await new Audio(r.url).play(); } catch (e) { setError((e as Error).message); } };
  const save = async () => {
    setBusy(true); setError('');
    try { await request(`/v2/admin/native-voices/corpus/clips/${clip.id}/review`, { method: 'POST', body: JSON.stringify({ ...f, audioMatchesText: f.audioMatchesText }) }); onSaved(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <div role="listitem" className="c5-fix">
    <div className="c5-fix-head"><b lang="dyu">{clip.sentence}</b><span className={`c5-badge ${clip.state === 'SELECTED' ? 'accent' : clip.state === 'DISCARDED' ? '' : 'warm'}`}>{L(CLIP_STATE_LABEL[clip.state])}</span></div>
    <small className="c5-td-sub">{clip.sourcePath} · {L('contributeur')} {clip.contributor} · {clip.durationMs ? `${(clip.durationMs / 1000).toFixed(1)} s` : '—'} · {clip.upVotes}/{clip.downVotes} {L('votes')} · {L('importé par')} {clip.importedByName}</small>
    {clip.review && <small className="c5-td-sub">{clip.review.translationFr ? `« ${clip.review.translationFr} » · ` : ''}{clip.review.intent ? `${L(VOICE_INTENTS.find(i => i.id === clip.review!.intent)?.label ?? clip.review.intent)} · ` : ''}{clip.review.comment} · {clip.review.reviewedByName}</small>}
    <div className="c5-fix-actions">
      <button type="button" className="c5-btn small secondary" onClick={() => void listen()}><Play size={14} />{L('Écouter')}</button>
      {clip.state !== 'SELECTED' && <button type="button" className="c5-btn small secondary" aria-expanded={open} onClick={() => setOpen(o => !o)}>{L('Sélectionner et traduire')}</button>}
    </div>
    {open && clip.state !== 'SELECTED' && <div className="nv-form">
      <label className="c5-td-sub"><input type="checkbox" checked={f.nativeDeclared} onChange={e => setF({ ...f, nativeDeclared: e.target.checked })} /> {L('Je suis locuteur natif de cette langue')}</label>
      <fieldset className="c5-td-sub"><legend>{L('La voix dit-elle bien la phrase écrite ?')}</legend>
        <label><input type="radio" name={`m-${clip.id}`} checked={f.audioMatchesText === true} onChange={() => setF({ ...f, audioMatchesText: true })} /> {L('Oui')}</label>
        <label><input type="radio" name={`m-${clip.id}`} checked={f.audioMatchesText === false} onChange={() => setF({ ...f, audioMatchesText: false, decision: 'DISCARDED' })} /> {L('Non')}</label>
      </fieldset>
      <label className="c5-field">{L('Décision')}<select value={f.decision} onChange={e => setF({ ...f, decision: e.target.value as 'SELECTED' | 'DISCARDED' })}><option value="SELECTED">{L('Garder pour Djeli')}</option><option value="DISCARDED">{L('Écarter')}</option></select></label>
      {f.decision === 'SELECTED' && <>
        <label className="c5-field">{L('Besoin d’entrepreneur')}<select value={f.intent} onChange={e => setF({ ...f, intent: e.target.value })}><option value="">{L('Choisir…')}</option>{VOICE_INTENTS.map(i => <option key={i.id} value={i.id}>{L(i.label)}</option>)}</select></label>
        <label className="c5-field">{L('Qui parle')}<select value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>{Object.entries(PHRASE_ROLES).map(([k, v]) => <option key={k} value={k}>{L(v)}</option>)}</select></label>
        <label className="c5-field">{L('Variante (facultatif)')}<input value={f.dialect} maxLength={80} onChange={e => setF({ ...f, dialect: e.target.value })} /></label>
        <label className="c5-field">{L('Traduction française écrite par toi')}<textarea rows={2} maxLength={500} value={f.translationFr} onChange={e => setF({ ...f, translationFr: e.target.value })} /></label>
      </>}
      <label className="c5-field">{L('Commentaire')}<textarea rows={2} maxLength={1000} value={f.comment} onChange={e => setF({ ...f, comment: e.target.value })} /></label>
      <div className="c5-actions"><button type="button" className="c5-btn small" disabled={busy} onClick={() => void save()}><Check size={14} />{L('Enregistrer ma décision')}</button></div>
      {error && <p role="alert" className="one-r-error">{error}</p>}
    </div>}
    {!open && error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}
