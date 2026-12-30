import './carnetOfflineTerms';
import { StockSaleFields } from './StockSaleFields';
import { HIDDEN_AMOUNT, closeComparison, useHideAmounts } from './amountPrivacy';
import { AmountToggle } from './AmountToggle';
import { CreditExercise } from './CreditExercise';
import { CashOutlook } from './CashOutlook';
import { carnetDueItems, cashDueItems } from './cashDue';
import type { RecordItem } from './types';
import { setUnsaved } from './unsavedWork';
// Gérer · Carnet de la journée (cahier du 17 déc. 2026, GER) : vendu, reçu, reste à recevoir, caisse, clôture.
// Every figure comes from the server; this screen only collects one operation at a time and shows the last durable state.
import { useCallback, useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ArrowLeftRight, BookOpenCheck, Camera, CheckCircle2, CloudUpload, Image as ImageIcon, HandCoins, Lock, MessageCircle, Pencil, PiggyBank, Receipt, ShoppingBag, Smartphone, Trash2, Undo2, Wallet, WifiOff } from 'lucide-react';
import { request, ApiRequestError, currentUserId } from './api';
import { CARNET_DRAFT_LABELS, canRedate, keepable, pendingTotals, redateCarnetInput, staleView, type CarnetDraft, type CarnetDraftState, type CarnetSendResult, type CarnetView } from './carnetOffline';
import { carnetDraftCount, deleteCarnetDraft, listCarnetDrafts, readCarnetView, saveCarnetDraft, saveCarnetView, sendCarnetDrafts, vaultStatus, type VaultStatus } from './offlineVault';
import { DeskVaultGate, type VaultGateCopy } from './desk/DeskVaultGate';
import { reportLoadError } from './loadError';
import { wholeAmount } from './wholeAmount';
import { L, appLocale, wholeNumber } from './appI18n';
import { ACCOUNTS, ACCOUNT_LABEL, KIND_LABEL, inputError, receivedTotal, reminderMessage, type Account, type CarnetOp, type OpInput, type OpKind } from './carnet';
import { PhotoField, PhotoViewer, sendPhoto, type PickedPhoto } from './CarnetPhotoField';
import { PHOTO_TYPE_LABEL, prefillFromReading, type PhotoReading, type PhotoType } from './carnetPhoto';
import './carnet.css';
import './carnetTerms';
import './cashierTerms';
import { CASHIER_ACCOUNTS } from './cashier';

type View = CarnetView;
const VAULT_COPY: VaultGateCopy = {
  off: 'Choisis une phrase secrète pour ce téléphone. Elle chiffre ce que ton carnet garde ici sans réseau. Note-la bien : sans elle, tu ne peux plus le lire. N’active pas ce mode sur un appareil partagé.',
  locked: 'Tape ta phrase secrète pour ouvrir ce que ton carnet garde sur ce téléphone.',
  unsupported: 'Ce téléphone ne permet pas de garder ton carnet sans réseau (navigation privée ou stockage désactivé).',
};
// Hors connexion, le jour du téléphone (heure locale) ; le serveur revérifie avec celui de l’entreprise.
const deviceToday = () => new Date().toLocaleDateString('en-CA');
/** Lecture impossible faute de réseau (et non refus du serveur). */
const networkDown = (e: unknown) => e instanceof ApiRequestError ? e.code === 'OFFLINE' : e instanceof TypeError || (typeof navigator !== 'undefined' && !navigator.onLine);
type Mode = Exclude<OpKind, 'CANCEL'>;
type Form = { stockId: string; stockQuantity: string; amount: string; cash: string; mobile: string; bank: string; account: Account; toAccount: Account; customer: string; label: string; reason: string; opDate: string; dueDate: string };
const newRef = () => crypto.randomUUID();
const formOf = (i: OpInput): Form => ({ stockId: i.stockId ?? '', stockQuantity: i.stockQuantity == null ? '' : String(i.stockQuantity), amount: String(i.amount), cash: i.received?.CASH ? String(i.received.CASH) : '', mobile: i.received?.MOBILE ? String(i.received.MOBILE) : '', bank: i.received?.BANK ? String(i.received.BANK) : '', account: i.account ?? 'CASH', toAccount: i.toAccount ?? 'MOBILE', customer: i.customer ?? '', label: i.label ?? '', reason: '', opDate: i.opDate, dueDate: i.dueDate ?? '' });
const blank = (today: string): Form => ({ stockId: '', stockQuantity: '', amount: '', cash: '', mobile: '', bank: '', account: 'CASH', toAccount: 'MOBILE', customer: '', label: '', reason: '', opDate: today, dueDate: '' });
const OTHER: Mode[] = ['OPENING', 'OWNER_IN', 'OWNER_OUT', 'TRANSFER'];
const TITLE: Record<Mode, string> = { SALE: 'Enregistrer une vente', EXPENSE: 'Enregistrer une dépense', SETTLEMENT: 'Un client me paie', OPENING: 'Argent de départ', OWNER_IN: 'Versement personnel', OWNER_OUT: 'Retrait personnel', TRANSFER: 'Transfert', CLOSE: 'Clôturer ma journée' };

/** COP-02 : le solde affiché vaut à l'heure de la dernière opération enregistrée, jamais « à l'instant ». */
export const lastKnownAt = (ops: readonly { recordedAt: string }[]) => ops.reduce<string | null>((d, o) => (d === null || o.recordedAt > d ? o.recordedAt : d), null);
function LastKnown({ ops, at: known }: { ops: readonly CarnetOp[]; at?: string | null | undefined }) {
  const at = known ?? lastKnownAt(ops);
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
  // Hors connexion (OFF-01 à OFF-05) : dernière copie chiffrée des chiffres, opérations gardées, envoi à la demande.
  const [userId, setUserId] = useState('');
  const [vault, setVault] = useState<VaultStatus | null>(null);
  const [drafts, setDrafts] = useState<CarnetDraft[]>([]);
  const [keptCount, setKeptCount] = useState(0);
  const [stale, setStale] = useState<string | null>(null);
  const [noNetwork, setNoNetwork] = useState(false);
  const [online, setOnline] = useState(true);
  const [keepOffer, setKeepOffer] = useState<{ input: OpInput; state: CarnetDraftState } | null>(null);
  const [fixing, setFixing] = useState<CarnetDraft | null>(null);
  const [removing, setRemoving] = useState('');
  const [syncNote, setSyncNote] = useState('');
  const [prepare, setPrepare] = useState(false);
  const [copyKept, setCopyKept] = useState(false);
  const hasView = useRef(false);
  // Référence de saisie dont l'envoi a été coupé : elle est peut-être déjà écrite, et l'écran ne doit jamais dire le contraire.
  const unsure = useRef('');
  const refreshLocal = useCallback(async (uid: string) => {
    if (!uid) return;
    const st = await vaultStatus(uid); setVault(st);
    setKeptCount(await carnetDraftCount(uid, businessId));
    setDrafts(st === 'unlocked' ? await listCarnetDrafts(uid, businessId).catch(() => []) : []);
  }, [businessId]);
  const show = useCallback((v: View, uid: string) => {
    hasView.current = true; setView(v); setStale(null); setNoNetwork(false); setBlocked('');
    if (uid) void saveCarnetView(uid, businessId, v).then(setCopyKept);
  }, [businessId]);
  const load = useCallback(async (alive: () => boolean = () => true) => {
    const uid = await currentUserId().catch(() => '');
    if (!alive()) return;
    setUserId(uid); await refreshLocal(uid);
    try { const v = await request<View>(base, { fresh: true }); if (alive()) show(v, uid); }
    catch (e) {
      if (!alive()) return;
      if (!networkDown(e)) { setBlocked(e instanceof Error ? e.message : ''); reportLoadError(e); return; }
      // Pas de réseau : la dernière copie chiffrée, si le coffre de ce compte est ouvert. Rien n'est lu en clair.
      const copy = uid ? await readCarnetView(uid, businessId).catch(() => null) : null;
      if (!alive()) return;
      setNoNetwork(true);
      if (copy) { hasView.current = true; setView(staleView(copy, deviceToday())); setStale(copy.savedAt); setBlocked(''); }
      else if (!hasView.current) setBlocked(e instanceof Error ? e.message : '');
    }
  }, [base, businessId, refreshLocal, show]);
  useEffect(() => {
    let live = true; const alive = () => live;
    setOnline(navigator.onLine); void load(alive);
    const on = () => { setOnline(true); void load(alive); };
    const off = () => setOnline(false);
    // Le coffre vient d'être ouvert ou modifié : relire ce qui est gardé ; sans chiffres à l'écran, retenter la lecture.
    const onVault = () => { if (hasView.current) void currentUserId().then(refreshLocal).catch(() => undefined); else void load(alive); };
    addEventListener('online', on); addEventListener('offline', off); addEventListener('one:vault', onVault);
    return () => { live = false; removeEventListener('online', on); removeEventListener('offline', off); removeEventListener('one:vault', onVault); };
  }, [load, refreshLocal]);
  useEffect(() => { if (vault !== null && vault !== 'unlocked' && stale) { hasView.current = false; setView(null); setBlocked(L('Pas de connexion : ton carnet ne peut pas être lu pour le moment.')); setNoNetwork(true); } }, [vault, stale]);
  useEffect(() => { if (vault === 'unlocked' && view && !stale) void saveCarnetView(userId, businessId, view).then(setCopyKept); }, [vault, view, stale, userId, businessId]);
  useEffect(() => { const key = `carnet:${businessId}`; setUnsaved(key, Boolean((mode && [form.amount, form.cash, form.mobile, form.bank, form.customer, form.label, form.reason].some(Boolean)) || photo || pending || attaching?.photo || cancelling?.reason)); return () => setUnsaved(key, false); }, [businessId, mode, form, photo, pending, attaching, cancelling]);
  if (!view) return blocked ? <section className="c5-panel cn" aria-label={L('Mon carnet du jour')}><h2 className="c5-panel-title"><BookOpenCheck size={18} aria-hidden /> {L('Mon carnet du jour')}</h2>
    {!noNetwork ? <p className="c5-note" role="alert">{blocked}</p> : <>
      <p className="c5-note" role="alert"><WifiOff size={15} aria-hidden /> {L('Pas de connexion : ton carnet ne peut pas être lu pour le moment.')}</p>
      {userId && vault !== 'unlocked' && <DeskVaultGate userId={userId} copy={VAULT_COPY}><span /></DeskVaultGate>}
      {vault === 'unlocked' && <p className="cn-hint">{L('Ce téléphone n’a pas encore de copie de ce carnet. Ouvre-le une fois avec Internet, coffre ouvert : tu pourras ensuite continuer sans réseau.')}</p>}
    </>}
  </section> : null;

  const unit = view.currency === 'XOF' || view.currency === 'XAF' ? 'FCFA' : view.currency;
  // UX-05 : montants masqués à la demande ; la saisie en cours et le message de relance gardent le vrai montant.
  const shown = (n: number) => hide ? HIDDEN_AMOUNT : wholeNumber(n);
  const money = (n: number) => <>{shown(n)} <small>{unit}</small></>;
  const plain = (n: number) => `${shown(n)} ${unit}`;
  const live = (n: number) => `${wholeNumber(n)} ${unit}`;
  const s = view.state;
  // Caissier : sa caisse du jour seulement (mêmes limites côté serveur).
  const cashier = view.cashier === true;
  const accounts: readonly Account[] = cashier ? CASHIER_ACCOUNTS : ACCOUNTS;
  const carnetDue = carnetDueItems(s);
  const dayClosed = s.closedThrough !== null && s.closedThrough >= view.today;
  // Chiffres relus sur le téléphone : ce qui demande le serveur (clôture, annulation, photo) attend le réseau.
  const offlineView = stale !== null || !online;
  const waiting = pendingTotals(drafts);
  // Hors connexion la date du serveur n'est pas connue : on ne redate qu'avec une lecture à jour.
  const outdated = cashier && !offlineView ? drafts.filter(d => canRedate(d, view.today)) : [];
  const open = (m: Mode, preset: Partial<Form> = {}) => { setMode(m); setForm({ ...blank(view.today), ...preset }); setRef(newRef()); setError(null); setNotice(''); setMore(false); setReminder(null); setPhoto(null); setAttaching(null); setKeepOffer(null); setFixing(null); setSyncNote(''); };
  const set = (patch: Partial<Form>) => setForm(f => ({ ...f, ...patch }));
  const sold = Number(form.amount || 0);
  const got = Number(form.cash || 0) + Number(form.mobile || 0) + Number(form.bank || 0);
  const due = sold - got;
  const counted = Number(form.amount || 0);
  // Montants masqués : le montant attendu et l'écart chiffré restent cachés, le sens de l'écart reste dit.
  const closing = closeComparison(counted, s.balances.CASH, hide);

  function toInput(m: Mode): OpInput {
    const head = { clientRef: ref, kind: m, opDate: form.opDate, amount: Number(form.amount || 0), label: form.label.trim() };
    if (m === 'SALE') return { ...head, ...(form.stockId ? { stockId: form.stockId, stockQuantity: Number(form.stockQuantity) } : {}), received: { CASH: Number(form.cash || 0), MOBILE: Number(form.mobile || 0), BANK: Number(form.bank || 0) }, customer: form.customer.trim(), ...(form.dueDate && Number(form.amount || 0) > Number(form.cash || 0) + Number(form.mobile || 0) + Number(form.bank || 0) ? { dueDate: form.dueDate } : {}) };
    if (m === 'CLOSE') return { ...head, reason: form.reason.trim() };
    if (m === 'TRANSFER') return { ...head, account: form.account, toAccount: form.toAccount };
    if (m === 'SETTLEMENT') return { ...head, account: form.account, customer: form.customer.trim() };
    return { ...head, account: form.account };
  }
  async function send(input: OpInput, done: string) {
    setBusy(true); setError(null);
    try {
      const v = await request<View & { replayed: boolean; op?: CarnetOp }>(base, { method: 'POST', body: JSON.stringify(input) });
      show(v, userId); setMode(null); setCancelling(null); setNotice(`${done} ${v.op?.stockWarning ? L('Stock à zéro : la quantité vendue dépassait le stock noté. Recompte ton stock.') : v.op?.stockBefore != null ? L('Stock mis à jour.') : ''}`.trim()); setKeepOffer(null);
      // Une opération gardée puis corrigée vient d'être écrite : elle n'a plus rien à faire sur le téléphone.
      if (fixing && userId) { await deleteCarnetDraft(userId, fixing.id).catch(() => undefined); setFixing(null); await refreshLocal(userId); }
      const picked = input.kind === 'CANCEL' ? null : photo; setPhoto(null);
      if (picked && v.op) await attach(v.op.id, picked, done);
    } catch (e) {
      if (e instanceof ApiRequestError && e.code === 'UNKNOWN_RESULT') unsure.current = input.clientRef;
      // Le réseau manque : l'opération peut être gardée chiffrée ici, avec la même référence, pour être envoyée plus tard.
      if (e instanceof ApiRequestError && (e.code === 'OFFLINE' || e.code === 'UNKNOWN_RESULT') && keepable(input.kind)) { await keep(input, e.code === 'OFFLINE' ? 'QUEUED' : 'UNKNOWN_RESULT'); return; }
      const field = e instanceof ApiRequestError && e.details && typeof e.details === 'object' ? String((e.details as { field?: unknown }).field ?? '') : '';
      setError({ field, message: e instanceof Error ? e.message : L('Envoi impossible. Ta saisie est gardée : réessaie.') });
    } finally { setBusy(false); }
  }
  /** OFF-01 : gardée seulement dans le coffre ouvert de ce compte ; si le téléphone ne peut pas la garder, c'est dit. */
  async function keep(input: OpInput, state: CarnetDraftState) {
    const invalid = inputError(input, view!.today); if (invalid) { setError({ field: invalid.field, message: L(invalid.message) }); return; }
    const maybeSaved = state === 'UNKNOWN_RESULT' || unsure.current === input.clientRef;
    const kept: CarnetDraftState = maybeSaved ? 'UNKNOWN_RESULT' : state;
    const doubt = L('La connexion a été coupée : cette opération est peut-être déjà enregistrée.');
    if (!userId || vault !== 'unlocked') {
      setKeepOffer({ input, state: kept });
      setError({ field: 'keep', message: maybeSaved ? `${doubt} ${L('Ne la ressaisis pas : quand le réseau revient, touche « Enregistrer » sur cet écran, elle ne sera pas comptée deux fois.')}` : L('Pas de connexion : rien n’est enregistré. Ta saisie reste à l’écran.') });
      return;
    }
    const at = new Date().toISOString();
    try {
      await saveCarnetDraft({ id: input.clientRef, userId, businessId, savedAt: fixing?.savedAt ?? at, updatedAt: at, state: kept, input });
      setNotice(`${maybeSaved ? `${doubt} ${L('Elle est gardée sur ce téléphone : envoie-la quand le réseau revient, elle ne sera pas comptée deux fois.')}` : L('Gardé sur ce téléphone, pas encore dans ton carnet. Envoie-le dès que le réseau revient.')}${photo ? ` ${L('La photo n’est pas gardée : ajoute-la après l’envoi.')}` : ''}`);
      setMode(null); setPhoto(null); setKeepOffer(null); setFixing(null); setError(null);
    } catch (x) { setError({ field: 'keep', message: `${maybeSaved ? `${doubt} ` : ''}${L('Ce téléphone n’a pas pu garder l’opération. Ta saisie reste à l’écran.')} ${x instanceof Error ? L(x.message) : ''}`.trim() }); }
    await refreshLocal(userId);
  }
  /** OFF-02 : envoi demandé par la personne, dans l'ordre de saisie, arrêté à la première opération non écrite. */
  async function sendKept() {
    if (!userId || busy) return;
    setBusy(true); setSyncNote(''); setNotice(''); setError(null);
    const last: { view: View | null } = { view: null }; let stockWarnings = 0;
    try {
      const r = await sendCarnetDrafts(userId, businessId, async (input): Promise<CarnetSendResult> => {
        try { const result = await request<View & { op?: CarnetOp }>(base, { method: 'POST', body: JSON.stringify(input) }); last.view = result; if (result.op?.stockWarning) stockWarnings++; return { ok: true }; }
        catch (e) { return e instanceof ApiRequestError ? { ok: false, status: e.status, code: e.code, message: e.message } : { ok: false }; }
      });
      if (last.view) show(last.view, userId);
      const done = r.sent ? `${r.sent} ${L('opération(s) écrite(s) dans ton carnet.')}${stockWarnings ? ` ${L('Stock à zéro : la quantité vendue dépassait le stock noté. Recompte ton stock.')} (${stockWarnings})` : ''}` : '';
      if (r.busy) setSyncNote(L('Un envoi est déjà en cours dans un autre onglet.'));
      else if (r.stopped) setSyncNote(`${done} ${L(r.stopped)}`.trim());
      else setNotice(done);
      // La journée a pu changer depuis l'ouverture de l'écran : le caissier doit voir ce qui est à redater.
      if (cashier && r.stopped) void load();
    } catch (e) { setSyncNote(e instanceof Error ? L(e.message) : L('Envoi impossible.')); }
    finally { setBusy(false); await refreshLocal(userId); }
  }
  /** Caissier : sur sa demande, les opérations d'un jour passé prennent la date du jour ; rien n'est envoyé ici. */
  async function redateKept() {
    if (!userId || busy) return;
    setBusy(true); setSyncNote(''); setNotice('');
    try {
      for (const d of outdated) await saveCarnetDraft({ ...d, state: 'QUEUED', message: undefined, updatedAt: new Date().toISOString(), input: redateCarnetInput(d.input, view!.today) });
      setNotice(L('Date changée. Touche « Envoyer maintenant ».'));
    } catch (e) { setSyncNote(e instanceof Error ? L(e.message) : L('Envoi impossible.')); }
    finally { setBusy(false); await refreshLocal(userId); }
  }
  async function removeKept(id: string) {
    if (removing !== id) { setRemoving(id); return; }
    setRemoving('');
    try { await deleteCarnetDraft(userId, id); } catch (e) { setSyncNote(e instanceof Error ? L(e.message) : L('Suppression impossible.')); }
    await refreshLocal(userId);
  }
  function fixKept(d: CarnetDraft) {
    setMode(d.input.kind as Mode); setForm(formOf(cashier ? redateCarnetInput(d.input, view!.today) : d.input)); setRef(d.id); setFixing(d); setKeepOffer(null); setPhoto(null); setNotice(''); setSyncNote('');
    setError(d.message ? { field: '', message: d.message } : null);
  }
  const keptText = (i: OpInput) => i.kind === 'SALE' ? `${plain(i.amount)} · ${L('reçu')} ${plain(receivedTotal(i.received))}${i.customer ? ` · ${i.customer}` : ''}`
    : i.kind === 'TRANSFER' ? `${plain(i.amount)} · ${L(ACCOUNT_LABEL[i.account ?? 'CASH'])} → ${L(ACCOUNT_LABEL[i.toAccount ?? 'MOBILE'])}`
    : `${plain(i.amount)}${i.account ? ` · ${L(ACCOUNT_LABEL[i.account])}` : ''}${i.customer ? ` · ${i.customer}` : ''}`;
  /** The operation is already saved when the photo leaves: a failed photo never loses or repeats the operation. */
  async function attach(opId: string, picked: PickedPhoto, done: string) {
    setBusy(true);
    try {
      await sendPhoto(businessId, opId, picked);
      show(await request<View>(base, { fresh: true }), userId); setPending(null); setAttaching(null); setNotice(`${done} ${L('La photo est jointe.')}`);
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
  // Virgule, point ou signe : la saisie est refusée avec une explication, jamais transformée en silence.
  const typed = (key: 'amount' | 'cash' | 'mobile' | 'bank', raw: string) => {
    const v = wholeAmount(raw);
    if (v === null) setError({ field: key === 'amount' ? 'amount' : 'received', message: L('Écris le montant en chiffres, sans virgule.') });
    else { set({ [key]: v }); if (error?.field === (key === 'amount' ? 'amount' : 'received')) setError(null); }
  };
  const amountField = (label: string, hint?: ReactNode) => <label>{L(label)} ({unit})<input inputMode="numeric" autoComplete="off" value={form.amount} onChange={e => typed('amount', e.target.value)} {...describe('amount')} />{hint}</label>;
  const accountChoice = (label: string, value: Account, onPick: (a: Account) => void, field: string) => <div className="cn-choice" role="group" aria-label={L(label)} {...describe(field)}><span>{L(label)}</span><div className="c5-chips-row">{accounts.map(a => <button key={a} type="button" className="c5-opt c5-opt-sm" aria-pressed={value === a} onClick={() => onPick(a)}>{L(ACCOUNT_LABEL[a])}</button>)}</div></div>;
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
    {offlineView && <p className="c5-note" role="status" data-testid="carnet-stale"><WifiOff size={15} aria-hidden /> {L('Hors connexion : chiffres connus le')} {new Date(stale ?? view.lastKnownAt ?? lastKnownAt(view.ops) ?? Date.now()).toLocaleString(appLocale(), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}.</p>}
    <dl className="cn-figures">
      <div><dt><ShoppingBag size={18} aria-hidden /> {L('Vendu aujourd’hui')}</dt><dd>{money(view.day.sold)}</dd><small>{L('Ce que mes clients ont acheté.')}</small></div>
      <div><dt><Wallet size={18} aria-hidden /> {L('Reçu aujourd’hui')}</dt><dd>{money(view.day.received)}</dd><small>{L('L’argent vraiment entré.')}</small></div>
      <div className={s.totalDue > 0 ? 'cn-due' : ''}><dt><HandCoins size={18} aria-hidden /> {L('Reste à recevoir')}</dt><dd>{money(s.totalDue)}</dd><small>{L('Ce que mes clients me doivent encore.')}</small></div>
    </dl>
    <dl className="cn-accounts" aria-label={L('Ce que j’ai maintenant')}>
      {accounts.map(a => <div key={a} className={s.balances[a] < 0 ? 'cn-neg' : ''}><dt>{L(ACCOUNT_LABEL[a])}</dt><dd>{money(s.balances[a])}</dd></div>)}
      <div><dt>{L('Dépensé aujourd’hui')}</dt><dd>{money(view.day.spent)}</dd></div>
    </dl>
    <LastKnown ops={view.ops} at={view.lastKnownAt} />
    {cashier && <p className="c5-note" role="status" data-testid="carnet-cashier">{L('Accès caissier : tu notes les ventes, les dépenses, les règlements des clients et la clôture de la caisse du jour. Les annulations, la banque et les autres mouvements restent au dirigeant.')}</p>}
    {accounts.some(a => s.balances[a] < 0) && <p className="c5-note" role="status">{L('Un solde est en dessous de zéro : il manque sans doute une entrée d’argent ou ton argent de départ.')}</p>}
    {view.total === 0 && !cashier && <p className="c5-note">{L('Commence par écrire l’argent que tu as déjà en caisse (« Autre mouvement » puis « Argent de départ »), puis note chaque vente.')}</p>}
    {notice && <p className="c5-note ok" role="status"><CheckCircle2 size={16} aria-hidden /> {notice}</p>}

    {view.canWrite && !mode && dayClosed && <p className="c5-note" role="status"><Lock size={15} aria-hidden /> {L(cashier ? 'Cette journée est clôturée. Tu reprendras demain. Seul le dirigeant peut rouvrir une clôture.' : 'Cette journée est clôturée. Tu reprendras demain, ou rouvre la clôture avec un motif dans la liste ci-dessous.')}</p>}
    {view.canWrite && !mode && !dayClosed && <div className="cn-actions">
      <button type="button" className="c5-btn" onClick={() => open('SALE')}><ShoppingBag size={18} aria-hidden /> {L('Enregistrer une vente')}</button>
      <button type="button" className="c5-btn secondary" onClick={() => open('EXPENSE')}><Receipt size={18} aria-hidden /> {L('Une dépense')}</button>
      <button type="button" className="c5-btn secondary" onClick={() => open('SETTLEMENT')}><HandCoins size={18} aria-hidden /> {L('Un client me paie')}</button>
      {!cashier && <button type="button" className="c5-btn secondary" aria-expanded={more} onClick={() => setMore(!more)}><ArrowLeftRight size={18} aria-hidden /> {L('Autre mouvement')}</button>}
      {!offlineView && <button type="button" className="c5-btn secondary" onClick={() => open('CLOSE')}><Lock size={18} aria-hidden /> {L('Clôturer ma journée')}</button>}
    </div>}
    {view.canWrite && !cashier && !mode && !dayClosed && more && <div className="c5-chips-row" role="group" aria-label={L('Autre mouvement')}>{OTHER.map(m => <button key={m} type="button" className="c5-opt c5-opt-sm" onClick={() => open(m)}>{m === 'OPENING' || m === 'OWNER_IN' ? <PiggyBank size={15} aria-hidden /> : <ArrowLeftRight size={15} aria-hidden />} {L(TITLE[m])}</button>)}</div>}

    {!mode && <CreditExercise onRealSale={view.canWrite && !dayClosed ? () => open('SALE') : undefined} />}

    {mode && <form className="cn-form" onSubmit={submit} noValidate aria-label={L(TITLE[mode])}>
      <h3>{L(TITLE[mode])}</h3>
      {mode === 'SALE' && <>
        <StockSaleFields articles={view.stock ?? []} stockId={form.stockId} quantity={form.stockQuantity} onChange={(stockId, stockQuantity) => set({ stockId, stockQuantity })} disabled={busy} />
        {amountField('Montant de la vente')}
        <label>{L('Qu’as-tu vendu ? (facultatif)')}<input value={form.label} maxLength={200} onChange={e => set({ label: e.target.value })} /></label>
        <fieldset className="cn-split" {...describe('received')}><legend>{L('Combien as-tu reçu maintenant ?')}</legend>
          <label>{L('En espèces')}<input inputMode="numeric" value={form.cash} onChange={e => typed('cash', e.target.value)} /></label>
          <label>{L('Par Mobile Money')}<input inputMode="numeric" value={form.mobile} onChange={e => typed('mobile', e.target.value)} /></label>
          {!cashier && <label>{L('À la banque')}<input inputMode="numeric" value={form.bank} onChange={e => typed('bank', e.target.value)} /></label>}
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
      {mode !== 'CLOSE' && !offlineView && !cashier && <PhotoField businessId={businessId} value={photo} onChange={setPhoto} onRead={applyReading} disabled={busy} />}
      {!cashier && <label>{L('Date')}<input type="date" max={view.today} value={form.opDate} onChange={e => set({ opDate: e.target.value })} {...describe('opDate')} /></label>}
      {error && <p className="one-r-error" role="alert" id={`${uid}-err`}>{error.message}</p>}
      {keepOffer && userId && <div className="cn-keep" data-testid="carnet-keep"><DeskVaultGate userId={userId} copy={VAULT_COPY}><button type="button" className="c5-btn" disabled={busy} onClick={() => void keep(mode ? toInput(mode) : keepOffer.input, keepOffer.state)}><Smartphone size={16} aria-hidden /> {L('Garder sur ce téléphone')}</button></DeskVaultGate></div>}
      <div className="cn-actions"><button className="c5-btn" disabled={busy}>{busy ? L('Enregistrement…') : mode === 'CLOSE' ? L('Clôturer') : L('Enregistrer')}</button><button type="button" className="c5-btn secondary" disabled={busy} onClick={() => { setMode(null); setError(null); setKeepOffer(null); setFixing(null); if (unsure.current === ref) { setNotice(L('Avant de la ressaisir, vérifie dans tes dernières opérations qu’elle n’y est pas déjà.')); void load(); } }}>{L('Annuler')}</button></div>
    </form>}

    {(drafts.length > 0 || keptCount > 0) && <div className="cn-pending" data-testid="carnet-pending">
      <h3 className="cn-sub"><Smartphone size={16} aria-hidden /> {L('En attente d’envoi')} ({drafts.length || keptCount})</h3>
      {vault !== 'unlocked' && userId ? <DeskVaultGate userId={userId} copy={VAULT_COPY}><span /></DeskVaultGate> : <>
        <p className="cn-hint">{L(drafts.some(d => d.state === 'UNKNOWN_RESULT' || d.state === 'SYNC_CHECK') ? 'Gardées sur ce téléphone. Un envoi interrompu est peut-être déjà dans ton carnet : renvoie-le sans le ressaisir.' : 'Gardées sur ce téléphone, pas encore dans ton carnet : les chiffres du dessus ne les comptent pas.')}</p>
        <p className="cn-rest">{L('Ventes')} <b>{plain(waiting.sold)}</b> · {L('reçu')} <b>{plain(waiting.received)}</b> · {L('dépenses')} <b>{plain(waiting.spent)}</b></p>
        <ul className="cn-list">{drafts.map(d => <li key={d.id}>
          <span><b>{L(KIND_LABEL[d.input.kind])}</b> · {keptText(d.input)}<small>{dateText(d.input.opDate)}{d.input.label ? ` · ${d.input.label}` : ''} · {L(CARNET_DRAFT_LABELS[d.state])}{d.state === 'REJECTED' && d.message ? ` · ${d.message}` : ''}</small></span>
          {!mode && <span className="cn-row-actions">
            {d.state === 'REJECTED' && <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => fixKept(d)}><Pencil size={14} aria-hidden /> {L('Corriger')}</button>}
            <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void removeKept(d.id)}><Trash2 size={14} aria-hidden /> {removing === d.id ? L('Confirmer le retrait') : L('Retirer')}</button>
          </span>}
        </li>)}</ul>
        {!mode && outdated.length > 0 && <div className="c5-note" role="status" data-testid="carnet-redate">
          <p>{L('Des opérations datent d’un jour passé. Le caissier écrit seulement la journée en cours : mets-les à la date d’aujourd’hui (l’ancienne date reste écrite), ou demande au dirigeant de les noter puis retire-les.')}</p>
          <button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => void redateKept()}>{L('Mettre à la date d’aujourd’hui')} ({outdated.length})</button>
        </div>}
        {syncNote && <p className="one-r-error" role="alert">{syncNote}</p>}
        {!mode && <div className="cn-actions"><button type="button" className="c5-btn" disabled={busy || !online || drafts.length === 0} onClick={() => void sendKept()}><CloudUpload size={16} aria-hidden /> {busy ? L('Envoi…') : L('Envoyer maintenant')}</button>{!online && <span className="cn-hint">{L('L’envoi attend le retour du réseau.')}</span>}</div>}
      </>}
    </div>}

    {pending && !mode && <div className="c5-note" role="alert"><p>{error?.field === 'photo' ? error.message : L('L’opération est enregistrée, mais la photo n’est pas partie.')}</p>
      <div className="cn-actions"><button type="button" className="c5-btn small" disabled={busy} onClick={() => { setError(null); void attach(pending.opId, pending.photo, L('C’est enregistré.')); }}><Camera size={14} aria-hidden /> {busy ? L('Envoi…') : L('Renvoyer la photo')}</button><button type="button" className="c5-btn secondary small" disabled={busy} onClick={() => { setPending(null); setError(null); }}>{L('Laisser sans photo')}</button></div></div>}

    <h3 className="cn-sub">{L('Qui doit me payer ?')}</h3>
    {s.receivables.filter(r => r.due > 0).length === 0 ? <p className="cn-hint">{L('Personne ne te doit d’argent dans ce carnet.')}</p> : <ul className="cn-list">{s.receivables.filter(r => r.due > 0).map(r => <li key={r.key}>
      <span><b>{r.customer}</b> · {plain(r.due)}<small>{r.sales.length} {L('vente(s) · depuis le')} {dateText(r.sales[0]?.opDate ?? view.today)}{(() => { const d = r.sales.map(x => x.dueDate).filter((x): x is string => Boolean(x)).sort()[0]; return d ? ` · ${L('à payer le')} ${dateText(d)}${d < view.today ? ` · ${L('en retard')}` : ''}` : ''; })()}</small></span>
      {view.canWrite && <span className="cn-row-actions">
        {!cashier && <button type="button" className="c5-btn secondary small" onClick={() => setReminder(reminder?.key === r.key ? null : { key: r.key, text: reminderMessage(r.customer, live(r.due), businessName) })}><MessageCircle size={14} aria-hidden /> {L('Préparer une relance')}</button>}
        <button type="button" className="c5-btn secondary small" onClick={() => open('SETTLEMENT', { customer: r.customer })}><HandCoins size={14} aria-hidden /> {L('Il m’a payé')}</button>
      </span>}
      {reminder?.key === r.key && <div className="cn-reminder">
        <label>{L('Message à envoyer toi-même (tu peux le changer)')}<textarea rows={3} maxLength={500} value={reminder.text} onChange={e => setReminder({ key: r.key, text: e.target.value })} /></label>
        <div className="cn-actions"><a className="c5-btn small" href={`https://wa.me/?text=${encodeURIComponent(reminder.text)}`} target="_blank" rel="noopener noreferrer">{L('Ouvrir WhatsApp')}</a><button type="button" className="c5-btn secondary small" onClick={() => setReminder(null)}>{L('Annuler')}</button></div>
      </div>}
    </li>)}</ul>}
    {s.totalCredit > 0 && <p className="cn-hint">{L('Reçu en trop, à rattacher à une vente')} : {plain(s.totalCredit)}</p>}

    {!cashier && <CashOutlook available={ACCOUNTS.reduce((t, a) => t + s.balances[a], 0)} undatedIn={s.totalDue - carnetDue.reduce((t, i) => t + i.amount, 0)} due={[...cashDueItems(records.filter(r => !(view.invoiceLinks ?? []).includes(r.id)), view.today), ...carnetDue]} today={view.today} unit={unit} hide={hide} />}

    {s.lastClose && <p className="c5-note" role="status"><Lock size={15} aria-hidden /> {L('Dernière clôture')} : {dateText(s.lastClose.opDate)} · {L('compté')} {plain(s.lastClose.counted)} · {L('attendu')} {plain(s.lastClose.expected)}{s.lastClose.gap !== 0 && <> · <b>{s.lastClose.gap < 0 ? L('manque de') : L('excédent de')} {plain(Math.abs(s.lastClose.gap))}</b></>}</p>}

    <h3 className="cn-sub">{L(cashier ? 'Opérations d’aujourd’hui' : 'Mes dernières opérations')}</h3>
    {view.ops.length === 0 ? <p className="cn-hint">{L('Aucune opération pour le moment.')}</p> : <ul className="cn-list">{view.ops.slice(0, 40).map(o => {
      const off = cancelled.has(o.id);
      const locked = o.kind !== 'CLOSE' && s.closedThrough !== null && o.opDate <= s.closedThrough;
      const photos = o.photos ?? [];
      const canAttach = view.canWrite && !cashier && !offlineView && o.kind !== 'CANCEL' && photos.length < (view.maxPhotos ?? 3);
      const canCancel = view.canWrite && !cashier && !offlineView && !off && o.kind !== 'CANCEL' && !locked && (o.kind !== 'CLOSE' || s.lastClose?.id === o.id);
      return <li key={o.id} className={off ? 'cn-off' : ''}>
        <span><b>{L(KIND_LABEL[o.kind])}</b> · {opText(o)}<small>{dateText(o.opDate)}{o.label ? ` · ${o.label}` : ''}{o.stockAfter != null ? ` · ${L('Stock après cette opération')} : ${o.stockAfter}` : ''}{o.stockWarning ? ` · ${L('Stock à zéro : la quantité vendue dépassait le stock noté. Recompte ton stock.')}` : ''}{off ? ` · ${L('annulée')}` : ''}{locked ? ` · ${L('journée clôturée')}` : ''}</small></span>
        <span className="cn-row-actions">
          {!offlineView && photos.map((p, i) => <button key={p.id} type="button" className="c5-btn secondary small" aria-expanded={viewing?.id === p.id} onClick={() => setViewing(viewing?.id === p.id ? null : p)}><ImageIcon size={14} aria-hidden /> {L('Voir la photo')}{photos.length > 1 ? ` ${i + 1}` : ''}<span className="aux-visually-hidden"> · {L(PHOTO_TYPE_LABEL[p.docType as PhotoType] ?? PHOTO_TYPE_LABEL.OTHER)}</span></button>)}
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
    {view.canWrite && userId && vault !== 'unsupported' && <div className="cn-prepare">
      {vault === 'unlocked' ? <p className="cn-hint" data-testid="carnet-ready"><Smartphone size={14} aria-hidden /> {L(copyKept ? 'Ce téléphone est prêt pour continuer sans réseau.' : 'Les opérations peuvent être gardées ici, mais la copie des chiffres n’a pas pu être gardée. Garde le carnet ouvert sans réseau.')}</p>
        : <><button type="button" className="c5-btn secondary small" aria-expanded={prepare} onClick={() => setPrepare(!prepare)}><Smartphone size={14} aria-hidden /> {L('Continuer mon carnet sans réseau')}</button>
          {prepare && <DeskVaultGate userId={userId} copy={VAULT_COPY}><span /></DeskVaultGate>}</>}
    </div>}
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
    <LastKnown ops={view.ops} at={view.lastKnownAt} />
    <div className="cn-actions">{view.canWrite && <button type="button" className="c5-btn" onClick={onOpen}><ShoppingBag size={18} aria-hidden /> {L('Enregistrer une vente')}</button>}<button type="button" className="c5-btn secondary" onClick={onOpen}>{L('Voir ma journée')}</button></div>
  </section>;
}
