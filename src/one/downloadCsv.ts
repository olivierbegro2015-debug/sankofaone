// Browser helper: asks the engine for a journaled CSV export and saves it.
import { request } from './api';
export async function downloadCsv(kind: 'funnel' | 'matrix' | 'ops') {
  const r = await request<{ filename: string; csv: string }>(`/v2/admin/export/${kind}`, { method: 'POST', body: '{}' });
  const url = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = r.filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
