// @ts-nocheck -- ported from the original codebase, which used a looser TypeScript config
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check, FileText, LoaderCircle, ShieldCheck, X } from 'lucide-react';
import { request } from './api';
import { KIND_LABELS, type Business, type RecordItem, type ResourceKind } from './types';
import './records.css';
import { countryName } from './countries';
import { KORA_TEMPLATES, koraTemplate } from './kora';
import { L } from './appI18n';
import { AMENDMENTS, amendmentError } from './amendments';
import { GuidedFields } from './GuidedFields';
import { Button } from '@/components/ui/button';

interface Props { kind: ResourceKind; business: Business; item?: RecordItem; onClose: () => void; onSaved: () => void; }
type Values = Record<string, string | number | boolean>;
const heading: Record<ResourceKind, string> = { formalizations: 'Préparer une création', invoices: 'Créer une facture brouillon', contracts: 'Préparer un contrat', permits: 'Préparer un agrément', obligations: 'Ajouter une échéance', financing: 'Préparer un financement', opportunities: 'Ajouter une opportunité', tickets: L("Contacter l’assistance"), registry: 'Inscrire au registre légal' };
const initial: Record<ResourceKind, Values> = {
  formalizations: { companyName: '', legalForm: 'SARLU', activity: '', address: '', mandate: false },
  invoices: { client: '', quantity: 1, unitPrice: '', description: '' },
  contracts: { template: 'SERVICES', counterparty: '' },
  permits: { sector: '', authority: '', source: '', expiryDate: '', notes: '' },
  obligations: { dueDate: '', responsible: '', source: '', proofDocumentId: '' },
  financing: { amount: '', purpose: '', consent: false },
  opportunities: { client: '', amount: '', notes: '' },
  tickets: { category: 'Accompagnement', message: '' },
  registry: { entryType: 'ASSOCIATE', name: '', shares: '', contribution: '', role: '' },
};

export function RecordDialog({ kind, business, item, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(item?.title ?? (kind === 'formalizations' ? `Création · ${business.name}` : ''));
  const [ready, setReady] = useState(false);
  const [values, setValues] = useState<Values>(() => ({ ...initial[kind], ...(kind === 'formalizations' ? { companyName: business.name, activity: business.activity, legalForm: business.legalForm, manager: '' } : {}), ...item?.data }));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDivElement>(null);
  const closing = useRef({ onClose, pending });
  closing.current = { onClose, pending };
  const titleId = useId();
  const fieldId = useId();
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.current?.querySelector<HTMLInputElement>('input')?.focus();
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !closing.current.pending) closing.current.onClose();
      if (event.key !== 'Tab') return;
      const focusable = dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]');
      if (!focusable?.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', handleKey); previous?.focus(); };
  }, []);
  const set = (key: string, value: string | boolean) => setValues((current) => ({ ...current, [key]: value }));
  const input = (key: string, label: string, opts: { type?: string; placeholder?: string; required?: boolean; min?: number; full?: boolean } = {}) => (
    <label className={`one-r-field ${opts.full ? 'one-r-full' : ''}`} htmlFor={`${fieldId}-${key}`}>
      <span>{label}{opts.required !== false && <span aria-hidden="true"> *</span>}</span>
      <input id={`${fieldId}-${key}`} type={opts.type ?? 'text'} value={String(values[key] ?? '')} onChange={(e) => set(key, e.target.value)} required={opts.required !== false} placeholder={opts.placeholder} min={opts.min} step={opts.type === 'number' ? 1 : undefined} maxLength={500} disabled={pending} />
    </label>
  );
  const area = (key: string, label: string, placeholder = '', required = true) => (
    <label className="one-r-field one-r-full" htmlFor={`${fieldId}-${key}`}><span>{label}{required && ' *'}</span><textarea id={`${fieldId}-${key}`} value={String(values[key] ?? '')} onChange={(e) => set(key, e.target.value)} placeholder={placeholder} required={required} maxLength={4000} rows={3} disabled={pending} /></label>
  );
  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (!ready) return;
    const finalTitle = title.trim() || (kind === 'registry' ? String(values.name ?? '').trim() : '');
    if (!finalTitle) return setError('Donne un nom à ce dossier.');
    const data: Values = { ...values };
    if (kind === 'registry' && data.entryType === 'AMENDMENT') { for (const f of (AMENDMENTS[String(data.amendmentType)]?.fields ?? [])) if (f.type === 'number') data[f.key] = Number(data[f.key]); const err = amendmentError(data); if (err) return setError(err); }
    if (kind === 'registry') for (const key of ['shares', 'contribution']) { if (data[key] === '' || data[key] === undefined) delete data[key]; else data[key] = Number(data[key]); }
    if (kind === 'contracts') { for (const f of (koraTemplate(data.template)?.fields ?? [])) if (f.type === 'number' && data[f.key] !== '' && data[f.key] !== undefined) data[f.key] = Number(data[f.key]); }
    for (const key of kind === 'invoices' ? ['quantity', 'unitPrice'] : kind === 'financing' || kind === 'opportunities' ? ['amount'] : []) {
      const number = Number(data[key]);
      if (!Number.isSafeInteger(number) || number < 1) return setError('Saisis des montants entiers positifs en FCFA et une quantité positive.');
      data[key] = number;
    }
    if (kind === 'invoices') {
      delete data.amount;
      if (!Number.isSafeInteger(Number(data.quantity) * Number(data.unitPrice))) return setError('Ce montant dépasse la limite autorisée.');
    }
    setPending(true);
    try {
      await request(`/v2/businesses/${business.id}/${kind}${item ? `/${item.id}` : ''}`, { method: item ? 'PATCH' : 'POST', body: JSON.stringify({ title: finalTitle, data }) });
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : L("Impossible d’enregistrer. Réessaie.")); }
    finally { setPending(false); }
  };
  return <div className="one-r-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !pending) onClose(); }}>
    <div className="one-r-dialog" ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="one-r-dialog-head"><div className="one-r-dialog-icon"><FileText size={22} /></div><button className="one-r-icon" type="button" onClick={onClose} disabled={pending} aria-label={L("Fermer")}><X size={20} /></button></header>
      <div className="one-r-dialog-title"><p className="one-r-kicker">{L(KIND_LABELS[kind] ?? String(kind))} · {business.name}</p><h2 id={titleId}>{item ? `Modifier : ${item.title}` : heading[kind]}</h2><p>{L("Enregistre ton travail et retrouve-le à tout moment.")}</p></div>
      {kind === 'formalizations' && !item && <ol className="one-r-steps" aria-label={L("Étapes de la création")}>{[['Ton projet', 'Terminé'], ['Informations', 'Étape actuelle'], ['Documents', 'À venir'], ['Validation', 'À venir']].map(([t, s], i) => <li key={t} className={i === 0 ? 'done' : i === 1 ? 'now' : ''}><b>{i === 0 ? <Check size={13} /> : i + 1}</b><span><strong>{L(t)}</strong><small>{L(s)}</small></span></li>)}</ol>}
      {kind === 'formalizations' && !item && <p className="one-r-build-note"><Check size={14} />{L("Ton dossier se construit : les documents juridiques sont préparés dès l’enregistrement, puis contrôlés avant tout dépôt.")}</p>}
      <form onSubmit={submit}>
        <GuidedFields key={`${kind}-${String(values.template ?? '')}-${String(values.entryType ?? '')}-${String(values.amendmentType ?? '')}`} onReady={setReady}><label className="one-r-field one-r-full" htmlFor={`${fieldId}-title`}><span>{L("Nom du dossier *")}</span><input id={`${fieldId}-title`} value={title} onChange={(e) => setTitle(e.target.value)} required={kind !== 'registry'} maxLength={160} placeholder={kind === 'invoices' ? L("Ex. Prestations de novembre") : kind === 'formalizations' ? L("Ex. Création de ma SARLU") : L("Un nom pour retrouver facilement ce dossier")} disabled={pending} /></label>
          {kind === 'formalizations' && <>
            {input('companyName', 'Nom de ton activité')}
            <label className="one-r-field" htmlFor={`${fieldId}-form`}><span>{L("Forme juridique *")}</span><select id={`${fieldId}-form`} value={String(values.legalForm)} onChange={(e) => set('legalForm', e.target.value)} disabled={pending}>{['EI', 'SARLU', 'SARL', 'SASU', 'SAS', 'SA', 'SCOOPS', 'COOP-CA', 'ASSOCIATION', 'ONG', 'FONDATION'].map((form) => <option key={form}>{form}</option>)}</select></label>
            {input('manager', 'Nom du dirigeant')}{area('activity', 'Activité principale', 'Décris ton activité réelle')}{input('address', 'Adresse du siège', { full: true, placeholder: L("Commune, quartier, rue et repère") })}
            <div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>Pays : {countryName(business.country)}. Rattache tes pièces au dossier après sa création pour le contrôle des pièces.</span></div>
          </>}
          {kind === 'invoices' && <>{input('client', 'Nom du client', { full: true })}{area('description', 'Description de la prestation', 'Nature des biens ou services', false)}{input('quantity', 'Quantité', { type: 'number', min: 1 })}{input('unitPrice', 'Prix unitaire (FCFA)', { type: 'number', min: 1 })}<div className="one-r-total one-r-full"><span>{L("Montant du brouillon")}</span><strong>{new Intl.NumberFormat('fr-FR').format(Number(values.quantity || 0) * Number(values.unitPrice || 0))} <small>FCFA</small></strong></div><div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{L("Aucune taxe n’est présumée. Ce brouillon n’est pas une facture certifiée. Profil fiscal et circuit DGI doivent être validés avant émission officielle.")}</span></div></>}
          {kind === 'contracts' && <>
            <label className="one-r-field one-r-full" htmlFor={`${fieldId}-tpl`}><span>{L("Modèle de contrat *")}</span><select id={`${fieldId}-tpl`} value={String(values.template ?? 'SERVICES')} onChange={(e) => setValues({ template: e.target.value, counterparty: String(values.counterparty ?? ''), counterpartyAddress: String(values.counterpartyAddress ?? '') })} disabled={pending}>{KORA_TEMPLATES.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
            {(koraTemplate(values.template) ?? KORA_TEMPLATES[0]).fields.map(f => f.type === 'area' ? <span key={f.key} className="one-r-full">{area(f.key, f.label)}</span> : <span key={f.key}>{input(f.key, f.label, { type: f.type ?? 'text', min: f.type === 'number' ? 0 : undefined })}</span>)}
            <div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{L("Sankofa One rédige automatiquement le contrat selon l’OHADA et le droit ivoirien dès la soumission ; le PDF arrive dans ton coffre. Relecture Legalis Africa avant signature.")}</span></div>
          </>}
          {kind === 'permits' && <>{input('sector', 'Secteur d’activité')}{input('authority', 'Administration compétente')}{input('source', 'Source officielle à vérifier', { full: true, placeholder: L("Lien ou référence du texte applicable") })}{input('expiryDate', 'Échéance ou renouvellement', { type: 'date', required: false, full: true })}{area('notes', 'Démarche et pièces à réunir', 'Critères, pièces requises et points à faire confirmer par un expert', false)}<div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{L("Ajoute les pièces sources dans le coffre avant la revue. Le besoin d’agrément, les conditions et les dates doivent être vérifiés par un expert. La préparation du dossier ne constitue pas une autorisation d’exercer.")}</span></div></>}
          {kind === 'obligations' && <>{input('dueDate', 'Date de l’échéance', { type: 'date' })}{input('responsible', 'Responsable')}{input('source', 'Source ou référence à vérifier', { full: true, placeholder: L("Texte, contrat ou lien officiel") })}{input('proofDocumentId', 'Identifiant du justificatif', { full: true, required: false, placeholder: L("À ajouter depuis le coffre documentaire avant clôture") })}<p className="one-r-help one-r-full">{L("Échéance saisie par tes soins. Elle doit être vérifiée selon le profil fiscal et juridique réel de l’entreprise.")}</p></>}
          {kind === 'financing' && <>{input('amount', 'Besoin de financement (FCFA)', { type: 'number', min: 1, full: true })}{area('purpose', 'Utilisation du financement', 'Investissement, trésorerie, développement…')}<label className="one-r-check one-r-full"><input type="checkbox" checked={values.consent === true} onChange={(e) => set('consent', e.target.checked)} disabled={pending} /><span>{L("Je souhaite préparer un futur partage avec un partenaire. Aucun document n’est transmis à ce stade ; le destinataire, la durée et le consentement spécifique devront être confirmés.")}</span></label><div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{L("Ce dossier décrit ton besoin. Il ne constitue ni une demande transmise à une banque ni une décision de crédit.")}</span></div></>}
          {kind === 'opportunities' && <>{input('client', 'Prospect ou client')}{input('amount', 'Valeur estimée (FCFA)', { type: 'number', min: 1 })}{area('notes', 'Prochaine action', 'Décris le besoin et la prochaine étape', false)}<p className="one-r-help one-r-full">{L("La valeur reste une estimation commerciale ; elle ne s’ajoute pas à ton chiffre d’affaires.")}</p></>}
          {kind === 'registry' && <><label className="one-r-field one-r-full"><span>{L("Type d’inscription *")}</span><select value={String(values.entryType ?? 'ASSOCIATE')} onChange={e => setValues(e.target.value === 'AMENDMENT' ? { entryType: 'AMENDMENT', name: AMENDMENTS.SIEGE.label, amendmentType: 'SIEGE' } : e.target.value === 'DECISION' ? { entryType: 'DECISION', name: '', decisionDate: '', decisionType: 'AGO', summary: '' } : { entryType: 'ASSOCIATE', name: '', shares: '', contribution: '', role: '' })} disabled={pending}><option value="ASSOCIATE">{L("Associé")}</option><option value="DECISION">{L("Décision / procès-verbal")}</option><option value="AMENDMENT">{L("Modification statutaire")}</option></select></label>
            {values.entryType === 'AMENDMENT' ? (() => { const spec = AMENDMENTS[String(values.amendmentType)] ?? AMENDMENTS.SIEGE; return <>
              <label className="one-r-field one-r-full"><span>{L("Modification *")}</span><select value={String(values.amendmentType ?? 'SIEGE')} onChange={e => setValues({ entryType: 'AMENDMENT', amendmentType: e.target.value, name: AMENDMENTS[e.target.value].label })} disabled={pending}>{Object.entries(AMENDMENTS).map(([id, a]) => <option key={id} value={id}>{L(a.label)}</option>)}</select></label>
              {spec.fields.map(f => f.type === 'area' ? <span key={f.key} className="one-r-full">{area(f.key, f.label)}</span> : <span key={f.key}>{input(f.key, f.label, { type: f.type ?? 'text', min: f.type === 'number' ? 1 : undefined })}</span>)}
              <div className="one-r-note one-r-full"><ShieldCheck size={17} /><span><b>{L("Organe compétent")} :</b> {L(spec.body)}.<br /><b>{L("Pièces à préparer")} :</b> {spec.documents.map(L).join(' · ')}.<br /><b>{L("Formalités")} :</b> {spec.formalities.map(L).join(' · ')}.<br />{L("Préparation interne : la modification n’est opposable qu’après les formalités auprès des autorités compétentes.")}</span></div>
            </>; })() : values.entryType === 'DECISION' ? <>{input('name', 'Intitulé de la décision', { full: true })}{input('decisionDate', 'Date', { type: 'date' })}<label className="one-r-field"><span>{L("Organe")}</span><select value={String(values.decisionType ?? 'AGO')} onChange={e => setValues(v => ({ ...v, decisionType: e.target.value }))} disabled={pending}><option value="AGO">{L("Assemblée générale ordinaire")}</option><option value="AGE">{L("Assemblée générale extraordinaire")}</option><option value="GERANCE">{L("Gérance / direction")}</option><option value="ASSOCIE_UNIQUE">{L("Associé unique")}</option></select></label>{area('summary', 'Résolutions adoptées', 'Texte des résolutions et résultat des votes', false)}</>
              : <>{input('name', 'Nom de l’associé', { full: true })}{input('shares', 'Nombre de parts', { type: 'number', min: 1 })}{input('contribution', 'Apport (FCFA)', { type: 'number', min: 0, required: false })}{input('role', 'Fonction (gérant, associé…)', { required: false, full: true })}</>}</>}
          {kind === 'tickets' && <>{input('category', 'Sujet', { full: true })}{area('message', 'Ton message', 'Décris ton demande, sans transmettre de mot de passe ni de donnée sensible.')}</>}
        </GuidedFields>
        {error && <div className="one-r-error" role="alert">{error}</div>}
        <footer className="one-r-dialog-foot"><span><Check size={14} /> {L("Ton travail reste privé")}</span><div><Button variant="outline" type="button" onClick={onClose} disabled={pending}>{L("Annuler")}</Button>{ready && <Button type="submit" disabled={pending}>{pending ? <LoaderCircle size={16} className="one-r-spin" /> : <Check size={16} />}{pending ? L("Enregistrement…") : L("Confirmer et enregistrer")}</Button>}</div></footer>
      </form>
    </div>
  </div>;
}
