import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const { subscribe } = vi.hoisted(() => ({ subscribe: vi.fn() }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: (fn: unknown) => fn }));
vi.mock('@tanstack/react-router', () => ({ Link: ({ children }: { children: ReactNode }) => <span>{children}</span> }));
vi.mock('@/one/newsletter.functions', () => ({ subscribeNewsletter: subscribe }));
vi.mock('@/one/DataSaverToggle', () => ({ DataSaverToggle: () => null }));
vi.mock('@/one/CookieConsent', () => ({ openCookieSettings: vi.fn() }));

import { SiteFooter } from '@/one/SiteFooter';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(10_000);
  subscribe.mockReset().mockResolvedValue({ ok: true });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

function filledForm() {
  const { container } = render(<SiteFooter />);
  fireEvent.change(screen.getByRole('textbox', { name: 'Adresse e-mail' }), { target: { value: 'qa@example.invalid' } });
  fireEvent.click(screen.getByRole('checkbox'));
  const form = container.querySelector('form');
  if (!form) throw new Error('Newsletter form missing');
  return form;
}

describe('Newsletter autofill submissions', () => {
  it('sends a quick submission once with a duration accepted by the server', async () => {
    const form = filledForm();
    fireEvent.submit(form);
    fireEvent.submit(form);
    await act(() => vi.advanceTimersByTimeAsync(1999));
    expect(subscribe).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(subscribe).toHaveBeenCalledWith({ data: { email: 'qa@example.invalid', consent: true, hp: '', elapsedMs: 2000 } });
  });
  it('does not add another delay after the minimum time has already elapsed', async () => {
    const form = filledForm();
    fireEvent.focus(form);
    await act(() => vi.advanceTimersByTimeAsync(2000));
    await act(async () => { fireEvent.submit(form); });
    expect(subscribe).toHaveBeenCalledTimes(1);
    expect(subscribe.mock.calls[0]?.[0].data.elapsedMs).toBe(2000);
  });
});