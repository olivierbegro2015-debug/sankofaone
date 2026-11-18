import { describe, expect, it } from 'vitest';
import { hiddenEdges } from '@/one/SlideRow';

describe('sliding rows', () => {
  it('a row that fits shows no arrow', () => { expect(hiddenEdges(0, 300, 300, false)).toEqual({ left: false, right: false }); });
  it('at the start only the right arrow shows', () => { expect(hiddenEdges(0, 600, 300, false)).toEqual({ left: false, right: true }); });
  it('at the end only the left arrow shows', () => { expect(hiddenEdges(300, 600, 300, false)).toEqual({ left: true, right: false }); });
  it('arabic rows start on the right', () => {
    expect(hiddenEdges(0, 600, 300, true)).toEqual({ left: true, right: false });
    expect(hiddenEdges(-300, 600, 300, true)).toEqual({ left: false, right: true });
  });
});
