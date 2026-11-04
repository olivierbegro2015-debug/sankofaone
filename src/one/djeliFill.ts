/** Remplit les champs visibles avec les valeurs proposées par Djeli et exige une confirmation avant chaque envoi. */
const KEY = 'djeli-pending-fill';
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function savePendingFill(values: Record<string, string>) {
  sessionStorage.setItem(KEY, JSON.stringify({ values, at: Date.now() }));
}

function fieldNames(el: HTMLElement): string[] {
  const out = [el.getAttribute('aria-label'), el.getAttribute('placeholder'), el.getAttribute('name'), el.id];
  const label = el.closest('label') ?? (el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`) : null);
  if (label) out.push(label.firstChild?.textContent ?? '', label.textContent ?? '');
  return out.filter(Boolean).map(s => norm(s!));
}

function setValue(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string) {
  if (el instanceof HTMLSelectElement) {
    const opt = [...el.options].find(o => norm(o.value) === norm(value) || norm(o.text) === norm(value));
    if (!opt) return false;
    value = opt.value;
  }
  const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
  el.dataset['djeliFilled'] = 'true';
  el.closest('form')?.setAttribute('data-djeli-form', 'true');
  return true;
}

function tryFill(values: Record<string, string>): number {
  let n = 0;
  const fields = [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('form input:not([type=hidden]):not([type=file]):not([type=password]):not([type=checkbox]):not([type=radio]), form textarea, form select')]
    .filter(el => !el.disabled && !(el as HTMLInputElement).readOnly && !el.dataset['djeliFilled'] && !el.closest('.sim-compose'));
  for (const [key, value] of Object.entries(values)) {
    const k = norm(key);
    const el = fields.find(f => fieldNames(f).some(name => name === k || (k.length > 2 && name.startsWith(k))));
    if (el && setValue(el, value)) { n++; delete values[key]; }
  }
  return n;
}

let started = false;
export function startDjeliFill() {
  if (started || typeof window === 'undefined') return;
  started = true;
  document.addEventListener('submit', e => {
    const form = e.target as HTMLFormElement;
    if (form.dataset['djeliForm'] !== 'true') return;
    if (!confirm('Djeli a prérempli ce formulaire. Avez-vous vérifié les informations et confirmez-vous l’envoi ?')) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    form.removeAttribute('data-djeli-form');
    form.querySelectorAll<HTMLElement>('[data-djeli-filled]').forEach(el => el.removeAttribute('data-djeli-filled'));
  }, true);
  const raw = sessionStorage.getItem(KEY);
  if (!raw) return;
  let pending: { values: Record<string, string>; at: number };
  try { pending = JSON.parse(raw); } catch { sessionStorage.removeItem(KEY); return; }
  if (Date.now() - pending.at > 10 * 60_000) { sessionStorage.removeItem(KEY); return; }
  const values = { ...pending.values };
  const run = () => { tryFill(values); if (!Object.keys(values).length) stop(); };
  const obs = new MutationObserver(run);
  const stop = () => { obs.disconnect(); sessionStorage.removeItem(KEY); };
  obs.observe(document.body, { childList: true, subtree: true });
  setTimeout(stop, 60_000);
  run();
}
