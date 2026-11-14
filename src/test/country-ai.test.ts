import { describe, expect, it } from 'vitest';
import { djeliStart } from '@/one/djeliStart';
import { localizePersona, personaSpoken } from '@/one/djeliPersona';
import { fixedLang, knownFixedTexts, localizeFixed } from '@/one/djeliMessages';
import { REFUSAL_FR, NOTICE_FR, AI_BUDGET_MESSAGE_FR } from '@/one/djeliMessages.fr';
import { REFUSAL_TEXT } from '@/one/aiRouter';
import { DJELI_CHAT, DJELI_ACTION_LABELS, djeliChat } from '@/one/djeliCopy';
import { DJELI_ACTIONS } from '@/one/djeliActions';
import { COUNTRIES } from '@/one/countries';
import { officialLang } from '@/one/simulator';
import { mapsEmbedAllowed } from '@/one/seatPlan';

describe("IA des pays : point de départ", () => {
  it("chaque pays démarre dans sa langue officielle, sans passer par la Côte d'Ivoire", () => {
    for (const c of COUNTRIES) expect(djeliStart(c.code)).toEqual({ lang: officialLang(c.code), kind: 'fr' });
    expect(djeliStart('EG').lang).toBe('ar');
    expect(djeliStart('AO').lang).toBe('pt');
  });
  it("une langue traditionnelle d'un autre pays est refusée", () => {
    expect(djeliStart('CI', 'bci')).toEqual({ lang: 'bci', kind: 'trad' });
    expect(djeliStart('EG', 'bci')).toEqual({ lang: 'ar', kind: 'fr' });
    expect(djeliStart('EG', 'en')).toEqual({ lang: 'en', kind: 'modern' });
  });
});

describe("IA des pays : nom et rôle", () => {
  it("hors pays mandingues, « griot » devient le rôle dans la langue du texte", () => {
    expect(localizePersona({ w: 'your AI griot' }, 'ZA', 'Imbongi', 'en').w).toBe('your AI adviser');
    expect(localizePersona({ w: 'tu griot IA' }, 'GQ', 'Mbom-mvet', 'es').w).toBe('tu consejero IA');
    expect(localizePersona({ w: 'o teu griô IA' }, 'AO', 'Sekulu', 'pt').w).toBe('o teu conselheiro IA');
    expect(localizePersona({ w: 'Ton griot IA' }, 'BJ', 'Hanjitɔ', 'fr').w).toBe('Ton conseiller IA');
  });
  it("dans les pays mandingues, le griot reste", () => {
    expect(localizePersona({ w: 'o teu griô IA' }, 'GW', 'Djeli', 'pt').w).toBe('o teu griô IA');
    expect(localizePersona({ w: 'Je suis Djeli' }, 'CI', 'Djeli', 'fr').w).toBe('Je suis Djeli');
  });
  it("en arabe, le nom n'est écrit qu'une fois", () => {
    expect(personaSpoken('EG', 'ar')).toBe('الراوي');
    expect(personaSpoken('EG', 'fr')).toBe('Rawi');
  });
});

describe("IA des pays : textes fixes traduits", () => {
  it("chaque refus, limite et mention existe en anglais, portugais, espagnol et arabe", () => {
    const all = [...Object.values(REFUSAL_FR), ...Object.values(NOTICE_FR), AI_BUDGET_MESSAGE_FR];
    for (const t of all) for (const l of ['en', 'pt', 'es', 'ar'] as const) expect(localizeFixed(t, l)).not.toBe(t);
    expect(knownFixedTexts().length).toBeGreaterThanOrEqual(all.length);
    expect(REFUSAL_TEXT.SECRET).toBe(REFUSAL_FR.SECRET);
  });
  it("langue traditionnelle : repli sur la langue officielle du pays", () => {
    expect(fixedLang('sw', 'en')).toBe('en');
    expect(fixedLang('bci', 'fr')).toBe('fr');
    expect(fixedLang('pt', 'en')).toBe('pt');
    expect(localizeFixed('réponse du modèle', 'en')).toBe('réponse du modèle');
  });
  it("conversation et boutons d'action existent dans les cinq langues", () => {
    for (const l of Object.keys(DJELI_CHAT)) expect(djeliChat(l, 'fr')).toBe(DJELI_CHAT[l as 'fr']);
    expect(djeliChat('ha', 'en')).toBe(DJELI_CHAT.en);
    for (const labels of Object.values(DJELI_ACTION_LABELS)) expect(Object.keys(labels).sort()).toEqual(Object.keys(DJELI_ACTIONS).sort());
  });
});

describe('Google Maps : carte intégrée', () => {
  it("affichée seulement là où la clé gérée est acceptée", () => {
    expect(mapsEmbedAllowed('sankofaone.lovable.app')).toBe(true);
    expect(mapsEmbedAllowed('id-preview--x.lovable.app')).toBe(true);
    expect(mapsEmbedAllowed('abc-devserver-key.lovableproject.com')).toBe(false);
    expect(mapsEmbedAllowed('www.sankofaone.com')).toBe(false);
  });
});

describe("IA des pays : nom dans l'espace entreprise", () => {
  it("les cartes de l'espace entreprise prennent le nom de l'IA du pays de l'entreprise", async () => {
    const { withAiName } = await import('@/one/djeliPersona');
    expect(withAiName('Revue de contrat par Djeli', 'EG')).toBe('Revue de contrat par Rawi');
    expect(withAiName('Djeli, ton assistant IA', 'ZA')).toBe('Imbongi, ton assistant IA');
    expect(withAiName('Djeli lit ton contrat…', 'CI')).toBe('Djeli lit ton contrat…');
  });
});
