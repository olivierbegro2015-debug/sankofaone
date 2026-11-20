// Gérer › Mes états financiers (lot 1) : ouvert aux entreprises immatriculées, avec ou sans abonnement.
import { useEffect, useState } from 'react';
import { FileSpreadsheet, LoaderCircle } from 'lucide-react';
import { request } from './api';
import { L } from './appI18n';
import { reportLoadError } from './loadError';
import { userErrorText } from './userError';
import { fcfa } from './money';
import { EF_COUNTRIES, EF_CORRECTIONS_INCLUDED, EF_OFFERS, EF_PRICES, EF_PRICE_APPROVED, EF_STATEMENTS, SECTOR_LABEL, efEligibility, type EfSector, type EfStatus } from './financialStatements';
import './efLot1Terms';
import { EfCaseSources } from './EfCaseSources';

type Case = { id: string; fiscalYear: number; regime: 'SMT' | 'NORMAL'; status: EfStatus; statusLabel: string; reasons: string[] };
const SECTORS: EfSector[] = ['NEGOCE', 'ARTISANAT', 'SERVICES', 'MIXTE', 'SPECIFIQUE', 'OSC'];
const REGIME_LABEL = { SMT: 'Système minimal de trésorerie (SMT)', NORMAL: 'Système normal' } as const;

export function FinancialStatementsPanel({ businessId, country, isOwner }: { businessId: string; country: string; isOwner: boolean }) {
  const thisYear = new Date().getUTCFullYear();
  const [data, setData] = useState<{ open: boolean; cases: Case[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [year, setYear] = useState(thisYear - 1);
  const [sector, setSector] = useState<EfSector | ''>('');
  const [turnover, setTurnover] = useState('');
  const [optionNormal, setOptionNormal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [openCaseId, setOpenCaseId] = useState('');
  const base = `/v2/businesses/${businessId}/financial-statements`;
  const load = () => { setFailed(false); return request<{ open: boolean; cases: Case[] }>(base, { fresh: true }).then(setData).catch(e => { reportLoadError(e); setFailed(true); }); };
  useEffect(() => { void load(); }, [businessId]); // eslint-disable-line react-hooks/exhaustive-deps

  const countryReady = (EF_COUNTRIES as readonly string[]).includes(country);
  const elig = sector && turnover.trim() !== '' ? efEligibility({ country, sector, turnoverHT: turnover.replace(/\s/g, ''), optionNormal }) : null;
  async function openCase() {
    if (!elig?.ok || busy) return;
    setBusy(true); setMsg(null);
    try {
      await request(base, { method: 'POST', body: JSON.stringify({ fiscalYear: year, sector, turnoverHT: Number(turnover.replace(/\s/g, '')), optionNormal, clientRequestId: requestId }) });
      setMsg({ ok: true, text: L('Ton dossier est ouvert. La prochaine étape : fournir tes données comptables.') });
      setRequestId(crypto.randomUUID()); void load();
    } catch (e) { setMsg({ ok: false, text: userErrorText(e, L('Le dossier n’a pas pu être ouvert. Réessaie.')) }); }
    finally { setBusy(false); }
  }

  return <section className="c5-panel" id="c5-financial-statements" aria-labelledby="ef-title">
    <h2 className="c5-panel-title" id="ef-title"><FileSpreadsheet size={18} /> {L('Mes états financiers')}</h2>
    <p className="c5-note">{L('Bilan, compte de résultat et notes annexes de ton exercice, selon le SYSCOHADA révisé. Paiement unique, sans abonnement.')}</p>
    {!countryReady ? <p className="c5-note">{L('Ce service est en préparation pour ton pays. Il est d’abord ouvert en Côte d’Ivoire.')}</p> : <>
      <div className="c5-form">
        <label className="c5-field">{L('Exercice')}<select value={year} onChange={e => setYear(Number(e.target.value))}>{Array.from({ length: 6 }, (_, i) => thisYear - i).map(y => <option key={y} value={y}>{y}</option>)}</select></label>
        <label className="c5-field">{L('Ton activité principale')}<select value={sector} onChange={e => setSector(e.target.value as EfSector)}><option value="">{L('Choisis…')}</option>{SECTORS.map(s => <option key={s} value={s}>{L(SECTOR_LABEL[s])}</option>)}</select></label>
        <label className="c5-field">{L('Chiffre d’affaires de l’exercice, hors taxes (FCFA)')}<input inputMode="numeric" value={turnover} onChange={e => setTurnover(e.target.value.replace(/[^\d\s]/g, ''))} placeholder="25 000 000" /></label>
        </div>
      <label className="c5-check" style={{ marginTop: 10 }}><input type="checkbox" checked={optionNormal} onChange={e => setOptionNormal(e.target.checked)} />{L('J’ai choisi le système normal')}</label>
      {elig && !elig.ok && <p className="c5-note" role="status">{L(elig.message)}</p>}
      {elig?.ok && <div role="status" style={{ marginTop: 12 }}>
        <p><strong>{L(REGIME_LABEL[elig.regime])}</strong></p>
        <ul className="pg-list">{elig.reasons.map(r => <li key={r}>{L(r)}</li>)}</ul>
        {elig.threshold !== undefined && <p className="c5-note">{L('Seuil de ton activité')} : {elig.threshold.toLocaleString('fr-FR')} FCFA HT</p>}
        <p className="c5-note" style={{ marginTop: 8 }}>{L('Ce que tu recevras')} : {EF_STATEMENTS[elig.regime].map(x => L(x)).join(' · ')}</p>
        <p className="c5-note"><strong>{L('Inclus')} :</strong> {EF_OFFERS[elig.regime].includes.map(x => L(x)).join(' · ')}</p>
        <p className="c5-note"><strong>{L('Non inclus')} :</strong> {EF_OFFERS[elig.regime].excludes.map(x => L(x)).join(' · ')}</p>
        <p className="c5-note"><strong>{L('Prix')} :</strong> {EF_PRICE_APPROVED ? `${fcfa(EF_PRICES[elig.regime].amount)} · ${L('paiement unique, sans abonnement')} · ${EF_CORRECTIONS_INCLUDED} ${L('série de corrections comprise')}` : L('en attente de validation. Rien n’est payé à cette étape.')}</p>
        <p className="c5-note">{L('Sankofa prépare les états. Seul un professionnel habilité peut les viser, et seule la DGI délivre l’accusé de dépôt.')}</p>
        {isOwner && data && (data.open
          ? <button type="button" className="c5-btn" disabled={busy} onClick={() => void openCase()}>{busy ? <LoaderCircle size={16} className="animate-spin" /> : null}{L('Ouvrir mon dossier')} {year}</button>
          : <p className="c5-note">{L('Ce service n’est pas encore ouvert. Tu peux déjà voir quel système s’applique à ton entreprise.')}</p>)}
      </div>}
      {msg && <p className={msg.ok ? 'c5-note' : 'one-r-error'} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
      {failed && <p className="one-r-error" role="alert">{L('La liste n’a pas pu être chargée.')} <button type="button" className="c5-btn secondary small" onClick={() => void load()}>{L('Réessayer')}</button></p>}
      {data && data.cases.length > 0 && <><h3 style={{ marginTop: 16 }}>{L('Mes dossiers d’états financiers')}</h3>
        <ul className="pg-list">{data.cases.map(c => <li key={c.id}><span><strong>{L('Exercice')} {c.fiscalYear}</strong> · {L(REGIME_LABEL[c.regime])} · {L(c.statusLabel)}</span>
          {' '}<button type="button" className="c5-btn secondary small" aria-expanded={openCaseId === c.id} onClick={() => setOpenCaseId(openCaseId === c.id ? '' : c.id)}>{openCaseId === c.id ? L('Fermer') : L('Mes fichiers et contrôles')}</button>
          {openCaseId === c.id && <EfCaseSources businessId={businessId} caseId={c.id} isOwner={isOwner} />}</li>)}</ul></>}
    </>}
  </section>;
}
