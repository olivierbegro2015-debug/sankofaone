import { sankofaApi } from './api.functions';

/** Same call shape as the original app; routes to the secure server function. */
export async function request<T>(path: string, options: { method?: string; body?: string } = {}): Promise<T> {
  const response = await sankofaApi({ data: { method: options.method ?? 'GET', path, body: options.body ? JSON.parse(options.body) : undefined } });
  if (!response.ok) {
    if (response.status === 401) window.dispatchEvent(new Event('one:session-expired'));
    throw new Error(response.message || `La demande a échoué (${response.status}). Réessayez.`);
  }
  return response.result as T;
}
