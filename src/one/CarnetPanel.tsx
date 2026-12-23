import { HIDDEN_AMOUNT, closeComparison, useHideAmounts } from './amountPrivacy';
import { AmountToggle } from './AmountToggle';
import { CashOutlook } from './CashOutlook';
import { carnetDueItems, cashDueItems } from './cashDue';
import type { RecordItem } from './types';
import { setUnsaved } from './unsavedWork';
// Gérer · Carnet de la journée (cahier du 17 déc. 2026, GER) : vendu, reçu, reste à recevoir, caisse, clôture.
// Every figure comes from the server; this screen only collects one operation at a time and shows the last durable state.
import { useEffect, useId, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeftRight, BookOpenCheck, Camera, CheckCircle2, Image as ImageIcon, HandCoins, Lock, MessageCircle, PiggyBank, Receipt, ShoppingBag, Undo2, Wallet } from 'lucide-react';
import { request, ApiRequestError } from './api';
import { reportLoadError } from './loadError';
import { L, appLocale, wholeNumber } from './appI18n';
import { ACCOUNTS, ACCOUNT_LABEL, KIND_LABEL, inputError, receivedTotal, reminderMessage, type Account, type CarnetOp, type CarnetState, type OpInput, type OpKind } from './carnet';
import { PhotoField, PhotoViewer, sendPhoto, type PickedPhoto } from './CarnetPhotoField';
import { PHOTO_TYPE_LABEL, prefillFromReading, type PhotoReading, type PhotoType } from './carnetPhoto';
import './carnet.css';
import './carnetTerms';

type View = { currency: string; today: string; state: CarnetState; day: { sold: number; received: number; spent: number; credit: number; net: number; count: number }; ops: CarnetOp[]; total: number; canWrite: boolean; maxPhotos?: number };
type Mode = Exclude<OpKind, 'CANCEL'>;
type Form = { amount: string; cash: string; mobile: string; bank: string; account: Account; toAccount: Account; customer: string; label: string; reason: string; opDate: string; dueDate: string };
const digits = (v: string) => v.replace(/\D/g, '').slice(0, 13);
const newRef = () => crypto.randomUUID();
const blank = (today: string): Form => ({ amount: '', cash: '', mobile: '', bank: '', account: 'CASH', toAccount: 'MOBILE', customer: '', label: '', reason: '', opDate: today, dueDate: '' });
const OTHER: Mode[] = ['OPENING', 'OWNER_IN', 'OWNER_OUT', 'TRANSFER'];
const TITLE: Record<Mode, string> = { SALE: 'Enregistrer une vente', EXPENSE: 'Enregistrer une dépense', SETTLEMENT: 'Un client me paie', OPENING: 'Argent de départ', OWNER_IN: 'Versement personnel', OWNER_OUT: 'Retrait personnel', TRANSFER: 'Transfert', CLOSE: 'Clôturer ma journée' };

/** COP-02 : le solde affiché vaut à l'heure de la dernière opération enregistrée, jamais « à l'instant ». */
export const lastKnownAt = (ops: readonly { recordedAt: string }[]) => ops.reduce<string | null>((d, o) => (d === null || o.recordedAt > d ? o.recordedAt : d), null);
function LastKnown({ ops }: { ops: readonly CarnetOp[] }) {
  const at = lastKnownAt(ops);
  return <p className="cn-hint cn-asof" data-testid="carnet-asof">{at ? `${L('Dernier solde connu')} : ${new Date(at).toLocaleString(appLocale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })} (${L('dernière opération enregistrée')}).` : L('Aucune opération enregistrée : le solde n’est pas encore connu.')}</p>;
}

export function CarnetPanel({ businessId, businessName, records = [] }: { businessId: string; businessName: string; records?: readonly RecordItem[] }) {
  const hide = useHideAmounts();
  const [view, setView] = useState<View | null>(null);
  const [blocked, setBlocked] = useState('');
  const [mode, setMode] = useState<Mode | null>(null);
  const [more, setMore] = useState(false);
  const [form, setForm] = useState<Form>(blank(''));
  const [ref, setRef] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ field: string; message: string } | null>(null);
  const [notice, setNotice] = useState('');
  const [cancelling, setCancelling] = useState<{ id: string; reason: string; ref: string } | null>(null);
  const [reminder, setReminder] = useState<{ key: string; text: string } | null>(null);
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  // A photo whose operation is saved but whose own sending failed: kept so the owner can retry without typing again.
  const [pending, setPending] = useState<{ opId: string; photo: PickedPhoto } | null>(null);
  const [attaching, setAttaching] = useState<{ opId: string; photo: PickedPhoto | null } | null>(null);
  const [viewing, setViewing] = useState<{ id: string; docType: string } | null>(null);
  const uid = useId();
  const base = `/v2/businesses/${businessId}/carnet`;
  useEffect(() => {
    let live = true;
    request<View>(base, { fresh: true }).then(v => { if (live) { setView(v); setBlocked(''); } }).catch(e => { if (live) { setBlocked(e instanceof Error ? e.message : ''); reportLoadError(e); } });
    return () => { live = false; };
  }, [base]);
  useEffect(() => { const key = `carnet:${businessId}`; setUnsaved(key, Boolean((mode && [form.amount, form.cash, form.mobile, form.bank, form.customer, form.label, form.reason].some(Boolean)) || photo || pending || attaching?.photo || cancelling?.reason)); return () => setUnsaved(key, false); }, [businessId, mode, form, photo, pending, attaching, cancelling]);
  if (!view) return blocked ? <section className="c5-panel"><h2 className="c5-panel-title"><BookOpenCheck size={18} aria-hidden /> {L('Mon carnet du jour')}</h2><p className="c5-note" role="alert">{blocked}</p></section> : null;

  const unit = view.currency === 'XOF' || view.currency === 'XAF' ? 'FCFA' : view.currency;
  // UX-05 : montants masqués à la demande ; la saisie en cours et le message de relance gardent le vrai montant.
  const shown = (n: number) => hide ? HIDDEN_AMOUNT : wholeNumber(n);
  const money = (n: number) => <>{shown(n)} <small>{unit}</small></>;
  const plain = (n: number) => `${shown(n)} ${unit}`;
  const live = (n: number) => `${wholeNumber(n)} ${unit}`;
  const s = view.state;
  const carnetDue = carnetDueItems(s);
  const dayClosed = s.closedThrough !== null && s.closedThrough >= view.today;
  const open = (m: Mode, preset: Partial<Form> = {}) => { setMode(m); setForm({ ...blank(view.today), ...preset }); setRef(newRef()); setError(null); setNotice(''); setMore(false); setReminder(null); setPhoto(null); setAttaching(null); };
  const set = (patch: Partial<Form>) => setForm(f => ({ ...f, ...patch }));
  const sold = Number(form.amount || 0);
  const got = Number(form.cash || 0) + Number(form.mobile || 0) + Number(form.bank || 0);
  const due = sold - got;
  const counted = Number(form.amount || 0);
  // Montants masqués : le montant attendu et l'écart chiffré restent cachés, le sens de l'écart reste dit.
  const closing = closeComparison(counted, s.balances.CASH, hide);

  function toInput(m: Mode): OpInput {
    const head = { clientRef: ref, kind: m, opDate: form.opDate, amount: Number(form.amount || 0), label: form.label.trim() };
    if (m === 'SALE') return { ...head, received: { CASH: Number(form.cash || 0), MOBILE: Number(form.mobile || 0), BANK: Number(form.bank || 0) }, customer: form.customer.trim(), ...(form.dueDate && Number(form.amount || 0) > Number(form.cash || 0) + Number(form.mobile || 0) + Number(form.bank || 0) ? { dueDate: form.dueDate } : {}) };
    if (m === 'CLOSE') return { ...head, reason: form.reason.trim() };
    if (m === 'TRANSFER') return { ...head, account: form.account, toAccount: form.toAccount };
    if (m === 'SETTLEMENT') return { ...head, account: form.account, customer: form.customer.trim() };
    return { ...head, account: form.account };
  }
  async function send(input: OpInput, done: string) {
    setBusy(true); setError(null);
    try {
      const v = await request<View & { replayed: boolean; op?: CarnetOp }>(base, { method: 'POST', body: JSON.stringify(input) });
      setView(v); setMode(null); setCancelling(null); setNotice(done);
      const picked = input.kind === 'CANCEL' ? null : photo; setPhoto(null);
      if (picked && v.op) await attach(v.op.id, picked, done);
    } catch (e) {
      const field = e instanceof ApiRequestError && e.details && typeof e.details === 'object' ? String((e.details as { field?: unknown }).field ?? '') : '';
      setError({ field, message: e instanceof Error ? e.message : L('Envoi impossible. Ta saisie est gardée : réessaie.') });
    } finally { setBusy(false); }
  }
  /** The operation is already saved when the photo leaves: a failed photo never loses or repeats the operation. */
  async function attach(opId: string, picked: PickedPhoto, done: string) {
    setBusy(true);
    try {
      await sendPhoto(businessId, opId, picked);
      setView(await request<View>(base, { fresh: true })); setPending(null); setAttaching(null); setNotice(`${done} ${L('La photo est jointe.')}`);
    } catch (e) {
      setPending({ opId, photo: picked }); setNotice('');
      setError({ field: 'photo', message: `${L('L’opération est enregistrée, mais la photo n’est pas partie.')} ${e instanceof Error ? e.message : ''}`.trim() });
    } finally { setBusy(false); }
  }
  function applyReading(r: PhotoReading) {
    if (!mode) return;
    setForm(f => ({ ...f, ...prefillFromReading(r, mode, f, view!.today, view!.state.closedThrough) }));
  }
  function submit(e: FormEvent) {
    e.preventDefault(); if (!mode || busy) return;
    if (mode === 'CLOSE' && form.amount === '') { setError({ field: 'amount', message: L('Compte l’argent de ta caisse et écris le montant.') }); return; }
    const input = toInput(mode);
    const bad = inputError(input, view!.today);
    if (bad) { setError({ field: bad.field, message: L(bad.message) }); return; }
    void send(input, mode === 'CLOSE' ? L('Journée clôturée.') : L('C’est enregistré.'));
  }
  const describe = (field: string) => error?.field === field ? { 'aria-invalid': true, 'aria-describedby': `${uid}-err` } : {};
  const amountField = (label: string, hint?: ReactNode) => <label>{L(label)} ({unit})<input inputMode="numeric" autoComplete="off" value={form.amount} onChange={e => set({ amount: digits(e.target.value) })} {...describe('amount')} />{hint}</label>;
  const accountChoice = (label: string, value: Account, onPick: (a: Account) => void, field: string) => <div className="cn-choice" role="group" aria-label={L(label)} {...describe(field)}><span>{L(label)}</span><div className="c5-chips-row">{ACCOUNTS.map(a => <button key={a} type="button" className="c5-opt c5-opt-sm" aria-pressed={value === a} onClick={() => onPick(a)}>{L(ACCOUNT_LABEL[a])}</button>)}</div></div>;
  const dateText = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(appLocale(), { day: 'numeric', month: 'long' });
  const cancelled = new Set(view.ops.filter(o => o.kind === 'CANCEL').map(o => o.cancelsId));
  const opText = (o: CarnetOp) => o.kind === 'SALE' ? `${plain(o.amount)} · ${L('reçu')} ${plain(receivedTotal(o.received))}${o.customer ? ` · ${o.customer}` : ''}`
    : o.kind === 'TRANSFER' ? `${plain(o.amount)} · ${L(ACCOUNT_LABEL[o.account ?? 'CASH'])} → ${L(ACCOUNT_LABEL[o.toAccount ?? 'MOBILE'])}`
    : o.kind === 'CLOSE' ? `${L('compté')} ${plain(o.amount)} · ${L('attendu')} ${plain(o.expected ?? 0)}`
    : o.kind === 'CANCEL' ? o.reason
    : `${plain(o.amount)}${o.account ? ` · ${L(ACCOUNT_LABEL[o.account])}` : ''}${o.customer ? ` · ${o.customer}` : ''}`;

  return <section className="c5-panel cn" aria-label={L('Mon carnet du jour')}>
    <h2 className="c5-panel-title"><BookOpenCheck size={18} aria-hidden /> {L('Mon carnet du jour')} <small className="cn-date">{dateText(view.today)}</small></h2>
    <AmountToggle />
    <dl className="cn-figures">
      <div><dt><ShoppingBag size={18} aria-hidden /> {L('Vendu aujourd’hui')}</dt><dd>{money(view.day.sold)}</dd><small>{L('Ce que mes clients ont acheté.')}</small></div>
      <div><dt><Wallet size={18} aria-hidden /> {L('Reçu aujourd’hui')}</dt><dd>{money(view.day.received)}</dd><small>{L('L’argent vraiment entré.')}</small></div>
      <div className={s.totalDue > 0 ? 'cn-due' : ''}><dt><HandCoins size={18} aria-hidden /> {L('Reste à recevoir')}</dt><dd>{money(s.totalDue)}</dd><small>{L('Ce que mes clients me doivent encore.')}</small></div>
    </dl>
    <dl className="cn-accounts" aria-label={L('Ce que j’ai maintenant')}>
      {ACCOUNTS.map(a => <div key={a} className={s.balances[a] < 0 ? 'cn-neg' : ''}><dt>{L(ACCOUNT_LABEL[a])}</dt><dd>{money(s.balances[a])}</dd></div>)}
      <div><dt>{L('Dépensé aujourd’hui')}</dt><dd>{money(view.day.spent)}</dd></div>
    </dl>
    <LastKnown ops={view.ops} />
    {ACCOUNTS.some(a => s.balances[a] < 0) && <p className="c5-note" role="status">{L('Un solde est en dessous de zéro : il manque sans doute une entrée d’argent ou ton argent de départ.')}</p>}
    {view.total === 0 && <p className="c5-note">{L('Commence par écrire l’argent que tu as déjà en caisse (« Autre mouvement » puis « Argent de départ »), puis note chaque vente.')}</p>}
    {notice && <p className="c5-note ok" role="status"><CheckCircle2 size={16} aria-hidden /> {notice}</p>}

    {view.canWrite && !mode && dayClosed && <p className="c5-note" role="status"><Lock size={15} aria-hidden /> {L('Cette journée est clôturée. Tu reprendras demain, ou rouvre la clôture avec un motif dans la liste ci-dessous.')}</p>}
    {view.canWrite && !mode && !dayClosed && <div className="cn-actions">
      <button type="button" className="c5-btn" onClick={() => open('SALE')}><ShoppingBag size={18} aria-hidden /> {L('Enregistrer une vente')}</button>
      <button type="button" className="c5-btn secondary" onClick={() => open('EXPENSE')}><Receipt size={18} aria-hidden /> {L('Une dépense')}</button>
      <button type="button" className="c5-btn secondary" onClick={() => open('SETTLEMENT')}><HandCoins size={18} aria-hidden /> {L('Un client me paie')}</button>
      <button type="button" className="c5-btn secondary" aria-expanded={more} onClick={() => setMore(!more)}><ArrowLeftRight size={18} aria-hidden /> {L('Autre mouvement')}</button>
      <button type="button" className="c5-btn secondary" onClick={() => open('CLOSE')}><Lock size={18} aria-hidden /> {L('Clôturer ma journée')}</button>
    </div>}
    {view.canWrite && !mode && !dayClosed && more && <div className="c5-chips-row" role="group" aria-label={L('Autre mouvement')}>{OTHER.map(m => <button key={m} type="button" className="c5-opt c5-opt-sm" onClick={() => open(m)}>{m === 'OPENING' || m === 'OWNER_IN' ? <PiggyBank size={15} aria-hidden /> : <ArrowLeftRight size={15} aria-hidden />} {L(TITLE[m])}</button>)}</div>}

    {mode && <form className="cn-form" onSubmit={submit} noValidate aria-label={L(TITLE[mode])}>
      <h3>{L(TITLE[mode])}</h3>
      {mode === 'SALE' && <>
        {amountField('Montant de la vente')}
        <label>{L('Qu’as-tu vendu ? (facultatif)')}<input value={form.label} maxLength={200} onChange={e => set({ label: e.target.value })} /></label>
        <fieldset className="cn-split" {...describe('received')}><legend>{L('Combien as-tu reçu maintenant ?')}</legend>
          <label>{L('En espèces')}<input inputMode="numeric" value={form.cash} onChange={e => set({ cash: digits(e.target.value) })} /></label>
          <label>{L('Par Mobile Money')}<input inputMode="numeric" value={form.mobile} onChange={e => set({ mobile: digits(e.target.value) })} /></label>
          <label>{L('À la banque')}<input inputMode="numeric" value={form.bank} onChange={e => set({ bank: digits(e.target.value) })} /></label>
          <button type="button" className="c5-btn secondary small" onClick={() => set({ cash: form.amount, mobile: '', bank: '' })}>{L('Tout reçu en espèces')}</button>
        </fieldset>
        <p className={`cn-rest ${due > 0 ? 'cn-due' : ''}`} aria-live="polite">{L('Reste à recevoir')} : <b>{live(Math.max(0, due))}</b></p>
        {due > 0 && <label>{L('Qui te doit cet argent ? (nom ou téléphone)')}<input value={form.customer} maxLength={120} onChange={e => set({ customer: e.target.value })} {...describe('customer')} /></label>}
        {due > 0 && <label>{L('Quand doit-il te payer ? (facultatif)')}<input type="date" min={form.opDate} value={form.dueDate} onChange={e => set({ dueDate: e.target.value })} {...describe('dueDate')} /></label>}
      </>}
      {mode === 'EXPENSE' && <>{amountField('Montant de la dépense')}<label>{L('Pour quoi ? (facultatif)')}<input value={form.label} maxLength={200} onChange={e => set({ label: e.target.value })} /></label>{accountChoice('Payé avec', form.account, a => set({ account: a }), 'account')}</>}
      {mode === 'SETTLEMENT' && <>
        <label>{L('Quel client te paie ?')}<input list={`${uid}-customers`} value={form.customer} maxLength={120} onChange={e => set({ customer: e.target.value })} {...describe('customer')} /><datalist id={`${uid}-customers`}>{s.receivables.filter(r => r.due > 0).map(r => <option key={r.key} value={r.customer} />)}</datalist></label>
        {amountField('Montant reçu')}{accountChoice('Reçu sur', form.account, a => set({ account: a }), 'account')}
        <p className="cn-hint">{L('Le règlement est rattaché aux ventes les plus anciennes de ce client. Ce qui dépasse reste noté à part.')}</p>
      </>}
      {(mode === 'OPENING' || mode === 'OWNER_IN' || mode === 'OWNER_OUT') && <>{amountField('Montant')}{accountChoice(mode === 'OWNER_OUT' ? 'Pris dans' : 'Mis dans', form.account, a => set({ account: a }), 'account')}
        <p className="cn-hint">{L(mode === 'OPENING' ? 'L’argent que tu avais déjà avant de commencer le carnet. Ce n’est pas une vente.' : mode === 'OWNER_IN' ? 'Ton argent personnel mis dans l’activité. Ce n’est pas une vente.' : 'L’argent de l’activité pris pour toi. Ce n’est pas une dépense de l’activité.')}</p></>}
      {mode === 'TRANSFER' && <>{amountField('Montant')}{accountChoice('De', form.account, a => set({ account: a, toAccount: a === form.toAccount ? (ACCOUNTS.find(x => x !== a) ?? 'CASH') : form.toAccount }), 'account')}{accountChoice('Vers', form.toAccount, a => set({ toAccount: a }), 'toAccount')}
        <p className="cn-hint">{L('L’argent change de place, il reste à toi : ce n’est ni une vente ni une dépense.')}</p></>}
      {mode === 'CLOSE' && <>
        {amountField('Argent compté dans la caisse')}
        <p className="cn-rest" aria-live="polite">{L('Attendu d’après le carnet')} : <b>{plain(s.balances.CASH)}</b>{form.amount !== '' && closing.verdict !== 'OK' && <> · <strong className="cn-due">{closing.gap === null ? L(closing.verdict === 'SHORT' ? 'Il manque de l’argent par rapport au carnet.' : 'Il y a plus d’argent que dans le carnet.') : <>{closing.verdict === 'SHORT' ? L('Il manque') : L('Il y a en plus')} {live(closing.gap)}</>}</strong></>}{form.amount !== '' && closing.verdict === 'OK' && <> · {L('Le compte est bon.')}</>}</p>
        {form.amount !== '' && counted !== s.balances.CASH && <label>{L('Explique l’écart si tu le connais (facultatif)')}<input value={form.reason} maxLength={300} onChange={e => set({ reason: e.target.value })} /></label>}
        <p className="cn-hint">{L('Après la clôture, cette journée ne peut plus être changée. L’écart est noté, aucune dépense n’est créée à ta place.')}</p>
      </>}
      {mode !== 'CLOSE' && <PhotoField businessId={businessId} value={photo} onChange={setPhoto} onRead={applyReading} disabled={busy} />}
      <label>{L('Date')}<input type="date" max={view.today} value={form.opDate} onChange={e => set({ opDate: e.target.value })} {...describe('opDate')} /></label>
      {error && <p className="one-r-error" role="alert" id={`${uid}-err`}>{error.message}</p>}
      <div className="cn-actions"><button className="c5-btn" disabled={busy}>{busy ? L('Enregistrement…') : mode === 'CLOSE' ? L('Clôturer') : L('Enregistrer')}</button><button type="button" className="c5-btn secondary" disabled={busy} onClick={() => { setMode(null); setError(null); }}>{L('Annuler')}</button></div>
    </form>}

    {pending && !mode && <div className="c5-note" role="alert"><p>{error?.field === 'photo' ? error.message : L('L’opération est enregistrée, mais la photo n’est pas partie.')}</p>
      <div className="cn-actions"><button type="button" className="c5-btn small" disabled={busy} onClick={() => { setError(null); void attach(pending.opId, pending.photo, L('C’est enregistré.')); }}><Camera size={14} aria-hidden /> {busy ? L('Envoi…') : L('Renvoyer la photo')}</button><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => { setPending(null); setError(null); }}>{L('Laisser sans photo')}</button></div></div>}

    <h3 className="cn-sub">{L('Qui doit me payer ?')}</h3>
    {s.receivables.filter(r => r.due > 0).length === 0 ? <p className="cn-hint">{L('Personne ne te doit d’argent dans ce carnet.')}</p> : <ul className="cn-list">{s.receivables.filter(r => r.due > 0).map(r => <li key={r.key}>
      <span><b>{r.customer}</b> · {plain(r.due)}<small>{r.sales.length} {L('vente(s) · depuis le')} {dateText(r.sales[0]?.opDate ?? view.today)}{(() => { const d = r.sales.map(x => x.dueDate).filter((x): x is string => Boolean(x)).sort()[0]; return d ? ` · ${L('à payer le')} ${dateText(d)}${d < view.today ? ` · ${L('en retard')}` : ''}` : ''; })()}</small></span>
      {view.canWrite && <span className="cn-row-actions">
        <button type="button" className="c5-btn secondary small" onClick={() => setReminder(reminder?.key === r.key ? null : { key: r.key, text: reminderMessage(r.customer, live(r.due), businessName) })}><MessageCircle size={14} aria-hidden /> {L('Préparer une relance')}</button>
        <button type="button" className="c5-btn secondary small" onClick={() => open('SETTLEMENT', { customer: r.customer })}><HandCoins size={14} aria-hidden /> {L('Il m’a payé')}</button>
      </span>}
      {reminder?.key === r.key && <div className="cn-reminder">
        <label>{L('Message à envoyer toi-même (tu peux le changer)')}<textarea rows={3} maxLength={500} value={reminder.text} onChange={e => setReminder({ key: r.key, text: e.target.value })} /></label>
        <div className="cn-actions"><a className="c5-btn small" href={`https://wa.me/?text=${encodeURIComponent(reminder.text)}`} target="_blank" rel="noopener noreferrer">{L('Ouvrir WhatsApp')}</a><button type="button" className="c5-btn secondary small" onClick={() => setReminder(null)}>{L('Annuler')}</button></div>
      </div>}
    </li>)}</ul>}
    {s.totalCredit > 0 && <p className="cn-hint">{L('Reçu en trop, à rattacher à une vente')} : {plain(s.totalCredit)}</p>}

    <CashOutlook available={ACCOUNTS.reduce((t, a) => t + s.balances[a], 0)} undatedIn={s.totalDue - carnetDue.reduce((t, i) => t + i.amount, 0)} due={[...cashDueItems(records, view.today), ...carnetDue]} today={view.today} unit={unit} hide={hide} />

    {s.lastClose && <p className="c5-note" role="status"><Lock size={15} aria-hidden /> {L('Dernière clôture')} : {dateText(s.lastClose.opDate)} · {L('compté')} {plain(s.lastClose.counted)} · {L('attendu')} {plain(s.lastClose.expected)}{s.lastClose.gap !== 0 && <> · <b>{s.lastClose.gap < 0 ? L('manque de') : L('excédent de')} {plain(Math.abs(s.lastClose.gap))}</b></>}</p>}

    <h3 className="cn-sub">{L('Mes dernières opérations')}</h3>
    {view.ops.length === 0 ? <p className="cn-hint">{L('Aucune opération pour le moment.')}</p> : <ul className="cn-list">{view.ops.slice(0, 40).map(o => {
      const off = cancelled.has(o.id);
      const locked = o.kind !== 'CLOSE' && s.closedThrough !== null && o.opDate <= s.closedThrough;
      const photos = o.photos ?? [];
      const canAttach = view.canWrite && o.kind !== 'CANCEL' && photos.length < (view.maxPhotos ?? 3);
      const canCancel = view.canWrite && !off && o.kind !== 'CANCEL' && !locked && (o.kind !== 'CLOSE' || s.lastClose?.id === o.id);
      return <li key={o.id} className={off ? 'cn-off' : ''}>
        <span><b>{L(KIND_LABEL[o.kind])}</b> · {opText(o)}<small>{dateText(o.opDate)}{o.label ? ` · ${o.label}` : ''}{off ? ` · ${L('annulée')}` : ''}{locked ? ` · ${L('journée clôturée')}` : ''}</small></span>
        <span className="cn-row-actions">
          {photos.map((p, i) => <button key={p.id} type="button" className="c5-btn secondary small" aria-expanded={viewing?.id === p.id} onClick={() => setViewing(viewing?.id === p.id ? null : p)}><ImageIcon size={14} aria-hidden /> {L('Voir la photo')}{photos.length > 1 ? ` ${i + 1}` : ''}<span className="aux-visually-hidden"> · {L(PHOTO_TYPE_LABEL[p.docType as PhotoType] ?? PHOTO_TYPE_LABEL.OTHER)}</span></button>)}
          {canAttach && attaching?.opId !== o.id && <button type="button" className="c5-btn secondary small" onClick={() => { setAttaching({ opId: o.id, photo: null }); setError(null); }}><Camera size={14} aria-hidden /> {L('Ajouter une photo')}</button>}
          {canCancel && cancelling?.id !== o.id && <button type="button" className="c5-btn secondary small" onClick={() => { setCancelling({ id: o.id, reason: '', ref: newRef() }); setError(null); }}><Undo2 size={14} aria-hidden /> {L(o.kind === 'CLOSE' ? 'Rouvrir' : 'Annuler')}</button>}
        </span>
        {photos.some(p => p.id === viewing?.id) && viewing && <PhotoViewer businessId={businessId} photo={viewing} onClose={() => setViewing(null)} />}
        {attaching?.opId === o.id && <div className="cn-attach">
          <PhotoField businessId={businessId} value={attaching.photo} onChange={p => setAttaching({ opId: o.id, photo: p })} disabled={busy} />
          {error?.field === 'photo' && !mode && !pending && <p className="one-r-error" role="alert">{error.message}</p>}
          <div className="cn-actions"><button type="button" className="c5-btn small" disabled={busy || !attaching.photo} onClick={() => { if (attaching.photo) void attach(o.id, attaching.photo, L('C’est enregistré.')); }}>{busy ? L('Envoi…') : L('Joindre cette photo')}</button><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => { setAttaching(null); setError(null); }}>{L('Annuler')}</button></div>
        </div>}
        {cancelling?.id === o.id && <form className="cn-reminder" onSubmit={e => { e.preventDefault(); if (cancelling.reason.trim().length < 3) { setError({ field: 'reason', message: L('Explique en quelques mots pourquoi tu annules.') }); return; } void send({ clientRef: cancelling.ref, kind: 'CANCEL', opDate: view.today, amount: 0, cancelsId: o.id, reason: cancelling.reason.trim() }, L('C’est annulé. La ligne d’origine reste visible.')); }}>
          <label>{L('Pourquoi ? (la ligne d’origine reste visible)')}<input value={cancelling.reason} maxLength={300} onChange={e => setCancelling({ ...cancelling, reason: e.target.value })} {...describe('reason')} /></label>
          {error && !mode && <p className="one-r-error" role="alert" id={`${uid}-err`}>{error.message}</p>}
          <div className="cn-actions"><button className="c5-btn small" disabled={busy}>{L('Confirmer')}</button><button type="button" className="c5-btn secondary small" onClick={() => { setCancelling(null); setError(null); }}>{L('Garder')}</button></div>
        </form>}
      </li>;
    })}</ul>}
    <p className="cn-hint">{L('Le carnet suit l’argent qui entre et qui sort. Il ne calcule pas ton bénéfice et ne remplace pas une comptabilité.')}</p>
  </section>;
}

/** Accueil connecté (SOC-01) : ce que je peux utiliser aujourd'hui et qui doit me payer, avec l'accès direct au carnet. */
export function CarnetToday({ businessId, onOpen }: { businessId: string; onOpen: () => void }) {
  const hide = useHideAmounts();
  const [view, setView] = useState<View | null>(null);
  useEffect(() => {
    let live = true;
    // Silent on failure: the home page must not break when the carnet is not available for this account.
    request<View>(`/v2/businesses/${businessId}/carnet`).then(v => { if (live) setView(v); }).catch(() => undefined);
    return () => { live = false; };
  }, [businessId]);
  if (!view) return null;
  const unit = view.currency === 'XOF' || view.currency === 'XAF' ? 'FCFA' : view.currency;
  const s = view.state; const owing = s.receivables.filter(r => r.due > 0);
  const available = ACCOUNTS.reduce((t, a) => t + s.balances[a], 0);
  return <section className="c5-panel cn cn-today" aria-label={L('Ma journée')}>
    <h2 className="c5-panel-title"><BookOpenCheck size={18} aria-hidden /> {L('Ma journée')}</h2>
    <dl className="cn-figures cn-two">
      <div><dt><Wallet size={18} aria-hidden /> {L('Ce que je peux utiliser aujourd’hui')}</dt><dd>{(hide ? HIDDEN_AMOUNT : wholeNumber(available))} <small>{unit}</small></dd><small>{L('Caisse')} {(hide ? HIDDEN_AMOUNT : wholeNumber(s.balances.CASH))} · {L('Mobile Money')} {(hide ? HIDDEN_AMOUNT : wholeNumber(s.balances.MOBILE))} · {L('Banque')} {(hide ? HIDDEN_AMOUNT : wholeNumber(s.balances.BANK))}</small></div>
      <div className={s.totalDue > 0 ? 'cn-due' : ''}><dt><HandCoins size={18} aria-hidden /> {L('Qui doit me payer ?')}</dt><dd>{hide ? HIDDEN_AMOUNT : wholeNumber(s.totalDue)} <small>{unit}</small></dd><small>{owing.length === 0 ? L('Personne ne te doit d’argent dans ce carnet.') : `${owing.length} ${L('client(s)')} · ${owing.slice(0, 2).map(r => r.customer).join(', ')}${owing.length > 2 ? '…' : ''}`}</small></div>
    </dl>
    <LastKnown ops={view.ops} />
    <div className="cn-actions">{view.canWrite && <button type="button" className="c5-btn" onClick={onOpen}><ShoppingBag size={18} aria-hidden /> {L('Enregistrer une vente')}</button>}<button type="button" className="c5-btn secondary" onClick={onOpen}>{L('Voir ma journée')}</button></div>
  </section>;
}
