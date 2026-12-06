import { useEffect, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { L } from './appI18n';
import { loadManagement, saveManagement } from './managementSave.functions';
import type { Item, ManagementData, ManagementTool } from './managementTools';

/** Loads and saves one tool's items for the signed-in entrepreneur; signed-out visitors keep working locally. */
export function useManagementSave(tool: ManagementTool) {
  const load = useServerFn(loadManagement), save = useServerFn(saveManagement);
  const [items, setItems] = useState<Item[]>([]); const [meta, setMeta] = useState<NonNullable<ManagementData['meta']>>({});
  const [msg, setMsg] = useState('');
  useEffect(() => { void load({ data: { tool } }).then(r => { if (r.data) { setItems(r.data.items); setMeta(r.data.meta ?? {}); if (r.updatedAt) setMsg(`${L('Retrouvé du')} ${new Date(r.updatedAt).toLocaleDateString('fr-FR')}`); } }).catch(() => undefined); }, [tool]); // eslint-disable-line react-hooks/exhaustive-deps
  const persist = async (next = items, nextMeta = meta) => {
    setItems(next); setMeta(nextMeta); setMsg('');
    try { const r = await save({ data: { tool, data: { items: next.slice(-500), meta: nextMeta } } }); setMsg(r.ok ? L('Enregistré.') : L(r.message ?? 'Enregistrement impossible. Réessaie.')); }
    catch { setMsg(L('Connecte-toi pour enregistrer.')); }
  };
  return { items, setItems, meta, setMeta, persist, msg };
}
