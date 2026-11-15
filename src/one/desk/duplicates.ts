// Browser-safe: duplicate candidates outside the agent's scope are reduced to a count, never shown in detail.
export function visibleDuplicates(list: { id: string; reference: string; name: string; commune: string; status: string; reasons: ('PHONE' | 'NAME')[]; visible: boolean }[]) {
  const shown = list.filter(c => c.visible).map(({ visible: _v, ...c }) => c);
  const hidden = list.filter(c => !c.visible);
  if (!hidden.length) return shown;
  const reasons = [...new Set(hidden.flatMap(c => c.reasons))];
  return [...shown, { id: '', reference: '', name: '', commune: '', status: '', reasons, hidden: hidden.length }];
}
