import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { redactExport } from '@/one/privacy';

const source = readFileSync('src/one/privacy.functions.ts', 'utf8');

describe('export des données (audit, scénario 24)', () => {
  it('contient les données de gestion : carnet, livre d’activité, produits, fiscal, calculs enregistrés', () => {
    for (const table of ['records', 'documents', 'journal', 'carnet_ops', 'carnet_photos', 'activity_book_entries', 'business_products', 'client_followups', 'tax_profiles', 'fne_submissions', 'management_saves']) {
      expect(source, table).toMatch(new RegExp(`'${table}'`));
    }
  });
  it('ne sort ni empreinte ni emplacement interne', () => {
    expect(redactExport({ cashBook: [{ payload_hash: 'x', card_hash: 'y', storage_path: 'z', amount: 5000 }] })).toEqual({ cashBook: [{ amount: 5000 }] });
  });
});
