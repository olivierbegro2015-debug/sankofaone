import { describe, expect, it } from 'vitest';
import { brandHref } from '@/one/v5/Shell';

describe('logo Sankofa One', () => {
  it('opens the page of the client’s country', () => {
    expect(brandHref('NG')).toBe('/pays/ng');
    expect(brandHref('CI')).toBe('/pays/ci');
  });
});
