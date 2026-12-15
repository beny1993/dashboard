import { dropRow } from './drop-row';

export type DropMarker = {
  clear(): void;
  markSoon(items: () => readonly Element[], pointerY: number): void;
  rowUnder(items: readonly Element[], pointerY: number): number;
};

// The line a drag draws between two items of a list (the board's cards, the worker list's workers), and
// the measuring both it and the drop read. It is handed the items in the order they are drawn, which for
// the worker list is their flex order rather than their place in the DOM. DOM only: which gap a pointer
// names is decided in drop-row.ts, where a test can reach it.
export function createDropMarker(): DropMarker {
  // The item carrying the line that says where a dragged one would land, and the frame that will draw
  // it. Held rather than searched for: a move fires on every mouse movement, and looking the marked item
  // up by its own class each time walks every node on the board — on the manager that is every open
  // project's cards at once — to find the one node this file put the class on itself.
  let marked: Element | null = null;
  let markFrame = 0;

  // Takes the line off whatever is carrying it, and calls off a frame that has not drawn yet — without
  // that, a drag let go of or abandoned a few milliseconds after the last move leaves a line on the list
  // pointing at a gap nothing is being dropped into.
  function clear(): void {
    cancelAnimationFrame(markFrame);
    markFrame = 0;
    marked?.classList.remove('drop-above', 'drop-below');
    marked = null;
  }

  // Where the item would land if you let go now, drawn as a line along the top of the item it would sit
  // above — or along the bottom of the last one when the answer is the end of the list. Without it a
  // drag into a list of a dozen items is a guess: the gap between two is a few pixels of background and
  // nothing in it says which gap the cursor is in.
  //
  // An empty list gets no line. There is one place the item can go and the list is visibly empty, so
  // there is nothing for a line to tell apart.
  //
  // One frame at a time. A move fires on every mouse movement (a dragover again every few hundred
  // milliseconds while the cursor sits still), and reading a list's rows reads the box of every item in
  // it — a whole layout each time, forced again by the class this then writes. The line can only be
  // painted once a frame, so measuring more often than that buys a stutter and nothing else.
  function markSoon(items: () => readonly Element[], pointerY: number): void {
    if (markFrame) return;
    markFrame = requestAnimationFrame(() => {
      markFrame = 0;
      clear();
      const drawn = items();
      const row = rowUnder(drawn, pointerY);
      // The end of the list is the one landing with no item above it to draw on, so the last item
      // carries the line under itself instead.
      const above = row < drawn.length;
      marked = (above ? drawn[row] : drawn[drawn.length - 1]) ?? null;
      marked?.classList.add(above ? 'drop-above' : 'drop-below');
    });
  }

  // Which row of this list the pointer is naming. Measured here and decided in drop-row.ts, so the
  // rule about which gap a pointer is in is somewhere a test can reach — and asked in one place, so the
  // line you were shown and the row you get cannot be two different answers.
  function rowUnder(items: readonly Element[], pointerY: number): number {
    const midpoints = items.map((item) => {
      const box = item.getBoundingClientRect();
      return box.top + box.height / 2;
    });
    return dropRow(midpoints, pointerY);
  }

  return { clear, markSoon, rowUnder };
}
