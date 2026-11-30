import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { L } from './appI18n';
import { CI_TAX_PORTALS } from './taxPortals';

/** Public official portals only; these links do not activate a DGI integration. */
export function TaxPortalLinks() {
  return <div className="flex flex-wrap gap-3">
    {CI_TAX_PORTALS.map(p => <Button key={p.id} asChild variant="outline"><a href={p.url} target="_blank" rel="noopener noreferrer">{L(p.label)}<ExternalLink size={16} /></a></Button>)}
  </div>;
}