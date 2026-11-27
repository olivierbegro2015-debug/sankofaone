import { Plus, X } from 'lucide-react';
import { L } from '../appI18n';
import { associatesError, needsContributionAuditor, parseAssociates, shareAllocation, type Associate } from '../associates';

/** Liste des associés : nom, adresse, apport ; les parts sont calculées et affichées, jamais saisies. */
export function AssociatesEditor({ raw, shareValue, capital, form, disabled, onChange }: { raw: string; shareValue: string; capital: number | undefined; form: string; disabled: boolean; onChange: (associates: string, shareValue: string) => void }) {
  const list: Associate[] = parseAssociates(raw) ?? [{ name: '', address: '', contribution: 0 }, { name: '', address: '', contribution: 0 }];
  const save = (next: Associate[], sv = shareValue) => onChange(JSON.stringify(next), sv);
  const set = (i: number, patch: Partial<Associate>) => save(list.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const sv = Number(shareValue) || undefined;
  const error = associatesError(list, capital, sv, form);
  const shares = !error && sv ? shareAllocation(list, sv) : null;
  return <fieldset className="c5-field c5-span c5-associates">
    <legend>{L('Les associés')}</legend>
    {list.map((a, i) => <div key={i} className="c5-associate">
      <input aria-label={`${L('Nom de l’associé')} ${i + 1}`} placeholder={L('Nom et prénoms')} value={a.name} maxLength={120} disabled={disabled} onChange={e => set(i, { name: e.target.value })} />
      <input aria-label={`${L('Adresse de l’associé')} ${i + 1}`} placeholder={L('Adresse')} value={a.address} maxLength={200} disabled={disabled} onChange={e => set(i, { address: e.target.value })} />
      <input aria-label={`${L('Apport de l’associé')} ${i + 1}`} placeholder={L('Argent apporté (FCFA)')} inputMode="numeric" value={a.contribution ? String(a.contribution) : ''} disabled={disabled} onChange={e => set(i, { contribution: Number(e.target.value.replace(/\D/g, '').slice(0, 13)) || 0 })} />
      <input aria-label={`${L('Bien apporté par l’associé')} ${i + 1}`} placeholder={L('Bien apporté (facultatif)')} value={a.inKindDescription ?? ''} maxLength={300} disabled={disabled} onChange={e => set(i, { inKindDescription: e.target.value })} />
      <input aria-label={`${L('Valeur du bien de l’associé')} ${i + 1}`} placeholder={L('Valeur du bien (FCFA)')} inputMode="numeric" value={a.inKind ? String(a.inKind) : ''} disabled={disabled} onChange={e => set(i, { inKind: Number(e.target.value.replace(/\D/g, '').slice(0, 13)) || 0 })} />
      {shares && <span className="c5-associate-parts">{shares[i]!.parts} {L('parts')}</span>}
      {list.length > 2 && <button type="button" className="c5-icon-btn" aria-label={`${L('Retirer l’associé')} ${i + 1}`} disabled={disabled} onClick={() => save(list.filter((_, j) => j !== i))}><X size={16} /></button>}
    </div>)}
    <button type="button" className="c5-btn secondary small" disabled={disabled || list.length >= 20} onClick={() => save([...list, { name: '', address: '', contribution: 0 }])}><Plus size={15} />{L('Ajouter un associé')}</button>
    <label className="c5-field">{L('Valeur d’une part (FCFA)')}<input inputMode="numeric" value={shareValue} placeholder="10000" disabled={disabled} onChange={e => save(list, e.target.value.replace(/\D/g, '').slice(0, 13))} /></label>
    {!error && capital && needsContributionAuditor(list, capital, form) && <p className="c5-note" role="status">{L('Les biens apportés devront être évalués par un commissaire aux apports.')}</p>}
    {error && <p className="c5-note" role="status">{L(error)}</p>}
  </fieldset>;
}
