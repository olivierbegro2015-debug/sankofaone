import { INVOICE_CLIENT_FIELDS, isQuote } from './salesChain';
import './salesChainTerms';
import { CONTRACT_TYPES, CONTROL_NATURES, CRM_STAGES, PURCHASE_STAGES, SURETY_TYPES, TRADEMARK_OFFICES } from './registryExtras';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Check, FileText, LoaderCircle, ShieldCheck, X } from 'lucide-react';
import { request } from './api';
import { KIND_LABELS, type Business, type RecordItem, type ResourceKind } from './types';
import './records.css';
import { countryName } from './countries';
import { KORA_TEMPLATES, koraTemplate } from './kora';
import { L } from './appI18n';
import { AMENDMENTS, amendmentError, amendmentSpec } from './amendments';
import { GuidedFields } from './GuidedFields';
import { StockPackHelper } from './StockPackHelper';
import { FneFields } from './FneInvoice';
import { fneFieldError } from './eInvoice';
import { Button } from '@/components/ui/button';
import { koraCountry, koraLabel } from './koraNational';
import { koraGlobalCountry, koraGlobalIds, koraGlobalLabel } from './koraGlobal';

interface Props { kind: ResourceKind; business: Business; item?: RecordItem | undefined; /** Starting values of a new record (quote mode of an invoice). */ preset?: Record<string, string | number | boolean> | undefined; onClose: () => void; onSaved: () => void; }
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

export function RecordDialog({ kind, business, item, preset, onClose, onSaved }: Props) {
  const [title, setTitle] = useState(item?.title ?? '');
  const [ready, setReady] = useState(false);
  const [values, setValues] = useState<Values>(() => ({ ...initial[kind], ...preset, ...item?.data }));
  const quote = kind === 'invoices' && isQuote(values);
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
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', handleKey);
    return () => { document.body.style.overflow = oldOverflow; document.removeEventListener('keydown', handleKey); previous?.focus(); };
  }, []);
  const set = (key: string, value: string | boolean) => setValues((current) => ({ ...current, [key]: value }));
  const input = (key: string, label: string, opts: { type?: string; placeholder?: string; required?: boolean; min?: number | undefined; full?: boolean } = {}) => (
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
    const finalTitle = title.trim() || (kind === 'registry' ? String(values['name'] ?? '').trim() : '');
    if (!finalTitle) return setError('Donne un nom à ce dossier.');
    const data: Values = { ...values };
    if (kind === 'registry' && data['entryType'] === 'AMENDMENT') { for (const f of (amendmentSpec(data['amendmentType'])?.fields ?? [])) if (f.type === 'number') data[f.key] = Number(data[f.key]); const err = amendmentError(data); if (err) return setError(err); }
    if (kind === 'registry') for (const key of ['shares', 'contribution']) { if (data[key] === '' || data[key] === undefined) delete data[key]; else data[key] = Number(data[key]); }
    if (kind === 'contracts') { for (const f of (koraTemplate(data['template'])?.fields ?? [])) if (f.type === 'number' && data[f.key] !== '' && data[f.key] !== undefined) data[f.key] = Number(data[f.key]); }
    for (const key of kind === 'invoices' ? ['quantity', 'unitPrice'] : kind === 'financing' || kind === 'opportunities' ? ['amount'] : []) {
      const number = Number(data[key]);
      if (!Number.isSafeInteger(number) || number < 1) return setError('Saisis des montants entiers positifs en FCFA et une quantité positive.');
      data[key] = number;
    }
    if (kind === 'invoices') {
      // Seuls les champs que le client peut écrire partent ; le reste (numéro, montant, statut fiscal) est posé par le serveur.
      for (const k of Object.keys(data)) if (!INVOICE_CLIENT_FIELDS.includes(k)) delete data[k];
      if (data['validUntil'] === '') delete data['validUntil'];
      if (!Number.isSafeInteger(Number(data['quantity']) * Number(data['unitPrice']))) return setError('Ce montant dépasse la limite autorisée.');
      for (const k of Object.keys(data)) if (k.startsWith('fne') && data[k] === '') delete data[k];
      const fneError = fneFieldError(data); if (fneError) return setError(L(fneError));
    }
    setPending(true);
    try {
      await request(`/v2/businesses/${business.id}/${kind}${item ? `/${item.id}` : ''}`, { method: item ? 'PATCH' : 'POST', body: JSON.stringify({ title: finalTitle, data, ...(item && kind === 'registry' && values['entryType'] === 'STOCK' ? { expectedRevision: item.revision } : {}) }) });
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : L("Impossible d’enregistrer. Réessaie.")); }
    finally { setPending(false); }
  };
  return <div className="one-r-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget && !pending) onClose(); }}>
    <div className="one-r-dialog" ref={dialog} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className="one-r-dialog-head"><div className="one-r-dialog-icon"><FileText size={22} /></div><button className="one-r-icon" type="button" onClick={onClose} disabled={pending} aria-label={L("Fermer")}><X size={20} /></button></header>
      <div className="one-r-dialog-title"><p className="one-r-kicker">{L(KIND_LABELS[kind] ?? String(kind))} · {business.name}</p><h2 id={titleId}>{item ? `Modifier : ${item.title}` : quote ? L('Préparer un devis') : heading[kind]}</h2><p>{L("Enregistre ton travail et retrouve-le à tout moment.")}</p></div>
      <form onSubmit={submit}>
        {/* Hors des étapes guidées : le motif de renvoi reste visible quelle que soit l'étape affichée. */}
          {(kind === 'contracts' || kind === 'invoices') && item?.status === 'DRAFT' && item.data['spotCheckResult'] === 'RETURNED' && <p className="one-r-error one-r-returned" role="status"><strong>{L('À corriger')} :</strong> {String(item.data['reviewNote'] ?? '')}</p>}
        <GuidedFields key={`${kind}-${String(values['template'] ?? '')}-${String(values['entryType'] ?? '')}-${String(values['amendmentType'] ?? '')}`} onReady={setReady}><label className="one-r-field one-r-full" htmlFor={`${fieldId}-title`}><span>{L("Nom du dossier *")}</span><input id={`${fieldId}-title`} value={title} onChange={(e) => setTitle(e.target.value)} required={kind !== 'registry'} maxLength={160} placeholder={kind === 'invoices' ? L("Ex. Prestations de novembre") : L("Un nom pour retrouver facilement ce dossier")} disabled={pending} /></label>
          {kind === 'invoices' && <>{input('client', 'Nom du client', { full: true })}{area('description', 'Description de la prestation', 'Nature des biens ou services', false)}{input('quantity', 'Quantité', { type: 'number', min: 1 })}{input('unitPrice', 'Prix unitaire (FCFA)', { type: 'number', min: 1 })}{quote && input('validUntil', L('Valable jusqu’au (facultatif)'), { type: 'date', required: false })}<div className="one-r-total one-r-full"><span>{L(quote ? 'Montant du devis' : "Montant du brouillon")}</span><strong>{new Intl.NumberFormat('fr-FR').format(Number(values['quantity'] || 0) * Number(values['unitPrice'] || 0))} <small>FCFA</small></strong></div>{business.country === 'CI' && !quote && <FneFields values={values} set={set} disabled={pending} />}<div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{quote ? L('Un devis n’est ni une facture ni une vente. Quand ton client l’accepte, transforme-le en facture : les montants sont repris tels quels.') : business.country === 'CI' ? L("Aucune taxe n’est présumée. Ce brouillon n’est pas une facture certifiée. Profil fiscal et circuit DGI doivent être validés avant émission officielle.") : L("Aucune taxe n’est présumée. Ce brouillon n’est pas une facture certifiée. Le profil fiscal et les règles de facturation de ton pays doivent être validés avant émission officielle. Montants en FCFA pour le moment.")}</span></div></>}
          {kind === 'contracts' && !koraCountry(business.country) && !koraGlobalCountry(business.country) && <div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{L("Dans ton pays, ces contrats suivent la loi nationale : ils arrivent bientôt. En attendant, utilise la bibliothèque de contrats (projets à faire valider par un juriste).")}</span></div>}
          {kind === 'contracts' && (koraCountry(business.country) || koraGlobalCountry(business.country)) && <>
            <label className="one-r-field one-r-full" htmlFor={`${fieldId}-tpl`}><span>{L("Modèle de contrat *")}</span><select id={`${fieldId}-tpl`} value={String(values['template'] ?? 'SERVICES')} onChange={(e) => setValues({ template: e.target.value, counterparty: String(values['counterparty'] ?? ''), counterpartyAddress: String(values['counterpartyAddress'] ?? '') })} disabled={pending}>{(koraCountry(business.country) ? KORA_TEMPLATES : KORA_TEMPLATES.filter(t => koraGlobalIds(business.country).includes(t.id))).map(t => <option key={t.id} value={t.id}>{koraCountry(business.country) ? t.label : L(koraGlobalLabel(t.id, 'fr'))}</option>)}</select></label>
            {(koraTemplate(values['template']) ?? KORA_TEMPLATES[0])?.fields.map(f => f.type === 'area' ? <span key={f.key} className="one-r-full">{area(f.key, koraLabel(f.label, business.country))}</span> : <span key={f.key}>{input(f.key, koraLabel(f.label, business.country), { type: f.type ?? 'text', min: f.type === 'number' ? 0 : undefined })}</span>)}
            <div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{L(business.country === 'CI' ? "SANKOFA ONE rédige automatiquement le contrat selon l’OHADA et le droit ivoirien dès la soumission ; le PDF arrive dans ton coffre. Contrôle automatique de complétude ; certains contrats font l’objet d’un contrôle par sondage. Une relecture juridique personnalisée n’est pas incluse." : !koraCountry(business.country) ? "SANKOFA ONE rédige automatiquement le contrat selon la loi de ton pays, dans la langue de ses documents officiels, dès la soumission ; le PDF arrive dans ton coffre. Seules les lois vérifiées sont citées. Une relecture juridique personnalisée n’est pas incluse." : "SANKOFA ONE rédige automatiquement le contrat selon l’OHADA et la loi de ton pays dès la soumission ; le PDF arrive dans ton coffre. Contrôle automatique de complétude ; certains contrats font l’objet d’un contrôle par sondage. Une relecture juridique personnalisée n’est pas incluse.")}</span></div>
          </>}
          {kind === 'permits' && <>{input('sector', 'Secteur d’activité')}{input('authority', 'Administration compétente')}{input('source', 'Source officielle à vérifier', { full: true, placeholder: L("Lien ou référence du texte applicable") })}{input('expiryDate', 'Échéance ou renouvellement', { type: 'date', required: false, full: true })}{area('notes', 'Démarche et pièces à réunir', 'Critères, pièces requises et points à faire confirmer par un expert', false)}<div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{L("Ajoute les pièces sources dans le coffre avant la revue. Le besoin d’agrément, les conditions et les dates doivent être vérifiés par un expert. La préparation du dossier ne constitue pas une autorisation d’exercer.")}</span></div></>}
          {kind === 'obligations' && <>{input('dueDate', 'Date de l’échéance', { type: 'date' })}{input('responsible', 'Responsable')}{input('source', 'Source ou référence à vérifier', { full: true, placeholder: L("Texte, contrat ou lien officiel") })}{input('proofDocumentId', 'Identifiant du justificatif', { full: true, required: false, placeholder: L("À ajouter depuis le coffre documentaire avant clôture") })}<p className="one-r-help one-r-full">{L("Échéance saisie par tes soins. Elle doit être vérifiée selon le profil fiscal et juridique réel de l’entreprise.")}</p></>}
          {kind === 'financing' && <>{input('amount', 'Besoin de financement (FCFA)', { type: 'number', min: 1, full: true })}{area('purpose', 'Utilisation du financement', 'Investissement, trésorerie, développement…')}<label className="one-r-check one-r-full"><input type="checkbox" checked={values['consent'] === true} onChange={(e) => set('consent', e.target.checked)} disabled={pending} /><span>{L("Je souhaite préparer un futur partage avec un partenaire. Aucun document n’est transmis à ce stade ; le destinataire, la durée et le consentement spécifique devront être confirmés.")}</span></label><div className="one-r-note one-r-full"><ShieldCheck size={17} /><span>{L("Ce dossier décrit ton besoin. Il ne constitue ni une demande transmise à une banque ni une décision de crédit.")}</span></div></>}
          {kind === 'opportunities' && <>{input('client', 'Prospect ou client')}{input('amount', 'Valeur estimée (FCFA)', { type: 'number', min: 1 })}{area('notes', 'Prochaine action', 'Décris le besoin et la prochaine étape', false)}<p className="one-r-help one-r-full">{L("La valeur reste une estimation commerciale ; elle ne s’ajoute pas à ton chiffre d’affaires.")}</p></>}
          {kind === 'registry' && <><label className="one-r-field one-r-full"><span>{L("Type d’inscription *")}</span><select value={String(values['entryType'] ?? 'ASSOCIATE')} onChange={e => setValues(e.target.value === 'AMENDMENT' ? { entryType: 'AMENDMENT', name: AMENDMENTS.SIEGE.label, amendmentType: 'SIEGE' } : e.target.value === 'BENEFICIARY' ? { entryType: 'BENEFICIARY', name: '', nationality: '', holdingPct: '', controlNature: 'CAPITAL', since: '' } : e.target.value === 'STOCK' ? { entryType: 'STOCK', name: '', stockQty: '', unitCost: '', minQty: '' } : e.target.value === 'TENDER' ? { entryType: 'TENDER', name: '', buyer: '', tenderDeadline: '', tenderAmount: '' } : e.target.value === 'PROSPECT' ? { entryType: 'PROSPECT', name: '', crmStage: 'NEW', nextAction: '', dealAmount: '' } : e.target.value === 'PURCHASE' ? { entryType: 'PURCHASE', name: '', supplier: '', purchaseAmount: '', purchaseStage: 'ORDERED', purchaseDue: '' } : e.target.value === 'TRANSFER' ? { entryType: 'TRANSFER', name: 'Cession de parts', fromHolder: '', toHolder: '', sharesMoved: '', transferDate: '', approvalDate: '' } : e.target.value === 'LICENCE' ? { entryType: 'LICENCE', name: '', authority: '', licenceNumber: '', licenceExpiry: '' } : e.target.value === 'EMPLOYEE' ? { entryType: 'EMPLOYEE', name: '', contractType: 'CDI', hireDate: '', trialEnd: '', contractEnd: '' } : e.target.value === 'TRADEMARK' ? { entryType: 'TRADEMARK', name: '', tmOffice: 'OAPI', tmNumber: '', filingDate: '' } : e.target.value === 'SURETY' ? { entryType: 'SURETY', name: '', creditor: '', suretyType: 'CAUTION', amount: '', expiryDate: '' } : e.target.value === 'DECISION' ? { entryType: 'DECISION', name: '', decisionDate: '', decisionType: 'AGO', summary: '' } : { entryType: 'ASSOCIATE', name: '', shares: '', contribution: '', role: '' })} disabled={pending}><option value="ASSOCIATE">{L("Associé")}</option><option value="DECISION">{L("Décision / procès-verbal")}</option><option value="AMENDMENT">{L("Modification statutaire")}</option><option value="BENEFICIARY">{L("Bénéficiaire effectif")}</option><option value="SURETY">{L("Sûreté ou garantie")}</option><option value="STOCK">{L("Article en stock")}</option><option value="TRADEMARK">{L("Marque déposée")}</option><option value="TENDER">{L("Appel d’offres suivi")}</option><option value="PROSPECT">{L("Prospect / client")}</option><option value="PURCHASE">{L("Achat fournisseur")}</option><option value="EMPLOYEE">{L("Salarié")}</option><option value="TRANSFER">{L("Cession de parts ou d’actions")}</option><option value="LICENCE">{L("Licence ou agrément")}</option></select></label>
            {values['entryType'] === 'AMENDMENT' ? (() => { const spec = amendmentSpec(values['amendmentType']) ?? AMENDMENTS.SIEGE; return <>
              <label className="one-r-field one-r-full"><span>{L("Modification *")}</span><select value={String(values['amendmentType'] ?? 'SIEGE')} onChange={e => setValues({ entryType: 'AMENDMENT', amendmentType: e.target.value, name: (amendmentSpec(e.target.value) ?? AMENDMENTS.SIEGE).label })} disabled={pending}>{Object.entries(AMENDMENTS).map(([id, a]) => <option key={id} value={id}>{L(a.label)}</option>)}</select></label>
              {spec.fields.map(f => f.type === 'area' ? <span key={f.key} className="one-r-full">{area(f.key, f.label)}</span> : <span key={f.key}>{input(f.key, f.label, { type: f.type ?? 'text', min: f.type === 'number' ? 1 : undefined })}</span>)}
              <div className="one-r-note one-r-full"><ShieldCheck size={17} /><span><b>{L("Organe compétent")} :</b> {L(spec.body)}.<br /><b>{L("Pièces à préparer")} :</b> {spec.documents.map(L).join(' · ')}.<br /><b>{L("Formalités")} :</b> {spec.formalities.map(L).join(' · ')}.<br />{L("Préparation interne : la modification n’est opposable qu’après les formalités auprès des autorités compétentes.")}</span></div>
            </>; })() : values['entryType'] === 'BENEFICIARY' ? <>{input('name', 'Nom du bénéficiaire effectif', { full: true })}{input('nationality', 'Nationalité', { required: false })}{input('holdingPct', 'Détention (%)', { type: 'number', min: 1 })}<label className="one-r-field"><span>{L("Nature du contrôle")}</span><select value={String(values['controlNature'] ?? 'CAPITAL')} onChange={e => setValues(v => ({ ...v, controlNature: e.target.value }))} disabled={pending}>{Object.entries(CONTROL_NATURES).map(([k, l]) => <option key={k} value={k}>{L(l)}</option>)}</select></label>{input('since', 'Depuis le', { type: 'date', required: false })}<p className="one-r-help one-r-full">{L("Registre interne : la déclaration officielle reste à faire auprès du greffe.")}</p></>
              : values['entryType'] === 'STOCK' ? <>{input('name', 'Article', { full: true })}{input('stockQty', 'Quantité en stock', { type: 'number', min: 0 })}<StockPackHelper disabled={pending} onQuantity={q => set('stockQty', String(q))} />{input('unitCost', 'Coût unitaire (FCFA)', { type: 'number', min: 0 })}{input('minQty', 'Seuil d’alerte', { type: 'number', min: 0, required: false })}</>
              : values['entryType'] === 'PROSPECT' ? <>{input('name', 'Nom du prospect ou client', { full: true })}{((k: string, label: string, opts: Record<string, string>) => <label className="one-r-field"><span>{L(label)}</span><select value={String(values[k] ?? Object.keys(opts)[0])} onChange={e => setValues(v => ({ ...v, [k]: e.target.value }))} disabled={pending}>{Object.entries(opts).map(([id, l]) => <option key={id} value={id}>{L(l)}</option>)}</select></label>)('crmStage', 'Étape', CRM_STAGES)}{input('nextAction', 'Prochaine relance', { type: 'date', required: false })}{input('dealAmount', 'Montant espéré (FCFA)', { type: 'number', min: 0, required: false })}</>
              : values['entryType'] === 'PURCHASE' ? <>{input('name', 'Objet de la commande', { full: true })}{input('supplier', 'Fournisseur', { required: false })}{input('purchaseAmount', 'Montant (FCFA)', { type: 'number', min: 1 })}{((k: string, label: string, opts: Record<string, string>) => <label className="one-r-field"><span>{L(label)}</span><select value={String(values[k] ?? Object.keys(opts)[0])} onChange={e => setValues(v => ({ ...v, [k]: e.target.value }))} disabled={pending}>{Object.entries(opts).map(([id, l]) => <option key={id} value={id}>{L(l)}</option>)}</select></label>)('purchaseStage', 'Étape', PURCHASE_STAGES)}{input('purchaseDue', 'Échéance de paiement', { type: 'date', required: false })}</>
              : values['entryType'] === 'TRANSFER' ? <>{input('name', 'Intitulé', { full: true })}{input('fromHolder', 'Cédant')}{input('toHolder', 'Cessionnaire')}{input('sharesMoved', 'Nombre de titres cédés', { type: 'number', min: 1 })}{input('transferDate', 'Date de cession', { type: 'date' })}{input('approvalDate', 'Date d’agrément (si exigé)', { type: 'date', required: false })}<p className="one-r-help one-r-full">{L("Registre interne : la cession n’est opposable qu’après les formalités prévues par les statuts et la loi.")}</p></>
              : values['entryType'] === 'LICENCE' ? <>{input('name', 'Licence, agrément ou autorisation', { full: true })}{input('authority', 'Autorité qui l’a délivré')}{input('licenceNumber', 'Numéro', { required: false })}{input('licenceExpiry', 'Date d’expiration', { type: 'date', required: false })}<p className="one-r-help one-r-full">{L("Inscris seulement une autorisation déjà obtenue, avec sa preuve.")}</p></>
              : values['entryType'] === 'EMPLOYEE' ? <>{input('name', 'Nom du salarié', { full: true })}{((k: string, label: string, opts: Record<string, string>) => <label className="one-r-field"><span>{L(label)}</span><select value={String(values[k] ?? Object.keys(opts)[0])} onChange={e => setValues(v => ({ ...v, [k]: e.target.value }))} disabled={pending}>{Object.entries(opts).map(([id, l]) => <option key={id} value={id}>{L(l)}</option>)}</select></label>)('contractType', 'Contrat', CONTRACT_TYPES)}{input('hireDate', 'Date d’embauche', { type: 'date' })}{input('trialEnd', 'Fin de la période d’essai', { type: 'date', required: false })}{input('contractEnd', 'Fin du contrat (CDD, stage)', { type: 'date', required: false })}</>
              : values['entryType'] === 'TENDER' ? <>{input('name', 'Objet du marché', { full: true })}{input('buyer', 'Acheteur', { required: false })}{input('tenderDeadline', 'Date limite de dépôt', { type: 'date' })}{input('tenderAmount', 'Montant estimé (FCFA)', { type: 'number', min: 0, required: false })}</>
              : values['entryType'] === 'TRADEMARK' ? <>{input('name', 'Nom de la marque', { full: true })}<label className="one-r-field"><span>{L("Office de dépôt")}</span><select value={String(values['tmOffice'] ?? 'OAPI')} onChange={e => setValues(v => ({ ...v, tmOffice: e.target.value }))} disabled={pending}>{Object.entries(TRADEMARK_OFFICES).map(([k, l]) => <option key={k} value={k}>{L(l)}</option>)}</select></label>{input('tmNumber', 'Numéro d’enregistrement', { required: false })}{input('filingDate', 'Date de dépôt', { type: 'date' })}</>
              : values['entryType'] === 'SURETY' ? <>{input('name', 'Intitulé de la sûreté', { full: true })}{input('creditor', 'Créancier ou bénéficiaire')}<label className="one-r-field"><span>{L("Type")}</span><select value={String(values['suretyType'] ?? 'CAUTION')} onChange={e => setValues(v => ({ ...v, suretyType: e.target.value }))} disabled={pending}>{Object.entries(SURETY_TYPES).map(([k, l]) => <option key={k} value={k}>{L(l)}</option>)}</select></label>{input('amount', 'Montant garanti (FCFA)', { type: 'number', min: 1 })}{input('expiryDate', 'Échéance', { type: 'date', required: false })}</>
              : values['entryType'] === 'DECISION' ? <>{input('name', 'Intitulé de la décision', { full: true })}{input('decisionDate', 'Date', { type: 'date' })}<label className="one-r-field"><span>{L("Organe")}</span><select value={String(values['decisionType'] ?? 'AGO')} onChange={e => setValues(v => ({ ...v, decisionType: e.target.value }))} disabled={pending}><option value="AGO">{L("Assemblée générale ordinaire")}</option><option value="AGE">{L("Assemblée générale extraordinaire")}</option><option value="GERANCE">{L("Gérance / direction")}</option><option value="ASSOCIE_UNIQUE">{L("Associé unique")}</option></select></label>{area('summary', 'Résolutions adoptées', 'Texte des résolutions et résultat des votes', false)}</>
              : <>{input('name', 'Nom de l’associé', { full: true })}{input('shares', 'Nombre de parts', { type: 'number', min: 1 })}{input('contribution', 'Apport (FCFA)', { type: 'number', min: 0, required: false })}{input('role', 'Fonction (gérant, associé…)', { required: false, full: true })}</>}</>}
          {kind === 'tickets' && <>{input('category', 'Sujet', { full: true })}{area('message', 'Ton message', 'Décris ton demande, sans transmettre de mot de passe ni de donnée sensible.')}</>}
        </GuidedFields>
        {error && <div className="one-r-error" role="alert">{error}</div>}
        <footer className="one-r-dialog-foot"><span><Check size={14} /> {L("Ton travail reste privé")}</span><div><Button variant="outline" type="button" onClick={onClose} disabled={pending}>{L("Annuler")}</Button>{ready && !(kind === 'contracts' && business.country !== 'CI') && <Button type="submit" disabled={pending}>{pending ? <LoaderCircle size={16} className="one-r-spin" /> : <Check size={16} />}{pending ? L("Enregistrement…") : L("Confirmer et enregistrer")}</Button>}</div></footer>
      </form>
    </div>
  </div>;
}
