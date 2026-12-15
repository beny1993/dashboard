import { createDropMarker } from '../board/drop-marker';
import {
  arrange, drawnScale, drawnWeights, keptOrder, moveTo, openBelow, resizeDrawn, resizeLayout, splitAt, stepOrder, weightOf, withWeights,
} from '../../shared/panes/pane-arrangement';
import type { Page } from '../app/page';
import { icon } from '../app/icons';
import { isModified } from '../keys/shortcuts';
import { fitPanes, focusPane, type Pane } from './pane';

// The terminals view's layout drawn, and the mouse and keys that change it: the line between main and
// the workers, a grip that drags a worker to another place in the list, and an edge under each worker
// that trades height with the open one below. Every number is pane-arrangement.ts's; this measures and
// draws.
//
// A worker's place is the flex `order` of its box, not where the box sits among its siblings: moving a
// box in the DOM takes the keyboard out of it and reloads anything framed inside it.

function foldedOn(page: Page): (index: number) => boolean {
  return (index) => page.panes.find((each) => each.index === index)?.folded === true;
}

// The layout onto the page: main's share of the width, each worker's height and place, and page.panes
// sorted to match, which is what the focus keys walk. A number the layout places that is not open now
// keeps its place in the order, so a pane rebuilt as a Claude screen comes back where it was.
export function drawArrangement(page: Page): void {
  page.views.terminals?.style.setProperty('--main-share', String(page.layout.split));
  const drawn = arrange(page.panes.map((pane) => pane.index), page.layout.order);
  page.layout.order = keptOrder(page.layout.order, drawn);
  page.panes.sort((first, second) => drawn.indexOf(first.index) - drawn.indexOf(second.index));
  const folded = foldedOn(page);
  const weights = drawnWeights(page.layout, drawn, folded);
  page.panes.forEach((pane, at) => {
    pane.element.style.order = String(at);
    pane.element.style.setProperty('--weight', String(weights[at]));
    // The last worker has no line under it. One with no open worker below has the line but nothing to
    // trade with, and a folded bar has no height to give: their edges draw and take no hold.
    const edge = pane.element.querySelector<HTMLElement>('.pane-resize');
    if (!edge) return;
    edge.hidden = at === page.panes.length - 1;
    edge.classList.toggle('stuck', pane.folded === true || openBelow(drawn, folded, pane.index) === undefined);
  });
}

// A gesture held by the pointer until it is let go, wherever the pointer goes meanwhile: captured, so
// crossing a terminal or leaving the window does not drop it. Letting go commits it; Escape, a cancelled
// pointer, the window losing focus or the capture lost any other way gives it up. The release is heard
// on the window, so a handle main takes off the page mid-drag still ends it.
function onDrag(handle: HTMLElement, start: (event: PointerEvent) => boolean, move: (event: PointerEvent) => void, end: (commit: boolean) => void): void {
  handle.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || !start(event)) return;
    event.preventDefault();
    event.stopPropagation();
    handle.setPointerCapture(event.pointerId);
    const drag = new AbortController();
    const { signal } = drag;
    const finish = (commit: boolean) => {
      drag.abort();
      end(commit);
    };
    handle.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', () => finish(true), { signal });
    window.addEventListener('pointercancel', () => finish(false), { signal });
    window.addEventListener('blur', () => finish(false), { signal });
    handle.addEventListener('lostpointercapture', () => finish(false), { signal });
    // Ahead of the pane under the pointer, which would otherwise take the Escape too.
    window.addEventListener('keydown', (key) => {
      if (key.code !== 'Escape' || isModified(key)) return;
      key.preventDefault();
      key.stopPropagation();
      finish(false);
    }, { signal, capture: true });
  });
  // The click that follows a press is the drag's, not the folded bar's that would open the pane.
  handle.addEventListener('click', (event) => event.stopPropagation());
}

// The line between main and the worker list.
export function addSplit(page: Page, view: HTMLElement, changed: () => void): void {
  const split = document.createElement('div');
  split.className = 'pane-split';
  view.append(split);
  let startSplit = page.layout.split;
  onDrag(split, () => {
    startSplit = page.layout.split;
    return true;
  }, (event) => {
    const box = view.getBoundingClientRect();
    page.layout.split = splitAt(event.clientX, box.left, box.width);
    drawArrangement(page);
  }, (commit) => {
    if (!commit) page.layout.split = startSplit;
    drawArrangement(page);
    fitPanes(page.panes);
    if (commit) changed();
  });
}

// The keyboard onto a worker the mouse took hold of, the way a click on a row selects it first. A
// folded one cannot take it and is left where it is.
function select(pane: Pane): void {
  if (!pane.folded) focusPane(pane);
}

// A worker's grip, among its corner buttons, and the edge along its foot.
export function addWorkerHandles(page: Page, pane: Pane, controls: HTMLElement, changed: () => void): void {
  // Out of the Tab order: it does nothing from the keyboard, where Alt+Shift+K and J move the worker.
  const grip = document.createElement('button');
  grip.type = 'button';
  grip.tabIndex = -1;
  grip.className = 'pane-grip';
  grip.title = 'Drag to move';
  grip.append(icon('grip'));
  controls.prepend(grip);
  const marker = createDropMarker();
  const drawnBoxes = () => page.panes.map((each) => each.element);
  let pointerY: number | undefined;
  onDrag(grip, () => {
    // Let go without moving, it stays where it is.
    pointerY = undefined;
    select(pane);
    return true;
  }, (event) => {
    pointerY = event.clientY;
    marker.markSoon(drawnBoxes, pointerY);
  }, (commit) => {
    marker.clear();
    if (!commit || pointerY === undefined) return;
    page.layout.order = moveTo(page.panes.map((each) => each.index), pane.index, marker.rowUnder(drawnBoxes(), pointerY));
    drawArrangement(page);
    fitPanes(page.panes);
    changed();
  });

  const edge = document.createElement('div');
  edge.className = 'pane-resize';
  pane.element.append(edge);
  // The drag holds only while the open workers are the ones it took hold among: a close rescales every
  // weight (keepOpen), so the pair's old ones would no longer fit, and the drag freezes until let go.
  let drag: { startY: number; heightPerWeight: number; scale: number; grown: number; partner: number; below: number; order: number[] } | undefined;
  const sameOpen = () => drag !== undefined && page.panes.length === drag.order.length && page.panes.every((each) => drag?.order.includes(each.index));
  onDrag(edge, (event) => {
    const order = page.panes.map((one) => one.index);
    const below = page.panes.find((each) => each.index === openBelow(order, foldedOn(page), pane.index));
    if (!below) return false;
    select(pane);
    const grown = weightOf(page.layout, pane.index);
    const partner = weightOf(page.layout, below.index);
    const scale = drawnScale(page.layout, order, foldedOn(page));
    const height = pane.element.getBoundingClientRect().height + below.element.getBoundingClientRect().height;
    drag = { startY: event.clientY, heightPerWeight: height / ((grown + partner) * scale), scale, grown, partner, below: below.index, order };
    return true;
  }, (event) => {
    if (!drag || !sameOpen()) return;
    const [grown, partner] = resizeDrawn(drag.grown, drag.partner, (event.clientY - drag.startY) / drag.heightPerWeight, drag.scale);
    page.layout.weights = withWeights(page.layout.weights, [[pane.index, grown], [drag.below, partner]]);
    drawArrangement(page);
  }, (commit) => {
    if (!commit && drag && sameOpen()) page.layout.weights = withWeights(page.layout.weights, [[pane.index, drag.grown], [drag.below, drag.partner]]);
    drag = undefined;
    drawArrangement(page);
    fitPanes(page.panes);
    if (commit) changed();
  });
}

// The grow and shrink keys: main's column wider or narrower, or a worker taller or shorter against the
// worker resizePartner names.
export function resizeFocused(page: Page, step: 1 | -1, changed: () => void): void {
  const next = resizeLayout(page.layout, page.panes.map((each) => each.index), foldedOn(page), page.focused, step);
  if (!next) return;
  page.layout = next;
  drawArrangement(page);
  fitPanes(page.panes);
  changed();
}

// The move keys: the worker you are in one place up or down the list, kept in sight.
export function reorderFocused(page: Page, step: 1 | -1, changed: () => void): void {
  const pane = page.panes.find((each) => each.index === page.focused);
  if (!pane) return;
  page.layout.order = stepOrder(page.panes.map((each) => each.index), pane.index, step);
  drawArrangement(page);
  fitPanes(page.panes);
  pane.element.scrollIntoView({ block: 'nearest' });
  changed();
}
