// Back-office « Djeli IA → Voix natives » : 6 bibliothèques, locuteurs consentants, enregistrements, validation, moteurs.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Circle, CircleDashed, ExternalLink, FileUp, LoaderCircle, Mic, Play, Printer, Square, Upload, UserPlus, X } from 'lucide-react';
import { L, appLocale } from './appI18n';
import { SlideRow } from './SlideRow';
import { request } from './api';
import {
  CONSENT_FORM_AUTHORISATIONS, LANGUAGE_STAGE_LABEL, CONSENT_METHOD_LABEL, CONSENT_METHODS, EXPOSURE_LABEL, RIGHTS_LABEL, NATIVE_LANGS, PHRASE_ROLES, PHRASE_STATE_LABEL, REVIEWER_PROFILES, RIGHTS_TYPES, VALIDATION_DECISIONS, VOICE_INTENTS,
  audioKind, intentLabel, nativeLangName, testJourney, type Exposure, type LanguageDashboard, type PhraseState,
} from './nativeVoice';
import { COMPANY } from './legal';
import { isCorpusLang } from './voiceCorpus';
import { VoiceCorpusPanel } from './AdminVoiceCorpus';
import { CANDIDATE_STATUS, type CandidateStatus } from './voiceRecruit';

type Engine = { id: string; lang: string; kind: 'ASR' | 'TTS'; provider: string; model: string; endpointEnv: string; keyEnv: string; licence: string; commercialRightsVerified: boolean; rightsEvidence: string; verifiedByName: string; verifiedAt: string | null; enabled: boolean; secretsPresent: boolean };
type Overview = { version: string; consentVersion: string; canManageEngines: boolean; dashboard: LanguageDashboard[]; engines: Engine[] };
type Speaker = { id: string; pseudonym: string; dialect: string; region: string; consentDate: string; consentMethod: string; consentVersion: string; consent: { record: boolean; store: boolean; playApp: boolean; whatsapp: boolean; commercial: boolean; training: boolean }; rightsType: string; rightsHolder: string; remuneration: string; hasEvidence: boolean; collectedByName: string; withdrawnAt: string | null; withdrawalReason: string | null };
type Recording = { id: string; speakerId: string; speaker: string; mime: string; durationMs: number | null; sizeBytes: number; source: 'MOBILE' | 'IMPORT' | 'CORPUS'; uploadedByName: string; createdAt: string; purgedAt: string | null; phraseRevision: number };
type Validation = { decision: keyof typeof VALIDATION_DECISIONS; reviewer_profile: keyof typeof REVIEWER_PROFILES; reviewed_by_name: string; comment: string; created_at: string; phrase_revision: number; recording_id: string };
type Phrase = { id: string; intent: string; role: keyof typeof PHRASE_ROLES; dialect: string; transcription: string; translationFr: string; notes: string; revision: number; retiredAt: string | null; createdByName: string; state: PhraseState; usableInApp: boolean; usableOnWhatsapp: boolean; blocker: string | null; currentRecordingId: string | null; currentSpeakerId: string | null; exposure: Exposure; previewHeard: boolean; publishedAt: string | null; publishedByName: string; recordings: Recording[]; validations: Validation[] };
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
      <td data-label={L('Voix enregistrée disponible')}><span className={`c5-badge ${d.stage === 'PRODUCTION' ? 'accent' : d.stage === 'PREPARATION' ? 'muted' : 'warm'}`}>{L(LANGUAGE_STAGE_LABEL[d.stage])}</span><span className={`c5-badge ${d.voiceAvailable ? 'accent' : 'muted'}`}>{d.voiceAvailable ? `${L('Oui')} · ${d.playableInApp} ${L('pour les clients')}` : L('Non')}</span>{d.staffPreview > 0 && <span className="c5-badge warm">{d.staffPreview} {L('en aperçu équipe')}</span>}<small className="c5-td-sub">{d.intentsCovered}/{d.intentsTotal} {L('intentions couvertes par Djeli')}</small></td>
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
    <small className="c5-td-sub">{L(CONSENT_METHOD_LABEL[s.consentMethod] ?? s.consentMethod)} · {s.consentDate} · {s.consentVersion} · {L(RIGHTS_LABEL[s.rightsType] ?? s.rightsType)} → {s.rightsHolder}{s.remuneration ? ` · ${s.remuneration}` : ''} · {L('saisi par')} {s.collectedByName}</small>
    <small className="c5-td-sub">{L('Application')} {yes(c.playApp)} · WhatsApp {yes(c.whatsapp)} · {L('Commercial')} {yes(c.commercial)} · {L('Entraînement')} {yes(c.training)} · {L('Preuve')} {s.hasEvidence ? <button type="button" className="nv-link" onClick={() => { const w = window.open('', '_blank'); if (w) w.opener = null; void request<{ url: string }>(`/v2/admin/native-voices/speakers/${s.id}/evidence`, { fresh: true }).then(async r => { const blob = URL.createObjectURL(await (await fetch(r.url)).blob()); setTimeout(() => URL.revokeObjectURL(blob), 60_000); if (w) w.location.href = blob; else window.location.href = blob; }).catch(() => w?.close()); }}>{L('ouvrir')}</button> : L('non jointe')}</small>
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

function PhraseCard({ p, speakers, canPublish, onChanged }: { p: Phrase; speakers: Speaker[]; canPublish: boolean; onChanged: () => void }) {
  const [edit, setEdit] = useState(false);
  const [draft, setDraft] = useState({ transcription: p.transcription, translationFr: p.translationFr, dialect: p.dialect });
  const [error, setError] = useState('');
  const save = async () => { setError(''); try { await request(`/v2/admin/native-voices/phrases/${p.id}`, { method: 'POST', body: JSON.stringify({ ...draft, revision: p.revision }) }); setEdit(false); onChanged(); } catch (e) { setError((e as Error).message); } };
  const retire = async () => { const reason = prompt(L('Motif du retrait de la phrase')); if (!reason) return; try { await request(`/v2/admin/native-voices/phrases/${p.id}/retire`, { method: 'POST', body: JSON.stringify({ reason }) }); onChanged(); } catch (e) { setError((e as Error).message); } };
  const current = p.recordings.find(r => r.id === p.currentRecordingId);
  return <div role="listitem" className="c5-fix">
    <div className="c5-fix-head"><span className={`c5-badge ${STATE_CLASS[p.state] ?? ''}`}>{L(PHRASE_STATE_LABEL[p.state])}</span><b>{L(intentLabel(p.intent))}</b><small className="c5-td-sub">{L(PHRASE_ROLES[p.role])}{p.dialect ? ` · ${p.dialect}` : ''} · {L('révision')} {p.revision} · {p.createdByName}</small>{p.exposure !== 'NONE' && <span className={`c5-badge ${p.exposure === 'PUBLIC' ? 'accent' : 'warm'}`}>{L(EXPOSURE_LABEL[p.exposure])}</span>}{p.usableOnWhatsapp && <span className="c5-badge accent">WhatsApp</span>}</div>
    {edit ? <div className="nv-grid">
      <label className="c5-field">{L('Transcription')}<textarea rows={2} value={draft.transcription} maxLength={500} onChange={e => setDraft({ ...draft, transcription: e.target.value })} /></label>
      <label className="c5-field">{L('Traduction française')}<textarea rows={2} value={draft.translationFr} maxLength={500} onChange={e => setDraft({ ...draft, translationFr: e.target.value })} /></label>
      <label className="c5-field">{L('Variante dialectale')}<input value={draft.dialect} maxLength={80} onChange={e => setDraft({ ...draft, dialect: e.target.value })} /></label>
      <div className="c5-fix-actions"><button type="button" className="c5-btn small" onClick={() => void save()}>{L('Enregistrer (nouvelle révision)')}</button><button type="button" className="c5-btn small secondary" onClick={() => setEdit(false)}>{L('Annuler')}</button></div>
    </div> : <p><b>{p.transcription}</b> — « {p.translationFr} »{p.notes ? <small className="c5-td-sub"> · {p.notes}</small> : null}</p>}
    {p.blocker && <small className="c5-td-sub">{L(p.blocker)}</small>}
    {p.recordings.filter(r => !r.purgedAt).slice(0, 3).map(r => <small key={r.id} className="c5-td-sub nv-rec"><button type="button" className="nv-link" onClick={() => void play(`/v2/admin/native-voices/recordings/${r.id}/audio`).catch(e => setError((e as Error).message))}><Play size={12} /> {L('Écouter')}</button> {r.speaker} · {r.mime === 'audio/wav' ? 'WAV' : 'MP3'}{r.durationMs ? ` · ${(r.durationMs / 1000).toFixed(1)} s` : ''} · {r.source === 'MOBILE' ? L('micro') : r.source === 'CORPUS' ? L('corpus CC0') : L('import')} · {r.uploadedByName} · {when(r.createdAt)}{r.id === p.currentRecordingId ? ` · ${L('actuel')}` : ''}</small>)}
    {p.validations.slice(0, 3).map((v, i) => <small key={i} className={v.decision === 'APPROVED' ? 'c5-review-ok' : 'c5-td-sub'}>{L(VALIDATION_DECISIONS[v.decision])} · {L(REVIEWER_PROFILES[v.reviewer_profile])} {v.reviewed_by_name} · {L('révision')} {v.phrase_revision} · {when(v.created_at)} · « {v.comment} »</small>)}
    {!p.retiredAt && <>
      <RecordControls phrase={p} speakers={speakers} onSaved={onChanged} />
      {current && p.state !== 'VALIDATED' && <ValidationForm phrase={p} onSaved={onChanged} />}
      <PublishControls p={p} canPublish={canPublish} onChanged={onChanged} />
      <div className="c5-fix-actions">{!edit && <button type="button" className="nv-link" onClick={() => setEdit(true)}>{L('Modifier le texte')}</button>}<button type="button" className="nv-link" onClick={() => void retire()}>{L('Retirer la phrase')}</button></div>
    </>}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}

/** Formulaire vierge à imprimer : rempli et signé par le locuteur, puis joint comme preuve. Aucune donnée pré-remplie. */
function printConsentForm(lang: string, version: string) {
  const w = window.open('', '_blank', 'width=820,height=1000');
  if (!w) return;
  const esc = (v: string) => v.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] ?? c));
  const rows = CONSENT_FORM_AUTHORISATIONS.map(([, label]) => `<tr><td>${esc(label)}</td><td class="b">☐ Oui</td><td class="b">☐ Non</td></tr>`).join('');
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Consentement voix · ${esc(nativeLangName(lang))}</title><style>
    body{font:14px/1.5 system-ui,sans-serif;margin:2rem;color:#111}h1{font-size:1.25rem;margin:0 0 .25rem}small{color:#555}
    table{width:100%;border-collapse:collapse;margin:.75rem 0}td{border:1px solid #999;padding:.45rem}.b{width:5.5rem;text-align:center}
    .l{border-bottom:1px solid #999;height:1.6rem;margin:.2rem 0 .7rem}p{margin:.45rem 0}@media print{button{display:none}}
  </style></head><body>
  <h1>Consentement à l’enregistrement de ma voix</h1><small>${esc(COMPANY.name)} · Sankofa One · Djeli IA · Voix natives · version ${esc(version)} · langue : ${esc(nativeLangName(lang))}</small>
  <p>Ce texte m’a été lu ou expliqué dans ma langue. Je suis majeur(e). J’accepte librement que ma voix soit enregistrée pour que Djeli, l’assistant de Sankofa One, fasse entendre des phrases dans ma langue.</p>
  <p>Je choisis ci-dessous chaque autorisation, une par une :</p>
  <table>${rows}</table>
  <p>Je peux retirer mon consentement à tout moment en contactant ${esc(COMPANY.name)} (WhatsApp ${esc(COMPANY.whatsappNumber)}). Le retrait est définitif : mes enregistrements sont alors effacés et ne sont plus jamais joués.</p>
  <p>Pseudonyme utilisé dans Sankofa One (pas forcément mon vrai nom) :</p><div class="l"></div>
  <p>Variante parlée / région ou village :</p><div class="l"></div>
  <p>Type de droits accordés (cession, licence non exclusive, licence exclusive) et titulaire :</p><div class="l"></div>
  <p>Rémunération ou contrepartie éventuelle :</p><div class="l"></div>
  <p>Date et lieu :</p><div class="l"></div>
  <p>Signature ou empreinte du locuteur :</p><div class="l" style="height:3rem"></div>
  <p>Nom et signature de la personne qui recueille le consentement :</p><div class="l" style="height:3rem"></div>
  <button onclick="print()">Imprimer</button></body></html>`);
  w.document.close();
}

function TestJourney({ lib, consentVersion }: { lib: Library; consentVersion: string }) {
  const j = testJourney({
    speakers: lib.speakers.map(x => ({ id: x.id, withdrawnAt: x.withdrawnAt, hasEvidence: x.hasEvidence, consent: { playApp: x.consent.playApp, commercial: x.consent.commercial } })),
    phrases: lib.phrases.map(p => ({ id: p.id, role: p.role, retiredAt: p.retiredAt, state: p.state, currentRecordingId: p.currentRecordingId, currentSpeakerId: p.currentSpeakerId, exposure: p.exposure, previewHeard: p.previewHeard })),
  });
  return <section className="c5-panel nv-journey" aria-label={L('Parcours de test')}>
    <div className="nv-head"><h3 className="c5-panel-title">{L('Parcours de test : une vraie voix, de l’accord à Djeli')}</h3>
      <div className="c5-fix-actions">
        <button type="button" className="c5-btn small secondary" onClick={() => printConsentForm(lib.lang, consentVersion)}><Printer size={14} />{L('Formulaire de consentement à imprimer')}</button>
        <a className="c5-btn small secondary" href={`/djeli?country=CI&lang=${lib.lang}`} target="_blank" rel="noopener"><ExternalLink size={14} />{L('Ouvrir Djeli dans cette langue')}</a>
      </div>
    </div>
    <ol className="nv-steps">{j.steps.map(st => <li key={st.id} className={st.done ? 'done' : st.id === j.next ? 'now' : ''}>
      {st.done ? <Check size={16} aria-hidden /> : <CircleDashed size={16} aria-hidden />}
      <div><b>{L(st.label)}</b><small className="c5-td-sub">{L(st.hint)}</small></div>
      <span className={`c5-badge ${st.done ? 'accent' : 'muted'}`}>{st.done ? L('Fait') : st.id === j.next ? L('À faire maintenant') : L('À faire')}</span>
    </li>)}</ol>
    <details><summary>{L('Avant la séance d’enregistrement')}</summary><ul className="nv-rules">
      <li>{L('Le locuteur est présent, majeur, et parle cette langue depuis l’enfance.')}</li>
      <li>{L('Imprime le formulaire, lis-le ou fais-le traduire oralement, laisse le locuteur cocher chaque case lui-même, puis photographie la page signée.')}</li>
      <li>{L('La transcription et la traduction française sont écrites par le locuteur ou par le linguiste, jamais par une IA ou un traducteur automatique.')}</li>
      <li>{L('La validation est faite par une autre personne, locutrice native ou linguiste, avec son propre compte administrateur Côte d’Ivoire. Un deuxième compte de la même personne ne compte pas.')}</li>
      <li>{L('Tant qu’elle n’est pas ouverte aux clients, la voix validée n’est jouée qu’aux comptes de l’équipe dans Djeli.')}</li>
      <li>{L('Si le locuteur change d’avis, retire son consentement : ses enregistrements sont effacés et ne sont plus joués.')}</li>
    </ul></details>
  </section>;
}

function PublishControls({ p, canPublish, onChanged }: { p: Phrase; canPublish: boolean; onChanged: () => void }) {
  const [heard, setHeard] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const call = async (path: string, body: object) => { setError(''); try { await request(`/v2/admin/native-voices/phrases/${p.id}/${path}`, { method: 'POST', body: JSON.stringify(body) }); onChanged(); } catch (e) { setError((e as Error).message); } };
  if (p.exposure === 'NONE') return null;
  return <div className="nv-validate">
    <small className="c5-td-sub">{L(EXPOSURE_LABEL[p.exposure])}{p.exposure === 'PUBLIC' && p.publishedAt ? ` · ${p.publishedByName} · ${when(p.publishedAt)}` : ''}{p.exposure === 'STAFF_PREVIEW' ? ` · ${p.previewHeard ? L('écoutée dans Djeli par l’équipe') : L('pas encore écoutée dans Djeli')}` : ''}</small>
    {p.exposure === 'STAFF_PREVIEW' && canPublish && <div className="c5-fix-actions">
      <label className="c5-td-sub"><input type="checkbox" checked={heard} onChange={e => setHeard(e.target.checked)} /> {L('J’ai écouté cette voix dans Djeli et elle peut être jouée aux clients')}</label>
      <button type="button" className="c5-btn small" disabled={!heard} onClick={() => void call('publish', { confirmListened: true })}><Check size={14} />{L('Ouvrir aux clients')}</button>
    </div>}
    {p.exposure === 'PUBLIC' && <div className="c5-fix-actions">
      <input value={reason} onChange={e => setReason(e.target.value)} maxLength={500} placeholder={L('Motif')} aria-label={L('Motif du retour en aperçu')} />
      <button type="button" className="c5-btn small secondary" disabled={reason.trim().length < 3} onClick={() => void call('unpublish', { reason })}>{L('Remettre en aperçu équipe')}</button>
    </div>}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}

function LanguageLibrary({ lang, consentVersion, canPublish, onChanged }: { lang: string; consentVersion: string; canPublish: boolean; onChanged: () => void }) {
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
    <TestJourney lib={lib} consentVersion={consentVersion} />
    <RecruitPanel lang={lang} speakers={lib.speakers} onChanged={changed} />
    {isCorpusLang(lang) && <VoiceCorpusPanel lang={lang} onChanged={changed} />}
    <section className="c5-panel"><h3 className="c5-panel-title">{L('Locuteurs et consentements')} · {lib.speakers.length}</h3>
      {lib.speakers.length ? <div role="list" className="c5-fix-list">{lib.speakers.map(s => <SpeakerRow key={s.id} s={s} onChanged={changed} />)}</div> : <p className="c5-note">{L('Aucun locuteur enregistré pour cette langue.')}</p>}
    </section>
    <SpeakerForm lang={lang} consentVersion={consentVersion} onSaved={changed} />
    <PhraseForm lang={lang} onSaved={changed} />
    <StudioIoPanel lang={lang} onChanged={changed} />
    <section className="c5-panel"><div className="nv-head"><h3 className="c5-panel-title">{L('Phrases')} · {list.length}</h3>
      <select value={intent} onChange={e => setIntent(e.target.value)} aria-label={L('Filtrer par intention')}><option value="">{L('Toutes les intentions')}</option>{VOICE_INTENTS.map(i => <option key={i.id} value={i.id}>{L(i.label)}</option>)}</select></div>
      {list.length ? <div role="list" className="c5-fix-list">{list.map(p => <PhraseCard key={p.id} p={p} speakers={lib.speakers} canPublish={canPublish} onChanged={changed} />)}</div> : <p className="c5-note">{L('Aucune phrase pour le moment.')}</p>}
    </section>
    {lib.events.length > 0 && <details className="c5-panel"><summary>{L('Journal')} · {lib.events.length}</summary><table className="c5-usage"><tbody>{lib.events.map((e, i) => <tr key={i}><td>{when(e.created_at)}</td><td>{e.action}</td><td>{e.actor_name}</td></tr>)}</tbody></table></details>}
  </>;
}

function StudioIoPanel({ lang, onChanged }: { lang: string; onChanged: () => void }) {
  const [msg, setMsg] = useState(''); const [busy, setBusy] = useState(false);
  type R = { created: number; rows: number; errors: { line: number; message: string }[]; duplicates: { line: number; transcription: string }[] };
  const pick = async (file: File | undefined, dryRun: boolean) => {
    if (!file) return; setBusy(true); setMsg('');
    const ext = file.name.toLowerCase().split('.').pop(); const format = ext === 'json' ? 'json' : ext === 'tsv' ? 'tsv' : 'csv';
    try {
      const r = await request<R>(`/v2/admin/native-voices/import/${lang}`, { method: 'POST', body: JSON.stringify({ format, text: await file.text(), dryRun }) });
      const errs = r.errors.slice(0, 5).map(e => `${L('ligne')} ${e.line} : ${L(e.message)}`).join(' · ');
      setMsg(`${dryRun ? `${r.rows} ${L('phrases prêtes')}` : `${r.created} ${L('phrases ajoutées (à enregistrer puis valider)')}`} · ${r.duplicates.length} ${L('doublons ignorés')} · ${r.errors.length} ${L('lignes refusées')}${errs ? ` — ${errs}` : ''}`);
      if (!dryRun) onChanged();
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  const exportCsv = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await request<{ count: number; excluded: number; csv: string; audio: { name: string; url: string }[] }>(`/v2/admin/native-voices/export/${lang}`, { fresh: true });
      const { zipSync, strToU8 } = await import('fflate');
      const entries: Record<string, Uint8Array> = { 'corpus.csv': strToU8(r.csv) };
      for (const f of r.audio) { const res = await fetch(f.url); if (!res.ok) throw new Error(L('Un fichier audio n’a pas pu être téléchargé. Réessaie.')); entries[f.name] = new Uint8Array(await res.arrayBuffer()); }
      const url = URL.createObjectURL(new Blob([zipSync(entries, { level: 0 }) as BlobPart], { type: 'application/zip' }));
      const a = document.createElement('a'); a.href = url; a.download = `corpus-${lang}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setMsg(`${r.count} ${L('voix exportées')} · ${r.excluded} ${L('exclues (non validées ou sans accord d’entraînement et d’usage commercial)')}`);
    } catch (e) { setMsg((e as Error).message); } finally { setBusy(false); }
  };
  return <section className="c5-panel"><h3 className="c5-panel-title">{L('Importer des phrases ou exporter le corpus')}</h3>
    <p className="c5-td-sub">{L('Colonnes : intention, role, variante, transcription, traduction, notes.')}</p>
    <label className="c5-field">{L('Vérifier un fichier CSV, TSV ou JSON')}<input type="file" accept=".csv,.tsv,.json" disabled={busy} onChange={e => { void pick(e.target.files?.[0], true); }} /></label>
    <label className="c5-field">{L('Importer le fichier')}<input type="file" accept=".csv,.tsv,.json" disabled={busy} onChange={e => { void pick(e.target.files?.[0], false); e.target.value = ''; }} /></label>
    <button type="button" className="c5-btn small" disabled={busy} onClick={() => void exportCsv()}>{L('Exporter le corpus (CSV + audio)')}</button>
    {msg && <p className="c5-note" role="status">{msg}</p>}
  </section>;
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
    <SlideRow><div className="c5-auth-tabs" role="tablist" aria-label={L('Bibliothèques')}>{NATIVE_LANGS.map(l => <button key={l.code} role="tab" aria-selected={lang === l.code} className={lang === l.code ? 'on' : ''} onClick={() => setLang(l.code)}>{l.name}</button>)}</div></SlideRow>
    <LanguageLibrary key={lang} lang={lang} consentVersion={data.consentVersion} canPublish={data.canManageEngines} onChanged={() => void load()} />
    {data.canManageEngines && <EnginesPanel engines={data.engines} onSaved={() => void load()} />}
  </div>;
}

type Candidate = { id: string; createdAt: string; pseudonym: string; dialect: string; region: string; contact: string; source: string; status: CandidateStatus; notes: string; speakerId: string | null; createdByName: string };

/** Recrutement d'un locuteur natif : candidat → entretien → langue vérifiée → consentement signé (lié au locuteur et à sa preuve). */
function RecruitPanel({ lang, speakers, onChanged }: { lang: string; speakers: Speaker[]; onChanged: () => void }) {
  const [list, setList] = useState<Candidate[] | null>(null);
  const [error, setError] = useState('');
  const empty = { pseudonym: '', dialect: '', region: '', contact: '', source: '', notes: '' };
  const [f, setF] = useState(empty);
  const load = useCallback(() => request<{ candidates: Candidate[] }>(`/v2/admin/native-voices/candidates/${lang}`, { fresh: true }).then(r => setList(r.candidates)).catch(e => setError((e as Error).message)), [lang]);
  useEffect(() => { setList(null); void load(); }, [load]);
  const add = async () => { setError(''); try { await request(`/v2/admin/native-voices/candidates/${lang}`, { method: 'POST', body: JSON.stringify(f) }); setF(empty); void load(); } catch (e) { setError((e as Error).message); } };
  const signedIds = new Set((list ?? []).map(c => c.speakerId).filter(Boolean));
  const eligible = speakers.filter(s => !s.withdrawnAt && s.hasEvidence && !signedIds.has(s.id));
  return <section className="c5-panel" aria-label={L('Recruter un locuteur natif')}>
    <h3 className="c5-panel-title">{L('Recruter un locuteur natif')} · {nativeLangName(lang)}</h3>
    <p className="c5-note">{L('Recruter ne rend pas la langue disponible aux clients : seules les voix validées puis publiées sont jouées.')}</p>
    <ol className="nv-steps">
      <li><div><b>{L('1. Inscrire le candidat')}</b><small className="c5-td-sub">{L('Pseudonyme, variante, région et un contact pour le joindre.')}</small></div></li>
      <li><div><b>{L('2. Entretien et test de langue')}</b><small className="c5-td-sub">{L('Vérifier qu’il est majeur et parle cette langue depuis l’enfance.')}</small></div></li>
      <li><div><b>{L('3. Faire signer le formulaire de consentement')}</b><small className="c5-td-sub">{L('Imprimer le formulaire, le lire dans sa langue, enregistrer le consentement plus bas et joindre la page signée.')}</small></div></li>
      <li><div><b>{L('4. Relier le candidat à son consentement')}</b><small className="c5-td-sub">{L('Le contact est alors effacé de la liste de recrutement.')}</small></div></li>
    </ol>
    {error && <p role="alert" className="one-r-error">{error}</p>}
    {!list ? <p className="c5-note"><LoaderCircle size={14} className="animate-spin" /> {L('Chargement…')}</p>
      : list.length ? <div role="list" className="c5-fix-list">{list.map(c => <CandidateRow key={c.id} c={c} eligible={eligible} onChanged={() => { void load(); onChanged(); }} />)}</div>
      : <p className="c5-note">{L('Aucun candidat pour le moment.')}</p>}
    <details><summary><UserPlus size={16} /> {L('Inscrire un candidat')}</summary>
      <div className="nv-grid">
        <label className="c5-field">{L('Pseudonyme du candidat')}<input value={f.pseudonym} maxLength={80} onChange={e => setF({ ...f, pseudonym: e.target.value })} /></label>
        <label className="c5-field">{L('Variante dialectale')}<input value={f.dialect} maxLength={80} onChange={e => setF({ ...f, dialect: e.target.value })} /></label>
        <label className="c5-field">{L('Région ou ville')}<input value={f.region} maxLength={80} onChange={e => setF({ ...f, region: e.target.value })} /></label>
        <label className="c5-field">{L('Contact (téléphone ou e-mail)')}<input value={f.contact} maxLength={120} onChange={e => setF({ ...f, contact: e.target.value })} /></label>
        <label className="c5-field">{L('Origine du contact')}<input value={f.source} maxLength={120} placeholder={L('ex. association, université, recommandation')} onChange={e => setF({ ...f, source: e.target.value })} /></label>
      </div>
      <button type="button" className="c5-btn small" disabled={f.pseudonym.trim().length < 2} onClick={() => void add()}><Check size={14} />{L('Inscrire')}</button>
    </details>
  </section>;
}

function CandidateRow({ c, eligible, onChanged }: { c: Candidate; eligible: Speaker[]; onChanged: () => void }) {
  const [error, setError] = useState('');
  const [adult, setAdult] = useState(false);
  const [native, setNative] = useState(false);
  const [speakerId, setSpeakerId] = useState('');
  const move = async (to: CandidateStatus) => { setError(''); try { await request(`/v2/admin/native-voices/candidates/${c.id}/step`, { method: 'POST', body: JSON.stringify({ to, adult, nativeSinceChildhood: native, speakerId: speakerId || undefined }) }); onChanged(); } catch (e) { setError((e as Error).message); } };
  const open = c.status !== 'SIGNED' && c.status !== 'REFUSED';
  return <div role="listitem" className="c5-fix">
    <div className="c5-fix-head"><b>{c.pseudonym}</b><span className={`c5-badge ${c.status === 'SIGNED' ? 'accent' : c.status === 'REFUSED' ? 'muted' : 'warm'}`}>{L(CANDIDATE_STATUS[c.status])}</span></div>
    <small className="c5-td-sub">{[c.dialect, c.region, c.contact, c.source].filter(Boolean).join(' · ')}{c.createdByName ? ` · ${L('inscrit par')} ${c.createdByName}` : ''}</small>
    {open && <div className="c5-fix-actions">
      {c.status === 'TO_CONTACT' && <button type="button" className="c5-btn small secondary" onClick={() => void move('INTERVIEW')}>{L('Entretien prévu')}</button>}
      {c.status === 'INTERVIEW' && <>
        <label className="c5-td-sub"><input type="checkbox" checked={adult} onChange={e => setAdult(e.target.checked)} /> {L('Personne majeure')}</label>
        <label className="c5-td-sub"><input type="checkbox" checked={native} onChange={e => setNative(e.target.checked)} /> {L('Parle cette langue depuis l’enfance')}</label>
        <button type="button" className="c5-btn small secondary" disabled={!adult || !native} onClick={() => void move('LANGUAGE_OK')}>{L('Langue vérifiée')}</button>
      </>}
      {c.status === 'LANGUAGE_OK' && (eligible.length ? <>
        <select value={speakerId} onChange={e => setSpeakerId(e.target.value)} aria-label={L('Locuteur dont le consentement signé est enregistré')}><option value="">{L('Choisir le consentement enregistré')}</option>{eligible.map(s => <option key={s.id} value={s.id}>{s.pseudonym} · {s.consentDate}</option>)}</select>
        <button type="button" className="c5-btn small" disabled={!speakerId} onClick={() => void move('SIGNED')}><Check size={14} />{L('Consentement signé')}</button>
      </> : <small className="c5-td-sub">{L('Enregistre son consentement plus bas et joins la page signée, puis reviens ici.')}</small>)}
      <button type="button" className="c5-btn small secondary" onClick={() => void move('REFUSED')}><X size={14} />{L('Écarter')}</button>
    </div>}
    {error && <p role="alert" className="one-r-error">{error}</p>}
  </div>;
}
