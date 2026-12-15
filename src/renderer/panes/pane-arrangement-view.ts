import { dropRow } from '../board/board-drag';
import {
  SPLIT_STEP, WEIGHT_STEP, arrange, clampSplit, moveTo, resizePair, resizePartner, splitAt, stepOrder, weightOf,
} from '../../shared/panes/pane-arrangement';
import { MAIN_INDEX } from '../../shared/panes/terminals';
import { fitPanes, type Page } from '../app/page';
import { icon } from '../app/icons';
import type { Pane } from './pane';

// The terminals view's layout drawn, and the mouse and keys that change it: the line between main and
// the workers, a grip that drags a worker to another place in the list, and an edge under each worker
// that trades height with the one below. Every number is pane-arrangement.ts's; this measures and draws.
//
// A worker's place is the flex `order` of its box, not where the box sits among its siblings: moving a
// box in the DOM takes the keyboard out of it and reloads anything framed inside it.

// The layout onto the page: main's share of the width, each worker's height and place, and page.panes
// sorted to match, which is what the focus keys walk. A number the layout places that is not open now
// keeps its place in the order, so a pane rebuilt as a Claude screen comes back where it was.
export function drawArrangement(page: Page): void {
  page.views.terminals?.style.setProperty('--main-share', String(page.layout.split));
  const drawn = arrange(page.panes.map((pane) => pane.index), page.layout.order);
  page.layout.order = [...drawn, ...page.layout.order.filter((index) => !drawn.includes(index))];
  page.panes.sort((first, second) => drawn.indexOf(first.index) - drawn.indexOf(second.index));
  page.panes.forEach((pane, at) => {
    pane.element.style.order = String(at);
    pane.element.style.setProperty('--weight', String(weightOf(page.layout, pane.index)));
    // Only a worker with another under it has an edge to drag: the list ends at the last one.
    const edge = pane.element.querySelector<HTMLElement>('.pane-resize');
    if (edge) edge.hidden = at === page.panes.length - 1;
  });
}

// A worker main closed: its place and height go with it, so the next pane given its number starts at
// the bottom of the list at the even height.
export function forgetClosed(page: Page, open: readonly number[]): void {
  page.layout.order = page.layout.order.filter((index) => open.includes(index));
  page.layout.weights = page.layout.weights.map((weight, index) => (open.includes(index) ? weight : null));
}

// A gesture held by the pointer until it is let go, wherever the pointer goes meanwhile: captured, so
// crossing a terminal or leaving the window does not drop it.
function onDrag(handle: HTMLElement, start: (event: PointerEvent) => boolean, move: (event: PointerEvent) => void, end: () => void): void {
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !start(event)) return;
    event.preventDefault();
    event.stopPropagation();
    handle.setPointerCapture(event.pointerId);
    const finish = () => {
      handle.removeEventListener('pointermove', move);
      handle.removeEventListener('lostpointercapture', finish);
      end();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('lostpointercapture', finish);
  });
  // The click that follows a press is the drag's, not the folded bar's that would open the pane.
  handle.addEventListener('click', (event) => event.stopPropagation());
}

// The line between main and the worker list.
export function addSplit(page: Page, view: HTMLElement, changed: () => void): void {
  const split = document.createElement('div');
  split.className = 'pane-split';
  view.append(split);
  onDrag(split, () => true, (event) => {
    const box = view.getBoundingClientRect();
    page.layout.split = splitAt(event.clientX, box.left, box.width);
    drawArrangement(page);
  }, () => {
    fitPanes(page);
    changed();
  });
}

// The keyboard onto a worker the mouse took hold of, the way a click on a row selects it first. A
// folded one cannot take it and is left where it is.
function select(pane: Pane): void {
  if (pane.folded) return;
  if (pane.screen) pane.screen.focus();
  else pane.terminal.focus();
}

// A worker's grip, among its corner buttons, and the edge along its foot.
export function addWorkerHandles(page: Page, pane: Pane, controls: HTMLElement, changed: () => void): void {
  const grip = document.createElement('button');
  grip.type = 'button';
  grip.className = 'pane-grip';
  grip.title = 'Drag to move';
  grip.append(icon('grip'));
  controls.prepend(grip);
  let row = 0;
  const mark = (at: number | undefined) => page.panes.forEach((each, place) => {
    each.element.classList.toggle('drop-above', place === at);
    each.element.classList.toggle('drop-below', at === page.panes.length && place === at - 1);
  });
  onDrag(grip, () => {
    // Let go without moving, it stays where it is.
    row = page.panes.indexOf(pane);
    select(pane);
    return true;
  }, (event) => {
    row = dropRow(page.panes.map((each) => {
      const box = each.element.getBoundingClientRect();
      return box.top + box.height / 2;
    }), event.clientY);
    mark(row);
  }, () => {
    mark(undefined);
    const order = page.panes.map((each) => each.index);
    page.layout.order = moveTo(order, pane.index, row);
    drawArrangement(page);
    changed();
  });

  const edge = document.createElement('div');
  edge.className = 'pane-resize';
  pane.element.append(edge);
  let from = { y: 0, unit: 1, grown: 1, partner: 1, below: undefined as Pane | undefined };
  onDrag(edge, (event) => {
    const at = page.panes.indexOf(pane);
    const below = page.panes.slice(at + 1).find((each) => !each.folded);
    if (!below) return false;
    select(pane);
    const grown = weightOf(page.layout, pane.index);
    const partner = weightOf(page.layout, below.index);
    const height = pane.element.getBoundingClientRect().height + below.element.getBoundingClientRect().height;
    from = { y: event.clientY, unit: height / (grown + partner), grown, partner, below };
    return true;
  }, (event) => {
    if (!from.below) return;
    const [grown, partner] = resizePair(from.grown, from.partner, (event.clientY - from.y) / from.unit);
    setWeights(page, pane.index, grown, from.below.index, partner);
  }, () => {
    fitPanes(page);
    changed();
  });
}

function setWeights(page: Page, first: number, firstWeight: number, second: number, secondWeight: number): void {
  const weights = [...page.layout.weights];
  while (weights.length <= Math.max(first, second)) weights.push(null);
  weights[first] = firstWeight;
  weights[second] = secondWeight;
  page.layout.weights = weights;
  drawArrangement(page);
}

// The grow and shrink keys: main's column wider or narrower, or a worker taller or shorter against the
// worker resize-partner names.
export function resizeFocused(page: Page, step: 1 | -1, changed: () => void): void {
  if (page.focused === MAIN_INDEX) {
    page.layout.split = clampSplit(page.layout.split + step * SPLIT_STEP);
    drawArrangement(page);
  } else {
    const order = page.panes.map((each) => each.index);
    const folded = (index: number) => page.panes.find((each) => each.index === index)?.folded === true;
    const partner = resizePartner(order, folded, page.focused);
    if (partner === undefined) return;
    const [grown, given] = resizePair(weightOf(page.layout, page.focused), weightOf(page.layout, partner), step * WEIGHT_STEP);
    setWeights(page, page.focused, grown, partner, given);
  }
  fitPanes(page);
  changed();
}

// The move keys: the worker you are in one place up or down the list, kept in sight.
export function reorderFocused(page: Page, step: 1 | -1, changed: () => void): void {
  const pane = page.panes.find((each) => each.index === page.focused);
  if (!pane) return;
  page.layout.order = stepOrder(page.panes.map((each) => each.index), pane.index, step);
  drawArrangement(page);
  pane.element.scrollIntoView({ block: 'nearest' });
  changed();
}
