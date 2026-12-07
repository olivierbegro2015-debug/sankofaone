import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { ActivityStatusBadge } from '@/one/HomeGuidance';
import type { RecordItem } from '@/one/types';

const draft = [{ kind: 'formalizations', status: 'DRAFT' }] as unknown as RecordItem[];

describe('ActivityStatusBadge', () => {
  it('shows a creation draft as in creation even if declared already registered', () => {
    const html = renderToStaticMarkup(<ActivityStatusBadge records={draft} intent="ALREADY_REGISTERED" />);
    expect(html).toContain('en cours de création');
    expect(html).not.toContain('Déjà immatriculée');
  });
  it('keeps the declared situation when no dossier exists', () => {
    const html = renderToStaticMarkup(<ActivityStatusBadge records={[]} intent="ALREADY_REGISTERED" />);
    expect(html).toContain('Déjà immatriculée');
  });
});
