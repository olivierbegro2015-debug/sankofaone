import { describe, expect, it } from 'vitest';
import { stateDeskDemo, stateDeskDemoRoute } from '@/one/stateDeskDemo';
import { DEMO_REFUSED } from '@/one/desk/demo';

describe('visite du guichet de l’État en mode test', () => {
  it('refuse toute écriture', async () => {
    await expect(stateDeskDemoRoute('VALIDATOR')('POST', '/v2/state/filings/demo-filing-4/action')).rejects.toThrow(DEMO_REFUSED);
    await expect(stateDeskDemoRoute('MANAGER')('POST', '/v2/state/agents')).rejects.toThrow(DEMO_REFUSED);
  });
  it('laisse passer les lectures hors du guichet', () => {
    expect(stateDeskDemoRoute('AGENT')('GET', '/v2/session')).toBeUndefined();
  });
  it('seul le validateur peut valider ou refuser un dossier proposé par un autre', () => {
    const proposed = (r: 'AGENT' | 'VALIDATOR') => stateDeskDemo(r).details.find(d => d.status === 'PROPOSED')!.actions;
    expect(proposed('AGENT')).not.toContain('VALIDATE');
    expect(proposed('VALIDATOR')).toEqual(expect.arrayContaining(['VALIDATE', 'REJECT']));
  });
  it('seul le responsable voit l’onglet de ses agents', () => {
    expect(stateDeskDemo('MANAGER').desk.manager).toBe(true);
    expect(stateDeskDemo('VALIDATOR').desk.manager).toBe(false);
  });
});
