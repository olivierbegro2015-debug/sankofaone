/**
 * Fields that open the phone keyboard. While one of them has the focus on a phone,
 * the bottom navigation bar steps aside so it never covers the field or the keyboard.
 */
const NO_KEYBOARD = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'image', 'hidden']);

export function opensKeyboard(el: { tagName?: string; type?: string; readOnly?: boolean; isContentEditable?: boolean } | null | undefined): boolean {
  if (!el) return false;
  if (el.isContentEditable) return true;
  const tag = (el.tagName ?? '').toUpperCase();
  if (tag === 'TEXTAREA') return !el.readOnly;
  if (tag === 'INPUT') return !el.readOnly && !NO_KEYBOARD.has((el.type ?? 'text').toLowerCase());
  return false;
}
