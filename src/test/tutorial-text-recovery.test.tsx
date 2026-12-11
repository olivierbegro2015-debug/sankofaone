import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { TutorialLibrary } from '@/one/TutorialLibrary';
import { loadTutorialText } from '@/one/tutorialText';
vi.mock('@/one/appI18n', () => ({ L: (s: string) => s, appLang: () => 'fr' }));
vi.mock('@/one/useUiLang', () => ({ useLangRefresh: vi.fn() }));
vi.mock('@/one/tutorialText', async importOriginal => ({ ...await importOriginal<typeof import('@/one/tutorialText')>(), loadTutorialText: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
it('relit les étapes après un échec sans lancer ni télécharger la vidéo', async () => {
  vi.mocked(loadTutorialText).mockRejectedValueOnce(new Error('Lecture interrompue')).mockResolvedValueOnce([{ id: 'create', steps: ['Choisis ton pays', 'Prépare tes réponses', 'Vérifie avant d’envoyer'], condition: 'Compte connecté nécessaire' }]);
  const { container } = render(<TutorialLibrary />);
  expect(await screen.findByRole('alert')).toHaveTextContent('Chargement impossible.');
  fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(await screen.findByText('Vérifie avant d’envoyer')).toBeInTheDocument();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(loadTutorialText).toHaveBeenCalledTimes(2);
  expect(container.querySelector('video')).toBeNull();
});