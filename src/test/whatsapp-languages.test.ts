import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, normalizeState } from '@/one/whatsappBot';
import { readTransaction, transactionTurn } from '@/one/whatsappTransaction';
import { addTradLines, resolveTradLang, waTradLangs } from '@/one/whatsappTrad';
import { produceWaTranslations, readTradRows, waTradSources } from '@/one/whatsappTrad.server';
import { toOfficial } from '@/one/whatsappOfficial';
import { WA_LANGS } from '@/one/whatsappTransactionCatalog';

const base = 'https://www.sankofaone.com';
const start = (country: string) => ({ ...INITIAL_STATE, country, answers: {} });
const say = (country: string, ...inputs: string[]) => {
  let turn = transactionTurn(start(country), 'MENU', base);
  for (const input of inputs) turn = transactionTurn(normalizeState(turn.state), input, base);
  return turn;
};

describe('WhatsApp dans les langues du pays', () => {
  it('s’ouvre dans la langue officielle du pays et annonce ses langues', () => {
    expect(readTransaction(start('GH')).lang).toBe('en');
    expect(readTransaction(start('AO')).lang).toBe('pt');
    expect(say('CI').replies.join('\n')).toContain('Malinké');
    const list = say('CI', 'LANGUE').replies.join('\n');
    expect(list).toContain('LANGUE 1 · Malinké');
    expect(list).toContain('LANGUE 4 · Baoulé');
  });
  it('une langue traditionnelle du pays se choisit par son nom ou son numéro, sous la langue officielle', () => {
    expect(resolveTradLang('BAOULE', 'CI')).toBe('bci');
    expect(resolveTradLang('4', 'CI')).toBe('bci');
    expect(resolveTradLang('wolof', 'CI')).toBeNull();
    expect(resolveTradLang('wolof', 'SN')).toBe('wo');
    expect(waTradLangs('CI')).not.toContain('dyu');
    const tx = readTransaction(say('CI', 'LANGUE BAOULE').state);
    expect([tx.lang, tx.trad]).toEqual(['fr', 'bci']);
    expect(readTransaction(say('CI', 'LANGUE BAOULE', 'LANGUE EN').state).trad).toBeNull();
    expect(readTransaction(say('CI', 'LANGUE BAOULE', 'PAYS SN').state).trad).toBeNull();
  });
  it('la phrase officielle reste, la traduction s’ajoute dessous ; noms et montants ne sont jamais traduits', () => {
    const rows = { 'Quel montant ? (ex. 5000)': 'X1', '🔢 Quel montant ? (ex. 5000)': 'X1', '💰 J’ai vendu': 'X2', 'Reste à recevoir': 'X3' };
    const out = addTradLines('1 · 💰 J’ai vendu\n⏳ rien\nReste à recevoir : 25 000 FCFA\n👤 Client fictif', rows, 'fr');
    expect(out).toContain('1 · 💰 J’ai vendu\n   ↳ X2');
    expect(out).toContain('↳ X3 : 25 000 FCFA');
    expect(out).toContain('le texte en français fait foi');
    expect(out).not.toContain('↳ 👤');
    expect(addTradLines('Rien de connu', rows, 'fr')).toBe('Rien de connu');
    expect(addTradLines('💰 J’ai vendu\n'.repeat(250), { '💰 J’ai vendu': 'Y'.repeat(100) }, 'fr').length).toBeLessThanOrEqual(4000);
  });
  it('les phrases à traduire sont fixes : ni nom, ni montant d’exemple', () => {
    for (const lang of WA_LANGS) {
      const source = waTradSources(lang);
      expect(source.length).toBeGreaterThan(80);
      expect(source.some(s => s.includes('§') || /\d\s?FCFA|https?:/.test(s))).toBe(false);
    }
  });
  it('les réponses fixes suivent la langue officielle choisie', () => {
    expect(toOfficial('Tes dossiers :\n• Awa — actif', 'en')).toBe('Your files:\n• Awa — actif');
    expect(toOfficial('⚠️ Cette action nécessite le rôle dirigeant.', 'pt')).toBe('⚠️ Esta ação exige o papel de dirigente.');
  });
  it('une traduction absente est demandée, préparée par la tâche programmée, puis relue', async () => {
    const rows = new Map<string, unknown>();
    const db = { from: () => ({
      select: () => ({
        eq: (_k: string, key: string) => ({ maybeSingle: async () => ({ data: rows.has(key) ? { content: rows.get(key) } : null, error: null }) }),
        like: () => ({ limit: async () => ({ data: [...rows.keys()].filter(k => k.startsWith('wareq:')).map(cache_key => ({ cache_key, content: rows.get(cache_key) })), error: null }) }),
      }),
      upsert: async (row: { cache_key: string; content: unknown }) => { rows.set(row.cache_key, row.content); return { error: null }; },
      delete: () => ({ eq: async (_k: string, key: string) => { rows.delete(key); return { error: null }; } }),
    }) };
    expect(await readTradRows(db as never, 'bci', 'fr')).toBeNull();
    expect([...rows.keys()]).toEqual(['wareq:bci:fr']);
    // A request for a language no country offers is dropped, without spending anything.
    rows.delete('wareq:bci:fr');
    rows.set('wareq:xx:fr', {});
    let calls = 0;
    expect((await produceWaTranslations(db as never, async () => { calls++; return {}; })).waTranslated).toBeNull();
    expect(rows.size).toBe(0);
    expect(calls).toBe(0);
  });
  it('chaque lot envoyé à la traduction prend sa propre place dans le budget du jour', async () => {
    const rows = new Map<string, unknown>([['wareq:bci:fr', {}]]);
    let left = 1;
    const db = {
      rpc: async () => ({ data: left-- > 0, error: null }),
      from: () => ({
        select: () => ({ like: () => ({ limit: async () => ({ data: [{ cache_key: 'wareq:bci:fr', content: rows.get('wareq:bci:fr') }], error: null }) }) }),
        upsert: async (row: { cache_key: string; content: unknown }) => { rows.set(row.cache_key, row.content); return { error: null }; },
      }),
    };
    const sent: string[][] = [];
    const make = async (source: string[]) => { sent.push(source); return Object.fromEntries(source.map(x => [x, 'x'])); };
    expect((await produceWaTranslations(db as never, make)).waTranslated).toBeNull();
    // One place left: one batch only (35 sentences), kept for the next run.
    expect(sent.map(x => x.length)).toEqual([35]);
    expect(Object.keys((rows.get('wareq:bci:fr') as { rows: object }).rows)).toHaveLength(35);
    expect((await produceWaTranslations(db as never, make)).waTranslated).toBeNull();
    expect(sent).toHaveLength(1);
  });
});
