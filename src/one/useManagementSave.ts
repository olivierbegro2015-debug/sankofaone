import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { L } from './appI18n';
import { loadManagement, saveManagement } from './managementSave.functions';
import type { Item, ManagementData, ManagementTool } from './managementTools';

/** Loads and saves one tool's items for the signed-in entrepreneur; signed-out visitors keep working locally. */
export function useManagementSave(tool: ManagementTool) {
  const load = useServerFn(loadManagement), save = useServerFn(saveManagement);
  const [items, setItems] = useState<Item[]>([]); const [meta, setMeta] = useState<NonNullable<ManagementData['meta']>>({});
  const [msg, setMsg] = useState('');
  const loaded = useRef(false); const [ready, setReady] = useState(false); // saving before the stored copy arrives would overwrite it with a partial list
  const apply = (r: Awaited<ReturnType<typeof load>>) => { if (r.data) { setItems(r.data.items); setMeta(r.data.meta ?? {}); if (r.updatedAt) setMsg(`${L('Retrouvé du')} ${new Date(r.updatedAt).toLocaleDateString('fr-FR')}`); } };
  // A failed read (signed out, network) leaves the screen usable but never counts as « nothing saved yet ».
  useEffect(() => { let live = true; void load({ data: { tool } }).then(r => { if (!live) return; loaded.current = true; apply(r); }).catch(() => undefined).finally(() => { if (live) setReady(true); }); return () => { live = false; }; }, [tool]); // eslint-disable-line react-hooks/exhaustive-deps
  const persist = async (next = items, nextMeta = meta) => {
    if (!ready) { setMsg(L('Chargement en cours, réessaie dans un instant.')); return; }
    if (!loaded.current) {
      // The stored copy was never read: read it now, and only save over it when there is nothing stored.
      try { const r = await load({ data: { tool } }); loaded.current = true; if (r.data) { apply(r); setMsg(L('Tes données enregistrées viennent d’être retrouvées. Vérifie-les, puis enregistre.')); return; } }
      catch { setMsg(L('Connecte-toi pour enregistrer.')); return; }
    }
    setItems(next); setMeta(nextMeta); setMsg('');
    try { const r = await save({ data: { tool, data: { items: next.slice(-500), meta: nextMeta } } }); setMsg(r.ok ? L('Enregistré.') : L(r.message ?? 'Enregistrement impossible. Réessaie.')); }
    catch { setMsg(L('Connecte-toi pour enregistrer.')); }
  };
  return { items, setItems, meta, setMeta, persist, msg, ready };
}
