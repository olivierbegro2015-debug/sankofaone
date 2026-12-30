// Offres, promotion et suivi des paiements dans la conversation WhatsApp : mêmes grilles et mêmes règles que le site.
import type { SupabaseClient } from '@supabase/supabase-js';
import { countryPack } from './countries';
import { FIXED_PEGS_PER_EUR, localTariff } from './countryPresentation';
import { fetchRates } from './exchange.server';
import { offersDetail, paymentsText, promoText, type WaPaymentRow } from './whatsappPremium';
import { readTransaction } from './whatsappTransaction';
import { WA_FEATURES, waFeatureUrl } from './whatsappTransactionCatalog';
import { waNativeMessage } from './whatsappNative';
import type { BotTurn } from './whatsappBot';

type Db = SupabaseClient<any>;
type PaymentRow = { transaction_id: string; product: string; status: string; provider: string; created_at: string; provider_payload: { wave_session_id?: string } | null };

async function readPayments(db: Db, userId: string): Promise<PaymentRow[]> {
  const { data, error } = await db.from('payments').select('transaction_id, product, status, provider, created_at, provider_payload').eq('user_id', userId).order('created_at', { ascending: false }).limit(3);
  if (error) throw new Error(`whatsapp payments read ${error.code}`);
  return (data ?? []) as PaymentRow[];
}

/** « Vérifier » : seuls les paiements Wave en attente sont réinterrogés, et seule la réponse de Wave change la base. */
async function refreshPending(db: Db, rows: PaymentRow[]): Promise<boolean> {
  const pending = rows.filter(r => r.status === 'PENDING' && r.provider === 'wave' && r.provider_payload?.wave_session_id).slice(0, 2);
  if (!pending.length) return false;
  const { waveConfig, applyWaveTransaction } = await import('./wave.server');
  const cfg = waveConfig();
  if (!cfg) return false;
  for (const row of pending) await applyWaveTransaction(db, cfg, row).catch(e => console.error('whatsapp wave check', e instanceof Error ? e.message : 'error'));
  return true;
}

export async function waCatalogueReply(db: Db, turn: BotTurn, userId: string | null, base: string): Promise<string[]> {
  const lang = readTransaction(turn.state).lang;
  const country = turn.state.country ?? 'CI';
  const link = (id: string) => { const f = WA_FEATURES.find(x => x.id === id); return f ? waFeatureUrl(f, base, country, lang) : null; };
  if (turn.action === 'offers') {
    const currency = countryPack(country)?.currency ?? 'XOF';
    const rates = FIXED_PEGS_PER_EUR[currency] ? null : await fetchRates();
    const url = link('offers');
    return [offersDetail(turn.offer ?? 1, lang, country, n => localTariff(country, n, lang, rates)), ...(url ? [url] : [])];
  }
  if (turn.action === 'promo') {
    const { switchOn } = await import('./switches.server');
    const youth = country === 'CI' && await switchOn(db as never, 'youth_card_discounts');
    const url = youth ? link('partner') : null;
    return [promoText(lang, turn.state.country, youth), ...(url ? [url] : [])];
  }
  if (!userId) {
    const url = link('security');
    return [waNativeMessage('link', lang), ...(url ? [url] : [])];
  }
  let rows = await readPayments(db, userId);
  if (await refreshPending(db, rows)) rows = await readPayments(db, userId);
  const shown: WaPaymentRow[] = rows.map(r => ({ product: r.product, status: r.status, date: r.created_at.slice(0, 10).split('-').reverse().join('/'), ref: r.transaction_id.slice(-6) }));
  const url = link('payments');
  return [paymentsText(lang, shown), ...(url ? [url] : [])];
}
