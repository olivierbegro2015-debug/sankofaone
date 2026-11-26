import { createMemoryHistory, createRootRoute, createRoute, createRouter, RouterProvider } from '@tanstack/react-router';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { Route } from '@/routes/simulateur';

vi.mock('@/one/funnelTrack', () => ({
  readIntake: vi.fn(() => ({})),
  updateIntake: vi.fn(),
  track: vi.fn(),
  trackUx: vi.fn(),
}));

async function simulatorRouter(query: string) {
  const root = createRootRoute();
  const component = Route.options.component;
  if (!component) throw new Error('Route du simulateur sans composant');
  const simulator = createRoute({
    getParentRoute: () => root,
    path: '/simulateur',
    component,
  });
  const router = createRouter({
    routeTree: root.addChildren([simulator]),
    history: createMemoryHistory({ initialEntries: [`/simulateur${query}`] }),
  });
  await router.load();
  return router;
}

async function renderSimulator(query: string) {
  const router = await simulatorRouter(query);
  const container = document.createElement('div');
  container.innerHTML = renderToString(<RouterProvider router={router} />);
  return container;
}

describe('premier rendu du simulateur', () => {
  it.each([
    ['?country=CI&intention=creer', 'Que fais-tu, ou que veux-tu faire ?'],
    ['?country=CI&intention=exerce', 'Depuis quand as-tu ton activité ?'],
    ['?country=CI&intention=enregistree', 'Ajoute ton entreprise'],
    ['?country=CI&intention=inconnue', 'Aujourd’hui, tu veux…'],
    ['?country=CI&intention=constructor', 'Aujourd’hui, tu veux…'],
    ['?country=CI', 'Aujourd’hui, tu veux…'],
  ])('affiche la bonne étape dès le premier HTML pour %s', async (query, heading) => {
    const container = await renderSimulator(query);
    expect(container.querySelector('h1')).toHaveTextContent(heading);
  });

  it('conserve le pays du lien dans le premier HTML du parcours entreprise enregistrée', async () => {
    const container = await renderSimulator('?pays=SN&intention=enregistree');
    expect(container.querySelector('a[href="/pays/sn?mode=signup#acces"]')).toHaveTextContent('Ajouter mon entreprise');
    expect(container).toHaveTextContent('ton RCCM');
  });

  it('emploie le numéro local d’immatriculation hors OHADA', async () => {
    const container = await renderSimulator('?country=GH&intention=enregistree');
    expect(container).toHaveTextContent('its registration number');
    expect(container).not.toHaveTextContent('your RCCM');
  });

  it('reprend les réponses du même lien et démarre un nouveau parcours sur un autre pays ou une autre intention', async () => {
    const query = '?country=CI&intention=creer';
    const initialRouter = await simulatorRouter(query);
    const initial = render(<RouterProvider router={initialRouter} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Commerce / Vente' }));
    expect(await screen.findByRole('heading', { name: 'Tu te lances seul ou avec d’autres personnes ?' })).toBeInTheDocument();
    initial.unmount();

    const resumedRouter = await simulatorRouter(query);
    render(<RouterProvider router={resumedRouter} />);
    expect(await screen.findByRole('heading', { name: 'Tu te lances seul ou avec d’autres personnes ?' })).toBeInTheDocument();

    await act(async () => { await resumedRouter.navigate({ to: '/simulateur', search: { country: 'SN', intention: 'creer' } }); });
    expect(await screen.findByRole('heading', { name: 'Que fais-tu, ou que veux-tu faire ?' })).toBeInTheDocument();

    await act(async () => { await resumedRouter.navigate({ to: '/simulateur', search: { country: 'SN', intention: 'exerce' } }); });
    expect(await screen.findByRole('heading', { name: 'Depuis quand as-tu ton activité ?' })).toBeInTheDocument();
  });
});
