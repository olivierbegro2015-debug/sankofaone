// Back-office « Djeli IA → Voix natives » : 5 bibliothèques, locuteurs consentants, enregistrements, validation, moteurs.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Circle, FileUp, LoaderCircle, Mic, Play, Square, Upload, UserPlus, X } from 'lucide-react';
import { L, appLocale } from './appI18n';
import { request } from './api';
import {
  CONSENT_METHODS, NATIVE_LANGS, PHRASE_ROLES, PHRASE_STATE_LABEL, REVIEWER_PROFILES, RIGHTS_TYPES, VALIDATION_DECISIONS, VOICE_INTENTS,
  audioKind, intentLabel, type LanguageDashboard, type PhraseState,
} from './nativeVoice';

type Engine = { id: string; lang: string; kind: 'ASR' | 'TTS'; provider: string; model: string; endpointEnv: string; keyEnv: string; licence: string; commercialRightsVerified: boolean; rightsEvidence: string; verifiedByName: string; verifiedAt: string | null; enabled: boolean; secretsPresent: boolean };
type Overview = { version: string; consentVersion: string; canManageEngines: boolean; dashboard: LanguageDashboard[]; engines: Engine[] };
type Speaker = { id: string; pseudonym: string; dialect: string; region: string; consentDate: string; consentMethod: keyof typeof CONSENT_METHODS; consentVersion: string; consent: { record: boolean; store: boolean; playApp: boolean; whatsapp: boolean; commercial: boolean; training: boolean }; rightsType: keyof typeof RIGHTS_TYPES; rightsHolder: string; remuneration: string; hasEvidence: boolean; collectedByName: string; withdrawnAt: string | null; withdrawalReason: string | null };
type Recording = { id: string; speakerId: string; speaker: string; mime: string; durationMs: number | null; sizeBytes: number; source: 'MOBILE' | 'IMPORT'; uploadedByName: string; createdAt: string; purgedAt: string | null; phraseRevision: number };
type Validation = { decision: keyof typeof VALIDATION_DECISIONS; reviewer_profile: keyof typeof REVIEWER_PROFILES; reviewed_by_name: string; comment: string; created_at: string; phrase_revision: number; recording_id: string };
type Phrase = { id: string; intent: string; role: keyof typeof PHRASE_ROLES; dialect: string; transcription: string; translationFr: string; notes: string; revision: number; retiredAt: string | null; createdByName: string; state: PhraseState; usableInApp: boolean; usableOnWhatsapp: boolean; blocker: string | null; currentRecordingId: string | null; recordings: Recording[]; validations: Validation[] };
type Library = { lang: string; speakers: Speaker[]; phrases: Phrase[]; events: { created_at: string; action: string; actor_name: string }[] };

const when = (v: string) => new Date(v).toLocaleString(appLocale(), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const STATE_CLASS: Partial<Record<PhraseState, string>> = { VALIDATED: 'accent', TO_VALIDATE: 'warm', CHANGES_REQUESTED: 'warm', REJECTED: 'warm', CONSENT_WITHDRAWN: 'warm' };
const yes = (b: boolean) => (b ? L('Oui') : L('Non'));
const base64 = (bytes: Uint8Array) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
async function play(path: string) {
  const r = await request<{ url: string }>(path, { fresh: true });
  await new Audio(r.url).play();
}

function Dashboard({ rows, active, onPick }: { rows: LanguageDashboard[]; active: string; onPick: (l: string) => void }) {
  return <div className="c5-table-wrap"><table className="c5-table c5-table-stack">
    <thead><tr><th>{L('Langue')}</th><th>{L('Voix enregistrée disponible')}</th><th>{L('Transcription disponible')}</th><th>{L('Génération vocale disponible')}</th><th>{L('Validation requise')}</th></tr></thead>
    <tbody>{rows.map(d => <tr key={d.lang} className={d.lang === active ? 'is-active' : ''}>
      <td data-label={L('Langue')}><button type="button" className="nv-link" onClick={() => onPick(d.lang)}><b>{d.name}</b></button><small className="c5-td-sub">{d.activeSpeakers} {L('locuteurs')} · {d.phrases} {L('phrases')}</small></td>
      <td data-label={L('Voix enregistrée disponible')}><span className={`c5-badge ${d.voiceAvailable ? 'accent' : 'muted'}`}>{d.voiceAvailable ? `${L('Oui')} · ${d.playableInApp}` : L('Non')}</span><small className="c5-td-sub">{d.intentsCovered}/{d.intentsTotal} {L('intentions couvertes par Djeli')}</small></td>
      <td data-label={L('Transcription disponible')}><span className={`c5-badge ${d.transcriptionAvailable ? 'accent' : 'muted'}`}>{d.transcriptionAvailable ? d.asr : L('Non — aucun moteur autorisé')}</span></td>
      <td data-label={L('Génération vocale disponible')}><span className={`c5-badge ${d.generationAvailable ? 'accent' : 'muted'}`}>{d.generationAvailable ? d.tts : L('Non — aucun moteur autorisé')}</span></td>
      <td data-label={L('Validation requise')}><span className={`c5-badge ${d.validationRequired + d.changesRequested ? 'warm' : 'muted'}`}>{d.validationRequired} {L('à valider')}{d.changesRequested ? ` · ${d.changesRequested} ${L('à corriger')}` : ''}</span></td>
    </tr>)}</tbody>
  </table></div>;
}

function SpeakerForm({ lang, consentVersion, onSaved }: { lang: string; consentVersion: string; onSaved: () => void }) {
  const empty = { pseudonym: '', dialect: '', region: '', consentDate: new Date().toISOString().slice(0, 10), consentMethod: 'FORM_SIGNED', rightsType: 'LICENCE_NON_EXCLUSIVE', rightsHolder: 'Legalis Africa', remuneration: '', adult: false, consentRead: false, consentRecord: false, consentStore: false, consentPlayApp: false, consentWhatsapp: false, consentCommercial: false, consentTraining: false };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (k: keyof typeof empty, v: string | boolean) => setF(x => ({ ...x, [k]: v }));
  const box = (k: keyof typeof empty, label: string) => <label className="c5-td-sub"><input type="checkbox" checked={f[k] === true} onChange={e => set(k, e.target.checked)} /> {L(label)}</label>;
  const save = async () => {
    setBusy(true); setError('');
    try { await request('/v2/admin/native-voices/speakers', { method: 'POST', body: JSON.stringify({ ...f, lang }) }); setF(empty); onSaved(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <details className="c5-panel"><summary><UserPlus size={16} /> {L('Ajouter un locuteur et son consentement')}</summary>
    <div className="nv-grid">
      <label className="c5-field">{L('Pseudonyme')}<input value={f.pseudonym} maxLength={80} onChange={e => set('pseudonym', e.target.value)} /></label>
      <label className="c5-field">{L('Variante dialectale')}<input value={f.dialect} maxLength={80} onChange={e => set('dialect', e.target.value)} /></label>
      <label className="c5-field">{L('Région ou village')}<input value={f.region} maxLength={80} onChange={e => set('region', e.target.value)} /></label>
      <label className="c5-field">{L('Date du consentement')}<input type="date" value={f.consentDate} onChange={e => set('consentDate', e.target.value)} /></label>
      <label className="c5-field">{L('Recueilli par')}<select value={f.consentMethod} onChange={e => set('consentMethod', e.target.value)}>{Object.entries(CONSENT_METHODS).map(([k, v]) => <option key={k} value={k}>{L(v)}</option>)}</select></label>
      <label className="c5-field">{L('Droits d’exploitation')}<select value={f.rightsType} onChange={e => set('rightsType', e.target.value)}>{Object.entries(RIGHTS_TYPES).map(([k, v]) => <option key={k} value={k}>{L(v)}</option>)}</select></label>
      <label className="c5-field">{L('Titulaire des droits')}<input value={f.rightsHolder} maxLength={160} onChange={e => set('rightsHolder', e.target.value)} /></label>
      <label className="c5-field">{L('Rémunération ou contrepartie')}<input value={f.remuneration} maxLength={300} onChange={e => set('remuneration', e.target.value)} /></label>
    </div>
    <fieldset className="nv-checks"><legend>{L('Autorisations données par le locuteur')} · {consentVersion}</legend>
      {box('adult', 'Personne majeure')}{box('consentRead', 'Texte du consentement lu ou expliqué dans sa langue')}
      {box('consentRecord', 'Enregistrer sa voix')}{box('consentStore', 'Conserver les enregistrements')}{box('consentPlayApp', 'Faire entendre sa voix dans Sankofa One')}
      {box('consentWhatsapp', 'Envoyer sa voix sur WhatsApp')}{box('consentCommercial', 'Exploitation commerciale par Legalis Africa')}{box('consentTraining', 'Entraîner un moteur vocal')}
    </fieldset>
    {error && <p role="alert" className="one-r-error">{error}</p>}
    <button type="button" className="c5-btn small" disabled={busy || !f.pseudonym.trim()} onClick={() => void save()}>{busy ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}{L('Enregistrer le consentement')}</button>
  </details>;
}

function SpeakerRow({ s, onChanged }: { s: Speaker; onChanged: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const withdraw = async () => {
    if (!confirm(L('Retirer définitivement ce consentement ? Les enregistrements de ce locuteur seront effacés.'))) return;
    try { await request(`/v2/admin/native-voices/speakers/${s.id}/withdraw`, { method: 'POST', body: JSON.stringify({ reason }) }); onChanged(); } catch (e) { setError((e as Error).message); }
  };
  const evidence = async (f: File) => {
    setError('');
    try { const b = new Uint8Array(await f.arrayBuffer()); await request(`/v2/admin/native-voices/speakers/${s.id}/evidence`, { method: 'POST', body: JSON.stringify({ contentBase64: base64(b) }) }); onChanged(); } catch (e) { setError((e as Error).message); }
  };
  const c = s.consent;
  return <div role="listitem" className={`c5-fix ${s.withdrawnAt ? 'c5-fix-critique' : ''}`}>
    <div className="c5-fix-head"><b>{s.pseudonym}</b>{s.dialect && <span className="c5-badge">{s.dialect}</span>}{s.region && <small className="c5-td-sub">{s.region}</small>}{s.withdrawnAt && <span className="c5-badge warm">{L('Consentement retiré')}</span>}</div>
    <small className="c5-td-sub">{L(CONSENT_METHODS[s.consentMethod])} · {s.consentDate} · {s.consentVersion} · {L(RIGHTS_TYPES[s.rightsType])} → {s.rightsHolder}{s.remuneration ? ` · ${s.remuneration}` : ''} · {L('saisi par')} {s.collectedByName}</small>
    <small className="c5-td-sub">{L('Application')} {yes(c.playApp)} · WhatsApp {yes(c.whatsapp)} · {L('Commercial')} {yes(c.commercial)} · {L('Entraînement')} {yes(c.training)} · {L('Preuve')} {s.hasEvidence ? <button type="button" className="nv-link" onClick={() => void request<{ url: string }>(`/v2/admin/native-voices/speakers/${s.id}/evidence`, { fresh: true }).then(r => window.open(r.url, '_blank', 'noopener'))}>{L('ouvrir')}</button> : L('non jointe')}</small>
    {s.withdrawnAt ? <small className="c5-td-sub">{when(s.withdrawnAt)} · {s.withdrawalReason}</small> : <div className="c5-fix-actions">
      {!s.hasEvidence && <><input ref={file} type="file" hidden accept="application/pdf,image/jpeg,image/png,audio/wav,audio/mpeg" onChange={e => { const f = e.target.files?.[0]; if (f) void evidence(f); e.target.value = ''; }} /><button type="button" className="c5-btn small secondary" onClick={() => file.current?.click()}><FileUp size={14} />{L('Joindre la preuve signée ou orale')}</button></>}
      <input value={reason} onChange={e => setReason(e.target.value)} maxLength={500} placeholder={L('Motif du retrait')} aria-label={`${L('Motif du retrait')} ${s.pseudonym}`} />
      <button type="button" className="c5-btn small secondary" disabled={reason.trim().length < 3} onClick={() => void withdraw()}><X size={14} />{L('Retirer le consentement')}</button>
    </div>}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}

function PhraseForm({ lang, onSaved }: { lang: string; onSaved: () => void }) {
  const empty = { intent: 'greeting', role: 'DJELI', dialect: '', transcription: '', translationFr: '', notes: '' };
  const [f, setF] = useState(empty);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async () => {
    setBusy(true); setError('');
    try { await request('/v2/admin/native-voices/phrases', { method: 'POST', body: JSON.stringify({ ...f, lang }) }); setF(empty); onSaved(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  return <details className="c5-panel" open><summary>{L('Ajouter une phrase')}</summary>
    <div className="nv-grid">
      <label className="c5-field">{L('Intention entrepreneuriale')}<select value={f.intent} onChange={e => setF({ ...f, intent: e.target.value })}>{VOICE_INTENTS.map(i => <option key={i.id} value={i.id}>{L(i.label)}</option>)}</select></label>
      <label className="c5-field">{L('Qui parle')}<select value={f.role} onChange={e => setF({ ...f, role: e.target.value })}>{Object.entries(PHRASE_ROLES).map(([k, v]) => <option key={k} value={k}>{L(v)}</option>)}</select></label>
      <label className="c5-field">{L('Variante dialectale')}<input value={f.dialect} maxLength={80} onChange={e => setF({ ...f, dialect: e.target.value })} /></label>
    </div>
    <label className="c5-field">{L('Transcription dans la langue')}<textarea rows={2} value={f.transcription} maxLength={500} onChange={e => setF({ ...f, transcription: e.target.value })} /></label>
    <label className="c5-field">{L('Traduction française')}<textarea rows={2} value={f.translationFr} maxLength={500} onChange={e => setF({ ...f, translationFr: e.target.value })} /></label>
    <label className="c5-field">{L('Notes (prononciation, contexte)')}<input value={f.notes} maxLength={1000} onChange={e => setF({ ...f, notes: e.target.value })} /></label>
    {error && <p role="alert" className="one-r-error">{error}</p>}
    <button type="button" className="c5-btn small" disabled={busy || !f.transcription.trim() || !f.translationFr.trim()} onClick={() => void save()}>{busy ? <LoaderCircle size={14} className="animate-spin" /> : <Check size={14} />}{L('Enregistrer la phrase')}</button>
  </details>;
}

function RecordControls({ phrase, speakers, onSaved }: { phrase: Phrase; speakers: Speaker[]; onSaved: () => void }) {
  const usable = speakers.filter(s => !s.withdrawnAt);
  const [speakerId, setSpeakerId] = useState(usable[0]?.id ?? '');
  const [rec, setRec] = useState<{ stop: () => Promise<{ bytes: Uint8Array; durationMs: number }>; cancel: () => void } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => () => rec?.cancel(), [rec]);
  const upload = async (bytes: Uint8Array, source: 'MOBILE' | 'IMPORT', durationMs: number | null) => {
    setBusy(true); setError('');
    try { await request(`/v2/admin/native-voices/phrases/${phrase.id}/recordings`, { method: 'POST', body: JSON.stringify({ speakerId, source, contentBase64: base64(bytes), ...(durationMs ? { durationMs } : {}) }) }); onSaved(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const toggle = async () => {
    setError('');
    if (rec) { const r = rec; setRec(null); try { const out = await r.stop(); await upload(out.bytes, 'MOBILE', out.durationMs); } catch (e) { setError((e as Error).message); } return; }
    try { const { startRecording } = await import('./voiceRecorder'); setRec(await startRecording(60_000)); } catch (e) { setError((e as Error).message); }
  };
  const importFile = async (f: File) => {
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (!audioKind(bytes)) { setError(L('Formats acceptés : WAV ou MP3.')); return; }
    let durationMs: number | null = null;
    try { const url = URL.createObjectURL(f); const a = new Audio(url); await new Promise<void>((res, rej) => { a.onloadedmetadata = () => res(); a.onerror = () => rej(new Error('audio')); }); durationMs = Number.isFinite(a.duration) ? Math.round(a.duration * 1000) : null; URL.revokeObjectURL(url); } catch { /* durée lue côté serveur pour le WAV */ }
    await upload(bytes, 'IMPORT', durationMs);
  };
  if (!usable.length) return <small className="c5-td-sub">{L('Ajoute d’abord un locuteur consentant pour enregistrer cette phrase.')}</small>;
  return <div className="c5-fix-actions">
    <select value={speakerId} onChange={e => setSpeakerId(e.target.value)} aria-label={L('Locuteur')}>{usable.map(s => <option key={s.id} value={s.id}>{s.pseudonym}{s.dialect ? ` · ${s.dialect}` : ''}</option>)}</select>
    <button type="button" className={`c5-btn small ${rec ? '' : 'secondary'}`} disabled={busy || !speakerId} onClick={() => void toggle()}>{rec ? <Square size={14} /> : <Mic size={14} />}{rec ? L('Arrêter et envoyer') : L('Enregistrer au micro')}</button>
    {rec && <span className="c5-badge warm"><Circle size={10} className="animate-pulse" /> {L('Enregistrement…')}</span>}
    <input ref={file} type="file" hidden accept="audio/wav,audio/x-wav,audio/mpeg,.wav,.mp3" onChange={e => { const f = e.target.files?.[0]; if (f) void importFile(f); e.target.value = ''; }} />
    <button type="button" className="c5-btn small secondary" disabled={busy || !!rec || !speakerId} onClick={() => file.current?.click()}><Upload size={14} />{L('Importer WAV ou MP3')}</button>
    {busy && <LoaderCircle size={14} className="animate-spin" />}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}

function ValidationForm({ phrase, onSaved }: { phrase: Phrase; onSaved: () => void }) {
  const [f, setF] = useState({ reviewerProfile: 'LOCUTEUR_NATIF', comment: '', audioOk: false, transcriptionOk: false, translationOk: false, intentOk: false });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const decide = async (decision: keyof typeof VALIDATION_DECISIONS) => {
    setBusy(true); setError('');
    try { await request(`/v2/admin/native-voices/phrases/${phrase.id}/validate`, { method: 'POST', body: JSON.stringify({ ...f, decision, recordingId: phrase.currentRecordingId }) }); onSaved(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };
  const box = (k: 'audioOk' | 'transcriptionOk' | 'translationOk' | 'intentOk', label: string) => <label className="c5-td-sub"><input type="checkbox" checked={f[k]} onChange={e => setF({ ...f, [k]: e.target.checked })} /> {L(label)}</label>;
  const all = f.audioOk && f.transcriptionOk && f.translationOk && f.intentOk;
  return <div className="nv-validate">
    <fieldset className="nv-checks"><legend>{L('Validation linguistique (par une autre personne)')}</legend>
      {box('audioOk', 'L’audio dit exactement la transcription')}{box('transcriptionOk', 'Transcription correcte')}{box('translationOk', 'Traduction française fidèle')}{box('intentOk', 'Intention correcte')}
    </fieldset>
    <div className="c5-fix-actions">
      <select value={f.reviewerProfile} onChange={e => setF({ ...f, reviewerProfile: e.target.value })} aria-label={L('Je valide comme')}>{Object.entries(REVIEWER_PROFILES).map(([k, v]) => <option key={k} value={k}>{L(v)}</option>)}</select>
      <input value={f.comment} onChange={e => setF({ ...f, comment: e.target.value })} maxLength={1000} placeholder={L('Commentaire de validation')} aria-label={L('Commentaire de validation')} />
      <button type="button" className="c5-btn small" disabled={busy || !all || f.comment.trim().length < 3} onClick={() => void decide('APPROVED')}><Check size={14} />{L('Valider')}</button>
      <button type="button" className="c5-btn small secondary" disabled={busy || f.comment.trim().length < 3} onClick={() => void decide('CHANGES_REQUESTED')}>{L('À corriger')}</button>
      <button type="button" className="c5-btn small secondary" disabled={busy || f.comment.trim().length < 3} onClick={() => void decide('REJECTED')}><X size={14} />{L('Refuser')}</button>
    </div>
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}

function PhraseCard({ p, speakers, onChanged }: { p: Phrase; speakers: Speaker[]; onChanged: () => void }) {
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState({ transcription: p.transcription, translationFr: p.translationFr, dialect: p.dialect });
  const [error, setError] = useState('');
  const save = async () => { setError(''); try { await request(`/v2/admin/native-voices/phrases/${p.id}`, { method: 'POST', body: JSON.stringify({ ...draft, revision: p.revision }) }); setEdit(false); onChanged(); } catch (e) { setError((e as Error).message); } };
  const retire = async () => { const reason = prompt(L('Motif du retrait de la phrase')); if (!reason) return; try { await request(`/v2/admin/native-voices/phrases/${p.id}/retire`, { method: 'POST', body: JSON.stringify({ reason }) }); onChanged(); } catch (e) { setError((e as Error).message); } };
  const current = p.recordings.find(r => r.id === p.currentRecordingId);
  return <div role="listitem" className="c5-fix">
    <div className="c5-fix-head"><span className={`c5-badge ${STATE_CLASS[p.state] ?? ''}`}>{L(PHRASE_STATE_LABEL[p.state])}</span><b>{L(intentLabel(p.intent))}</b><small className="c5-td-sub">{L(PHRASE_ROLES[p.role])}{p.dialect ? ` · ${p.dialect}` : ''} · {L('révision')} {p.revision} · {p.createdByName}</small>{p.usableInApp && <span className="c5-badge accent">{L('Jouée par Djeli')}</span>}{p.usableOnWhatsapp && <span className="c5-badge accent">WhatsApp</span>}</div>
    {edit ? <div className="nv-grid">
      <label className="c5-field">{L('Transcription')}<textarea rows={2} value={draft.transcription} maxLength={500} onChange={e => setDraft({ ...draft, transcription: e.target.value })} /></label>
      <label className="c5-field">{L('Traduction française')}<textarea rows={2} value={draft.translationFr} maxLength={500} onChange={e => setDraft({ ...draft, translationFr: e.target.value })} /></label>
      <label className="c5-field">{L('Variante dialectale')}<input value={draft.dialect} maxLength={80} onChange={e => setDraft({ ...draft, dialect: e.target.value })} /></label>
      <div className="c5-fix-actions"><button type="button" className="c5-btn small" onClick={() => void save()}>{L('Enregistrer (nouvelle révision)')}</button><button type="button" className="c5-btn small secondary" onClick={() => setEdit(false)}>{L('Annuler')}</button></div>
    </div> : <p><b>{p.transcription}</b> — « {p.translationFr} »{p.notes ? <small className="c5-td-sub"> · {p.notes}</small> : null}</p>}
    {p.blocker && <small className="c5-td-sub">{L(p.blocker)}</small>}
    {p.recordings.filter(r => !r.purgedAt).slice(0, 3).map(r => <small key={r.id} className="c5-td-sub nv-rec"><button type="button" className="nv-link" onClick={() => void play(`/v2/admin/native-voices/recordings/${r.id}/audio`).catch(e => setError((e as Error).message))}><Play size={12} /> {L('Écouter')}</button> {r.speaker} · {r.mime === 'audio/wav' ? 'WAV' : 'MP3'}{r.durationMs ? ` · ${(r.durationMs / 1000).toFixed(1)} s` : ''} · {r.source === 'MOBILE' ? L('micro') : L('import')} · {r.uploadedByName} · {when(r.createdAt)}{r.id === p.currentRecordingId ? ` · ${L('actuel')}` : ''}</small>)}
    {p.validations.slice(0, 3).map((v, i) => <small key={i} className={v.decision === 'APPROVED' ? 'c5-review-ok' : 'c5-td-sub'}>{L(VALIDATION_DECISIONS[v.decision])} · {L(REVIEWER_PROFILES[v.reviewer_profile])} {v.reviewed_by_name} · {L('révision')} {v.phrase_revision} · {when(v.created_at)} · « {v.comment} »</small>)}
    {!p.retiredAt && <>
      <RecordControls phrase={p} speakers={speakers} onSaved={onChanged} />
      {current && p.state !== 'VALIDATED' && <ValidationForm phrase={p} onSaved={onChanged} />}
      <div className="c5-fix-actions">{!edit && <button type="button" className="nv-link" onClick={() => setEdit(true)}>{L('Modifier le texte')}</button>}<button type="button" className="nv-link" onClick={() => void retire()}>{L('Retirer la phrase')}</button></div>
    </>}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}

function LanguageLibrary({ lang, consentVersion, onChanged }: { lang: string; consentVersion: string; onChanged: () => void }) {
  const [lib, setLib] = useState<Library | null>(null);
  const [error, setError] = useState('');
  const [intent, setIntent] = useState('');
  const load = useCallback(() => request<Library>(`/v2/admin/native-voices/library/${lang}`, { fresh: true }).then(setLib).catch(e => setError((e as Error).message)), [lang]);
  useEffect(() => { setLib(null); void load(); }, [load]);
  const changed = () => { void load(); onChanged(); };
  if (error && !lib) return <p role="alert" className="one-r-error">{error}</p>;
  if (!lib) return <p className="c5-note"><LoaderCircle size={14} className="animate-spin" /> {L('Chargement…')}</p>;
  const list = lib.phrases.filter(p => !p.retiredAt && (!intent || p.intent === intent));
  return <>
    <section className="c5-panel"><h3 className="c5-panel-title">{L('Locuteurs et consentements')} · {lib.speakers.length}</h3>
      {lib.speakers.length ? <div role="list" className="c5-fix-list">{lib.speakers.map(s => <SpeakerRow key={s.id} s={s} onChanged={changed} />)}</div> : <p className="c5-note">{L('Aucun locuteur enregistré pour cette langue.')}</p>}
    </section>
    <SpeakerForm lang={lang} consentVersion={consentVersion} onSaved={changed} />
    <PhraseForm lang={lang} onSaved={changed} />
    <section className="c5-panel"><div className="nv-head"><h3 className="c5-panel-title">{L('Phrases')} · {list.length}</h3>
      <select value={intent} onChange={e => setIntent(e.target.value)} aria-label={L('Filtrer par intention')}><option value="">{L('Toutes les intentions')}</option>{VOICE_INTENTS.map(i => <option key={i.id} value={i.id}>{L(i.label)}</option>)}</select></div>
      {list.length ? <div role="list" className="c5-fix-list">{list.map(p => <PhraseCard key={p.id} p={p} speakers={lib.speakers} onChanged={changed} />)}</div> : <p className="c5-note">{L('Aucune phrase pour le moment.')}</p>}
    </section>
    {lib.events.length > 0 && <details className="c5-panel"><summary>{L('Journal')} · {lib.events.length}</summary><table className="c5-usage"><tbody>{lib.events.map((e, i) => <tr key={i}><td>{when(e.created_at)}</td><td>{e.action}</td><td>{e.actor_name}</td></tr>)}</tbody></table></details>}
  </>;
}

function EnginesPanel({ engines, onSaved }: { engines: Engine[]; onSaved: () => void }) {
  const empty = { lang: 'bci', kind: 'ASR', provider: '', model: '', endpointEnv: '', keyEnv: '', licence: '', commercialRightsVerified: false, rightsEvidence: '', enabled: false };
  const [f, setF] = useState(empty);
  const [error, setError] = useState('');
  const save = async (body: typeof empty) => { setError(''); try { await request('/v2/admin/native-voices/engines', { method: 'POST', body: JSON.stringify(body) }); setF(empty); onSaved(); } catch (e) { setError((e as Error).message); } };
  return <section className="c5-panel"><h3 className="c5-panel-title">{L('Moteurs vocaux par langue (reconnaissance et génération)')}</h3>
    {engines.length ? <table className="c5-usage"><tbody>{engines.map(e => <tr key={e.id}><td>{NATIVE_LANGS.find(l => l.code === e.lang)?.name ?? e.lang} · {e.kind === 'ASR' ? L('reconnaissance') : L('génération')}</td><td>{e.provider} · {e.model}</td><td>{e.commercialRightsVerified ? `${L('droits vérifiés')} · ${e.verifiedByName}` : L('droits non vérifiés')}</td><td>{e.secretsPresent ? L('secrets présents') : L('secrets absents')}</td><td>{e.enabled ? L('activé') : L('désactivé')}{e.enabled && !e.secretsPresent ? ` · ${L('inutilisable')}` : ''}</td></tr>)}</tbody></table> : <p className="c5-note">{L('Aucun moteur enregistré : la reconnaissance et la génération vocales restent indisponibles dans ces langues.')}</p>}
    <details><summary>{L('Enregistrer un moteur')}</summary>
      <div className="nv-grid">
        <label className="c5-field">{L('Langue')}<select value={f.lang} onChange={e => setF({ ...f, lang: e.target.value })}>{NATIVE_LANGS.map(l => <option key={l.code} value={l.code}>{l.name}</option>)}</select></label>
        <label className="c5-field">{L('Type')}<select value={f.kind} onChange={e => setF({ ...f, kind: e.target.value })}><option value="ASR">{L('Reconnaissance (ASR)')}</option><option value="TTS">{L('Génération (TTS)')}</option></select></label>
        <label className="c5-field">{L('Fournisseur')}<input value={f.provider} maxLength={80} onChange={e => setF({ ...f, provider: e.target.value })} /></label>
        <label className="c5-field">{L('Modèle')}<input value={f.model} maxLength={120} onChange={e => setF({ ...f, model: e.target.value })} /></label>
        <label className="c5-field">{L('Nom du secret : adresse HTTPS')}<input value={f.endpointEnv} placeholder="VOICE_BCI_ASR_URL" onChange={e => setF({ ...f, endpointEnv: e.target.value.toUpperCase() })} /></label>
        <label className="c5-field">{L('Nom du secret : clé')}<input value={f.keyEnv} placeholder="VOICE_BCI_ASR_KEY" onChange={e => setF({ ...f, keyEnv: e.target.value.toUpperCase() })} /></label>
        <label className="c5-field">{L('Licence')}<input value={f.licence} maxLength={300} onChange={e => setF({ ...f, licence: e.target.value })} /></label>
        <label className="c5-field">{L('Preuve des droits commerciaux')}<input value={f.rightsEvidence} maxLength={1000} onChange={e => setF({ ...f, rightsEvidence: e.target.value })} /></label>
      </div>
      <label className="c5-td-sub"><input type="checkbox" checked={f.commercialRightsVerified} onChange={e => setF({ ...f, commercialRightsVerified: e.target.checked, enabled: e.target.checked && f.enabled })} /> {L('J’ai vérifié le contrat ou la licence autorisant l’usage commercial')}</label>
      <label className="c5-td-sub"><input type="checkbox" checked={f.enabled} disabled={!f.commercialRightsVerified} onChange={e => setF({ ...f, enabled: e.target.checked })} /> {L('Activer ce moteur')}</label>
      <button type="button" className="c5-btn small" onClick={() => void save(f)}><Check size={14} />{L('Enregistrer le moteur')}</button>
    </details>
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </section>;
}

export function AdminNativeVoices() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState('');
  const [lang, setLang] = useState<string>(NATIVE_LANGS[0].code);
  const load = useCallback(() => request<Overview>('/v2/admin/native-voices', { fresh: true }).then(setData).catch(e => setError((e as Error).message)), []);
  useEffect(() => { void load(); }, [load]);
  if (error && !data) return <p role="alert" className="one-r-error">{error}</p>;
  if (!data) return <p className="c5-note"><LoaderCircle size={14} className="animate-spin" /> {L('Chargement…')}</p>;
  return <div className="nv-root">
    <section className="c5-panel"><h2 className="c5-panel-title">{L('Djeli IA · Voix natives')}</h2>
      <Dashboard rows={data.dashboard} active={lang} onPick={setLang} />
    </section>
    <div className="c5-auth-tabs" role="tablist" aria-label={L('Bibliothèques')}>{NATIVE_LANGS.map(l => <button key={l.code} role="tab" aria-selected={lang === l.code} className={lang === l.code ? 'on' : ''} onClick={() => setLang(l.code)}>{l.name}</button>)}</div>
    <LanguageLibrary key={lang} lang={lang} consentVersion={data.consentVersion} onChanged={() => void load()} />
    {data.canManageEngines && <EnginesPanel engines={data.engines} onSaved={() => void load()} />}
  </div>;
}
