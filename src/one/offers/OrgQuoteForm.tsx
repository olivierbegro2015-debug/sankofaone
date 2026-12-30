// Demande de devis Groupe ou Institution (sans compte) : enregistrée, avec une référence de suivi. Aucun paiement.
import { useRef, useState, type FormEvent } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { L } from '../appI18n';
import { HONEYPOT_FIELD } from '../antiSpam';
import { requestOrgQuote } from '../quotes.functions';
import { COMPANY } from '../legal';

export function OrgQuoteForm({ kind, country }: { kind: 'GROUP' | 'INSTITUTION'; country: string }) {
  const send = useServerFn(requestOrgQuote);
  const started = useRef(Date.now());
  const requestId = useRef('');
  const [busy, setBusy] = useState(false);
  const [reference, setReference] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) ?? '').trim();
    setBusy(true); setError('');
    if (!requestId.current) requestId.current = crypto.randomUUID();
    try {
      const fields = kind === 'GROUP' ? { companies: v('companies'), users: v('users'), sites: v('sites') } : { beneficiaries: v('beneficiaries'), perimeter: v('perimeter'), payer: v('payer') };
      const r = await send({ data: { kind, requestId: requestId.current, contactName: v('contactName'), contact: v('contact'), ...fields, country, hp: v(HONEYPOT_FIELD), elapsedMs: Math.min(604_800_000, Date.now() - started.current) } });
      if (r.ok) setReference(r.reference); else setError(r.message);
    } catch { setError(L('La demande n’a pas pu être enregistrée. Réessaie.')); } finally { setBusy(false); }
  };
  if (reference) return <div className="offers-quote-done" role="status">
    <p><strong>{L('Demande enregistrée.')}</strong> {L('Ta référence')} : <b>{reference}</b></p>
    <p>{L('L’équipe te recontacte. Garde cette référence.')}</p>
    <a className="c5-btn small secondary" href={`${COMPANY.whatsapp}?text=${encodeURIComponent(`Bonjour, je suis la demande de devis ${reference}.`)}`} target="_blank" rel="noopener">{L('Suivre par WhatsApp')}</a>
  </div>;
  const field = (name: string, label: string, props: Record<string, unknown> = {}) => <label className="c5-field">{L(label)}<input name={name} maxLength={200} {...props} /></label>;
  return <form className="offers-quote-form" onSubmit={submit}>
    {field('contactName', 'Ton nom et ton organisation', { required: true, minLength: 2, autoComplete: 'name' })}
    {field('contact', 'Téléphone ou e-mail', { required: true, minLength: 5 })}
    {kind === 'GROUP' ? <>
      {field('companies', 'Nombre de sociétés', { inputMode: 'numeric', required: true })}
      {field('users', 'Nombre d’accès', { inputMode: 'numeric' })}
      {field('sites', 'Nombre de sites', { inputMode: 'numeric' })}
    </> : <>
      {field('beneficiaries', 'Nombre de bénéficiaires', { required: true })}
      <label className="c5-field">{L('Périmètre souhaité')}<textarea name="perimeter" maxLength={1000} /></label>
      {field('payer', 'Qui paie ?')}
    </>}
    <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" aria-hidden="true" className="offers-hp" />
    <div className="c5-actions"><button type="submit" className="c5-btn" disabled={busy}>{L('Demander un devis')}</button></div>
    {error && <p className="one-r-error" role="alert">{error}</p>}
  </form>;
}
