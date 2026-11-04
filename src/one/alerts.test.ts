import { describe, it, expect } from 'vitest';
import { alertFor } from './alerts';
describe('alertFor', () => {
  it('alerts on formalization creation', () => expect(alertFor('FORMALIZATIONS_CREATED')?.title).toBe('Nouveau dossier : Formalisation'));
  it('alerts on signed document', () => expect(alertFor('DOCUMENT_SIGNED')?.title).toBe('Document signé électroniquement'));
  it('no duplicate alert for status changes already notified', () => expect(alertFor('FORMALIZATIONS_IN_REVIEW')).toBeNull());
  it('no alert for downloads', () => expect(alertFor('DOCUMENT_DOWNLOADED')).toBeNull());
});
