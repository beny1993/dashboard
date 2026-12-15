import { clampIndex } from '../app/clamp-index';

// How a project's terminals view is laid out, which the mouse and the keys both change and a restart
// puts back: where the line between main and the worker list sits, the order the workers are drawn in,
// and how much of the list's height each one takes. Main is always the left column; only the workers
// move. Every answer here is numbers in and numbers out — the view measures and draws, this decides.

// `split` is main's share of the view's width. `order` is the workers' numbers top to bottom; a number
// is which pane it is, never where it sits (pane-layout.ts), so the order is kept beside it rather than
// by renumbering. `weights` is each worker's share of the list by its number, like a session's `names`:
// null, or a number past the end, is the even share.
export type PaneLayout = { split: number; order: number[]; weights: (number | null)[] };

export const EVEN_SPLIT = 0.5;
// Main never narrower than a fifth of the view, nor the list: a column dragged to nothing is one you
// cannot find again to drag back.
const MIN_SPLIT = 0.2;
const MAX_SPLIT = 0.8;
export const SPLIT_STEP = 0.05;
export const EVEN_WEIGHT = 1;
// A quarter of an even share, the size of a few rows: the same reason as MIN_SPLIT.
const MIN_WEIGHT = 0.25;
export const WEIGHT_STEP = 0.25;

export function evenLayout(): PaneLayout {
  return { split: EVEN_SPLIT, order: [], weights: [] };
}

export function clampSplit(split: number): number {
  return Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, split));
}

// The split a pointer at `pointerX` names, in a view `width` wide starting at `left`.
export function splitAt(pointerX: number, left: number, width: number): number {
  return width > 0 ? clampSplit((pointerX - left) / width) : EVEN_SPLIT;
}

export function weightOf(layout: PaneLayout, index: number): number {
  return layout.weights[index] ?? EVEN_WEIGHT;
}

// The workers in drawn order: those the layout already places, as it places them, then any it does not
// at the bottom in number order. A new worker therefore opens at the bottom of the list, and a page
// nobody has reordered reads in number order.
export function arrange(open: readonly number[], order: readonly number[]): number[] {
  const placed = order.filter((index, at) => open.includes(index) && order.indexOf(index) === at);
  return [...placed, ...open.filter((index) => !placed.includes(index)).sort((first, second) => first - second)];
}

// A worker let go of at `row`, the place in the list as drawn (dragged one included) it would sit above:
// board-drag.ts's dropRow, which the list's drag reads too.
export function moveTo(order: readonly number[], index: number, row: number): number[] {
  const from = order.indexOf(index);
  if (from === -1) return [...order];
  const rest = order.filter((each) => each !== index);
  const to = clampIndex(row > from ? row - 1 : row, rest.length);
  return [...rest.slice(0, to), index, ...rest.slice(to)];
}

// The move keys: one place up or down, stopping at the ends.
export function stepOrder(order: readonly number[], index: number, step: 1 | -1): number[] {
  const from = order.indexOf(index);
  if (from === -1) return [...order];
  return moveTo(order, index, step === 1 ? from + 2 : from - 1);
}

// The worker a resize trades height with: the next open one below, else the nearest open one above.
// A folded worker is a bar of fixed height, so it has nothing to give; none at all is undefined.
export function resizePartner(order: readonly number[], folded: (index: number) => boolean, index: number): number | undefined {
  const at = order.indexOf(index);
  if (at === -1) return undefined;
  return order.slice(at + 1).find((each) => !folded(each)) ?? order.slice(0, at).reverse().find((each) => !folded(each));
}

// Height moved from one worker to its partner, `delta` in weight: the two keep their sum, so the rest of
// the list does not move and a fourth worker still starts the scroll. Neither goes below MIN_WEIGHT.
export function resizePair(grown: number, partner: number, delta: number): [number, number] {
  const total = grown + partner;
  const next = Math.min(total - MIN_WEIGHT, Math.max(MIN_WEIGHT, grown + delta));
  return [next, total - next];
}

// A layout as session.json holds it, which an older version or a hand edit may have left in any shape:
// whatever is not a sound value is the even one, so a bad field costs that field and nothing else.
export function parseLayout(stored: unknown): PaneLayout {
  const { split, order, weights } = (stored ?? {}) as { split?: unknown; order?: unknown; weights?: unknown };
  const isIndex = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value > 0;
  return {
    split: typeof split === 'number' && Number.isFinite(split) ? clampSplit(split) : EVEN_SPLIT,
    order: (Array.isArray(order) ? order : []).filter(isIndex),
    weights: (Array.isArray(weights) ? weights : []).map((weight) => (
      typeof weight === 'number' && Number.isFinite(weight) && weight >= MIN_WEIGHT ? weight : null
    )),
  };
}
