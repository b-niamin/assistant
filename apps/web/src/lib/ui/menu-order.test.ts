import { describe, expect, it } from 'vitest';
import { withVisibleOrder } from './menu-order.ts';
import { moved } from './sortable.ts';

describe('menu order from the menu itself', () => {
  it('puts the rearranged visible apps first and keeps the rest in order', () => {
    expect(withVisibleOrder(['a', 'b', 'c', 'd'], ['b', 'a'])).toEqual(['b', 'a', 'c', 'd']);
  });
  it('moves one item', () => {
    expect(moved(['a', 'b', 'c'], 0, 2)).toEqual(['b', 'c', 'a']);
    expect(moved(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
  });
});
