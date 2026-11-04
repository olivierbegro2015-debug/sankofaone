import { describe, it, expect } from 'vitest';
import { parseDjeliActions } from './djeliActions';
describe('parseDjeliActions', () => {
  it('extracts allowed actions and strips tokens', () => expect(parseDjeliActions('Allons-y [[action:create]]')).toEqual({ text: 'Allons-y', actions: ['create'] }));
  it('ignores unknown actions', () => expect(parseDjeliActions('x [[action:pay]]').actions).toEqual([]));
  it('keeps at most three actions', () => expect(parseDjeliActions('[[action:create]][[action:manage]][[action:secure]][[action:grow]]').actions).toHaveLength(3));
});
