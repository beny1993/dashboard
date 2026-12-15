import { resizeDrawn, weightOf, withWeights, type PaneLayout } from '../../shared/panes/pane-arrangement';

// The edge along a worker's foot, dragged: the two workers' weights it took hold of, and how many pixels
// a drawn weight was then. Numbers in and numbers out; pane-arrangement-view.ts measures.
//
// It holds only while the layout is the one it took hold of. Every path that rescales the weights (a
// worker opened or closed, a host change, a restore, the resize keys) puts a new layout on the page,
// while the drag only sets its weights: a drag outliving its layout would write the pair in the old
// units into the new ones, so the open weights would no longer add up to their count. It freezes until
// let go, and Escape then leaves the layout as the change made it.
export type EdgeDrag = {
  layout: PaneLayout;
  startY: number;
  pixelsPerWeight: number;
  growingIndex: number;
  growingWeight: number;
  partnerIndex: number;
  partnerWeight: number;
};

// `pairHeight` is the two workers' height in pixels together, `scale` drawnScale's factor.
export function startEdgeDrag(layout: PaneLayout, growingIndex: number, partnerIndex: number, startY: number, pairHeight: number, scale: number): EdgeDrag {
  const growingWeight = weightOf(layout, growingIndex);
  const partnerWeight = weightOf(layout, partnerIndex);
  const pixelsPerWeight = pairHeight / ((growingWeight + partnerWeight) * scale);
  return { layout, startY, pixelsPerWeight, growingIndex, growingWeight, partnerIndex, partnerWeight };
}

// The weights with the pointer at `pointerY`, `scale` read again so a fold mid-drag clamps in its units;
// undefined once the drag no longer holds.
export function edgeDragWeights(drag: EdgeDrag, layout: PaneLayout, pointerY: number, scale: number): (number | null)[] | undefined {
  if (layout !== drag.layout) return undefined;
  const delta = drag.pixelsPerWeight > 0 ? (pointerY - drag.startY) / drag.pixelsPerWeight : 0;
  const [growing, partner] = resizeDrawn(drag.growingWeight, drag.partnerWeight, delta, scale);
  return withWeights(layout.weights, [[drag.growingIndex, growing], [drag.partnerIndex, partner]]);
}

// The weights a given-up drag puts back; undefined once it no longer holds.
export function cancelledEdgeDrag(drag: EdgeDrag, layout: PaneLayout): (number | null)[] | undefined {
  if (layout !== drag.layout) return undefined;
  return withWeights(layout.weights, [[drag.growingIndex, drag.growingWeight], [drag.partnerIndex, drag.partnerWeight]]);
}
