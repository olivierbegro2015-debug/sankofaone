// Voice notes → text: linked accounts only, one paid transcription per note, bounded download, daily cap.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const transcribeAudio = vi.hoisted(() => vi.fn(async () => ({ text: '  Comment créer une SARL ?  ' })));
vi.mock('@lovable.dev/ai-gateway', () => ({ transcribeAudio }));
const reserve = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/one/aiBudget.server', () => ({ reserveAi: reserve, observeVoice: vi.fn(async () => {}) }));

type Row = Record<string, unknown>;
let notes: Row[] = [];
const db = { from: () => {
  const f: ((r: Row) => boolean)[] = []; let patch: Row | null = null;
  const b: Record<string, unknown> = {
    update: (p: Row) => { patch = p; return b; },
    eq: (k: string, v: unknown) => { f.push(r => r[k] === v); return b; },
    select: () => Promise.resolve((() => { const m = notes.filter(r => f.every(x => x(r))); m.forEach(r => Object.assign(r, patch)); return { data: m, error: null }; })()),
    then: (res: (v: unknown) => unknown) => { notes.filter(r => f.every(x => x(r))).forEach(r => Object.assign(r, patch)); return Promise.resolve({ error: null }).then(res); },
  };
  return b;
} };

let fileSize = 1000;
beforeEach(() => {
  notes = [{ message_id: 'm1', status: 'RECEIVED' }];
  transcribeAudio.mockClear(); reserve.mockClear(); reserve.mockResolvedValue(true); fileSize = 1000;
  process.env['WHATSAPP_ACCESS_TOKEN'] = 'tok'; process.env['WHATSAPP_APP_SECRET'] = 's'; process.env['WHATSAPP_PHONE_NUMBER_ID'] = '1412943035239753';
  vi.stubGlobal('fetch', vi.fn(async (url: string) => String(url).includes('graph.facebook.com')
    ? new Response(JSON.stringify({ url: 'https://lookaside.fbsbx.com/x', file_size: fileSize, mime_type: 'audio/ogg' }))
    : new Response(new Uint8Array(1000))));
});

const load = () => import('@/one/whatsappVoice.server');

describe('transcription des vocaux WhatsApp', () => {
  it('never transcribes for a number not linked to an account', async () => {
    const r = await (await load()).transcribeWhatsAppVoice(db as never, null, 'm1', 'media', 'fr');
    expect('reply' in r).toBe(true);
    expect(transcribeAudio).not.toHaveBeenCalled();
  });
  it('transcribes once with the country language and never a second time for the same note', async () => {
    const { transcribeWhatsAppVoice } = await load();
    expect(await transcribeWhatsAppVoice(db as never, 'u1', 'm1', 'media', 'fr')).toEqual({ text: 'Comment créer une SARL ?' });
    expect(transcribeAudio).toHaveBeenCalledWith(expect.objectContaining({ model: 'openai/gpt-transcribe', language: 'fr' }), expect.anything());
    expect(notes[0]!['status']).toBe('TRANSCRIBED');
    const again = await transcribeWhatsAppVoice(db as never, 'u1', 'm1', 'media', 'fr');
    expect('reply' in again).toBe(true);
    expect(transcribeAudio).toHaveBeenCalledTimes(1);
  });
  it('refuses a voice note above 2 MB without downloading or transcribing it', async () => {
    fileSize = 2_000_001;
    const r = await (await load()).transcribeWhatsAppVoice(db as never, 'u1', 'm1', 'media', 'fr');
    expect(r).toEqual({ reply: (await load()).VOICE_TOO_LONG_REPLY });
    expect(transcribeAudio).not.toHaveBeenCalled();
    expect(notes[0]!['status']).toBe('FAILED');
  });
  it('stops at the daily voice limit before any model call', async () => {
    reserve.mockResolvedValue(false);
    const r = await (await load()).transcribeWhatsAppVoice(db as never, 'u1', 'm1', 'media', 'fr');
    expect(r).toEqual({ reply: (await load()).VOICE_BUDGET_REPLY });
    expect(transcribeAudio).not.toHaveBeenCalled();
  });
});
