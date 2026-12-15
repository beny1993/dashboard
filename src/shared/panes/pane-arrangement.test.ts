import { describe, expect, it } from 'vitest';
import {
  arrange, clampSplit, evenLayout, moveTo, parseLayout, resizePair, resizePartner, splitAt, stepOrder, weightOf,
} from './pane-arrangement';

describe('splitAt', () => {
  it('reads the pointer as a share of the view, kept off either edge', () => {
    expect(splitAt(400, 100, 1000)).toBe(0.3);
    expect(splitAt(100, 100, 1000)).toBe(0.2);
    expect(splitAt(1100, 100, 1000)).toBe(0.8);
  });

  it('answers the even split for a view not drawn yet', () => {
    expect(splitAt(10, 0, 0)).toBe(0.5);
  });
});

describe('arrange', () => {
  it('keeps the saved order and puts the rest at the bottom by number', () => {
    expect(arrange([1, 2, 3, 5], [3, 1])).toEqual([3, 1, 2, 5]);
  });

  it('drops a closed worker and a repeated one', () => {
    expect(arrange([1, 3], [2, 3, 3, 1])).toEqual([3, 1]);
  });
});

describe('moveTo', () => {
  const order = [1, 2, 3, 4];

  it('puts a worker dragged down above the row it was let go on', () => {
    expect(moveTo(order, 1, 3)).toEqual([2, 3, 1, 4]);
    expect(moveTo(order, 1, 4)).toEqual([2, 3, 4, 1]);
  });

  it('puts a worker dragged up above the row it was let go on', () => {
    expect(moveTo(order, 4, 0)).toEqual([4, 1, 2, 3]);
  });

  it('leaves the order alone for a drop on itself or a worker it does not have', () => {
    expect(moveTo(order, 2, 1)).toEqual(order);
    expect(moveTo(order, 2, 2)).toEqual(order);
    expect(moveTo(order, 9, 0)).toEqual(order);
  });
});

describe('stepOrder', () => {
  it('moves one place and stops at the ends', () => {
    expect(stepOrder([1, 2, 3], 1, 1)).toEqual([2, 1, 3]);
    expect(stepOrder([1, 2, 3], 3, -1)).toEqual([1, 3, 2]);
    expect(stepOrder([1, 2, 3], 3, 1)).toEqual([1, 2, 3]);
    expect(stepOrder([1, 2, 3], 1, -1)).toEqual([1, 2, 3]);
  });
});

describe('resizePartner', () => {
  const folded = (index: number) => index === 2;

  it('trades with the next open worker below, past a folded one', () => {
    expect(resizePartner([1, 2, 3], folded, 1)).toBe(3);
  });

  it('trades with the worker above from the bottom of the list', () => {
    expect(resizePartner([1, 2, 3], folded, 3)).toBe(1);
  });

  it('has nobody to trade with alone', () => {
    expect(resizePartner([1, 2], folded, 1)).toBeUndefined();
    expect(resizePartner([1], folded, 4)).toBeUndefined();
  });
});

describe('resizePair', () => {
  it('moves height between the two and keeps their sum', () => {
    expect(resizePair(1, 1, 0.5)).toEqual([1.5, 0.5]);
  });

  it('never squeezes either below a quarter', () => {
    expect(resizePair(1, 1, 5)).toEqual([1.75, 0.25]);
    expect(resizePair(1, 1, -5)).toEqual([0.25, 1.75]);
  });
});

describe('parseLayout', () => {
  it('reads back what was saved', () => {
    const layout = { split: 0.35, order: [3, 1], weights: [null, 1.5, null, 0.5] };
    expect(parseLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout);
  });

  it('answers the even layout for nothing at all, or a file from before it was saved', () => {
    expect(parseLayout(undefined)).toEqual(evenLayout());
    expect(parseLayout('wide')).toEqual(evenLayout());
  });

  it('drops what is not a sound value, field by field', () => {
    expect(parseLayout({ split: 2, order: [0, 2, 'x', 1.5, -1], weights: [0.1, 'big', 2] }))
      .toEqual({ split: 0.8, order: [2], weights: [null, null, 2] });
  });
});

describe('weightOf and clampSplit', () => {
  it('reads a missing weight as the even share', () => {
    expect(weightOf({ split: 0.5, order: [], weights: [null, 2] }, 1)).toBe(2);
    expect(weightOf({ split: 0.5, order: [], weights: [null, 2] }, 4)).toBe(1);
  });

  it('keeps a split off the edges', () => {
    expect(clampSplit(0.05)).toBe(0.2);
    expect(clampSplit(0.5)).toBe(0.5);
  });
});
