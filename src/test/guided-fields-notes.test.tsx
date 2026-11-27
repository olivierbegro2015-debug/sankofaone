import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { GuidedFields } from '@/one/GuidedFields';

describe('formulaire guidé : une note n’est pas une étape', () => {
  it('trois champs et une note font une seule étape, la note reste visible', () => {
    render(<GuidedFields onReady={() => {}}>
      <input aria-label="a" /><input aria-label="b" /><input aria-label="c" />
      <div className="one-r-note one-r-full">Note du contrat</div>
    </GuidedFields>);
    expect(screen.getByText('Étape 1 / 1')).toBeTruthy();
    expect(screen.getByText('Note du contrat')).toBeTruthy();
  });
  it('une étape d’un seul champ dit « 1 information »', () => {
    render(<GuidedFields onReady={() => {}}><input aria-label="seul" /></GuidedFields>);
    expect(screen.getByText('1 information')).toBeTruthy();
  });
});
