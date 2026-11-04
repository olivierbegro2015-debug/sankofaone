import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { L } from './appI18n';

/** Public official portals only; these links do not activate a DGI integration. */
export function TaxPortalLinks() {
  return <div className="flex flex-wrap gap-3">
    <Button asChild variant="outline"><a href="https://e-impots.gouv.ci" target="_blank" rel="noopener noreferrer">{L('Aller sur e-Impôts')}<ExternalLink size={16} /></a></Button>
    <Button asChild variant="outline"><a href="https://www.services.fne.dgi.gouv.ci/fr" target="_blank" rel="noopener noreferrer">{L('Aller sur FNE')}<ExternalLink size={16} /></a></Button>
  </div>;
}