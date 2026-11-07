import { afterEach, describe, expect, it } from 'vitest';
import { bearingDistance, lotLabel, seatFieldsError, seatInputKey, seatPlanBlockers, sketchMarks } from './seatPlan';
import { drawHandPlan } from './seatPlan.server';
import { receiveDocs } from './countryJourney';
import { NATIONAL_DOCUMENTS } from './nationalDocuments';
import { COUNTRIES } from './countries';
import { setAppLang } from './appI18n';
import './v5/homeStrings';

const seat = { lat: 5.3702, lng: -3.9552 };

describe('bail et siège', () => {
  it('écrit le lot et l’îlot comme sur la facture', () => {
    expect(lotLabel({ seatLot: '35', seatIlot: '100' })).toBe('Lot 35 · Îlot 100');
  });
  it('refuse un loyer non numérique ou une durée de bail hors 1–120 mois', () => {
    expect(seatFieldsError({ monthlyRent: '50 000 F' })).not.toBe('');
    expect(seatFieldsError({ leaseDurationMonths: '200' })).not.toBe('');
    expect(seatFieldsError({ monthlyRent: '150000', leaseDurationMonths: '24', leaseStart: '2026-12-01', utilityProvider: 'CIE' })).toBe('');
  });
  it('n’accepte que les factures CIE ou SODECI', () => {
    expect(seatFieldsError({ utilityProvider: 'SENELEC' })).not.toBe('');
  });
  it('exige la commune et un lot, îlot, rue ou repère avant le plan, sauf position relevée sur place', () => {
    expect(seatPlanBlockers({})).toHaveLength(2);
    expect(seatPlanBlockers({ seatCommune: 'Grand-Bassam', seatIlot: '100' })).toEqual([]);
    expect(seatPlanBlockers({ seatDeviceLatitude: 5.2, seatDeviceLongitude: -3.7 })).toEqual([]);
  });
  it('ne refait pas de recherche Google Maps si les informations sont inchangées', () => {
    expect(seatInputKey({ seatCommune: 'Cocody', seatLot: '35' })).toBe(seatInputKey({ seatCommune: 'cocody ', seatLot: '35' }));
  });
});

describe('plan de localisation dit manuscrit', () => {
  it('place un repère situé au nord en haut du croquis et ignore ceux enregistrés au même point', () => {
    expect(Math.round(bearingDistance(seat, { lat: 5.3712, lng: -3.9552 }).bearing)).toBe(0);
    const marks = sketchMarks(seat, [
      { name: 'Centre au même point', type: 'x', ...seat },
      { name: 'Pharmacie du Nord', type: 'pharmacy', lat: 5.3712, lng: -3.9552 },
      { name: 'École du Nord', type: 'school', lat: 5.3714, lng: -3.9552 },
      { name: 'Église Est', type: 'church', lat: 5.3702, lng: -3.9542 },
    ]);
    expect(marks.map(m => m.name).sort()).toEqual(['Pharmacie du Nord', 'Église Est'].sort());
    const north = marks.find(m => m.name === 'Pharmacie du Nord')!;
    expect(north.dir).toBe('N');
    expect(north.y).toBeGreaterThan(0.4);
  });
  it('produit un PDF avec l’écriture manuscrite', async () => {
    const pdf = await drawHandPlan({ seed: 'x', company: 'Boutique Awa', commune: 'Grand-Bassam', quartier: 'Mockeyville', lot: 'Lot 35 · Îlot 100', street: '', landmark: 'Près du marché', location: { ...seat, source: 'ADRESSE', address: '', precise: false }, road: { name: 'Avenue Albert Kakou Tiapani', orientation: 'EW' }, marks: sketchMarks(seat, [{ name: 'Pharmacie', type: 'pharmacy', lat: 5.3712, lng: -3.9552 }]), bill: 'D’après la facture CIE n° 123', lessor: 'Bailleur : Koffi', city: 'Grand-Bassam', date: '7 novembre 2026', signer: 'Awa Koné' });
    expect(new TextDecoder().decode(pdf.slice(0, 5))).toBe('%PDF-');
    expect(pdf.length).toBeGreaterThan(5000);
  });
});

describe('pièces de création et langue officielle par pays', () => {
  afterEach(() => setAppLang('fr'));
  it('donne une liste de pièces OHADA à chacun des 17 États membres', () => {
    const ohada = COUNTRIES.filter(c => c.ohada);
    expect(ohada).toHaveLength(17);
    for (const c of ohada.filter(c => c.code !== 'CI')) expect(NATIONAL_DOCUMENTS[c.code]?.documents.length).toBeGreaterThan(5);
  });
  it('nomme le certificat national de chaque pays hors OHADA', () => {
    for (const c of COUNTRIES.filter(c => !c.ohada)) expect(receiveDocs(c.code)[0]!.label).not.toBe('Mon certificat d’immatriculation');
  });
  it('affiche « À la fin, je reçois » du Nigeria en anglais', () => {
    setAppLang('en');
    const ng = receiveDocs('NG');
    expect(ng.map(d => d.label)).toContain('My TIN');
    expect(ng.find(d => d.label === 'My TIN')?.sub).toBe('Taxpayer identification number');
  });
});

describe('seatCity', () => {
  it('keeps Abidjan for its communes and uses the commune elsewhere', async () => {
    const { seatCity } = await import('./seatPlan');
    expect(seatCity('Port-Bouët', 'Bouaké')).toBe('Abidjan');
    expect(seatCity('COCODY', undefined)).toBe('Abidjan');
    expect(seatCity('GRAND-BASSAM', 'Abidjan')).toBe('GRAND-BASSAM');
    expect(seatCity('', 'Abidjan')).toBe('Abidjan');
  });
});
